/**
 * SillyTavern Webtoon RPG — Yerel Sidecar Orkestratör Servisi v6.0 (Port 3847)
 * Sıfır harici bağımlılık (yalnızca Node.js 22+ yerleşik modülleri).
 *
 * Görevleri:
 * 1. Tekil VRAM Mutex Kuyruğu + Çift Yönlü VRAM Boşaltma (LM Studio <-> ComfyUI).
 * 2. Çift Geçişli (Dual-Pass) Durum & Sahne Analizi (ST Karakter Kartı + Persona + Lore + Anlık Delta).
 * 3. Kalıcı Görsel Kasa (Visual Body & Wardrobe Asset Vault):
 *    - Her karakter için sansürsüz tam vücut yüksek çözünürlüklü referans portresi (768x1024) üretir; kalıcı anatomik iz değişmedikçe korur.
 *    - Her kıyafet için Qwen-Image-2.1 Omni (<image1>) sanal giydirme (direct edit) ile aynı yüz/saç/beden üzerinde tekil Gardırop Kartı üretir.
 *    - Sahnede tekil karakter için <image1>, 2 karakter için <image1> + <image2> yerel çoklu-referans ile kimlik/kıyafet sızmasını önler (ConditioningSetAreaPercentage kullanmaz).
 * 4. Standalone Web Paneli (/ & /vault), Canlı İlerleme (/v1/status), Tarih Senkronizasyonu (/v1/turn/sync-history) ve Sistem Tanısı (/v1/diagnostics).
 */

import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import { execFile } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { renderSidecarHtml } from './sidecar-ui.mjs';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.SIDECAR_PORT || 3847);
const BIND_HOST = process.env.SIDECAR_HOST || '0.0.0.0';
const DATA_DIR = path.join(__dirname, 'sidecar-data');
const DB_PATH = path.join(DATA_DIR, 'sidecar-db.json');
const REFS_DIR = path.join(DATA_DIR, 'refs');
const DEBUG_DIR = path.join(DATA_DIR, 'debug');
const DEBUG_TRACES_PATH = path.join(DATA_DIR, 'debug-traces.json');
const MAX_DEBUG_TRACES = 50;

const DEFAULT_STYLE_PREFIX =
  'cinematic semi-realistic digital illustration, rich natural skin texture, finely detailed eyes and hair strands, realistic fabric folds and material shading, dramatic cinematic lighting, crisp focus, high aesthetic quality';

const DEFAULT_NEGATIVE_PROMPT =
  'deformed anatomy, double torso, extra head, extra arms, extra legs, extra limbs, extra fingers, missing fingers, bad hands, fused limbs, twisted neck, backwards head, duplicate person, cloned character, blurry, low quality, watermark, text, signature, collage, split screen';

const DEFAULT_WAI_STYLE_PREFIX =
  'masterpiece, best quality, amazing quality, very aesthetic, absurdres, newest, highres, detailed eyes, rich shading, crisp lineart';

const DEFAULT_WAI_NEGATIVE_PROMPT =
  'worst quality, low quality, bad quality, lowres, sketch, jpeg artifacts, scan artifacts, bad anatomy, extra arms, extra legs, extra limbs, extra digits, fewer digits, bad hands, mutated hands, fused torso, double torso, cloned character, duplicate person, blurry, watermark, text, signature, username, logo, censored, mosaic censoring, bar censor';

const SCENE_POSE_BLEED_NEGATIVE_TAGS =
  'character sheet, turnaround, two views, T-pose, mannequin, white border, grid layout, grey studio background, white studio wall, mugshot, staring at camera, symmetrical lineup';

function normalizeEngineMode(mode) {
  if (mode === 'anima') return 'anima';
  if (mode === 'qwen21_omni' || mode === 'qwen_omni') return 'qwen21_omni';
  if (mode === 'wai_illustrious_v17' || mode === 'wai_illustrious' || mode === 'illustrious' || mode === 'sdxl') {
    return 'wai_illustrious_v17';
  }
  return 'wai_illustrious_v17';
}

const VERSION_PATH = path.join(__dirname, 'version.json');
function readPackageVersion() {
  try {
    const parsed = JSON.parse(fs.readFileSync(VERSION_PATH, 'utf8'));
    if (parsed?.version) return String(parsed.version);
  } catch {}
  return '6.18.0';
}

function dedupeNegativeTags(...chunks) {
  const seen = new Set();
  const out = [];
  for (const chunk of chunks) {
    if (!chunk) continue;
    for (const raw of String(chunk).split(',')) {
      const clean = raw.replace(/\s+/g, ' ').trim();
      if (!clean) continue;
      const key = clean.toLowerCase();
      if (seen.has(key)) continue;
      seen.add(key);
      out.push(clean);
    }
  }
  return out.join(', ');
}

function stripTrailingPunct(text) {
  return String(text || '').replace(/[\s.,;:]+$/, '').trim();
}

function trimPromptCleanly(text, maxChars) {
  const s = String(text || '').replace(/\s+/g, ' ').trim();
  if (s.length <= maxChars) return s;
  const cut = s.slice(0, maxChars);
  const lastBreak = Math.max(cut.lastIndexOf('. '), cut.lastIndexOf('; '), cut.lastIndexOf(', '), cut.lastIndexOf(' '));
  return (lastBreak > Math.floor(maxChars * 0.65) ? cut.slice(0, lastBreak) : cut).trim();
}

function getLocalLanIpv4List() {
  const ips = [];
  try {
    const nets = os.networkInterfaces();
    for (const entries of Object.values(nets || {})) {
      for (const info of entries || []) {
        if (info && info.family === 'IPv4' && !info.internal && info.address) {
          ips.push(info.address);
        }
      }
    }
  } catch {}
  return ips;
}

const DEFAULT_CONFIG = {
  engineMode: 'wai_illustrious_v17',
  lmStudioUrl: 'http://127.0.0.1:1234',
  lmModel: 'gemma 4 26b-a4b',
  comfyUrl: 'http://127.0.0.1:8188',
  // WAI-Illustrious-SDXL v17 (Primary Engine)
  checkpointName: 'waiIllustriousSDXL_v170.safetensors',
  sdxlVaeName: '',
  clipSkip: -2,
  useIpAdapter: true,
  ipAdapterName: 'ip-adapter-plus_sdxl_vit-h.safetensors',
  clipVisionName: 'CLIP-ViT-H-14-laion2B-s32B-b79K.safetensors',
  ipAdapterWeight: 0.78,
  ipAdapterWeightScene: 0.68,
  ipAdapterWeightType: 'weak input',
  ipAdapterEndAt: 0.86,
  // Qwen-Image-2.1 Uncensored Omni (Switchable Engine)
  unetName: 'qwen-image-2.1-step90000-FP8-comfy.safetensors',
  clipName: 'qwen3vl_8b_fp8_scaled.safetensors',
  vaeName: 'qwen_image_2.1_vae_bf16.safetensors',
  useTurboLora: false,
  turboLoraName: 'chatrlabs-omni-turbo-8step-fp32.safetensors',
  auraFlowShift: 3.0,
  // Active Sampling Parameters (automatically synced on engine switch)
  steps: 28,
  refSheetSteps: 28,
  cfg: 5.5,
  samplerName: 'euler_ancestral',
  scheduler: 'normal',
  // Anima v1.1 (Legacy Engine)
  useRefAdapter: true,
  refAdapterLora: 'anima_ref_adapter_v2_r64.safetensors',
  refGuidanceIntact: 3.5,
  refGuidanceModified: 2.4,
  refStrengthIntact: 0.72,
  refStrengthModified: 0.60,
  refEnd: 0.60,
  safetyMode: 'auto',
  aspectMode: 'vertical_webtoon',
  stylePrefix: DEFAULT_WAI_STYLE_PREFIX,
  negativePrompt: DEFAULT_WAI_NEGATIVE_PROMPT,
  customStylePresets: [],
  activeLoras: [],
  autoHybridQwen: false,
  qcEnabled: false,
  qcStrictness: 'medium',
  qcMaxRetries: 2,
  qcVisionModel: '',
};

function clampLoraStrength(val, fallback = 0.8) {
  const n = Number(val);
  if (!Number.isFinite(n)) return fallback;
  return Math.max(-2.0, Math.min(2.0, Math.round(n * 100) / 100));
}

function normalizeActiveLoras(raw) {
  if (!Array.isArray(raw)) return [];
  const out = [];
  const seen = new Set();
  for (let i = 0; i < raw.length; i++) {
    const item = raw[i];
    if (!item || typeof item !== 'object') continue;
    const rawName = typeof item.name === 'string' ? item.name : (typeof item.loraName === 'string' ? item.loraName : '');
    const name = rawName.trim();
    if (!name) continue;
    const key = name.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    out.push({
      id: typeof item.id === 'string' && item.id.trim()
        ? item.id.trim()
        : `lora_${i + 1}_${key.replace(/[^a-z0-9]/g, '').slice(0, 12)}`,
      name,
      enabled: item.enabled !== false,
      strengthModel: clampLoraStrength(item.strengthModel, 0.8),
      strengthClip: clampLoraStrength(item.strengthClip, 0.8),
      triggerWords: typeof item.triggerWords === 'string' ? item.triggerWords.trim().slice(0, 500) : '',
      applyTo: item.applyTo === 'scenes_only' ? 'scenes_only' : 'all',
    });
    if (out.length >= 24) break;
  }
  return out;
}

function getEnabledCustomLoras(cfg, scope = 'scene') {
  const list = normalizeActiveLoras(cfg?.activeLoras);
  const engine = normalizeEngineMode(cfg?.engineMode);
  const isQwenOmni = engine === 'qwen21_omni';
  const turboName = String(cfg?.turboLoraName || '').trim().toLowerCase();
  const turboBase = turboName ? path.basename(turboName) : '';
  return list.filter((l) => {
    if (!l.enabled) return false;
    if (scope === 'card' && l.applyTo === 'scenes_only') return false;
    if (isQwenOmni && cfg?.useTurboLora && turboBase) {
      const lLow = l.name.toLowerCase();
      if (lLow === turboName || path.basename(lLow) === turboBase) return false;
    }
    return true;
  });
}

function collectLoraTriggerString(cfg, scope = 'scene') {
  const enabled = getEnabledCustomLoras(cfg, scope);
  if (!enabled.length) return '';
  return dedupeNegativeTags(...enabled.map((l) => l.triggerWords || ''));
}

function resolveExactLoraFilename(loraName, availableLoras = []) {
  const clean = String(loraName || '').trim();
  if (!clean) return '';
  const list = Array.isArray(availableLoras) ? availableLoras : [];
  if (!list.length) return clean;
  const exact = list.find((x) => x === clean);
  if (exact) return exact;
  const low = clean.toLowerCase();
  const ci = list.find((x) => String(x).toLowerCase() === low);
  if (ci) return ci;
  const base = path.basename(low);
  const byBase = list.find((x) => path.basename(String(x).toLowerCase()) === base);
  return byBase || clean;
}

let jobStatus = {
  phase: 'idle',
  stepLabel: '',
  currentStep: 0,
  totalSteps: 0,
  updatedAt: new Date().toISOString(),
};

function updateJobStatus(phase, stepLabel = '', currentStep = 0, totalSteps = 0) {
  jobStatus = {
    phase,
    stepLabel,
    currentStep,
    totalSteps,
    updatedAt: new Date().toISOString(),
  };
}

let gpuLock = Promise.resolve();
function withGpuMutex(fn) {
  const prev = gpuLock;
  let release;
  gpuLock = new Promise((resolve) => {
    release = resolve;
  });
  return prev.then(fn).finally(() => release());
}

function ensureStorage() {
  if (!fs.existsSync(DATA_DIR)) fs.mkdirSync(DATA_DIR, { recursive: true });
  if (!fs.existsSync(REFS_DIR)) fs.mkdirSync(REFS_DIR, { recursive: true });
  if (!fs.existsSync(DEBUG_DIR)) fs.mkdirSync(DEBUG_DIR, { recursive: true });
  if (!fs.existsSync(DB_PATH)) {
    fs.writeFileSync(
      DB_PATH,
      JSON.stringify({ config: DEFAULT_CONFIG, chats: {} }, null, 2),
      'utf8'
    );
  }
}

function readDebugTraces() {
  ensureStorage();
  try {
    if (!fs.existsSync(DEBUG_TRACES_PATH)) return [];
    const parsed = JSON.parse(fs.readFileSync(DEBUG_TRACES_PATH, 'utf8'));
    return Array.isArray(parsed?.traces) ? parsed.traces : [];
  } catch {
    return [];
  }
}

function writeDebugTracesAtomic(traces) {
  ensureStorage();
  const trimmed = (Array.isArray(traces) ? traces : []).slice(0, MAX_DEBUG_TRACES);
  const keepFiles = new Set(
    trimmed.map((t) => (t?.previewImageFile ? path.basename(String(t.previewImageFile)) : '')).filter(Boolean)
  );
  const payload = JSON.stringify({ updatedAt: new Date().toISOString(), maxTraces: MAX_DEBUG_TRACES, traces: trimmed }, null, 2);
  const tmpPath = `${DEBUG_TRACES_PATH}.${process.pid}.${Date.now()}.tmp`;
  fs.writeFileSync(tmpPath, payload, 'utf8');
  fs.renameSync(tmpPath, DEBUG_TRACES_PATH);
  try {
    if (fs.existsSync(DEBUG_DIR)) {
      for (const f of fs.readdirSync(DEBUG_DIR)) {
        if (f.endsWith('.png') && !keepFiles.has(f)) {
          try { fs.unlinkSync(path.join(DEBUG_DIR, f)); } catch {}
        }
      }
    }
  } catch {}
  return trimmed;
}

function extractWorkflowDebugParams(graph, compiled, cfg, seed) {
  const samplerInputs = graph?.['6']?.inputs || {};
  const qwenInputs = graph?.['4']?.inputs || {};
  const negClipInputs = graph?.['9']?.inputs || {};
  const node1Inputs = graph?.['1']?.inputs || {};
  const clipInputs = graph?.['2']?.inputs || {};
  const vaeInputs = graph?.['3']?.inputs || {};
  const loraInputs = graph?.['10']?.inputs || null;
  const auraInputs = graph?.['11']?.inputs || null;
  const refAdapterInputs = graph?.['12']?.class_type === 'AnimaRefAdapter' ? graph['12'].inputs : null;
  const ipLoaderInputs = graph?.['13']?.class_type === 'IPAdapterModelLoader' ? graph['13'].inputs : null;
  const clipVisionInputs = graph?.['14']?.class_type === 'CLIPVisionLoader' ? graph['14'].inputs : null;
  const ipAdapterNodes = Object.values(graph || {}).filter((n) => n?.class_type === 'IPAdapterAdvanced');
  const isWaiGraph = graph?.['1']?.class_type === 'CheckpointLoaderSimple';
  const isQwenNode = graph?.['4']?.class_type === 'TextEncodeQwenImage21' || graph?.['4']?.class_type === 'TextEncodeQwenImageEditPlus';

  let actualPositiveSent = '';
  let hasCondConcat = false;
  let hasRegionalMaskCond = false;
  if (isQwenNode) {
    actualPositiveSent = String(qwenInputs.prompt ?? compiled?.prompt ?? '');
  } else if (isWaiGraph) {
    const chunkTexts = [String(qwenInputs.text ?? '')].filter(Boolean);
    for (let idNum = 60; idNum < 100; idNum++) {
      const node = graph?.[String(idNum)];
      if (node?.class_type === 'CLIPTextEncode' && typeof node?.inputs?.text === 'string' && node.inputs.text.trim()) {
        chunkTexts.push(node.inputs.text.trim());
      }
      if (node?.class_type === 'ConditioningConcat') {
        hasCondConcat = true;
      }
    }
    const regionalTexts = [];
    for (let idNum = 120; idNum < 220; idNum++) {
      const node = graph?.[String(idNum)];
      if (node?.class_type === 'CLIPTextEncode' && typeof node?.inputs?.text === 'string' && node.inputs.text.trim()) {
        regionalTexts.push(node.inputs.text.trim());
      }
      if (node?.class_type === 'ConditioningSetMask') {
        hasRegionalMaskCond = true;
      }
    }
    const baseText = chunkTexts.length > 0 ? chunkTexts.join(' BREAK ') : String(compiled?.prompt ?? '');
    actualPositiveSent = regionalTexts.length > 0
      ? `${baseText} [REGIONAL_MASK_CONDS: ${regionalTexts.join(' || ')}]`
      : baseText;
  } else {
    actualPositiveSent = String(qwenInputs.text ?? compiled?.prompt ?? '');
  }

  let actualNegativeSent = '';
  if (graph?.['4']?.class_type === 'TextEncodeQwenImage21' && Object.prototype.hasOwnProperty.call(qwenInputs, 'negative_prompt')) {
    actualNegativeSent = String(qwenInputs.negative_prompt ?? '');
  } else if (Object.prototype.hasOwnProperty.call(negClipInputs, 'text')) {
    actualNegativeSent = String(negClipInputs.text ?? '');
  } else {
    actualNegativeSent = String(compiled?.negativePrompt ?? '');
  }

  const customLoraNodes = Object.entries(graph || {})
    .filter(([id, node]) => {
      const numId = Number(id);
      return Number.isFinite(numId) && numId >= 100 && (node?.class_type === 'LoraLoader' || node?.class_type === 'LoraLoaderModelOnly');
    })
    .sort((a, b) => Number(a[0]) - Number(b[0]))
    .map(([, node]) => ({
      name: String(node.inputs?.lora_name || ''),
      strengthModel: Number(node.inputs?.strength_model ?? 0.8),
      strengthClip: node.class_type === 'LoraLoader' ? Number(node.inputs?.strength_clip ?? 0.8) : null,
      nodeType: node.class_type,
    }));

  const hasHeadCrop = Object.values(graph || {}).some((n) => n?.class_type === 'ImageCrop');
  const hasImageBatch = Object.values(graph || {}).some((n) => n?.class_type === 'ImageBatch');
  const maskedIpCount = ipAdapterNodes.filter((n) => Boolean(n?.inputs?.attn_mask)).length;

  return {
    engineMode: normalizeEngineMode(cfg?.engineMode),
    encoderNode: isWaiGraph
      ? (hasRegionalMaskCond
          ? 'CLIPTextEncode + ConditioningSetMask (SDXL Regional)'
          : hasCondConcat
            ? 'CLIPTextEncode + ConditioningConcat (SDXL)'
            : 'CLIPTextEncode (SDXL)')
      : (graph?.['4']?.class_type || ''),
    unetName: isWaiGraph
      ? String(node1Inputs.ckpt_name || cfg?.checkpointName || '')
      : String(node1Inputs.unet_name || cfg?.unetName || ''),
    clipName: isWaiGraph
      ? `CLIPSkip ${clipInputs.stop_at_clip_layer ?? cfg?.clipSkip ?? -2}${clipVisionInputs?.clip_name ? ` + ${clipVisionInputs.clip_name}` : ''}`
      : String(clipInputs.clip_name || cfg?.clipName || ''),
    vaeName: isWaiGraph
      ? String(vaeInputs.vae_name || cfg?.sdxlVaeName || 'Checkpoint Built-in VAE')
      : String(vaeInputs.vae_name || cfg?.vaeName || ''),
    ipAdapterName: ipLoaderInputs ? String(ipLoaderInputs.ipadapter_file || cfg?.ipAdapterName || '') : '',
    ipAdapterCount: ipAdapterNodes.length,
    ipAdapterMaskedCount: maskedIpCount,
    ipAdapterMaskCount: maskedIpCount,
    regionBoxes: Array.isArray(compiled?.regionBoxes) ? compiled.regionBoxes : [],
    ipAdapterWeight: ipAdapterNodes.length > 0 ? Number(ipAdapterNodes[0]?.inputs?.weight ?? 0) : null,
    ipAdapterWeightType: ipAdapterNodes.length > 0 ? String(ipAdapterNodes[0]?.inputs?.weight_type || '') : '',
    ipAdapterCombineEmbeds: ipAdapterNodes.length > 0 ? String(ipAdapterNodes[0]?.inputs?.combine_embeds || '') : '',
    ipAdapterEmbedsScaling: ipAdapterNodes.length > 0 ? String(ipAdapterNodes[0]?.inputs?.embeds_scaling || '') : '',
    ipAdapterHasHeadCrop: hasHeadCrop,
    ipAdapterHasDualBatch: hasImageBatch,
    denoise: Number(samplerInputs.denoise ?? 1),
    useTurboLora: Boolean(loraInputs?.lora_name),
    turboLoraName: String(loraInputs?.lora_name || ''),
    activeLoras: customLoraNodes,
    seed: Number(samplerInputs.seed ?? seed ?? 0),
    steps: Number(samplerInputs.steps ?? compiled?.steps ?? cfg?.steps ?? 0),
    cfg: Number(samplerInputs.cfg ?? compiled?.cfg ?? cfg?.cfg ?? 0),
    auraFlowShift: auraInputs && Number.isFinite(Number(auraInputs.shift)) ? Number(auraInputs.shift) : null,
    samplerName: String(samplerInputs.sampler_name || cfg?.samplerName || ''),
    scheduler: String(samplerInputs.scheduler || cfg?.scheduler || ''),
    refResolution: Number.isFinite(Number(qwenInputs.resolution)) ? Number(qwenInputs.resolution) : null,
    refGuidance: refAdapterInputs ? Number(refAdapterInputs.ref_guidance) : (Number.isFinite(compiled?.refGuidance) ? Number(compiled.refGuidance) : null),
    refStrength: refAdapterInputs
      ? Number(refAdapterInputs.strength)
      : ipAdapterNodes.length > 0
        ? Number(ipAdapterNodes[0]?.inputs?.weight ?? compiled?.refStrength ?? 0)
        : (Number.isFinite(compiled?.refStrength) ? Number(compiled.refStrength) : null),
    isDirectEdit: Boolean(compiled?.isDirectEdit),
    isQcDirectEdit: Boolean(compiled?.isQcDirectEdit),
    actualPositiveSent,
    actualNegativeSent,
  };
}

function recordDebugGenerationTrace(entry, pngBuffer = null) {
  try {
    ensureStorage();
    const id = entry.id || `dbg_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
    let previewImageFile = entry.previewImageFile || '';
    if (pngBuffer && Buffer.isBuffer(pngBuffer) && pngBuffer.length > 0) {
      previewImageFile = `${id}.png`;
      fs.writeFileSync(path.join(DEBUG_DIR, previewImageFile), pngBuffer);
    }
    const finalPos = String(entry.finalPositivePrompt || '');
    const finalNeg = String(entry.finalNegativePrompt || '');
    const record = {
      id,
      traceGroupId: entry.traceGroupId || id,
      createdAt: entry.createdAt || new Date().toISOString(),
      durationMs: Number(entry.durationMs || 0),
      chatId: String(entry.chatId || 'default'),
      turnNumber: Number(entry.turnNumber || 0),
      panelIndex: Number(entry.panelIndex || 0),
      attempt: Number(entry.attempt || 1),
      totalAttempts: Number(entry.totalAttempts || 1),
      kind: String(entry.kind || 'scene'),
      characterName: String(entry.characterName || ''),
      outfitLabel: String(entry.outfitLabel || ''),
      selectedAsFinal: Boolean(entry.selectedAsFinal),
      comfyFilename: String(entry.comfyFilename || ''),
      comfySubfolder: String(entry.comfySubfolder || ''),
      comfyPromptId: String(entry.comfyPromptId || ''),
      savedAssetFilename: String(entry.savedAssetFilename || ''),
      previewImageFile,
      width: Number(entry.width || 0),
      height: Number(entry.height || 0),
      shotType: String(entry.shotType || ''),
      cameraAngle: String(entry.cameraAngle || ''),
      interactionMode: String(entry.interactionMode || ''),
      safetyTag: String(entry.safetyTag || ''),
      workflow: entry.workflow || {},
      referenceSlots: Array.isArray(entry.referenceSlots) ? entry.referenceSlots : [],
      finalPositivePrompt: finalPos,
      finalNegativePrompt: finalNeg,
      compiledNegativePrompt: String(entry.compiledNegativePrompt ?? finalNeg),
      positiveCharCount: finalPos.length,
      approxPositiveTokens: Math.ceil(finalPos.length / 4),
      negativeTagCount: finalNeg.trim() ? finalNeg.split(',').map((s) => s.trim()).filter(Boolean).length : 0,
      promptBreakdown: entry.promptBreakdown || null,
      qc: entry.qc || null,
      qcEditMeta: entry.qcEditMeta || null,
      storyContext: entry.storyContext || null,
    };
    const existing = readDebugTraces();
    writeDebugTracesAtomic([record, ...existing]);
    return record;
  } catch (err) {
    console.warn('[Webtoon Sidecar] Debug trace yazılamadı:', err?.message || err);
    return null;
  }
}

function updateDebugTraceById(traceId, patch) {
  if (!traceId || !patch) return;
  try {
    const traces = readDebugTraces();
    const idx = traces.findIndex((t) => t?.id === traceId);
    if (idx < 0) return;
    traces[idx] = { ...traces[idx], ...patch };
    writeDebugTracesAtomic(traces);
  } catch {}
}

function clearDebugTraces() {
  ensureStorage();
  try {
    if (fs.existsSync(DEBUG_DIR)) {
      for (const f of fs.readdirSync(DEBUG_DIR)) {
        if (f.endsWith('.png')) {
          try { fs.unlinkSync(path.join(DEBUG_DIR, f)); } catch {}
        }
      }
    }
  } catch {}
  writeDebugTracesAtomic([]);
}

function isLegacyStylePrefix(rawStyle) {
  const s = String(rawStyle || '').trim();
  return (
    !s ||
    /^masterpiece,\s*best quality,\s*newest(?:,\s*safe)?$/i.test(s) ||
    /score_9,\s*webtoon style,\s*manhwa aesthetic/i.test(s) ||
    /soft cel shading/i.test(s) ||
    /shallow depth of field,\s*soft bokeh background,\s*rich atmospheric lighting$/i.test(s)
  );
}

function parseNumericConfig(rawVal, fallback, min, max) {
  if (rawVal === undefined || rawVal === null || rawVal === '') return fallback;
  const normalized = typeof rawVal === 'string' ? rawVal.trim().replace(',', '.') : rawVal;
  const parsed = Number(normalized);
  if (!Number.isFinite(parsed)) return fallback;
  return Math.max(min, Math.min(max, parsed));
}

function writeDbAtomic(db) {
  ensureStorage();
  const payload = JSON.stringify(db, null, 2);
  const tmpPath = `${DB_PATH}.${process.pid}.${Date.now()}.tmp`;
  try {
    fs.writeFileSync(tmpPath, payload, 'utf8');
    fs.renameSync(tmpPath, DB_PATH);
  } catch {
    try {
      if (fs.existsSync(tmpPath)) fs.unlinkSync(tmpPath);
    } catch {}
    fs.writeFileSync(DB_PATH, payload, 'utf8');
  }
}

function readDb() {
  ensureStorage();
  try {
    const raw = JSON.parse(fs.readFileSync(DB_PATH, 'utf8'));
    const rawCfg = raw.config && typeof raw.config === 'object' ? raw.config : {};
    const isPreV6AnimaDb = !rawCfg.engineMode && /anima/i.test(String(rawCfg.unetName || ''));
    const mergedConfig = isPreV6AnimaDb
      ? {
          ...DEFAULT_CONFIG,
          lmStudioUrl: rawCfg.lmStudioUrl || DEFAULT_CONFIG.lmStudioUrl,
          lmModel: rawCfg.lmModel || DEFAULT_CONFIG.lmModel,
          comfyUrl: rawCfg.comfyUrl || DEFAULT_CONFIG.comfyUrl,
          safetyMode: rawCfg.safetyMode || DEFAULT_CONFIG.safetyMode,
          aspectMode: rawCfg.aspectMode || DEFAULT_CONFIG.aspectMode,
          refAdapterLora: rawCfg.refAdapterLora || DEFAULT_CONFIG.refAdapterLora,
        }
      : { ...DEFAULT_CONFIG, ...rawCfg };

    if (!rawCfg.engineMode) {
      mergedConfig.engineMode = isPreV6AnimaDb ? 'anima' : DEFAULT_CONFIG.engineMode;
    } else {
      mergedConfig.engineMode = normalizeEngineMode(mergedConfig.engineMode);
    }

    let needsPersist = false;
    // One-time v6.2.3 migration for legacy style/negative defaults (never overwrite user-saved settings!)
    if (!mergedConfig.styleNegativeMigratedV623 && !mergedConfig.userCustomizedConfig) {
      if (isLegacyStylePrefix(mergedConfig.stylePrefix)) {
        mergedConfig.stylePrefix = DEFAULT_STYLE_PREFIX;
      }
      if (!String(mergedConfig.negativePrompt || '').trim() || /photorealistic, photo, photograph, 3d render/i.test(String(mergedConfig.negativePrompt || ''))) {
        mergedConfig.negativePrompt = DEFAULT_NEGATIVE_PROMPT;
      }
      mergedConfig.styleNegativeMigratedV623 = true;
      needsPersist = true;
    } else if (typeof mergedConfig.stylePrefix !== 'string') {
      mergedConfig.stylePrefix = DEFAULT_WAI_STYLE_PREFIX;
    }
    if (typeof mergedConfig.negativePrompt !== 'string') {
      mergedConfig.negativePrompt = DEFAULT_WAI_NEGATIVE_PROMPT;
    }
    // One-time v6.10.0 migration: trim legacy bloated default negative prompt & deduplicate tags (preserves custom user tags)
    if (!mergedConfig.negDedupedV610) {
      const curNeg = String(mergedConfig.negativePrompt || '').trim();
      const isLegacyBloatedDefault = /conjoined twins,\s*siamese twins,\s*multiple poses of same character/i.test(curNeg);
      if (!curNeg || (isLegacyBloatedDefault && !mergedConfig.userCustomizedConfig)) {
        mergedConfig.negativePrompt = DEFAULT_NEGATIVE_PROMPT;
      } else {
        mergedConfig.negativePrompt = dedupeNegativeTags(curNeg);
      }
      mergedConfig.negDedupedV610 = true;
      needsPersist = true;
    }
    if (!Number.isFinite(Number(mergedConfig.refSheetSteps))) {
      mergedConfig.refSheetSteps = DEFAULT_CONFIG.refSheetSteps;
    }
    if (!Number.isFinite(Number(mergedConfig.auraFlowShift))) {
      mergedConfig.auraFlowShift = DEFAULT_CONFIG.auraFlowShift;
    }
    // One-time v6.1.0 migration: loosen legacy overly-rigid refStrength/refGuidance defaults for dynamic poses
    if (!mergedConfig.poseFreedomMigratedV610 && !mergedConfig.userCustomizedConfig) {
      if (mergedConfig.refGuidanceIntact >= 3.4) mergedConfig.refGuidanceIntact = DEFAULT_CONFIG.refGuidanceIntact;
      if (mergedConfig.refStrengthIntact >= 0.78) mergedConfig.refStrengthIntact = DEFAULT_CONFIG.refStrengthIntact;
      if (mergedConfig.refGuidanceModified >= 2.5) mergedConfig.refGuidanceModified = DEFAULT_CONFIG.refGuidanceModified;
      if (mergedConfig.refStrengthModified >= 0.68) mergedConfig.refStrengthModified = DEFAULT_CONFIG.refStrengthModified;
      mergedConfig.poseFreedomMigratedV610 = true;
      needsPersist = true;
    }
    // One-time v6.2.0 migration: enable Standard 35-step / CFG 5.0 mode by default so negative prompts work at full strength
    if (!mergedConfig.standardModeMigratedV620 && !mergedConfig.userCustomizedConfig) {
      if (
        mergedConfig.engineMode === 'qwen21_omni' &&
        mergedConfig.useTurboLora === true &&
        Number(mergedConfig.steps) <= 12 &&
        Number(mergedConfig.cfg) <= 1.5
      ) {
        mergedConfig.useTurboLora = false;
        mergedConfig.steps = 30;
        mergedConfig.refSheetSteps = 24;
        mergedConfig.cfg = 3.6;
      }
      mergedConfig.standardModeMigratedV620 = true;
      needsPersist = true;
    }
    // One-time v6.5.0 migration: tune standard steps 35 -> 28, refSheetSteps 30 -> 24, and cfg 5.0 -> 4.5 for faster generation & lower cross-attention cloning
    if (!mergedConfig.multiRefSpeedMigratedV650) {
      if (mergedConfig.engineMode === 'qwen21_omni' && !mergedConfig.useTurboLora) {
        if (Number(mergedConfig.steps) === 35) mergedConfig.steps = 28;
        if (Number(mergedConfig.refSheetSteps) === 30) mergedConfig.refSheetSteps = 24;
        if (Number(mergedConfig.cfg) === 5.0) mergedConfig.cfg = 4.5;
      }
      mergedConfig.multiRefSpeedMigratedV650 = true;
      needsPersist = true;
    }
    // One-time v6.7.0 anti-clone & multi-character cross-attention tuning migration
    if (!mergedConfig.antiCloneMigratedV670) {
      if (mergedConfig.engineMode === 'qwen21_omni' && !mergedConfig.useTurboLora) {
        if (Number(mergedConfig.cfg) >= 4.2) mergedConfig.cfg = 3.6;
        if (Number(mergedConfig.steps) === 28) mergedConfig.steps = 30;
      }
      if (Number(mergedConfig.refGuidanceIntact) <= 2.7) mergedConfig.refGuidanceIntact = 3.5;
      if (Number(mergedConfig.refStrengthIntact) <= 0.69) mergedConfig.refStrengthIntact = 0.72;
      if (Number(mergedConfig.refEnd) <= 0.52) mergedConfig.refEnd = 0.60;
      mergedConfig.antiCloneMigratedV670 = true;
      needsPersist = true;
    }
    // One-time v6.15.0 migration: upgrade primary engine to WAI-Illustrious-SDXL v17 while preserving Qwen-Image-2.1 profile for 1-click return
    if (!mergedConfig.engineMigratedWaiV6150) {
      const prevMode = normalizeEngineMode(mergedConfig.engineMode);
      const prevEngineProfiles = (mergedConfig.engineProfiles && typeof mergedConfig.engineProfiles === 'object') ? { ...mergedConfig.engineProfiles } : {};
      if (prevMode === 'qwen21_omni' || prevMode === 'anima') {
        prevEngineProfiles[prevMode] = {
          steps: Number(mergedConfig.steps) || 30,
          refSheetSteps: Number(mergedConfig.refSheetSteps) || 26,
          cfg: Number(mergedConfig.cfg) || 3.6,
          useTurboLora: Boolean(mergedConfig.useTurboLora),
          samplerName: mergedConfig.samplerName || 'euler',
          scheduler: mergedConfig.scheduler || 'simple',
          stylePrefix: mergedConfig.stylePrefix || DEFAULT_STYLE_PREFIX,
          negativePrompt: mergedConfig.negativePrompt || DEFAULT_NEGATIVE_PROMPT,
        };
      }
      mergedConfig.engineProfiles = prevEngineProfiles;
      mergedConfig.engineMode = 'wai_illustrious_v17';
      mergedConfig.useTurboLora = false;
      mergedConfig.checkpointName = mergedConfig.checkpointName || DEFAULT_CONFIG.checkpointName;
      mergedConfig.ipAdapterName = mergedConfig.ipAdapterName || DEFAULT_CONFIG.ipAdapterName;
      mergedConfig.clipVisionName = mergedConfig.clipVisionName || DEFAULT_CONFIG.clipVisionName;
      mergedConfig.clipSkip = Number.isFinite(Number(mergedConfig.clipSkip)) ? Number(mergedConfig.clipSkip) : -2;
      mergedConfig.useIpAdapter = typeof mergedConfig.useIpAdapter === 'boolean' ? mergedConfig.useIpAdapter : true;
      mergedConfig.steps = DEFAULT_CONFIG.steps;
      mergedConfig.refSheetSteps = DEFAULT_CONFIG.refSheetSteps;
      mergedConfig.cfg = DEFAULT_CONFIG.cfg;
      mergedConfig.samplerName = DEFAULT_CONFIG.samplerName;
      mergedConfig.scheduler = DEFAULT_CONFIG.scheduler;
      if (!/masterpiece/i.test(String(mergedConfig.stylePrefix || ''))) {
        mergedConfig.stylePrefix = DEFAULT_WAI_STYLE_PREFIX;
      }
      if (!mergedConfig.userCustomizedConfig || mergedConfig.negativePrompt === DEFAULT_NEGATIVE_PROMPT || !/worst quality/i.test(String(mergedConfig.negativePrompt || ''))) {
        mergedConfig.negativePrompt = DEFAULT_WAI_NEGATIVE_PROMPT;
      }
      mergedConfig.engineMigratedWaiV6150 = true;
      needsPersist = true;
    }
    // One-time v6.16.0 migration: fix old 'ease out' IP-Adapter weight type (which suppressed face/hair/outfit output blocks) to 'weak input' and tune weights for SDXL consistency
    if (!mergedConfig.ipAdapterMigratedV6160) {
      if (!mergedConfig.ipAdapterWeightType || mergedConfig.ipAdapterWeightType === 'ease out') {
        mergedConfig.ipAdapterWeightType = DEFAULT_CONFIG.ipAdapterWeightType;
      }
      if (!Number.isFinite(Number(mergedConfig.ipAdapterWeight)) || Number(mergedConfig.ipAdapterWeight) <= 0.62) {
        mergedConfig.ipAdapterWeight = DEFAULT_CONFIG.ipAdapterWeight;
      }
      if (!Number.isFinite(Number(mergedConfig.ipAdapterWeightScene)) || Number(mergedConfig.ipAdapterWeightScene) <= 0.52) {
        mergedConfig.ipAdapterWeightScene = DEFAULT_CONFIG.ipAdapterWeightScene;
      }
      if (!Number.isFinite(Number(mergedConfig.ipAdapterEndAt)) || Number(mergedConfig.ipAdapterEndAt) <= 0.80) {
        mergedConfig.ipAdapterEndAt = DEFAULT_CONFIG.ipAdapterEndAt;
      }
      mergedConfig.ipAdapterMigratedV6160 = true;
      needsPersist = true;
    }
    if (!Number.isFinite(Number(mergedConfig.clipSkip))) mergedConfig.clipSkip = -2;
    if (typeof mergedConfig.useIpAdapter !== 'boolean') mergedConfig.useIpAdapter = true;
    if (!Number.isFinite(Number(mergedConfig.ipAdapterWeight))) mergedConfig.ipAdapterWeight = DEFAULT_CONFIG.ipAdapterWeight;
    if (!Number.isFinite(Number(mergedConfig.ipAdapterWeightScene))) mergedConfig.ipAdapterWeightScene = DEFAULT_CONFIG.ipAdapterWeightScene;
    if (!mergedConfig.ipAdapterWeightType) mergedConfig.ipAdapterWeightType = DEFAULT_CONFIG.ipAdapterWeightType;
    if (!Number.isFinite(Number(mergedConfig.ipAdapterEndAt))) mergedConfig.ipAdapterEndAt = DEFAULT_CONFIG.ipAdapterEndAt;
    mergedConfig.activeLoras = normalizeActiveLoras(mergedConfig.activeLoras);
    if (mergedConfig.engineProfiles && typeof mergedConfig.engineProfiles === 'object') {
      for (const [epKey, epVal] of Object.entries(mergedConfig.engineProfiles)) {
        if (epVal && typeof epVal === 'object') {
          mergedConfig.engineProfiles[epKey] = {
            ...epVal,
            activeLoras: normalizeActiveLoras(epVal.activeLoras),
          };
        }
      }
    }

    const dbObj = {
      config: mergedConfig,
      chats: raw.chats && typeof raw.chats === 'object' ? raw.chats : {},
    };
    if (needsPersist) {
      try {
        writeDbAtomic(dbObj);
      } catch {
        // Ignore read-only persistence error
      }
    }
    return dbObj;
  } catch {
    return { config: { ...DEFAULT_CONFIG }, chats: {} };
  }
}

function saveConfigUpdate(updater) {
  const latest = readDb();
  latest.config = updater(latest.config);
  writeDbAtomic(latest);
  return latest.config;
}

function saveChatState(chatId, nextSnap) {
  const latest = readDb();
  latest.chats[chatId] = nextSnap;
  writeDbAtomic(latest);
  return latest;
}

function deleteChatState(chatId) {
  const latest = readDb();
  delete latest.chats[chatId];
  writeDbAtomic(latest);
  return latest;
}

function sanitizeDemiHumanFurryMisnomers(rawText) {
  return String(rawText || '')
    .replace(/\b(?:furry|fuzzy)\s+(?=(?:cat|feline|fox|kitsune|wolf|lupine|dog|puppy|canine|bunny|rabbit|animal)\s+(?:ears?|tails?)\b)/gi, '')
    .replace(/\b(cat|feline|fox|kitsune|wolf|lupine|dog|puppy|canine|bunny|rabbit|animal)\s+ears?\s+on\s+top\s+of\s+(?:the\s+|her\s+|his\s+)?head\b/gi, '$1 ears')
    .replace(/\bon\s+top\s+of\s+(?:the\s+|her\s+|his\s+)?head\b/gi, '')
    .replace(/\s+/g, ' ')
    .replace(/,\s*,+/g, ',')
    .trim();
}

function normalizeAnimaFragment(raw) {
  return sanitizeDemiHumanFurryMisnomers(
    String(raw || '')
      .replace(/\(([^():]+):[0-9.]+\)/g, '$1')
      .replace(/_/g, ' ')
      .replace(/\s+/g, ' ')
      .trim()
  );
}

function slugifyId(raw, fallback = 'outfit') {
  const cleaned = String(raw || '')
    .toLowerCase()
    .replace(/ğ/g, 'g')
    .replace(/ü/g, 'u')
    .replace(/ş/g, 's')
    .replace(/ı/g, 'i')
    .replace(/ö/g, 'o')
    .replace(/ç/g, 'c')
    .replace(/[^a-z0-9]+/g, '_')
    .replace(/^_+|_+$/g, '');
  return cleaned.slice(0, 40) || fallback;
}

const TRANSIENT_MARK_PATTERN =
  /\b(blush|blushing|flushed|flush|sweat|sweaty|sweating|perspir\w*|wet|damp|soaked|tears|tearful|crying|saliva|drool|aroused|panting|trembling|shiver\w*|messy hair|disheveled|smudge\w*|warm skin|goosebumps|glow\w*|spark\w*|magic\w*|residue|breath\w*|chest|eye\w*|fear\w*|terrif\w*|shock\w*|exhaust\w*|tired|pale|dust\w*|mud\w*|dirt\w*|blood spatter|stain\w*)\b/i;

const PERMANENT_ANATOMICAL_MARK_PATTERN =
  /\b(scar|scars|tattoo|tattoos|brand|branded|burn scar|amputat\w*|missing (?:arm|leg|eye|hand|finger)|prosthetic|birthmark|piercing|stitched wound|deep gash)\b/i;

const TRANSIENT_CONDITION_NOISE = new Set([
  'wrinkled', 'slightly wrinkled', 'creased', 'neat', 'tidy', 'clean', 'fresh', 'warm', 'normal', 'intact',
  'sweaty', 'sweat-soaked', 'sweat-soaked skin', 'disheveled', 'disheveled hair', 'messy hair', 'damp', 'dusty', 'slightly dirty',
]);

const VALID_STRUCTURAL_GARMENT_CONDITION_RE =
  /\b(torn|ripped|shredded|tattered|unbuttoned|unzipped|unfastened|pulled down|open chest|exposed|half-off|displaced|burned|scorched|blood-stained|bloodied|drenched|soaked through)\b/i;

const INVALID_GARMENT_CONDITION_BODY_NOISE_RE =
  /\b(skin|hair|eyes|face|breath|sweat|perspir\w*|trembl\w*|glow\w*|spark\w*|magic\w*|wrinkl\w*|creas\w*|neat|clean|intact|normal|fear|shock)\b/i;

function isValidStructuralGarmentCondition(cond) {
  const c = normalizeAnimaFragment(cond).toLowerCase();
  if (!c || TRANSIENT_CONDITION_NOISE.has(c)) return false;
  if (INVALID_GARMENT_CONDITION_BODY_NOISE_RE.test(c)) return false;
  return VALID_STRUCTURAL_GARMENT_CONDITION_RE.test(c);
}

const GARMENT_FILLER_WORDS = new Set([
  'a', 'an', 'the', 'fitted', 'loose', 'tailored', 'sleek', 'simple', 'stylish', 'ornate',
  'elegant', 'casual', 'formal', 'light', 'heavy', 'soft', 'fine', 'detailed', 'slightly',
  'very', 'deep', 'short', 'long', 'pieces', 'fabric', 'cloth', 'wearing',
]);

function isTransientBodyMark(mark) {
  const clean = normalizeAnimaFragment(mark);
  if (!clean) return true;
  if (TRANSIENT_MARK_PATTERN.test(clean)) return true;
  return !PERMANENT_ANATOMICAL_MARK_PATTERN.test(clean);
}

function garmentCoreTokens(phrase) {
  return normalizeAnimaFragment(phrase)
    .toLowerCase()
    .split(/[^a-z0-9]+/)
    .filter((w) => w.length >= 2 && !GARMENT_FILLER_WORDS.has(w));
}

function areGarmentPhrasesEquivalent(a, b) {
  const na = normalizeAnimaFragment(a).toLowerCase();
  const nb = normalizeAnimaFragment(b).toLowerCase();
  if (!na || !nb) return false;
  if (na === nb) return true;
  const ta = new Set(garmentCoreTokens(na));
  const tb = new Set(garmentCoreTokens(nb));
  if (!ta.size || !tb.size) return false;
  let inter = 0;
  for (const w of ta) if (tb.has(w)) inter++;
  const union = new Set([...ta, ...tb]).size;
  return inter / union >= 0.55 || (inter >= 2 && (inter === ta.size || inter === tb.size)) || (inter >= 1 && Math.min(ta.size, tb.size) <= 2);
}

function findCanonicalCharacterKey(characters, rawName) {
  if (!characters || !rawName) return null;
  const safe = String(rawName).trim().replace(/\s+/g, '_');
  if (characters[safe]) return safe;
  const cleanTarget = normalizeAnimaFragment(safe).toLowerCase();
  const keys = Object.keys(characters);
  const exactCi = keys.find((k) => normalizeAnimaFragment(k).toLowerCase() === cleanTarget);
  if (exactCi) return exactCi;
  const firstWord = cleanTarget.split(' ')[0];
  if (firstWord && firstWord.length >= 3) {
    const partial = keys.filter((k) => {
      const kw = normalizeAnimaFragment(k).toLowerCase().split(' ')[0];
      return kw === firstWord;
    });
    if (partial.length === 1) return partial[0];
  }
  return null;
}

function computeOutfitSignature(outfit) {
  const p = [...(outfit.pieces || [])].map((s) => normalizeAnimaFragment(s).toLowerCase()).filter(Boolean).sort().join('|');
  const c = [...(outfit.condition_tags || [])]
    .map((s) => normalizeAnimaFragment(s).toLowerCase())
    .filter((s) => isValidStructuralGarmentCondition(s))
    .sort()
    .join('|');
  return `${p}::${c}`;
}

function createEmptyBodySheet(bodyTags = '') {
  return {
    image_file: null,
    body_tags: normalizeAnimaFragment(bodyTags),
    permanent_marks: [],
    transient_marks: [],
    last_rendered_marks: [],
    version: 0,
    needs_regen: true,
  };
}

function createEmptyRegistry() {
  return {
    world: { genre: '', tone: '', lore: '', locations: [], mystery: '' },
    lore_initialized: false,
    style_prefix: DEFAULT_STYLE_PREFIX,
    negative_prompt: DEFAULT_NEGATIVE_PROMPT,
    loc: '',
    pose: '',
    scenes: [],
    characters: {},
    episode_facts: [],
    turn_count: 0,
    visual_seed: null,
    last_camera_angle: '',
  };
}

function inferGenderTag(baseTags, explicitGender = '') {
  const explicit = normalizeAnimaFragment(explicitGender).toLowerCase();
  if (/^\d+\s*(girl|boy|woman|man|female|male|other)$/i.test(explicit)) {
    return explicit.replace(/\s+/g, '');
  }
  const text = String(baseTags || '').toLowerCase();
  if (/\b(woman|girl|female|lady|maiden|queen|princess|witch|goddess|femme|feminine|busty|curvy|mother|sister|daughter)\b/.test(text)) {
    return '1girl';
  }
  if (/\b(man|boy|male|guy|gentleman|king|prince|masculine|bearded|broad-shouldered|father|brother|son)\b/.test(text)) {
    return '1boy';
  }
  return '1other';
}

function inferNoun(genderTag, baseTags) {
  const g = (genderTag || inferGenderTag(baseTags)).toLowerCase();
  if (g.includes('girl') || g.includes('woman') || g.includes('female')) return 'woman';
  if (g.includes('boy') || g.includes('man') || g.includes('male')) return 'man';
  return 'figure';
}

function normalizeCharacterRecord(raw, nameFallback = 'Character') {
  const safeName = String(raw.name || nameFallback).trim().replace(/\s+/g, '_');
  const baseTags = normalizeAnimaFragment(raw.base_tags || '');
  const wear = Array.isArray(raw.wear) ? raw.wear.map(normalizeAnimaFragment).filter(Boolean) : [];
  const accessories = Array.isArray(raw.accessories) ? raw.accessories.map(normalizeAnimaFragment).filter(Boolean) : [];
  const marks = Array.isArray(raw.marks) ? raw.marks.map(normalizeAnimaFragment).filter(Boolean) : [];
  const props = Array.isArray(raw.props) ? raw.props.map(normalizeAnimaFragment).filter(Boolean) : [];

  const bodySheet = raw.body_sheet && typeof raw.body_sheet === 'object'
    ? {
        image_file: raw.body_sheet.image_file || null,
        body_tags: normalizeAnimaFragment(raw.body_sheet.body_tags || baseTags),
        permanent_marks: Array.isArray(raw.body_sheet.permanent_marks)
          ? raw.body_sheet.permanent_marks.map(normalizeAnimaFragment).filter((m) => m && !isTransientBodyMark(m))
          : marks.filter((m) => !isTransientBodyMark(m)),
        transient_marks: Array.isArray(raw.body_sheet.transient_marks)
          ? raw.body_sheet.transient_marks.map(normalizeAnimaFragment).filter(Boolean)
          : marks.filter((m) => isTransientBodyMark(m)),
        last_rendered_marks: Array.isArray(raw.body_sheet.last_rendered_marks)
          ? raw.body_sheet.last_rendered_marks
          : [],
        version: Number.isFinite(raw.body_sheet.version) ? raw.body_sheet.version : 0,
        needs_regen: Boolean(raw.body_sheet.needs_regen ?? !raw.body_sheet.image_file),
        skip_prev_ref: Boolean(raw.body_sheet.skip_prev_ref),
        updated_at: raw.body_sheet.updated_at || null,
      }
    : {
        ...createEmptyBodySheet(baseTags),
        permanent_marks: marks.filter((m) => !isTransientBodyMark(m)),
        transient_marks: marks.filter((m) => isTransientBodyMark(m)),
      };

  const wardrobe = {};
  if (raw.wardrobe && typeof raw.wardrobe === 'object') {
    for (const [k, v] of Object.entries(raw.wardrobe)) {
      if (!v || typeof v !== 'object') continue;
      wardrobe[k] = {
        id: String(v.id || k),
        label: String(v.label || k),
        pieces: Array.isArray(v.pieces) ? v.pieces.map(normalizeAnimaFragment).filter(Boolean) : [],
        accessories: Array.isArray(v.accessories) ? v.accessories.map(normalizeAnimaFragment).filter(Boolean) : [],
        condition_tags: Array.isArray(v.condition_tags) ? v.condition_tags.map(normalizeAnimaFragment).filter(Boolean) : [],
        base_image_file: v.base_image_file || null,
        current_image_file: v.current_image_file || null,
        last_rendered_signature: String(v.last_rendered_signature || ''),
        version: Number.isFinite(v.version) ? v.version : 0,
        needs_regen: Boolean(v.needs_regen ?? !v.current_image_file),
        skip_prev_ref: Boolean(v.skip_prev_ref),
        created_at: v.created_at || v.updated_at || null,
        updated_at: v.updated_at || v.created_at || null,
      };
    }
  }

  let activeOutfitId = raw.active_outfit_id ?? null;
  const isNude = Boolean(raw.is_nude) || (wear.length === 1 && /^(nude|none|bare)$/i.test(wear[0]));

  if (!isNude && wear.length > 0 && Object.keys(wardrobe).length === 0) {
    const initId = 'outfit_1';
    const now = new Date().toISOString();
    wardrobe[initId] = {
      id: initId,
      label: 'Başlangıç Kıyafeti',
      pieces: [...wear],
      accessories: [...accessories],
      condition_tags: [],
      base_image_file: null,
      current_image_file: null,
      last_rendered_signature: '',
      version: 0,
      needs_regen: true,
      created_at: now,
      updated_at: now,
    };
    activeOutfitId = initId;
  }

  return {
    name: safeName,
    species: raw.species === 'other' ? 'other' : 'human',
    gender_tag: inferGenderTag(baseTags, raw.gender_tag || ''),
    personality: String(raw.personality || ''),
    secret: String(raw.secret || ''),
    base_tags: baseTags,
    wear,
    accessories,
    marks,
    props,
    form: raw.form && typeof raw.form === 'object'
      ? {
          appearing: normalizeAnimaFragment(raw.form.appearing || ''),
          true: normalizeAnimaFragment(raw.form.true || ''),
          revealed: Boolean(raw.form.revealed),
        }
      : { appearing: '', true: '', revealed: false },
    body_sheet: bodySheet,
    wardrobe,
    active_outfit_id: isNude ? null : activeOutfitId,
    is_nude: isNude,
    ref_image: bodySheet.image_file || raw.ref_image || null,
    ref_wear_snapshot: raw.ref_wear_snapshot || null,
    ref_marks_snapshot: raw.ref_marks_snapshot || null,
    needs_ref_refresh: Boolean(raw.needs_ref_refresh),
    outfit_modified: Boolean(raw.outfit_modified),
    last_loc: String(raw.last_loc || ''),
    status: raw.status === 'offscreen' ? 'offscreen' : 'present',
  };
}

function cloneRegistry(src) {
  const base = createEmptyRegistry();
  if (!src || typeof src !== 'object') return base;
  const copy = JSON.parse(JSON.stringify(src));
  const rawStyle = String(copy.style_prefix || '').trim();
  const normalizedChars = {};
  if (copy.characters && typeof copy.characters === 'object') {
    for (const [k, v] of Object.entries(copy.characters)) {
      if (v && typeof v === 'object') {
        const rec = normalizeCharacterRecord(v, k);
        normalizedChars[rec.name] = rec;
      }
    }
  }
  return {
    world: copy.world && typeof copy.world === 'object' ? { ...base.world, ...copy.world } : base.world,
    lore_initialized: Boolean(copy.lore_initialized || copy.world?.lore),
    style_prefix: isLegacyStylePrefix(rawStyle) ? DEFAULT_STYLE_PREFIX : rawStyle,
    negative_prompt: copy.negative_prompt && !/photorealistic, photo, photograph, 3d render/i.test(String(copy.negative_prompt))
      ? copy.negative_prompt
      : DEFAULT_NEGATIVE_PROMPT,
    loc: copy.loc || '',
    pose: copy.pose || '',
    scenes: Array.isArray(copy.scenes) ? copy.scenes : [],
    characters: normalizedChars,
    episode_facts: Array.isArray(copy.episode_facts) ? copy.episode_facts : [],
    turn_count: Number.isFinite(copy.turn_count) ? copy.turn_count : 0,
    visual_seed: Number.isFinite(copy.visual_seed) ? copy.visual_seed : null,
  };
}

function getMaxCharacterWardrobeTimestampMs(charObj) {
  let maxMs = 0;
  const bodyTs = Date.parse(charObj?.body_sheet?.updated_at || '');
  if (Number.isFinite(bodyTs) && bodyTs > maxMs) maxMs = bodyTs;
  for (const o of Object.values(charObj?.wardrobe || {})) {
    const uTs = Date.parse(o?.updated_at || '');
    const cTs = Date.parse(o?.created_at || '');
    if (Number.isFinite(uTs) && uTs > maxMs) maxMs = uTs;
    if (Number.isFinite(cTs) && cTs > maxMs) maxMs = cTs;
  }
  return maxMs;
}

/**
 * Prevents stale client snapshots or swipes from discarding already-generated body sheets and wardrobe images on disk,
 * AND preserves Vault (:3847) outfit edits/selections made between SillyTavern turns when no swipe-rewind occurred!
 */
function mergeRegistryWithServerAssets(clientSnap, serverSnap) {
  const target = cloneRegistry(clientSnap);
  if (!serverSnap || typeof serverSnap !== 'object') return target;
  const srv = cloneRegistry(serverSnap);
  const isSwipeRewind = Number.isFinite(target.turn_count) && Number.isFinite(srv.turn_count) && srv.turn_count > target.turn_count;

  if (!target.visual_seed && srv.visual_seed) target.visual_seed = srv.visual_seed;
  if (!target.world?.lore && srv.world?.lore) {
    target.world = { ...srv.world, ...target.world, lore: srv.world.lore };
    target.lore_initialized = true;
  }

  for (const [srvKey, srvChar] of Object.entries(srv.characters || {})) {
    const matchedKey = findCanonicalCharacterKey(target.characters, srvKey);
    if (!matchedKey) {
      if (!isSwipeRewind) {
        target.characters[srvKey] = srvChar;
      }
      continue;
    }
    const ch = target.characters[matchedKey];

    // Preserve generated body sheet image & version if client missed them (without clearing an intentional pending regen flag)
    if (srvChar.body_sheet?.image_file) {
      const diskPath = path.join(REFS_DIR, path.basename(srvChar.body_sheet.image_file));
      if (fs.existsSync(diskPath) && (!ch.body_sheet.image_file || (srvChar.body_sheet.version || 0) >= (ch.body_sheet.version || 0))) {
        ch.body_sheet.image_file = srvChar.body_sheet.image_file;
        ch.body_sheet.version = Math.max(ch.body_sheet.version || 0, srvChar.body_sheet.version || 0);
        if (!ch.body_sheet.last_rendered_marks?.length && srvChar.body_sheet.last_rendered_marks?.length) {
          ch.body_sheet.last_rendered_marks = [...srvChar.body_sheet.last_rendered_marks];
        }
        ch.body_sheet.needs_regen = Boolean(srvChar.body_sheet.needs_regen);
        ch.body_sheet.skip_prev_ref = Boolean(ch.body_sheet.skip_prev_ref || srvChar.body_sheet.skip_prev_ref);
        ch.ref_image = ch.body_sheet.image_file;
      }
    }

    const clientTs = getMaxCharacterWardrobeTimestampMs(ch);
    const serverTs = getMaxCharacterWardrobeTimestampMs(srvChar);
    const serverVaultIsNewer = !isSwipeRewind && serverTs > clientTs;

    // Preserve wardrobe outfit images (and Vault edits/additions when not rewinding) from server disk
    for (const [oId, srvOut] of Object.entries(srvChar.wardrobe || {})) {
      const targetOut = ch.wardrobe?.[oId] || Object.values(ch.wardrobe || {}).find(
        (o) => slugifyId(o.label, '') === slugifyId(srvOut.label, '')
      );
      if (targetOut) {
        const srvOutTs = Date.parse(srvOut.updated_at || '') || 0;
        const tgtOutTs = Date.parse(targetOut.updated_at || '') || 0;
        if (!isSwipeRewind && (srvOutTs > tgtOutTs || srvOut.needs_regen)) {
          targetOut.label = srvOut.label;
          targetOut.pieces = [...(srvOut.pieces || [])];
          targetOut.accessories = [...(srvOut.accessories || [])];
          targetOut.condition_tags = [...(srvOut.condition_tags || [])];
          targetOut.needs_regen = Boolean(srvOut.needs_regen);
          targetOut.skip_prev_ref = Boolean(srvOut.skip_prev_ref);
          targetOut.updated_at = srvOut.updated_at || targetOut.updated_at;
          targetOut.base_image_file = srvOut.base_image_file;
          targetOut.current_image_file = srvOut.current_image_file;
          targetOut.last_rendered_signature = srvOut.last_rendered_signature || targetOut.last_rendered_signature;
          targetOut.version = Math.max(targetOut.version || 0, srvOut.version || 0);
        } else if (srvOut.current_image_file) {
          const diskOut = path.join(REFS_DIR, path.basename(srvOut.current_image_file));
          if (fs.existsSync(diskOut) && (!targetOut.current_image_file || (srvOut.version || 0) >= (targetOut.version || 0))) {
            targetOut.base_image_file = targetOut.base_image_file || srvOut.base_image_file || srvOut.current_image_file;
            targetOut.current_image_file = srvOut.current_image_file;
            targetOut.version = Math.max(targetOut.version || 0, srvOut.version || 0);
            if (!targetOut.last_rendered_signature && srvOut.last_rendered_signature) {
              targetOut.last_rendered_signature = srvOut.last_rendered_signature;
            }
            targetOut.needs_regen = Boolean(srvOut.needs_regen);
          }
        }
      } else if (!targetOut && (srvOut.current_image_file || serverVaultIsNewer || !isSwipeRewind)) {
        // Re-attach known or newly created Vault wardrobe outfit
        ch.wardrobe[oId] = { ...srvOut };
      }
    }

    // If user edited character outfit/profile in Vault between turns, keep server's active outfit & pieces
    if (serverVaultIsNewer || (!isSwipeRewind && srvChar.active_outfit_id && !ch.wardrobe?.[ch.active_outfit_id] && ch.wardrobe?.[srvChar.active_outfit_id])) {
      ch.active_outfit_id = srvChar.active_outfit_id;
      ch.is_nude = Boolean(srvChar.is_nude);
      ch.wear = [...(srvChar.wear || [])];
      ch.outfit_modified = Boolean(srvChar.outfit_modified);
      if (srvChar.base_tags) ch.base_tags = srvChar.base_tags;
      if (srvChar.body_sheet?.body_tags) ch.body_sheet.body_tags = srvChar.body_sheet.body_tags;
    }
  }

  return target;
}

function mergeAddList(target, items) {
  const next = [...target];
  for (const raw of items || []) {
    const item = normalizeAnimaFragment(raw);
    if (!item) continue;
    if (!next.some((x) => x.toLowerCase() === item.toLowerCase() || areGarmentPhrasesEquivalent(x, item))) {
      next.push(item);
    }
  }
  return next;
}

function mergeRemoveList(target, items) {
  const genericModifiers = new Set([
    'black', 'white', 'red', 'crimson', 'scarlet', 'blue', 'navy', 'green', 'emerald',
    'purple', 'violet', 'pink', 'yellow', 'orange', 'brown', 'grey', 'gray', 'dark',
    'light', 'pale', 'gold', 'golden', 'silver', 'silk', 'satin', 'velvet', 'lace',
    'leather', 'cotton', 'wool', 'linen', 'cloth', 'fabric', 'metal', 'steel', 'iron',
    'long', 'short', 'torn', 'wet', 'soaked', 'dirty', 'bloody', 'ornate', 'embroidered',
    'fitted', 'loose', 'heavy', 'thin', 'old', 'new', 'fresh',
  ]);
  const lowerRems = (items || [])
    .map((s) => normalizeAnimaFragment(s).toLowerCase())
    .filter((r) => r.length >= 3 && !genericModifiers.has(r));
  if (!lowerRems.length) return [...target];

  const safeRems = lowerRems.filter((r) => {
    const isSingleWord = !r.includes(' ');
    if (!isSingleWord) return true;
    const matchCount = target.filter((item) => {
      const low = item.toLowerCase();
      return low === r || low.includes(r);
    }).length;
    return matchCount <= 1 || target.some((item) => item.toLowerCase() === r);
  });
  if (!safeRems.length) return [...target];

  return target.filter((item) => {
    const low = item.toLowerCase();
    return !safeRems.some((r) => low === r || low.includes(r) || (r.includes(low) && low.length >= 4));
  });
}

function doOutfitPiecesOverlap(existingPieces, cleanedTarget) {
  if (!Array.isArray(existingPieces) || existingPieces.length === 0) return false;
  if (!Array.isArray(cleanedTarget) || cleanedTarget.length === 0) return false;
  const oSig = [...existingPieces].map((s) => normalizeAnimaFragment(s).toLowerCase()).sort().join('|');
  const targetSig = [...cleanedTarget].map((s) => s.toLowerCase()).sort().join('|');
  if (oSig && oSig === targetSig) return true;
  let matched = 0;
  for (const tp of cleanedTarget) {
    if (existingPieces.some((ep) => areGarmentPhrasesEquivalent(ep, tp))) matched++;
  }
  const unionCount = new Set([...cleanedTarget, ...existingPieces]).length;
  return (
    matched / Math.max(1, Math.min(cleanedTarget.length, existingPieces.length)) >= 0.7 ||
    (unionCount > 0 && matched / unionCount >= 0.6)
  );
}

function findMatchingOutfitId(charObj, label, wearSet) {
  const normLabel = slugifyId(label || '', '');
  const cleanedTarget = Array.isArray(wearSet) ? wearSet.map(normalizeAnimaFragment).filter(Boolean) : [];
  if (normLabel) {
    for (const [id, o] of Object.entries(charObj.wardrobe || {})) {
      if (id === normLabel || slugifyId(o.label, '') === normLabel) {
        // When new wearSet garments are provided alongside a reused label, ONLY reuse the slot if the garments actually match!
        if (cleanedTarget.length > 0 && Array.isArray(o.pieces) && o.pieces.length > 0 && !doOutfitPiecesOverlap(o.pieces, cleanedTarget)) {
          continue;
        }
        return id;
      }
    }
  }
  if (cleanedTarget.length > 0) {
    for (const [id, o] of Object.entries(charObj.wardrobe || {})) {
      if (doOutfitPiecesOverlap(o.pieces || [], cleanedTarget)) {
        return id;
      }
    }
  }
  return null;
}

function ensureActiveOutfit(charObj, fallbackLabel = 'Aktif Kıyafet') {
  if (charObj.active_outfit_id && charObj.wardrobe[charObj.active_outfit_id]) {
    return charObj.wardrobe[charObj.active_outfit_id];
  }
  const nextIndex = Object.keys(charObj.wardrobe).length + 1;
  const label = fallbackLabel || `Kıyafet ${nextIndex}`;
  const slug = slugifyId(label, `outfit_${nextIndex}`);
  const id = charObj.wardrobe[slug] ? `${slug}_${nextIndex}` : slug;
  const now = new Date().toISOString();
  const asset = {
    id,
    label,
    pieces: [...charObj.wear],
    accessories: [...charObj.accessories],
    condition_tags: [],
    base_image_file: null,
    current_image_file: null,
    last_rendered_signature: '',
    version: 0,
    needs_regen: true,
    created_at: now,
    updated_at: now,
  };
  charObj.wardrobe[id] = asset;
  charObj.active_outfit_id = id;
  charObj.is_nude = false;
  return asset;
}

const FOOTWEAR_PATTERN =
  /\b(boot|boots|shoe|shoes|heel|heels|stiletto|stilettos|sandal|sandals|sneaker|sneakers|loafer|loafers|slipper|slippers|pump|pumps|greave|greaves|footwear|clog|clogs|moccasin|oxford|flat|flats|mary jane|high-top|sabaton|sabatons|geta|zori|espadrille)\b/i;

const HOSIERY_OR_LEGWEAR_PATTERN =
  /\b(stocking|stockings|thigh-high|thigh high|pantyhose|tights|fishnet|socks|sock|legging|leggings|garter|hosiery|trouser|trousers|pant|pants|jean|jeans|short|shorts|breeches|culotte|bodysuit|jumpsuit|catsuit)\b/i;

const DRESS_OR_SKIRT_PATTERN =
  /\b(dress|gown|skirt|corset|miniskirt|cheongsam|qipao|kimono|tunic dress|babydoll)\b/i;

const EXPLICIT_BAREFOOT_PATTERN =
  /\b(barefoot|bare feet|bare-foot|no shoes|without shoes|shoes off|boots off|takes off (?:her|his|their) (?:shoes|boots|heels)|çıplak ayak|yalınayak|ayakkabısız|ayakkabılarını çıkar|botlarını çıkar|çizmelerini çıkar|topuklularını çıkar|in bed|yatakta|banyoda|duşta|küvette|havuzda|denizde|sahilde|plajda|kumsalda|swimming|bathing|showering|in the bath|on the beach)\b/i;

const EXPLICIT_BARE_LEGS_PATTERN =
  /\b(bare legs|çıplak bacak|swimsuit|bikini|mayo|nightgown|gecelik|pajama|pijama|robe|bornoz|towel|havlu)\b/i;

function ensureCompleteFootwear(pieces, charObj, contextText = '') {
  if (!Array.isArray(pieces) || pieces.length === 0) return pieces || [];
  if (!charObj || charObj.is_nude || charObj.species === 'other') return pieces;

  const joinedPieces = pieces.join(', ');
  const combinedCtx = `${joinedPieces} ${contextText || ''}`;
  if (EXPLICIT_BAREFOOT_PATTERN.test(combinedCtx)) {
    return pieces;
  }

  const out = [...pieces];
  const gTag = (charObj.gender_tag || inferGenderTag(charObj.base_tags)).toLowerCase();
  const isFemale = gTag === '1girl';
  const isFantasy =
    /magic|demon|succubus|dragon|sword|castle|fantasy|dungeon|medieval|knight|witch|queen|büyü|iblis|ejderha|zindan|kılıç|kraliçe|krallık/i.test(
      combinedCtx
    );
  const hasDressOrSkirt = DRESS_OR_SKIRT_PATTERN.test(joinedPieces);
  const hasHosieryOrPants = HOSIERY_OR_LEGWEAR_PATTERN.test(joinedPieces);

  if (isFemale && hasDressOrSkirt && !hasHosieryOrPants && !EXPLICIT_BARE_LEGS_PATTERN.test(combinedCtx)) {
    out.push(isFantasy ? 'sheer black lace thigh-high stockings' : 'sheer black stockings');
  }

  if (!FOOTWEAR_PATTERN.test(joinedPieces)) {
    if (isFemale) {
      if (hasDressOrSkirt && isFantasy) {
        out.push('high-heeled black lace-up leather boots');
      } else if (hasDressOrSkirt) {
        out.push('elegant black heeled shoes');
      } else if (isFantasy) {
        out.push('fitted dark leather boots');
      } else {
        out.push('sleek dark leather ankle boots');
      }
    } else {
      out.push(isFantasy ? 'sturdy dark leather boots' : 'dark leather boots');
    }
  }

  return out;
}

const HAIR_COLOR_PHRASE_REGEX =
  /\b((?:(?:very\s+|waist-length\s+|floor-length\s+|shoulder-length\s+|chin-length\s+|mid-back\s+|long\s+|short\s+|medium-length\s+|wavy\s+|curly\s+|straight\s+|messy\s+|flowing\s+|braided\s+|silky\s+|voluminous\s+|sleek\s+|cascading\s+|vibrant\s+|bright\s+|pale\s+|pastel\s+|deep\s+|light\s+|dark\s+|soft\s+|fiery\s+|icy\s+|ash\s+|snow\s+|jet\s+|raven\s+|platinum\s+|strawberry\s+|honey\s+|golden\s+|copper\s+|crimson\s+|scarlet\s+|burgundy\s+|wine\s+|ruby\s+|rose\s+|chestnut\s+|caramel\s+|chocolate\s+|hazel\s+|auburn\s+|ginger\s+|emerald\s+|navy\s+|midnight\s+|sky\s+|silver\s+|metallic\s+){0,3})(?:blonde|blond|golden|platinum|silver-white|silver|white|grey|gray|red|crimson|scarlet|ginger|copper|auburn|orange|pink|rose|purple|violet|lavender|lilac|blue|cyan|teal|turquoise|green|emerald|brown|brunette|chestnut|caramel|black|raven|obsidian|ebony|dark)\s+hair)\b/i;

const DARK_OR_BLACK_HAIR_REGEX = /\b(black|jet black|raven|obsidian|ebony|charcoal|dark)\s+hair\b/i;
const LIGHT_OR_VIBRANT_HAIR_REGEX =
  /\b(blonde|blond|golden|platinum|silver-white|silver|white|snow|ash|grey|gray|red|crimson|scarlet|ginger|copper|orange|pink|rose|lavender|lilac|pastel|cyan|turquoise|sky blue|emerald|green)\b/i;

const TURKISH_HAIR_COLOR_RULES = [
  { re: /(?:platin\s*sar[ıi]s?[ıi]?|platin\s*(?:rengi\s*)?sa[çc]|sa[çc](?:lar[ıi]|\s*rengi)?\s*[:=-]?\s*platin)/i, en: 'platinum blonde' },
  { re: /(?:alt[ıi]n\s*sar[ıi]s[ıi]|alt[ıi]n\s*(?:rengi\s*)?sa[çc]|bal\s*sar[ıi]s[ıi]|sapsar[ıi]\s*sa[çc]|sar[ıi][şs][ıi]n|sar[ıi]\s*(?:uzun|k[ıi]sa|dalgal[ıi]|d[üu]z|k[ıi]v[ıi]rc[ıi]k|[öo]rg[üu]l[üu]|\s)*sa[çc]|sa[çc](?:lar[ıi]|\s*rengi)?\s*[:=-]?\s*(?:uzun\s+|k[ıi]sa\s+|dalgal[ıi]\s+)?(?:alt[ıi]n\s*sar[ıi]s[ıi]|bal\s*sar[ıi]s[ıi]|sapsar[ıi]|sar[ıi]))/i, en: 'golden blonde' },
  { re: /(?:ate[şs]\s*k[ıi]z[ıi]l[ıi]?|k[ıi]pk[ıi]rm[ıi]z[ıi]\s*(?:uzun|k[ıi]sa|dalgal[ıi]|d[üu]z|k[ıi]v[ıi]rc[ıi]k|\s)*sa[çc]|k[ıi]pk[ıi]z[ıi]l\s*(?:uzun|k[ıi]sa|dalgal[ıi]|d[üu]z|k[ıi]v[ıi]rc[ıi]k|\s)*sa[çc]|kan\s*k[ıi]rm[ıi]z[ıi]s[ıi]?\s*sa[çc]|yakut\s*k[ıi]z[ıi]l[ıi]?\s*sa[çc]|al\s*k[ıi]z[ıi]l\s*sa[çc]|k[ıi]z[ıi]l\s*(?:uzun|k[ıi]sa|dalgal[ıi]|d[üu]z|k[ıi]v[ıi]rc[ıi]k|\s)*sa[çc]|k[ıi]z[ıi]l\s*sa[çc]l[ıi]|k[ıi]rm[ıi]z[ıi]\s*(?:uzun|k[ıi]sa|dalgal[ıi]|d[üu]z|k[ıi]v[ıi]rc[ıi]k|\s)*sa[çc]|sa[çc](?:lar[ıi]|\s*rengi)?\s*[:=-]?\s*(?:uzun\s+|k[ıi]sa\s+|dalgal[ıi]\s+)?(?:ate[şs]\s*)?(?:k[ıi]pk[ıi]rm[ıi]z[ıi]|k[ıi]pk[ıi]z[ıi]l|k[ıi]z[ıi]l|k[ıi]rm[ıi]z[ıi]))/i, en: 'vibrant crimson red' },
  { re: /(?:bak[ıi]r\s*(?:rengi\s*|k[ıi]z[ıi]l[ıi]?\s*)?sa[çc]|turuncu\s*sa[çc]|sa[çc](?:lar[ıi]|\s*rengi)?\s*[:=-]?\s*(?:bak[ıi]r|turuncu))/i, en: 'copper ginger' },
  { re: /(?:g[üu]m[üu][şs]\s*(?:beyaz[ıi]?\s*|rengi\s*)?sa[çc]|g[üu]m[üu][şs]i\s*sa[çc]|sa[çc](?:lar[ıi]|\s*rengi)?\s*[:=-]?\s*(?:uzun\s+|k[ıi]sa\s+)?g[üu]m[üu][şs])/i, en: 'silver-white' },
  { re: /(?:kar\s*beyaz[ıi]?\s*sa[çc]|bembeyaz\s*sa[çc]|beyaz\s*(?:uzun|k[ıi]sa|dalgal[ıi]|d[üu]z|\s)*sa[çc]|sa[çc](?:lar[ıi]|\s*rengi)?\s*[:=-]?\s*(?:uzun\s+|k[ıi]sa\s+)?(?:kar\s*)?beyaz)/i, en: 'snow-white' },
  { re: /(?:k[üu]l\s*grisi\s*sa[çc]|gri\s*(?:uzun|k[ıi]sa|\s)*sa[çc]|sa[çc](?:lar[ıi]|\s*rengi)?\s*[:=-]?\s*(?:k[üu]l\s*)?gri)/i, en: 'ash grey' },
  { re: /(?:a[çc][ıi]k\s*kahverengi\s*sa[çc]|kumral\s*sa[çc]|kumral|f[ıi]nd[ıi]k\s*kabuğu\s*sa[çc]|karamel\s*sa[çc]|sa[çc](?:lar[ıi]|\s*rengi)?\s*[:=-]?\s*(?:kumral|a[çc][ıi]k\s*kahve))/i, en: 'light chestnut brown' },
  { re: /(?:kestane\s*(?:rengi\s*)?sa[çc]|kahverengi\s*(?:uzun|k[ıi]sa|dalgal[ıi]|d[üu]z|\s)*sa[çc]|sa[çc](?:lar[ıi]|\s*rengi)?\s*[:=-]?\s*(?:uzun\s+|k[ıi]sa\s+)?(?:koyu\s*)?(?:kahverengi|kahve|kestane))/i, en: 'chestnut brown' },
  { re: /(?:mor\s*(?:uzun|k[ıi]sa|\s)*sa[çc]|eflatun\s*sa[çc]|lila\s*sa[çc]|sa[çc](?:lar[ıi]|\s*rengi)?\s*[:=-]?\s*(?:mor|eflatun|lila))/i, en: 'violet purple' },
  { re: /(?:pembe\s*(?:uzun|k[ıi]sa|\s)*sa[çc]|g[üu]l\s*kurusu\s*sa[çc]|sa[çc](?:lar[ıi]|\s*rengi)?\s*[:=-]?\s*pembe)/i, en: 'rose pink' },
  { re: /(?:mavi\s*(?:uzun|k[ıi]sa|\s)*sa[çc]|lacivert\s*sa[çc]|turkuaz\s*sa[çc]|sa[çc](?:lar[ıi]|\s*rengi)?\s*[:=-]?\s*(?:mavi|lacivert|turkuaz))/i, en: 'vivid blue' },
  { re: /(?:ye[şs]il\s*(?:uzun|k[ıi]sa|\s)*sa[çc]|z[üu]mr[üu]t\s*(?:ye[şs]ili\s*)?sa[çc]|sa[çc](?:lar[ıi]|\s*rengi)?\s*[:=-]?\s*(?:ye[şs]il|z[üu]mr[üu]t))/i, en: 'emerald green' },
  { re: /(?:kuzguni\s*siyah\s*sa[çc]|k[öo]m[üu]r\s*siyah[ıi]\s*sa[çc]|simsiyah\s*sa[çc]|kapkara\s*sa[çc]|siyah\s*(?:uzun|k[ıi]sa|dalgal[ıi]|d[üu]z|da[ğg][ıi]n[ıi]k|\s)*sa[çc]|sa[çc](?:lar[ıi]|\s*rengi)?\s*[:=-]?\s*(?:uzun\s+|k[ıi]sa\s+|kuzguni\s+)?siyah)/i, en: 'jet black' },
];

const NON_CHARACTER_ATTRIBUTE_HEADERS =
  /^(?:g[öo]r[üu]n[üu]m|fiziksel(?:\s*[öo]zellikler)?|k[ıi]yafet(?:ler)?|giyim|ki[şs]ilik|karakter|sa[çc](?:\s*rengi)?|g[öo]z(?:\s*rengi)?|boy(?:u)?|ya[şs]|rol|s[ıi]r|[öo]zellikler|arka\s*plan|hikaye|appearance|outfit|wardrobe|personality|secret|height|hair|eyes|body|build|clothing|attire|role|background|traits|description)$/i;

function extractHairPhrase(text) {
  const m = String(text || '').match(HAIR_COLOR_PHRASE_REGEX);
  return m ? normalizeAnimaFragment(m[1]) : '';
}

function getHairColorFamily(hairPhrase) {
  const p = String(hairPhrase || '').trim().toLowerCase();
  if (!p) return '';
  if (/\b(blonde|blond|golden|platinum|honey|strawberry)\b/.test(p)) return 'blonde';
  if (/\b(red|crimson|scarlet|ginger|copper|auburn|fiery|burgundy|ruby|orange)\b/.test(p)) return 'red';
  if (/\b(silver-white|silver|white|snow|ash|grey|gray|icy)\b/.test(p)) return 'silver';
  if (/\b(purple|violet|lavender|lilac)\b/.test(p)) return 'purple';
  if (/\b(pink|rose)\b/.test(p)) return 'pink';
  if (/\b(blue|cyan|teal|turquoise|navy)\b/.test(p)) return 'blue';
  if (/\b(green|emerald)\b/.test(p)) return 'green';
  if (/\b(brown|brunette|chestnut|caramel|chocolate|hazel)\b/.test(p)) return 'brown';
  if (/\b(black|raven|obsidian|ebony|dark)\b/.test(p)) return 'black';
  return '';
}

function getOpposingHairNegativeTags(hairPhrase) {
  const fam = getHairColorFamily(hairPhrase);
  if (!fam) return '';
  if (fam === 'black') {
    return 'blonde hair, golden hair, yellow hair, white hair, silver hair, red hair, pink hair';
  }
  if (fam === 'blonde') {
    return 'black hair, jet black hair, raven hair, dark hair, brown hair, dark brown hair, brunette, red hair, crimson hair';
  }
  if (fam === 'red') {
    return 'black hair, jet black hair, raven hair, dark hair, brown hair, dark brown hair, brunette, blonde hair, yellow hair';
  }
  if (fam === 'silver') {
    return 'black hair, jet black hair, raven hair, dark hair, brown hair, dark brown hair, brunette, blonde hair, yellow hair, red hair';
  }
  if (fam === 'brown') {
    return 'black hair, jet black hair, raven hair, blonde hair, golden hair, yellow hair, white hair, silver hair, red hair, pink hair';
  }
  if (fam === 'purple' || fam === 'pink' || fam === 'blue' || fam === 'green') {
    return 'black hair, jet black hair, raven hair, brown hair, dark brown hair, brunette, blonde hair';
  }
  return 'black hair, jet black hair, raven hair';
}

function extractCharacterContextSnippets(charName, storyText) {
  const text = String(storyText || '');
  const cleanName = String(charName || '').replace(/_/g, ' ').trim();
  if (!text || !cleanName) return [];

  const firstWord = cleanName.split(/\s+/)[0] || cleanName;
  const escapedFull = cleanName.replace(/[-/\\^$*+?.()|[\]{}]/g, '\\$&');
  const escapedFirst = firstWord.replace(/[-/\\^$*+?.()|[\]{}]/g, '\\$&');
  const namePattern = escapedFull !== escapedFirst ? `(?:${escapedFull}|${escapedFirst})` : escapedFirst;

  const matches = [...text.matchAll(new RegExp(`(?:^|[^a-zA-Z0-9çğıöşüÇĞİÖŞÜ])(${namePattern})(?![a-zA-Z0-9çğıöşüÇĞİÖŞÜ])`, 'gi'))];
  if (!matches.length) return [];

  const snippets = [];
  const ownNameRe = new RegExp(`^(?:${namePattern})$`, 'i');

  for (const m of matches) {
    const startIdx = (m.index ?? 0) + (m[0].length - m[1].length);
    const windowText = text.slice(startIdx, startIdx + 550);
    const lines = windowText.split(/\r?\n/);
    const firstLine = lines[0] || '';

    // Check if this match is inside a structured character block or bulleted profile (e.g. "**Elara:**" or "1. Elara (Şifacı):" followed by bullets)
    const isProfileHeader =
      /^[^.!?]{0,60}[:\-–—]/.test(firstLine) ||
      (lines.length > 1 && /^\s*(?:[*•\-+]|\d+\.)\s+/.test(lines[1] || ''));

    if (isProfileHeader) {
      const collectedLines = [firstLine];
      for (let li = 1; li < lines.length; li++) {
        const line = lines[li];
        const trimmed = line.trim();
        if (!trimmed) {
          // Stop on blank line if we already collected multi-line profile bullets
          if (collectedLines.length >= 2) break;
          continue;
        }
        // Check if this line starts a NEW character header (e.g. "**Mina:**" or "2. **Mina** - ...")
        const headerMatch = trimmed.match(/^(?:\d+[.)]\s*|#{1,4}\s*|[*•\-+]\s*)?(?:\*\*)?([A-ZÇĞİÖŞÜ][a-zA-ZçğıöşüÇĞİÖŞÜ_ ]{1,24}?)(?:\*\*)?\s*(?:\([^)\n]{0,40}\)\s*)?(?:\*\*)?\s*[:\-–—]\s*(?:\*\*)?/);
        if (headerMatch) {
          const candidateHeader = headerMatch[1].trim();
          if (!ownNameRe.test(candidateHeader) && !NON_CHARACTER_ATTRIBUTE_HEADERS.test(candidateHeader)) {
            break;
          }
        }
        collectedLines.push(trimmed);
      }
      const block = collectedLines.join(' ');
      if (block.trim()) snippets.push(block.trim());
    }

    // Also build a clause-scoped inline prose snippet from the first line (splitting on . ! ? ; so semicolon clauses describing another character's hair never bleed across characters)
    const sentences = firstLine.split(/(?<=[.!?;])\s+/);
    let charScoped = sentences[0] || firstLine;
    // Skip non-profile matches where charName is only a genitive body-part/action reference for someone else (e.g. "Berk'in güçlü tutuşuyla havada asılı kalmıştı")
    const actionGenitiveRe = new RegExp(
      `^(?:${namePattern})['’][ıiuü]?n\\s+(?:g[üu][çc]l[üu]\\s+|devasa\\s+|kasl[ıi]\\s+|sa[ğg]\\s+|sol\\s+|di[ğg]er\\s+|geniş\\s+)*(?:kol|tutu[şs]|el|omuz|omz|g[öo][ğg][üu]?s|boyn|boyun|bile[ğg]|bilek|kuca[ğg]|kucak|s[ıi]rt|yan|bacak)`,
      'i'
    );
    if (!isProfileHeader && actionGenitiveRe.test(charScoped.trim())) {
      continue;
    }
    for (let si = 1; si < sentences.length; si++) {
      const s = sentences[si].trim();
      if (
        /^(?:o|onun|sa[çc](?:lar[ıi]|[ıi])?|g[öo]zleri|boyu|bedeni|v[üu]cudu|she|he|her|his|their)\b/i.test(s) ||
        new RegExp(`^${namePattern}\\b`, 'i').test(s)
      ) {
        charScoped += ' ' + s;
      } else {
        break;
      }
    }
    if (charScoped.trim()) snippets.push(charScoped.trim());
  }

  return snippets;
}

function extractHairFromSingleSnippet(snippet) {
  if (!snippet) return '';
  const enMatch = snippet.match(HAIR_COLOR_PHRASE_REGEX);
  let bestRule = null;
  let bestIdx = enMatch ? (enMatch.index ?? 0) : Infinity;
  let bestMatchLen = enMatch ? enMatch[0].length : 0;

  for (const rule of TURKISH_HAIR_COLOR_RULES) {
    const rm = snippet.match(rule.re);
    if (rm && typeof rm.index === 'number' && rm.index < bestIdx) {
      bestIdx = rm.index;
      bestRule = rule;
      bestMatchLen = rm[0].length;
    }
  }

  if (!bestRule && enMatch) {
    return normalizeAnimaFragment(enMatch[1]);
  }
  if (!bestRule) return '';

  const localWin = snippet.slice(Math.max(0, bestIdx - 36), Math.min(snippet.length, bestIdx + bestMatchLen + 24));
  const lengthCue = /(?:bel(?:ine|e)\s*kadar|uzun)(?!\s*boy)(?![a-zçğıöşü])/i.test(localWin)
    ? 'long '
    : /(?:omuz\s*hizas[ıi]|orta\s*uzunluk)/i.test(localWin)
      ? 'shoulder-length '
      : /(?:^|[\s,.;:()-])k[ıi]sa(?!\s*boy)(?![a-zçğıöşü])/i.test(localWin)
        ? 'short '
        : '';
  const textureCue = /dalgal[ıi](?![a-zçğıöşü])/i.test(localWin)
    ? 'wavy '
    : /k[ıi]v[ıi]rc[ıi]k(?![a-zçğıöşü])/i.test(localWin)
      ? 'curly '
      : /(?:^|[\s,.;:()-])d[üu]z(?![a-zçğıöşü])/i.test(localWin)
        ? 'straight '
        : /da[ğg][ıi]n[ıi]k(?![a-zçğıöşü])/i.test(localWin)
          ? 'messy '
          : '';
  return `${lengthCue}${textureCue}${bestRule.en} hair`.trim();
}

function extractTurkishOrEnglishHairFromContext(charName, storyText) {
  const snippets = extractCharacterContextSnippets(charName, storyText);
  for (const snippet of snippets) {
    const found = extractHairFromSingleSnippet(snippet);
    if (found) return found;
  }
  return '';
}

function enrichBaseTagsWithContextHair(baseTags, charName, storyContextText) {
  const clean = normalizeAnimaFragment(baseTags || '');
  const existingHair = extractHairPhrase(clean);
  const contextHair = extractTurkishOrEnglishHairFromContext(charName, storyContextText);
  if (!contextHair) return clean;
  if (!existingHair) {
    return clean ? `${contextHair}, ${clean}` : contextHair;
  }
  const existingFam = getHairColorFamily(existingHair);
  const contextFam = getHairColorFamily(contextHair);
  // Whenever the Lore/story context explicitly specifies a hair color family that differs from what the LLM extracted (not just black, but ANY mismatch!), enforce the Lore hair color and put it first!
  if (contextFam && existingFam !== contextFam) {
    const withoutOldHair = normalizeAnimaFragment(clean.replace(HAIR_COLOR_PHRASE_REGEX, '').replace(/^[\s,]+|[\s,]+$/g, '').replace(/,\s*,/g, ','));
    return withoutOldHair ? `${contextHair}, ${withoutOldHair}` : contextHair;
  }
  return clean;
}

const DISTINCT_FEMALE_HAIR_FALLBACKS = [
  'chestnut brown hair',
  'silver-white hair',
  'dark auburn hair',
  'jet black hair',
  'golden blonde hair',
  'rose pink hair',
];

const DISTINCT_MALE_HAIR_FALLBACKS = [
  'short dark brown hair',
  'jet black hair',
  'silver-grey hair',
  'warm auburn hair',
  'ash blonde hair',
];

function ensureDistinctHairColorForCharacter(baseTags, genderTag, existingCharacters = {}, selfName = '') {
  const clean = normalizeAnimaFragment(baseTags || '');
  if (extractHairPhrase(clean)) return clean;

  const isFemale = String(genderTag || '').toLowerCase().includes('girl');
  const pool = isFemale ? DISTINCT_FEMALE_HAIR_FALLBACKS : DISTINCT_MALE_HAIR_FALLBACKS;
  const usedColors = Object.entries(existingCharacters || {})
    .filter(([k]) => k !== selfName)
    .map(([, c]) => extractHairPhrase(c?.base_tags || '').toLowerCase())
    .filter(Boolean);

  const chosen =
    pool.find((candidate) => {
      const coreWord = candidate.replace(/\s+hair$/i, '').split(/\s+/).pop() || candidate;
      return !usedColors.some((u) => u.includes(coreWord));
    }) || pool[0];

  return clean ? `${chosen}, ${clean}` : chosen;
}

function parseExplicitHeightCmFromSnippet(snippet) {
  const s = String(snippet || '');
  if (!s) return null;
  const cmMatch = s.match(/(?:^|[\s,.;:()-])(1[2-9]\d|2[0-3]\d)\s*(?:cm|santim|santimetre)(?![a-zçğıöşü])/i);
  if (cmMatch) {
    return parseInt(cmMatch[1], 10);
  }
  const mMatch = s.match(/(?:^|[\s,.;:()-])([12])[.,](\d{2})\s*(?:m|metre|boy|boyunda|boylar[ıi]nda)(?![a-zçğıöşü])/i);
  if (mMatch) {
    const val = parseInt(mMatch[1], 10) * 100 + parseInt(mMatch[2], 10);
    if (val >= 120 && val <= 235) return val;
  }
  const ftMatch = s.match(/\b([4-7])\s*['’]\s*(\d{1,2})\s*(?:["”]|ft|feet)?/i);
  if (ftMatch) {
    const feet = parseInt(ftMatch[1], 10);
    const inches = parseInt(ftMatch[2], 10);
    if (inches <= 11) {
      const val = Math.round((feet * 12 + inches) * 2.54);
      if (val >= 120 && val <= 235) return val;
    }
  }
  return null;
}

function extractHeightFromSingleSnippet(snippet) {
  if (!snippet) return '';
  const cm = parseExplicitHeightCmFromSnippet(snippet);
  if (cm) {
    if (cm >= 188) return `very tall ${cm}cm stature`;
    if (cm >= 178) return `tall ${cm}cm stature`;
    if (cm <= 154) return `petite ${cm}cm short stature`;
    if (cm <= 161) return `short ${cm}cm compact stature`;
    return `${cm}cm medium stature`;
  }

  // Only match explicit human height phrases — NEVER generic adjectives like "devasa" or "heybetli" that often describe dungeons, doors, or monsters!
  if (/(?:[çc]ok\s*uzun\s*boylu|tall\s*stature|very\s*tall\s*stature|uzun\s*boylu)(?![a-zçğıöşü])/i.test(snippet)) {
    return 'tall stature';
  }
  if (/(?:minyon\s*yap[ıi]l[ıi]|ufak\s*tefek\s*beden|[çc]ok\s*k[ıi]sa\s*boylu|k[ıi]sa\s*boylu|petite\s*stature|short\s*stature)(?![a-zçğıöşü])/i.test(snippet)) {
    return 'petite short stature';
  }
  return '';
}

function extractHeightDescriptorFromContext(charName, storyText) {
  const snippets = extractCharacterContextSnippets(charName, storyText);
  for (const snippet of snippets) {
    const found = extractHeightFromSingleSnippet(snippet);
    if (found) return found;
  }
  return '';
}

function stripCorruptedHeightBoilerplate(text, genderTag = '') {
  let out = String(text || '');
  if (!out) return '';
  const isFemale = String(genderTag || '').toLowerCase().includes('girl');
  // Strip the false-positive "very tall 192cm towering stature, large imposing frame" boilerplate injected by dungeon adjectives
  out = out.replace(/\bvery\s+tall\s+192cm\s+towering\s+stature,?\s*(?:large\s+imposing\s+frame)?\s*,?\s*/gi, '');
  if (isFemale) {
    out = out
      .replace(/\b(?:very\s+tall\s+\d+cm\s+)?towering\s+muscular\s+frame\s*,?\s*/gi, '')
      .replace(/\b(?:tall\s+\d+cm\s+)?broad-shouldered\s+frame\s*,?\s*/gi, '')
      .replace(/\blarge\s+imposing\s+frame\s*,?\s*/gi, '');
  }
  return normalizeAnimaFragment(out);
}

function enrichBodyTagsWithContextHeight(bodyTags, baseTags, charName, storyContextText) {
  const cleanBody = stripCorruptedHeightBoilerplate(bodyTags || '');
  const cleanBase = stripCorruptedHeightBoilerplate(baseTags || '');
  const combined = `${cleanBody} ${cleanBase}`;
  if (/\b(1[2-9]\d|2[0-3]\d)\s*cm\b/i.test(combined)) {
    return cleanBody || cleanBase;
  }
  const directCm = parseExplicitHeightCmFromSnippet(combined);
  if (directCm) {
    const tag = directCm >= 186
      ? `tall ${directCm}cm stature`
      : directCm <= 155
        ? `petite ${directCm}cm short stature`
        : `${directCm}cm stature`;
    return cleanBody ? `${tag}, ${cleanBody}` : tag;
  }
  const ctxHeight = extractHeightDescriptorFromContext(charName, storyContextText);
  if (ctxHeight) {
    return cleanBody ? `${ctxHeight}, ${cleanBody}` : ctxHeight;
  }
  return cleanBody || cleanBase;
}

function getCharacterHeightProfile(charObj) {
  const gTag = (charObj?.gender_tag || inferGenderTag(charObj?.base_tags || '')).toLowerCase();
  const isMale = gTag.includes('boy') || gTag.includes('man') || gTag.includes('male');
  const rawCombined = `${charObj?.body_sheet?.body_tags || ''} ${charObj?.base_tags || ''}`;
  const cleanedCombined = stripCorruptedHeightBoilerplate(rawCombined, gTag);
  const explicitCm = parseExplicitHeightCmFromSnippet(cleanedCombined);

  let cm = explicitCm;
  if (!cm) {
    if (isMale && /\b(towering|hulking|giant|massive frame|very tall)\b/i.test(cleanedCombined)) {
      cm = 190;
    } else if (/\b(tall|long-legged|statuesque|broad shoulders|muscular build|uzun boylu)\b/i.test(cleanedCombined)) {
      cm = isMale ? 185 : 174;
    } else if (/\b(petite|tiny|short stature|very short|small compact|small frame|delicate small|minyon|ufak tefek)\b/i.test(cleanedCombined)) {
      cm = 152;
    } else if (/\b(short|compact build|kısa boylu)\b/i.test(cleanedCombined)) {
      cm = 158;
    } else {
      cm = isMale ? 182 : 165;
    }
  }

  if (cm >= 188) {
    return {
      cm,
      tier: 'towering',
      shortLabel: isMale ? `tall ${cm}cm muscular build` : `tall ${cm}cm long-legged figure`,
      refFramingHint: `tall ${cm}cm full-body studio portrait with long 8-head proportions`,
    };
  }
  if (cm >= 178) {
    return {
      cm,
      tier: 'tall',
      shortLabel: isMale ? `tall ${cm}cm athletic build` : `tall ${cm}cm slender figure`,
      refFramingHint: `tall ${cm}cm full-body studio portrait with long-limbed proportions`,
    };
  }
  if (cm <= 154) {
    return {
      cm,
      tier: 'petite',
      shortLabel: isMale ? `short ${cm}cm compact build` : `petite ${cm}cm slender figure`,
      refFramingHint: `petite short-stature ${cm}cm full-body studio portrait with compact proportions and generous empty studio headroom above the head`,
    };
  }
  if (cm <= 161) {
    return {
      cm,
      tier: 'short',
      shortLabel: `short ${cm}cm compact figure`,
      refFramingHint: `short-stature ${cm}cm full-body studio portrait with compact proportions and visible empty studio headroom above the head`,
    };
  }
  return {
    cm,
    tier: 'average',
    shortLabel: `${cm}cm balanced build`,
    refFramingHint: `balanced ${cm}cm full-body studio portrait centered head-to-toe`,
  };
}

function extractHeightAndBuildPhrase(text) {
  const snippetFound = extractHeightFromSingleSnippet(text || '');
  if (snippetFound) return snippetFound;
  const norm = normalizeAnimaFragment(text || '');
  const m = norm.match(/\b((?:very\s+tall|tall|petite|short|towering|muscular|slender|curvy|voluptuous|broad-shouldered|small-bodied|compact)[^,;.]*)/i);
  return m ? m[1].trim() : '';
}

const SPECIFIC_FANTASY_TRAIT_EXACT_RE =
  /\b(?:(?:furry|fluffy|fuzzy|long|short|tall|cute|soft|black|white|silver|grey|gray|red|ginger|orange|blonde|brown|pointed|elven|sharp|long\s+pointed|curved|large|small|tiny|twin|black\s+curved|twisted|feathered|angel|bat|dragon|demon|leathery|translucent|fairy|butterfly|spaded|bushy|sleek|prehensile|reptilian|scaled|draconic)\s+)*?(?:cat|feline|fox|kitsune|wolf|lupine|dog|puppy|canine|bunny|rabbit|hare|tiger|lion|leopard|panther|deer|mouse|rat|cow|bull|horse|unicorn|animal|beast|elf|elven|demon|devil|succubus|dragon|draconic|angel|seraph|fairy)\s+(?:ears?|tails?|horns?|wings?)\b|\b(?:pointed\s+ears|long\s+ears|fluffy\s+tail|bushy\s+tail|long\s+tail|spaded\s+tail|curved\s+horns|devil\s+horns|feathered\s+wings|angel\s+wings|bat\s+wings|sharp\s+fangs|retractable\s+claws|iridescent\s+scales)\b/gi;

function extractFantasyCategoryFlags(text) {
  const s = String(text || '').toLowerCase();
  const negNoTail = /(?:kuyruksuz|without\s+(?:a\s+)?tail|no\s+tail)(?![a-zçğıöşü])/i.test(s);
  const negNoEars = /(?:hayvan\s*kula[ğg][ıi]\s*yok|no\s+animal\s+ears|without\s+animal\s+ears)(?![a-zçğıöşü])/i.test(s);

  const hasCatNoun = /(?:kedi[\s-]*(?:k[ıi]z|adam|o[ğg]lan|melez|yar[ıi][\s-]*insan|insan)|cat[\s-]*(?:girl|boy|folk|person|human)|neko(?:mimi)?|feline\s+demi[-\s]*human)(?![a-zçğıöşü])/i.test(s);
  const hasFoxNoun = /(?:tilki[\s-]*(?:k[ıi]z|adam|o[ğg]lan|melez|yar[ıi][\s-]*insan|insan)|fox[\s-]*(?:girl|boy|folk|person|spirit)|kitsune)(?![a-zçğıöşü])/i.test(s);
  const hasWolfNoun = /(?:kurt[\s-]*(?:k[ıi]z|adam|o[ğg]lan|melez|yar[ıi][\s-]*insan|insan)|wolf[\s-]*(?:girl|boy|folk|person)|lycan|werewolf)(?![a-zçğıöşü])/i.test(s);
  const hasDogNoun = /(?:k[öo]pek[\s-]*(?:k[ıi]z|adam|melez|yar[ıi][\s-]*insan)|(?:dog|puppy)[\s-]*(?:girl|boy)|inumimi)(?![a-zçğıöşü])/i.test(s);
  const hasBunnyNoun = /(?:tav[şs]an[\s-]*(?:k[ıi]z|adam|melez|yar[ıi][\s-]*insan)|(?:bunny|rabbit)[\s-]*(?:girl|boy)|usagimimi)(?![a-zçğıöşü])/i.test(s);
  const hasElfNoun = /(?:(?:^|[\s,.;:()-])(?:elf|high\s+elf|dark\s+elf|wood\s+elf|half[\s-]*elf|yar[ıi][\s-]*elf)(?![a-zçğıöşü]))/i.test(s);
  const hasDemonNoun = /(?:[şs]eytan[\s-]*(?:k[ıi]z|adam|yar[ıi][\s-]*insan)|iblis|succubus|incubus|demon(?:ess|[\s-]*(?:girl|boy|folk))?|tiefling|oni(?![a-z]))/i.test(s);
  const hasAngelNoun = /(?:(?:^|[\s,.;:()-])(?:melek|angel(?:ic)?|seraph(?:im)?|valkyrie)(?![a-zçğıöşü]))/i.test(s);
  const hasFairyNoun = /(?:(?:^|[\s,.;:()-])(?:peri\s*k[ıi]z|peri|fairy|fae|pixie)(?![a-zçğıöşü]))/i.test(s);
  const hasDragonNoun = /(?:ejderha[\s-]*(?:k[ıi]z|adam|melez|insan)|dragon[\s-]*(?:girl|boy|kin|born|folk)|draconic\s+(?:demi|half))/i.test(s);
  const hasDemiHumanCue = /(?:yar[ıi][\s-]*insan|yari[\s-]*insan|hayvan\s*melezi|kemonomimi|demi[\s-]*human|half[\s-]*human|beast[\s-]*(?:girl|boy|kin|folk|man|woman))/i.test(s);

  const hasCatEarsExplicit = /(?:cat|feline)\s*ears?|kedi\s*kulak(?:l[ıi]|lar[ıi])?/i.test(s);
  const hasCatTailExplicit = /(?:cat|feline)\s*tail|kedi\s*kuyru(?:k|klu|[ğg]u)/i.test(s);
  const hasFoxEarsExplicit = /fox\s*ears?|tilki\s*kulak(?:l[ıi]|lar[ıi])?/i.test(s);
  const hasFoxTailExplicit = /(?:fox|nine[\s-]*tailed)\s*tails?|tilki\s*kuyru(?:k|klu|[ğg]u)|dokuz\s*kuyruk/i.test(s);
  const hasWolfEarsExplicit = /wolf\s*ears?|kurt\s*kulak(?:l[ıi]|lar[ıi])?/i.test(s);
  const hasWolfTailExplicit = /wolf\s*tail|kurt\s*kuyru(?:k|klu|[ğg]u)/i.test(s);
  const hasDogEarsExplicit = /(?:dog|puppy|canine)\s*ears?|k[öo]pek\s*kulak(?:l[ıi]|lar[ıi])?/i.test(s);
  const hasDogTailExplicit = /(?:dog|puppy|canine)\s*tail|k[öo]pek\s*kuyru(?:k|klu|[ğg]u)/i.test(s);
  const hasBunnyEarsExplicit = /(?:bunny|rabbit|hare)\s*ears?|tav[şs]an\s*kulak(?:l[ıi]|lar[ıi])?/i.test(s);
  const hasBunnyTailExplicit = /(?:bunny|rabbit|cotton)\s*tail|tav[şs]an\s*kuyru(?:k|klu|[ğg]u)/i.test(s);
  const anyKemonomimiEarCue =
    hasCatNoun ||
    hasCatEarsExplicit ||
    hasFoxNoun ||
    hasFoxEarsExplicit ||
    hasWolfNoun ||
    hasWolfEarsExplicit ||
    hasDogNoun ||
    hasDogEarsExplicit ||
    hasBunnyNoun ||
    hasBunnyEarsExplicit;
  const hasElfEarsExplicit =
    /(?:elf|elven)\s*ears?|elf\s*kulak(?:l[ıi]|lar[ıi])?/i.test(s) ||
    (!anyKemonomimiEarCue && /(?:pointed\s*ears?|sivri\s*kulak(?:l[ıi]|lar[ıi])?)/i.test(s));
  const hasHornsExplicit = /\b(?:curved|small|large|demon|devil|dragon|ram|goat|oni)?\s*horns?\b|boynuz(?:lu|lar[ıi]|u)?(?![a-zçğıöşü])/i.test(s);
  const hasBatWingsExplicit = /(?:bat|demon|devil|dragon|leathery)\s*wings?|yarasa\s*kanat|[şs]eytan\s*kanad[ıi]/i.test(s);
  const hasFeatherWingsExplicit = /(?:feathered|angel|white)\s*wings?|melek\s*kanad[ıi]|beyaz\s*kanat/i.test(s);
  const hasFairyWingsExplicit = /(?:fairy|butterfly|insect|translucent)\s*wings?|peri\s*kanad[ıi]/i.test(s);
  const hasGenericWingsExplicit = /\bwings?\b|kanat(?:l[ıi]|lar[ıi])?(?![a-zçğıöşü])/i.test(s);
  const sForTail = s.replace(/\b(?:ponytail|pigtails?|twintails?|coat\s*tail|coattails?|swallowtail)\b|at\s*kuyru[ğg]u|sa[çc]\s*kuyru[ğg]u/gi, ' ');
  const hasGenericAnimalEars = /animal\s*ears?|hayvan\s*kulak(?:l[ıi]|lar[ıi])?|t[üu]yl[üu]\s*kulak(?:l[ıi]|lar[ıi])?/i.test(s);
  const hasGenericTail = /\btails?\b|kuyruk(?:lu|lar[ıi])?|kuyru[ğg]u(?![a-zçğıöşü])/i.test(sForTail);
  const hasDemonTailExplicit = /(?:demon|devil|succubus|spaded)\s*tail|[şs]eytan\s*kuyru(?:k|klu|[ğg]u)/i.test(sForTail);
  const hasDragonTailExplicit = /(?:dragon|draconic|reptil(?:ian)?|scaled)\s*tail|ejderha\s*kuyru(?:k|klu|[ğg]u)/i.test(sForTail);
  const hasFangsExplicit = /\b(?:sharp\s+)?fangs?\b|sivri\s*di[şs](?:li|ler)?/i.test(s);
  const hasScalesExplicit = /(?:dragon|reptile|skin)?\s*scales\b|pullu\s*ten/i.test(s);

  return {
    negNoTail,
    negNoEars,
    hasCatNoun,
    hasFoxNoun,
    hasWolfNoun,
    hasDogNoun,
    hasBunnyNoun,
    hasElfNoun,
    hasDemonNoun,
    hasAngelNoun,
    hasFairyNoun,
    hasDragonNoun,
    hasDemiHumanCue,
    hasCatEarsExplicit,
    hasCatTailExplicit,
    hasFoxEarsExplicit,
    hasFoxTailExplicit,
    hasWolfEarsExplicit,
    hasWolfTailExplicit,
    hasDogEarsExplicit,
    hasDogTailExplicit,
    hasBunnyEarsExplicit,
    hasBunnyTailExplicit,
    hasElfEarsExplicit,
    hasHornsExplicit,
    hasBatWingsExplicit,
    hasFeatherWingsExplicit,
    hasFairyWingsExplicit,
    hasGenericWingsExplicit,
    hasGenericAnimalEars,
    hasGenericTail,
    hasDemonTailExplicit,
    hasDragonTailExplicit,
    hasFangsExplicit,
    hasScalesExplicit,
  };
}

function extractCanonicalFantasyTraitsFromText(text) {
  const raw = normalizeAnimaFragment(text || '');
  if (!raw) return [];
  const f = extractFantasyCategoryFlags(raw);
  const traits = [];
  const existingMatches = raw.match(SPECIFIC_FANTASY_TRAIT_EXACT_RE) || [];
  const existingClean = existingMatches.map((m) => normalizeAnimaFragment(m)).filter(Boolean);
  const existingLow = existingClean.join(' | ').toLowerCase();
  const hasAnimalEarsInText =
    f.hasCatEarsExplicit ||
    f.hasCatNoun ||
    f.hasFoxEarsExplicit ||
    f.hasFoxNoun ||
    f.hasWolfEarsExplicit ||
    f.hasWolfNoun ||
    f.hasDogEarsExplicit ||
    f.hasDogNoun ||
    f.hasBunnyEarsExplicit ||
    f.hasBunnyNoun ||
    /\b(?:cat|feline|fox|wolf|dog|puppy|canine|bunny|rabbit)\s+ears?\b/i.test(existingLow);

  const pushUnique = (t) => {
    const clean = normalizeAnimaFragment(t);
    if (!clean) return;
    // Never combine pointed elf ears with animal/kemonomimi ears on the same character
    if (hasAnimalEarsInText && /\b(?:elf|elven|pointed)\s+ears?\b/i.test(clean)) return;
    if (!traits.some((x) => x.toLowerCase() === clean.toLowerCase())) {
      traits.push(clean);
    }
  };

  // Preserve explicitly detailed phrasing already written in English (e.g. "fluffy white cat tail", "black curved horns")
  for (const m of existingClean) pushUnique(m);

  // Cat / Neko (CRITICAL: Never emit "furry" or "on top of head" — in SDXL/Illustrious "furry" triggers yellow anthro animal fur and "cat ... on top of head" draws a tiny mascot cat sitting on the head!)
  if (!f.negNoEars && (f.hasCatEarsExplicit || f.hasCatNoun) && !/\b(?:cat|feline)\s+ears?\b/.test(existingLow)) {
    pushUnique('cat ears');
  }
  if (!f.negNoTail && (f.hasCatTailExplicit || f.hasCatNoun) && !/\b(?:cat|feline)\s+tail\b/.test(existingLow)) {
    pushUnique('long cat tail');
  }

  // Fox / Kitsune
  if (!f.negNoEars && (f.hasFoxEarsExplicit || f.hasFoxNoun) && !/\bfox\s+ears?\b/.test(existingLow)) {
    pushUnique('fox ears');
  }
  if (!f.negNoTail && (f.hasFoxTailExplicit || f.hasFoxNoun) && !/\bfox\s+tails?\b/.test(existingLow)) {
    pushUnique(/dokuz\s*kuyruk|nine[\s-]*tail/i.test(raw) ? 'multiple fluffy fox tails' : 'fluffy fox tail');
  }

  // Wolf / Lycan
  if (!f.negNoEars && (f.hasWolfEarsExplicit || f.hasWolfNoun) && !/\bwolf\s+ears?\b/.test(existingLow)) {
    pushUnique('wolf ears');
  }
  if (!f.negNoTail && (f.hasWolfTailExplicit || f.hasWolfNoun) && !/\bwolf\s+tail\b/.test(existingLow)) {
    pushUnique('fluffy wolf tail');
  }

  // Dog / Puppy
  if (!f.negNoEars && (f.hasDogEarsExplicit || f.hasDogNoun) && !/\b(?:dog|puppy|canine)\s+ears?\b/.test(existingLow)) {
    pushUnique('dog ears');
  }
  if (!f.negNoTail && (f.hasDogTailExplicit || f.hasDogNoun) && !/\b(?:dog|puppy|canine)\s+tail\b/.test(existingLow)) {
    pushUnique('dog tail');
  }

  // Bunny / Rabbit
  if (!f.negNoEars && (f.hasBunnyEarsExplicit || f.hasBunnyNoun) && !/\b(?:bunny|rabbit)\s+ears?\b/.test(existingLow)) {
    pushUnique('rabbit ears');
  }
  if (!f.negNoTail && (f.hasBunnyTailExplicit || f.hasBunnyNoun) && !/\b(?:bunny|rabbit)\s+tail\b/.test(existingLow)) {
    pushUnique('fluffy rabbit tail');
  }

  // Elf (only when character does NOT have animal ears)
  if (!hasAnimalEarsInText && (f.hasElfEarsExplicit || f.hasElfNoun) && !/\b(?:elf|elven|pointed)\s+ears?\b/.test(existingLow)) {
    pushUnique('long pointed elf ears');
  }

  // Demon / Succubus / Oni
  if ((f.hasHornsExplicit || f.hasDemonNoun) && !/\bhorns?\b/.test(existingLow)) {
    pushUnique(f.hasDragonNoun ? 'curved dragon horns on forehead' : 'curved demon horns protruding from forehead');
  }
  if (!f.negNoTail && (f.hasDemonTailExplicit || /\bsuccubus|incubus|[şs]eytan\s*k[ıi]z|tiefling\b/i.test(raw)) && !/\b(?:demon|devil|succubus|spaded)\s+tail\b/.test(existingLow)) {
    pushUnique('thin pointed demon tail with spade tip');
  }
  if ((f.hasBatWingsExplicit || /\bsuccubus|incubus\b/i.test(raw)) && !/\bwings?\b/.test(existingLow)) {
    pushUnique('leathery bat-like demon wings extending from shoulder blades');
  }

  // Dragon
  if (!f.negNoTail && (f.hasDragonTailExplicit || f.hasDragonNoun) && !/\b(?:dragon|draconic|scaled)\s+tail\b/.test(existingLow)) {
    pushUnique('thick scaled dragon tail');
  }
  if (f.hasScalesExplicit && !/\bscales\b/.test(existingLow)) {
    pushUnique('iridescent scales on skin');
  }

  // Angel / Fairy wings
  if ((f.hasFeatherWingsExplicit || f.hasAngelNoun) && !/\bwings?\b/.test(existingLow)) {
    pushUnique('large white feathered angel wings extending from shoulder blades');
  } else if ((f.hasFairyWingsExplicit || f.hasFairyNoun) && !/\bwings?\b/.test(existingLow)) {
    pushUnique('translucent iridescent fairy wings extending from upper back');
  } else if (f.hasGenericWingsExplicit && !/\bwings?\b/.test(existingLow)) {
    pushUnique(f.hasDemonNoun ? 'leathery bat-like demon wings extending from shoulder blades' : 'large feathered wings extending from shoulder blades');
  }

  // Generic animal ears / tail fallback (when species wasn't specified)
  const alreadyHasAnyEars = traits.some((t) => /\bears?\b/i.test(t));
  const alreadyHasAnyTail = traits.some((t) => /\btails?\b/i.test(t));
  if (!f.negNoEars && f.hasGenericAnimalEars && !alreadyHasAnyEars) {
    pushUnique('animal ears');
  }
  if (!f.negNoTail && f.hasGenericTail && !alreadyHasAnyTail) {
    pushUnique('long animal tail');
  }
  if (f.hasFangsExplicit && !/\bfangs?\b/.test(existingLow)) {
    pushUnique('small sharp fangs');
  }

  return traits;
}

function enrichFantasyTraitsWithContext(baseTags, bodyTags, charName, storyContextText) {
  const cleanBase = normalizeAnimaFragment(baseTags || '');
  const cleanBody = normalizeAnimaFragment(bodyTags || '');
  const currentCombined = `${cleanBase}, ${cleanBody}`;

  // First expand shorthand terms inside base/body tags themselves (e.g. "catgirl" without "cat ears, cat tail")
  const selfTraits = extractCanonicalFantasyTraitsFromText(currentCombined);
  const snippets = charName && storyContextText ? extractCharacterContextSnippets(charName, storyContextText) : [];
  const ctxTraits = snippets.length ? extractCanonicalFantasyTraitsFromText(snippets.join('. ')) : [];
  const mergedWanted = [...selfTraits];
  for (const t of ctxTraits) {
    if (!mergedWanted.some((x) => x.toLowerCase() === t.toLowerCase())) {
      mergedWanted.push(t);
    }
  }
  if (mergedWanted.length === 0) {
    return { baseTags: cleanBase, bodyTags: cleanBody, addedTraits: [] };
  }

  const hasTraitCoverage = (haystack, trait) => {
    const lowHay = haystack.toLowerCase();
    const lowT = trait.toLowerCase();
    if (lowHay.includes(lowT)) return true;
    if (lowT.includes('ears') && /\b(?:cat|feline|fox|wolf|dog|puppy|bunny|rabbit|animal|elf|elven|pointed)\s+ears?\b/.test(lowHay)) return true;
    if (lowT.includes('tail') && /\b(?:cat|feline|fox|wolf|dog|puppy|bunny|rabbit|animal|demon|devil|dragon|scaled|spaded|fluffy|bushy|long)?\s*tails?\b/.test(lowHay)) return true;
    if (lowT.includes('horn') && /\bhorns?\b/.test(lowHay)) return true;
    if (lowT.includes('wing') && /\bwings?\b/.test(lowHay)) return true;
    if (lowT.includes('fang') && /\bfangs?\b/.test(lowHay)) return true;
    if (lowT.includes('scale') && /\bscales\b/.test(lowHay)) return true;
    return false;
  };

  const missingForBase = mergedWanted.filter((t) => !hasTraitCoverage(cleanBase, t));
  const missingForBody = mergedWanted.filter((t) => !hasTraitCoverage(cleanBody, t));
  const addedTraits = [...new Set([...missingForBase, ...missingForBody])];

  const nextBase = missingForBase.length
    ? normalizeAnimaFragment([cleanBase, ...missingForBase].filter(Boolean).join(', '))
    : cleanBase;
  const nextBody = missingForBody.length
    ? normalizeAnimaFragment([cleanBody, ...missingForBody].filter(Boolean).join(', '))
    : cleanBody;

  return { baseTags: nextBase, bodyTags: nextBody, addedTraits };
}

function extractFantasyAnatomyProfile(charObj) {
  const gTag = charObj?.gender_tag || inferGenderTag(charObj?.base_tags || '');
  const baseNoun = inferNoun(gTag, charObj?.base_tags || '');
  const isFemale = baseNoun === 'woman';
  const isMale = baseNoun === 'man';
  const activeForm = charObj?.form?.revealed && charObj?.form?.true ? charObj.form.true : charObj?.form?.appearing;
  const combined = normalizeAnimaFragment(
    [charObj?.base_tags || '', charObj?.body_sheet?.body_tags || '', activeForm || ''].filter(Boolean).join(', ')
  );
  const traits = extractCanonicalFantasyTraitsFromText(combined);
  const f = extractFantasyCategoryFlags(combined);

  const hasAnimalEars = traits.some((t) => /\b(?:cat|feline|fox|wolf|dog|puppy|canine|bunny|rabbit|animal)\s+ears?\b/i.test(t));
  const hasElfEars = traits.some((t) => /\b(?:elf|elven|pointed)\s+ears?\b/i.test(t));
  const hasTail = traits.some((t) => /\btails?\b/i.test(t));
  const hasHorns = traits.some((t) => /\bhorns?\b/i.test(t));
  const hasWings = traits.some((t) => /\bwings?\b/i.test(t));
  const hasDemiHumanTraits = traits.length > 0;
  const hasTopHeadTraits = hasAnimalEars || hasHorns;
  const hasBackOrRearTraits = hasTail || hasWings;

  let demiNoun = baseNoun;
  if (hasDemiHumanTraits) {
    if (f.hasCatNoun || traits.some((t) => /cat|feline/i.test(t))) {
      demiNoun = isFemale ? 'catgirl demi-human woman' : isMale ? 'cat-eared demi-human man' : 'cat demi-human figure';
    } else if (f.hasFoxNoun || traits.some((t) => /fox/i.test(t))) {
      demiNoun = isFemale ? 'foxgirl demi-human woman' : isMale ? 'fox-eared demi-human man' : 'fox demi-human figure';
    } else if (f.hasWolfNoun || traits.some((t) => /wolf/i.test(t))) {
      demiNoun = isFemale ? 'wolf-kin demi-human woman' : isMale ? 'wolf-kin demi-human man' : 'wolf demi-human figure';
    } else if (f.hasBunnyNoun || traits.some((t) => /bunny|rabbit/i.test(t))) {
      demiNoun = isFemale ? 'bunny-eared demi-human woman' : isMale ? 'rabbit-eared demi-human man' : 'rabbit demi-human figure';
    } else if (f.hasDemonNoun || (hasHorns && !f.hasDragonNoun)) {
      demiNoun = isFemale ? 'demon woman' : isMale ? 'demon man' : 'demon figure';
    } else if (f.hasDragonNoun || traits.some((t) => /dragon|draconic/i.test(t))) {
      demiNoun = isFemale ? 'dragonkin woman' : isMale ? 'dragonkin man' : 'dragonkin figure';
    } else if (f.hasAngelNoun || traits.some((t) => /angel|feathered wings/i.test(t))) {
      demiNoun = isFemale ? 'winged angel woman' : isMale ? 'winged angel man' : 'angelic figure';
    } else if (f.hasElfNoun || hasElfEars) {
      demiNoun = isFemale ? 'elf woman' : isMale ? 'elf man' : 'elf figure';
    } else {
      demiNoun = isFemale ? 'demi-human woman' : isMale ? 'demi-human man' : 'demi-human figure';
    }
  }

  const traitSummary = traits.join(', ');
  const directives = [];
  if (hasAnimalEars) {
    const earDesc = traits.find((t) => /\bears?\b/i.test(t)) || 'animal ears';
    directives.push(`Two prominent ${earDesc} grow above the hairline with generous empty studio headroom above the ear tips and a human face and normal human skin`);
  } else if (hasElfEars) {
    const elfDesc = traits.find((t) => /\bears?\b/i.test(t)) || 'long pointed elf ears';
    directives.push(`Distinct ${elfDesc} protrude visibly through the hair on both sides of the head`);
  }
  if (hasHorns) {
    const hornDesc = traits.find((t) => /\bhorns?\b/i.test(t)) || 'curved horns';
    directives.push(`Distinct ${hornDesc} grow visibly from the forehead/temples with generous empty studio headroom above the horn tips`);
  }
  if (hasTail) {
    const tailDesc = traits.find((t) => /\btails?\b/i.test(t)) || 'long tail';
    directives.push(`CRITICAL REAR ANATOMY: A ${tailDesc} grows naturally from the base of the spine/lower back and curves visibly out to the side past the hip so the entire tail silhouette is unobstructed against the light grey studio background`);
  }
  if (hasWings) {
    const wingDesc = traits.find((t) => /\bwings?\b/i.test(t)) || 'large wings';
    directives.push(`Two symmetrical ${wingDesc} extend clearly outward from the upper shoulder blades on both sides against the light grey background`);
  }

  const shortTags = [];
  for (const t of traits) {
    const low = t.toLowerCase();
    if (low.includes('cat') && low.includes('ear')) shortTags.push('cat ears');
    else if (low.includes('cat') && low.includes('tail')) shortTags.push('cat tail');
    else if (low.includes('fox') && low.includes('ear')) shortTags.push('fox ears');
    else if (low.includes('fox') && low.includes('tail')) shortTags.push('fox tail');
    else if (low.includes('wolf') && low.includes('ear')) shortTags.push('wolf ears');
    else if (low.includes('wolf') && low.includes('tail')) shortTags.push('wolf tail');
    else if (low.includes('dog') && low.includes('ear')) shortTags.push('dog ears');
    else if (low.includes('dog') && low.includes('tail')) shortTags.push('dog tail');
    else if ((low.includes('bunny') || low.includes('rabbit')) && low.includes('ear')) shortTags.push('rabbit ears');
    else if ((low.includes('bunny') || low.includes('rabbit')) && low.includes('tail')) shortTags.push('rabbit tail');
    else if (low.includes('elf') || low.includes('pointed ears')) shortTags.push('pointed elf ears');
    else if (low.includes('demon') && low.includes('tail')) shortTags.push('demon tail');
    else if (low.includes('dragon') && low.includes('tail')) shortTags.push('dragon tail');
    else if (low.includes('horn')) shortTags.push('horns');
    else if (low.includes('wing')) shortTags.push('wings');
    else if (low.includes('ear')) shortTags.push('animal ears');
    else if (low.includes('tail')) shortTags.push('animal tail');
    else if (low.includes('fang')) shortTags.push('fangs');
    else if (low.includes('scale')) shortTags.push('scales');
  }
  if (hasAnimalEars) {
    shortTags.unshift('kemonomimi mode');
  }

  return {
    traits,
    shortTags: [...new Set(shortTags)],
    traitSummary,
    hasDemiHumanTraits,
    hasTopHeadTraits,
    hasBackOrRearTraits,
    hasAnimalEars,
    hasElfEars,
    hasTail,
    hasHorns,
    hasWings,
    demiNoun,
    bodySheetAnatomyDirective: directives.join('. '),
  };
}

function stripNumericHeightTokens(text) {
  return String(text || '')
    .replace(/\b(?:1\d{2}|2[0-3]\d)\s*cm\b/gi, '')
    .replace(/\s*,\s*,+/g, ',')
    .replace(/\s{2,}/g, ' ')
    .replace(/^[\s,;]+|[\s,;]+$/g, '')
    .trim();
}

function buildCanonicalCharacterIdentityProfile(charObj) {
  const gTag = charObj?.gender_tag || inferGenderTag(charObj?.base_tags || '');
  const isFemale = gTag.includes('girl') || gTag.includes('woman') || gTag.includes('female');
  const isMale = gTag.includes('boy') || gTag.includes('man') || gTag.includes('male');
  const cleanBase = normalizeAnimaFragment(charObj?.base_tags || '');
  const cleanBody = normalizeAnimaFragment(charObj?.body_sheet?.body_tags || '');

  // Merge both base_tags AND body_tags without losing details when base_tags is sparse (e.g. only "jet black hair")
  const rawSegments = [...cleanBase.split(','), ...cleanBody.split(',')]
    .map((s) => normalizeAnimaFragment(s))
    .filter(Boolean);
  const seenSegs = new Set();
  const mergedSegments = [];
  for (const seg of rawSegments) {
    const key = seg.toLowerCase();
    if (!seenSegs.has(key)) {
      seenSegs.add(key);
      mergedSegments.push(seg);
    }
  }
  const mergedCombined = mergedSegments.join(', ');

  let hairPhrase = extractHairPhrase(cleanBase) || extractHairPhrase(cleanBody);
  if (hairPhrase && !/\b(short|long|medium|shoulder-length|waist-length|chin-length|very long|cropped|ponytail|braided|twintails|bob)\b/i.test(hairPhrase)) {
    // Lock an explicit hair length so SDXL doesn't randomly flip between a buzzcut on outfit sheets and waist-length hair in scenes!
    const lengthInCombined = mergedCombined.match(/\b(very long|waist-length|shoulder-length|medium-length|chin-length|short|long)\s+(?:[^\s,]+\s+){0,2}hair\b/i);
    if (lengthInCombined) {
      hairPhrase = normalizeAnimaFragment(lengthInCombined[0]);
    } else {
      hairPhrase = isMale ? `short ${hairPhrase}` : `long ${hairPhrase}`;
    }
  }

  const hasExplicitSkin = /\b(fair skin|pale skin|tan skin|tanned skin|olive skin|dark skin|brown skin|peach skin|porcelain skin|natural skin|warm skin)\b/i.test(mergedCombined);
  const skinTag = hasExplicitSkin ? '' : 'natural fair skin';

  const isExplicitlyChild = /\b(child|kid|little girl|little boy|loli|shota|1[0-4]\s*years?\s*old|küçük çocuk)\b/i.test(mergedCombined);
  const maturityTag = isExplicitlyChild
    ? ''
    : isMale
      ? 'adult man, mature male, masculine face, muscular male build'
      : isFemale
        ? 'adult woman, mature female, proportional adult female body'
        : 'adult figure';

  const heightProfile = getCharacterHeightProfile(charObj);
  // In WAI-Illustrious-SDXL, words like "small-bodied" or "petite 148cm" without "adult woman" trigger child/loli proportions!
  const waiSafeHeightTag = isMale
    ? (heightProfile.cm >= 180 ? 'tall, broad shoulders, muscular build' : 'athletic male build')
    : isExplicitlyChild
      ? stripNumericHeightTokens(heightProfile.shortLabel)
      : heightProfile.cm <= 156
        ? 'short adult woman, slender curvy adult figure'
        : heightProfile.cm >= 175
          ? 'tall adult woman, long legs, slender curvy figure'
          : 'slender curvy adult female figure';

  const fullIdentityDesc = [
    hairPhrase,
    maturityTag,
    skinTag,
    mergedCombined,
  ]
    .filter(Boolean)
    .join(', ');

  return {
    gTag,
    isFemale,
    isMale,
    hairPhrase,
    skinTag,
    maturityTag,
    waiSafeHeightTag,
    mergedCombined,
    waiMergedCombined: stripNumericHeightTokens(mergedCombined),
    fullIdentityDesc,
  };
}

function getAntiFurryKemonomimiNegativeTags(fantasy, isWai = true) {
  if (!fantasy?.hasAnimalEars && !fantasy?.hasTail) return '';
  return isWai
    ? '(furry:1.45), (anthro:1.45), (animal face:1.4), (animal snout:1.4), (animal muzzle:1.4), (cat nose:1.35), (animal nose:1.35), (body fur:1.4), (fur-covered body:1.4), (yellow fur skin:1.4), (animal on head:1.45), (cat on head:1.45), (pet on head:1.4), (mascot on head:1.4), (four ears:1.35), (human ears with animal ears:1.3)'
    : 'furry, anthro, anthropomorphic animal, animal face, animal snout, animal muzzle, cat nose, fur-covered body, body fur, animal sitting on head, cat on head, four ears, duplicate ears';
}

function cleanLocationTitle(rawLoc) {
  const norm = normalizeAnimaFragment(rawLoc || '');
  if (!norm) return '';
  // Strip verbose paragraph explanations after ' - ' or ' — ' so location title stays concise
  const splitDash = norm.split(/\s+[-–—]\s+/);
  if (splitDash[0] && splitDash[0].length >= 3 && splitDash[0].length <= 65) {
    return splitDash[0].trim();
  }
  return norm.length > 70 ? norm.slice(0, 70).trim() : norm;
}

const STORY_EXPLICIT_OUTFIT_CHANGE_RE =
  /(?:giy(?:di|indi|iyor|ecek|ip|mi[şs]|inmi[şs]|iniyor)|ku[şs]an(?:d[ıi]|ıyor|m[ıi][şs]|ıp)|üzerine\s*(?:geçir|al|giy)|(?:k[ıi]yafet|elbise|giysi|üst|üzeri?|z[ıi]rh|kostüm)(?:ini|lerini|ni|nı|i|ı)?\s*(?:de[ğg]i[şs]tir|de[ğg]i[şs]|giy|[çc][ıi]kar|yenile)|k[ıi]yafet\s*de[ğg]i[şs]imi|üzeri?ni\s*de[ğg]i[şs]|yeniden\s*giyin|[çc][ıi]kar[ıi]p[\s\S]{0,60}giy|soyun(?:du|uyor|up|mu[şs])|[çc][ıi]plak\s*kal|changed?\s+(?:clothes|outfit|into)|put\s+on|wearing\s+(?:a\s+)?new|switched?\s+outfit|dressed\s+in|took\s+off\s+(?:her|his|their)\s+(?:clothes|dress|armor|shirt|top|skirt|trousers|pants)|stripped|undressed)/i;

const STORY_EXPLICIT_OUTFIT_DAMAGE_RE =
  /(?:y[ıi]rt(?:[ıi]ld[ıi]|[ıi]lm[ıi][şs]|t[ıi])|par[çc]ala(?:nd[ıi]|d[ıi]|nm[ıi][şs])|s[öo]k[üu]l|d[üu]ğme(?:leri|sini)?\s*(?:a[çc]|kop)|fermuar(?:[ıi]n[ıi])?\s*(?:a[çc]|indir)|s[ıi]y[ıi]r|indir(?:di|ip)|[çc][ıi]kar(?:d[ıi]|[ıi]p)|torn|ripped|shredded|tattered|unbuttoned|unzipped|pulled\s+down|pushed\s+aside|half[-\s]*off)/i;

function applyPass2Delta(prevRegistry, delta, storyContextText = '') {
  const reg = cloneRegistry(prevRegistry);
  reg.turn_count += 1;

  if (delta.is_world_setup) {
    reg.lore_initialized = true;
    if (delta.world_lore_summary && !reg.world.lore) {
      reg.world.lore = delta.world_lore_summary.trim();
    }
  }

  const incomingLoc = cleanLocationTitle(delta.loc || '');
  if (incomingLoc) {
    if (!reg.loc || delta.location_changed === true) {
      reg.loc = incomingLoc;
    }
  }
  if (delta.pose) reg.pose = normalizeAnimaFragment(delta.pose);
  if (Array.isArray(delta.scenes) && delta.scenes.length) {
    reg.scenes = delta.scenes.slice(0, 2);
    const lastAngle = delta.scenes[delta.scenes.length - 1]?.camera_angle;
    if (lastAngle) reg.last_camera_angle = String(lastAngle);
  }

  const seenNames = new Set();

  for (const item of delta.present_characters || []) {
    const rawSafeName = String(item.name || '').trim().replace(/\s+/g, '_');
    if (!rawSafeName) continue;
    const matchedKey = findCanonicalCharacterKey(reg.characters, rawSafeName);
    const safeName = matchedKey || rawSafeName;
    seenNames.add(safeName);

    let charObj = reg.characters[safeName];
    const isNewChar = !charObj;
    const hairContext = `${reg.world?.lore || ''}\n${storyContextText || ''}`;

    const rawIncomingWearPre = Array.isArray(item.wear_set)
      ? item.wear_set.map(normalizeAnimaFragment).filter((w) => w && !/^(nude|none|bare|unclothed)$/i.test(w))
      : [];

    if (!charObj) {
      const inferredGTag = inferGenderTag(item.base_tags || '', item.gender_tag || '');
      const baseWithContextHair = enrichBaseTagsWithContextHair(item.base_tags || '', safeName, hairContext);
      const baseHairReady = ensureDistinctHairColorForCharacter(baseWithContextHair, inferredGTag, reg.characters, safeName);
      const rawBodyTags = enrichBodyTagsWithContextHeight(item.body_details || '', baseHairReady, safeName, hairContext);
      const fantasyEnriched = enrichFantasyTraitsWithContext(baseHairReady, rawBodyTags, safeName, hairContext);
      const baseTags = fantasyEnriched.baseTags;
      const bodyTags = fantasyEnriched.bodyTags;
      const resolvedSpecies =
        item.species === 'other' && (rawIncomingWearPre.length > 0 || extractCanonicalFantasyTraitsFromText(`${baseTags}, ${bodyTags}`).length > 0)
          ? 'human'
          : item.species === 'other'
            ? 'other'
            : 'human';
      charObj = normalizeCharacterRecord(
        {
          name: safeName,
          species: resolvedSpecies,
          gender_tag: inferGenderTag(baseTags, item.gender_tag || ''),
          base_tags: baseTags,
          wear: [],
          accessories: [],
          marks: [],
          props: [],
          body_sheet: {
            ...createEmptyBodySheet(bodyTags),
            needs_regen: true,
          },
          wardrobe: {},
          active_outfit_id: null,
          is_nude: false,
          last_loc: reg.loc,
          status: 'present',
        },
        safeName
      );
      reg.characters[safeName] = charObj;
    } else {
      if (!charObj.base_tags && item.base_tags) {
        charObj.base_tags = enrichBaseTagsWithContextHair(item.base_tags, safeName, hairContext);
      } else if (charObj.base_tags) {
        const existingHair = extractHairPhrase(charObj.base_tags);
        const allowHairUpdate = !existingHair || Boolean(delta.is_world_setup) || (reg.turn_count || 0) <= 1;
        if (allowHairUpdate) {
          const prevHairFam = getHairColorFamily(existingHair);
          const enriched = enrichBaseTagsWithContextHair(
            charObj.base_tags,
            safeName,
            `${item.base_tags || ''}\n${reg.world?.lore || ''}`
          );
          const withDistinct = ensureDistinctHairColorForCharacter(enriched, charObj.gender_tag, reg.characters, safeName);
          if (withDistinct !== charObj.base_tags) {
            const nextHairFam = getHairColorFamily(extractHairPhrase(withDistinct));
            charObj.base_tags = withDistinct;
            if (!charObj.body_sheet.image_file || (prevHairFam !== nextHairFam && (reg.turn_count || 0) <= 2)) {
              charObj.body_sheet.needs_regen = true;
              charObj.body_sheet.skip_prev_ref = true;
            }
          }
        }
      }
      if (!charObj.body_sheet.body_tags && (item.body_details || item.base_tags)) {
        charObj.body_sheet.body_tags = enrichBodyTagsWithContextHeight(item.body_details || '', charObj.base_tags || item.base_tags || '', safeName, hairContext);
      } else {
        charObj.body_sheet.body_tags = stripCorruptedHeightBoilerplate(charObj.body_sheet.body_tags, charObj.gender_tag);
      }
      const existingFantasyMissing = !extractFantasyAnatomyProfile(charObj).hasDemiHumanTraits;
      if (delta.is_world_setup || (reg.turn_count || 0) <= 2 || item.form_revealed || existingFantasyMissing) {
        const fantasyContextCombined = `${hairContext}\n${item.base_tags || ''} ${item.body_details || ''}`;
        const fantasyEnriched = enrichFantasyTraitsWithContext(charObj.base_tags, charObj.body_sheet.body_tags, safeName, fantasyContextCombined);
        if (fantasyEnriched.addedTraits.length > 0) {
          charObj.base_tags = fantasyEnriched.baseTags;
          charObj.body_sheet.body_tags = fantasyEnriched.bodyTags;
          charObj.body_sheet.needs_regen = true;
          charObj.body_sheet.skip_prev_ref = true;
          const actOut = charObj.active_outfit_id ? charObj.wardrobe?.[charObj.active_outfit_id] : null;
          if (actOut) {
            actOut.needs_regen = true;
            actOut.skip_prev_ref = true;
          }
        }
      }
      if (charObj.species === 'other' && (rawIncomingWearPre.length > 0 || extractFantasyAnatomyProfile(charObj).hasDemiHumanTraits)) {
        charObj.species = 'human';
      }
      if (!charObj.gender_tag || charObj.gender_tag === '1other') {
        charObj.gender_tag = inferGenderTag(charObj.base_tags || item.base_tags || '', item.gender_tag || '');
      }
    }

    charObj.status = 'present';
    if (reg.loc) charObj.last_loc = reg.loc;

    // 1. Body marks & injuries: split transient skin effects vs permanent anatomical marks
    const incomingBodyMarksAdd = [...(item.body_marks_add || []), ...(item.marks_add || [])];
    const incomingBodyMarksRem = [...(item.body_marks_remove || []), ...(item.marks_remove || [])];
    if (incomingBodyMarksRem.length) {
      charObj.body_sheet.permanent_marks = mergeRemoveList(charObj.body_sheet.permanent_marks, incomingBodyMarksRem);
    }
    const turnTransAdds = [];
    if (incomingBodyMarksAdd.length) {
      const permAdds = [];
      for (const mk of incomingBodyMarksAdd) {
        const cleanMk = normalizeAnimaFragment(mk);
        if (!cleanMk) continue;
        if (isTransientBodyMark(cleanMk)) turnTransAdds.push(cleanMk);
        else permAdds.push(cleanMk);
      }
      if (permAdds.length) {
        charObj.body_sheet.permanent_marks = mergeAddList(charObj.body_sheet.permanent_marks, permAdds);
      }
    }
    // Replace transient_marks per turn so old sweat/sparks from previous turns never stick forever!
    charObj.body_sheet.transient_marks = turnTransAdds;
    charObj.marks = mergeAddList([], [...charObj.body_sheet.permanent_marks]);

    // CRITICAL LOCK: Once a character's body_sheet.image_file exists on disk, NEVER automatically re-generate it on regular turns
    // unless their true monster/supernatural form is newly revealed (or user clicks manual regen in UI).
    if (!charObj.body_sheet.image_file) {
      charObj.body_sheet.needs_regen = true;
    }

    // 2. Accessories (tracked cleanly without triggering full outfit image regeneration)
    if (Array.isArray(item.accessories_remove) && item.accessories_remove.length) {
      charObj.accessories = mergeRemoveList(charObj.accessories, item.accessories_remove);
    }
    if (Array.isArray(item.accessories_add) && item.accessories_add.length) {
      charObj.accessories = mergeAddList(charObj.accessories, item.accessories_add);
    }

    // 3. Wardrobe & Outfit Action handling (with strict anti-redundant-regen lock for existing characters)
    let action =
      item.outfit_action ||
      (item.outfit_changed_completely ? 'new_outfit' : isNewChar && item.wear_set?.length ? 'new_outfit' : 'keep');

    const rawIncomingWearSet = Array.isArray(item.wear_set)
      ? item.wear_set.map(normalizeAnimaFragment).filter((w) => w && !/^(nude|none|bare|unclothed)$/i.test(w))
      : [];
    const outfitContextText = `${reg.world?.lore || ''} ${reg.world?.genre || ''} ${reg.loc || ''} ${storyContextText || ''}`;
    const incomingWearSet = rawIncomingWearSet.length > 0
      ? ensureCompleteFootwear(rawIncomingWearSet, charObj, outfitContextText)
      : [];

    // Guard: if Pass-2 extracted new non-nude garments in wear_set yet mistakenly emitted 'undress_nude' (e.g. "eski kıyafetini çıkarıp yenisini giydi"), treat it as 'new_outfit'!
    if (action === 'undress_nude' && incomingWearSet.length > 0) {
      action = 'new_outfit';
    }

    const hasExistingWardrobe = !isNewChar && Object.keys(charObj.wardrobe || {}).length > 0;
    if (hasExistingWardrobe && (action === 'new_outfit' || action === 'switch_outfit')) {
      const matchedExistingId = findMatchingOutfitId(charObj, item.outfit_label, incomingWearSet);
      if (matchedExistingId && charObj.wardrobe[matchedExistingId]) {
        charObj.active_outfit_id = matchedExistingId;
        charObj.is_nude = false;
        charObj.wear = [...charObj.wardrobe[matchedExistingId].pieces];
        if (!charObj.wardrobe[matchedExistingId].current_image_file) {
          charObj.wardrobe[matchedExistingId].needs_regen = true;
        }
        action = 'keep';
      } else if (!STORY_EXPLICIT_OUTFIT_CHANGE_RE.test(storyContextText || '') && !charObj.is_nude && charObj.active_outfit_id) {
        // LLM re-summarized the current outfit as "new_outfit" even though no clothing change occurred in the story! Lock to current outfit.
        action = 'keep';
      }
    }
    if (hasExistingWardrobe && action === 'modify' && !STORY_EXPLICIT_OUTFIT_DAMAGE_RE.test(storyContextText || '') && !STORY_EXPLICIT_OUTFIT_CHANGE_RE.test(storyContextText || '')) {
      action = 'keep';
    }

    if (action === 'undress_nude') {
      charObj.is_nude = true;
      charObj.active_outfit_id = null;
      charObj.wear = [];
    } else if (action === 'switch_outfit') {
      const matchedId = findMatchingOutfitId(charObj, item.outfit_label, incomingWearSet);
      if (matchedId && charObj.wardrobe[matchedId]) {
        charObj.active_outfit_id = matchedId;
        charObj.is_nude = false;
        const switched = charObj.wardrobe[matchedId];
        charObj.wear = [...switched.pieces];
        charObj.accessories = mergeAddList(switched.accessories, charObj.accessories);
      } else if (incomingWearSet.length > 0) {
        const nextNum = Object.keys(charObj.wardrobe).length + 1;
        const label = item.outfit_label || `Kıyafet ${nextNum}`;
        const slug = slugifyId(label, `outfit_${nextNum}`);
        const newId = charObj.wardrobe[slug] ? `${slug}_${nextNum}` : slug;
        const now = new Date().toISOString();
        charObj.wardrobe[newId] = {
          id: newId,
          label,
          pieces: incomingWearSet,
          accessories: [...charObj.accessories],
          condition_tags: [],
          base_image_file: null,
          current_image_file: null,
          last_rendered_signature: '',
          version: 0,
          needs_regen: true,
          created_at: now,
          updated_at: now,
        };
        charObj.active_outfit_id = newId;
        charObj.is_nude = false;
        charObj.wear = [...incomingWearSet];
      }
    } else if (action === 'new_outfit' || (incomingWearSet.length > 0 && Object.keys(charObj.wardrobe).length === 0)) {
      if (incomingWearSet.length > 0) {
        const existingId = findMatchingOutfitId(charObj, item.outfit_label, incomingWearSet);
        if (existingId && charObj.wardrobe[existingId]) {
          charObj.active_outfit_id = existingId;
          charObj.is_nude = false;
          charObj.wear = [...charObj.wardrobe[existingId].pieces];
        } else {
          const nextNum = Object.keys(charObj.wardrobe).length + 1;
          const label = item.outfit_label || `Kıyafet ${nextNum}`;
          const slug = slugifyId(label, `outfit_${nextNum}`);
          const newId = charObj.wardrobe[slug] ? `${slug}_${nextNum}` : slug;
          const now = new Date().toISOString();
          charObj.wardrobe[newId] = {
            id: newId,
            label,
            pieces: incomingWearSet,
            accessories: [...charObj.accessories],
            condition_tags: [],
            base_image_file: null,
            current_image_file: null,
            last_rendered_signature: '',
            version: 0,
            needs_regen: true,
            created_at: now,
            updated_at: now,
          };
          charObj.active_outfit_id = newId;
          charObj.is_nude = false;
          charObj.wear = [...incomingWearSet];
        }
      } else if (isNewChar && charObj.species !== 'other') {
        const rawWearEmpty = !Array.isArray(item.wear_set) || item.wear_set.length === 0;
        const explicitNude = Array.isArray(item.wear_set) && item.wear_set.some((w) => /^(nude|none|bare|unclothed)$/i.test(String(w).trim()));
        if (explicitNude) {
          charObj.is_nude = true;
        } else if (rawWearEmpty) {
          const fallbackPieces = ['dark fitted tunic', 'dark tailored trousers', 'leather belt', 'sturdy leather boots'];
          const now = new Date().toISOString();
          charObj.wardrobe.outfit_1 = {
            id: 'outfit_1',
            label: item.outfit_label || 'Varsayılan Kıyafet',
            pieces: fallbackPieces,
            accessories: [...charObj.accessories],
            condition_tags: [],
            base_image_file: null,
            current_image_file: null,
            last_rendered_signature: '',
            version: 0,
            needs_regen: true,
            created_at: now,
            updated_at: now,
          };
          charObj.active_outfit_id = 'outfit_1';
          charObj.is_nude = false;
          charObj.wear = [...fallbackPieces];
        }
      }
    }

    // Apply piece and structural condition deltas ONLY when action === 'modify' (never when action === 'keep'!)
    const allowPieceEdits = action === 'modify';
    const modifyUsesIncomingWearSet = allowPieceEdits && incomingWearSet.length > 0 && (!Array.isArray(item.wear_add) || item.wear_add.length === 0);
    const hasPieceDelta = allowPieceEdits && (
      modifyUsesIncomingWearSet ||
      (Array.isArray(item.wear_remove) && item.wear_remove.length > 0) ||
      (Array.isArray(item.wear_add) && item.wear_add.length > 0)
    );
    const condAddsClean = allowPieceEdits
      ? (item.outfit_condition_add || [])
          .map(normalizeAnimaFragment)
          .filter((s) => isValidStructuralGarmentCondition(s))
      : [];
    const hasCondDelta =
      allowPieceEdits && (
        condAddsClean.length > 0 ||
        (Array.isArray(item.outfit_condition_remove) && item.outfit_condition_remove.length > 0)
      );

    if (!charObj.is_nude && charObj.species !== 'other' && (hasPieceDelta || hasCondDelta || charObj.active_outfit_id)) {
      if (charObj.active_outfit_id || hasPieceDelta || hasCondDelta) {
        const activeOutfit = ensureActiveOutfit(charObj, item.outfit_label || 'Aktif Kıyafet');
        // Clean out any legacy body/sweat/hair noise from condition_tags without triggering a regen
        activeOutfit.condition_tags = (activeOutfit.condition_tags || []).filter((c) => isValidStructuralGarmentCondition(c));

        if (modifyUsesIncomingWearSet) {
          activeOutfit.pieces = [...incomingWearSet];
          activeOutfit.skip_prev_ref = true;
          activeOutfit.base_image_file = null;
        } else {
          if (allowPieceEdits && Array.isArray(item.wear_remove) && item.wear_remove.length) {
            activeOutfit.pieces = mergeRemoveList(activeOutfit.pieces, item.wear_remove);
          }
          if (allowPieceEdits && Array.isArray(item.wear_add) && item.wear_add.length) {
            const cleanAdds = item.wear_add.filter((w) => !/^(nude|none|bare|unclothed)$/i.test(w));
            activeOutfit.pieces = mergeAddList(activeOutfit.pieces, cleanAdds);
          }
          if (hasPieceDelta) {
            // Piece composition changed — dress cleanly onto body_sheet so replaced garments don't ghost behind old outfit pixels
            activeOutfit.skip_prev_ref = true;
            activeOutfit.base_image_file = null;
          }
        }
        if (allowPieceEdits && Array.isArray(item.outfit_condition_remove) && item.outfit_condition_remove.length) {
          activeOutfit.condition_tags = mergeRemoveList(activeOutfit.condition_tags, item.outfit_condition_remove);
        }
        if (condAddsClean.length) {
          activeOutfit.condition_tags = mergeAddList(activeOutfit.condition_tags, condAddsClean);
        }
        activeOutfit.accessories = [...charObj.accessories];
        activeOutfit.updated_at = new Date().toISOString();

        if (activeOutfit.pieces.length === 0 && activeOutfit.accessories.length === 0) {
          charObj.is_nude = true;
          charObj.active_outfit_id = null;
          charObj.wear = [];
        } else {
          charObj.wear = [...activeOutfit.pieces];
          const sig = computeOutfitSignature(activeOutfit);
          if (!activeOutfit.current_image_file) {
            activeOutfit.needs_regen = true;
          } else if ((hasPieceDelta || hasCondDelta) && sig !== activeOutfit.last_rendered_signature) {
            activeOutfit.needs_regen = true;
          }
        }
      }
    }

    // Filter out transient spark/glow/sweat noise from persistent props so hands aren't forced to hold old sparks forever
    charObj.props = (charObj.props || []).filter((p) => !/\b(spark|sparks|residue|glow|aura|breath|sweat)\b/i.test(p));
    if (Array.isArray(item.props_remove) && item.props_remove.length) {
      charObj.props = mergeRemoveList(charObj.props, item.props_remove);
    }
    if (Array.isArray(item.props_add) && item.props_add.length) {
      const cleanProps = item.props_add
        .map(normalizeAnimaFragment)
        .filter((p) => p && !/\b(spark|sparks|residue|glow|aura|breath|sweat)\b/i.test(p));
      charObj.props = mergeAddList(charObj.props, cleanProps);
    }
    if (item.form_revealed === true && !charObj.form.revealed) {
      charObj.form.revealed = true;
      charObj.body_sheet.needs_regen = true;
    }

    charObj.ref_image = charObj.body_sheet.image_file || charObj.ref_image;
    charObj.outfit_modified = Boolean(
      charObj.active_outfit_id && charObj.wardrobe[charObj.active_outfit_id]?.condition_tags?.length
    );
  }

  for (const [, c] of Object.entries(reg.characters)) {
    if (!seenNames.has(c.name)) {
      c.status = 'offscreen';
    }
  }

  if (delta.episode_fact && delta.episode_fact.trim()) {
    const cleanFact = delta.episode_fact.trim();
    const lastFact = reg.episode_facts[reg.episode_facts.length - 1];
    if (!lastFact || lastFact.summary.toLowerCase() !== cleanFact.toLowerCase()) {
      reg.episode_facts.push({
        id: `fact_${reg.turn_count}_${Date.now()}`,
        turn: reg.turn_count,
        characters: Array.from(seenNames),
        summary: cleanFact,
        createdAt: new Date().toISOString(),
      });
      if (reg.episode_facts.length > 60) {
        reg.episode_facts = reg.episode_facts.slice(-60);
      }
    }
  }

  return reg;
}

function buildCurrentStateInjection(reg, userName = '', userPersona = null) {
  const present = [];
  const offscreen = [];

  for (const [name, c] of Object.entries(reg?.characters || {})) {
    const activeOutfit = c.active_outfit_id ? c.wardrobe?.[c.active_outfit_id] : null;
    const wearStr = c.is_nude
      ? 'nude / unclothed'
      : activeOutfit
        ? `${activeOutfit.label}: ${activeOutfit.pieces.join(', ') || 'none'}${activeOutfit.condition_tags?.length ? ` (${activeOutfit.condition_tags.join(', ')})` : ''}`
        : c.wear?.length
          ? c.wear.join(', ')
          : 'none';
    const accStr = c.accessories?.length ? ` | ACCESSORIES: ${c.accessories.join(', ')}` : '';
    const marksStr = c.marks?.length ? ` | BODY MARKS/INJURIES: ${c.marks.join(', ')}` : '';
    const propsStr = c.props?.length ? ` | PROPS: ${c.props.join(', ')}` : '';
    const wardrobeNames = Object.values(c.wardrobe || {}).map((w) => w.label);
    const wardStr = wardrobeNames.length ? ` | WARDROBE: [${wardrobeNames.join(', ')}]` : '';
    const formStr = c.form?.revealed && c.form?.true ? ` | TRUE FORM: ${c.form.true}` : '';

    if (c.status === 'offscreen') {
      offscreen.push(`${name} (last seen: ${c.last_loc || reg.loc || 'unknown'} | wear: ${wearStr}${accStr}${marksStr})`);
    } else {
      present.push(`${name} [BASE: ${c.base_tags || 'locked'} | WEAR: ${wearStr}${accStr}${marksStr}${propsStr}${wardStr}${formStr}]`);
    }
  }

  const recentFacts = (reg?.episode_facts || []).slice(-6).map((f) => `- [Turn ${f.turn}] ${f.summary}`);
  const lines = [];

  const safeUser = String(userName || userPersona?.name || '').trim();
  const hasPersonaDesc = Boolean(String(userPersona?.description || '').trim());
  if (!reg?.lore_initialized && Object.keys(reg?.characters || {}).length === 0 && safeUser) {
    lines.push('[BAŞLANGIÇ KARAKTER & LORE KURALI]');
    lines.push(
      hasPersonaDesc
        ? `Oyuncu karakteri ${safeUser} için Persona tanımına sadık kal; eğer eksikse görünüşünü/kıyafetini evrene uygun şekilde somutlaştır.`
        : `Aksi mesajda açıkça belirtilmedikçe ${safeUser} VARSAYILAN OLARAK ERKEKTİR. Lore/karakter listesi yazarken ${safeUser} için "(Kullanıcı tarafından belirlenecek karakter özellikleri)" gibi boş şablonlar YAZMA; ${safeUser}'in erkek fiziksel görünümünü (yüz, saç, göz, vücut yapısı) ve başlangıç kıyafetini evrene uygun biçimde bizzat yaratıp yaz.`
    );
    lines.push(
      'KIYAFET BÜTÜNLÜĞÜ: Her giyinik karakterin kıyafet tanımında mutlaka ayakkabı (bot, çizme, topuklu ayakkabı, spor/deri ayakkabı vb.) ve elbise/etek/korse giyiyorsa çorap/jartiyer (dantel/file/diz üstü/külotlu çorap vb.) detaylarını da açıkça yaz; lore veya sahne özellikle gerektirmiyorsa (yatak, banyo, sahil, çıplaklık) karakterleri asla çıplak ayak bırakma.'
    );
    lines.push('');
  }

  if (reg?.world?.lore) {
    lines.push(`[WORLD LORE — ${reg.world.genre || 'RPG'} | Tone: ${reg.world.tone || 'immersive'}]`);
    if (reg.world.mystery) lines.push(`Mystery: ${reg.world.mystery}`);
    lines.push(reg.world.lore);
    const secrets = Object.values(reg.characters || {})
      .filter((c) => c.secret)
      .map((c) => `- ${c.name} (GİZLİ — doğrudan söyleme, sadece ima et): ${c.secret}`);
    if (secrets.length) {
      lines.push('Hidden Character Notes:');
      lines.push(...secrets);
    }
    lines.push('');
  }

  if (reg?.loc || present.length || offscreen.length) {
    lines.push('[CURRENT STATE — TREAT AS ABSOLUTE TRUTH]');
    lines.push(`LOC: ${reg.loc || 'current scene'}`);
    lines.push(`PRESENT: ${present.length ? present.join(' ; ') : 'none'}`);
    lines.push(`OFFSCREEN: ${offscreen.length ? offscreen.join(' ; ') : 'none'}`);
  }

  if (recentFacts.length) {
    lines.push('RECENT EPISODIC MEMORY:');
    lines.push(...recentFacts);
  }

  return lines.join('\n').trim();
}

function buildBodySheetPrompt(charObj, cfg, existingRefImage = null, opts = {}) {
  const { retryStrongFantasyTraits = false } = opts;
  const engineMode = normalizeEngineMode(cfg?.engineMode);
  const isWai = engineMode === 'wai_illustrious_v17';
  const isQwenOmni = engineMode === 'qwen21_omni';
  const gTag = charObj.gender_tag || inferGenderTag(charObj.base_tags);
  const noun = inferNoun(gTag, charObj.base_tags);
  const fantasy = extractFantasyAnatomyProfile(charObj);
  const subjectNoun = fantasy.demiNoun || noun;
  const activeForm = charObj.form?.revealed && charObj.form?.true ? charObj.form.true : charObj.form?.appearing;
  const allMarks = [...(charObj.body_sheet?.permanent_marks || [])]
    .map(normalizeAnimaFragment)
    .filter(Boolean);
  const heightProfile = getCharacterHeightProfile(charObj);
  const fallbackNounDesc = noun === 'woman'
    ? 'young adult woman, defined facial features, chestnut brown hair, expressive eyes, natural fair skin, balanced proportional female build'
    : noun === 'man'
      ? 'young adult man, defined jawline, chestnut brown hair, sharp expressive eyes, natural skin tone, balanced athletic male build'
      : 'young adult figure, clear facial features, balanced proportional build';
  const idProfile = buildCanonicalCharacterIdentityProfile(charObj);
  const bodyDesc = idProfile.mergedCombined || fallbackNounDesc;
  const faceDesc = idProfile.fullIdentityDesc || bodyDesc;
  const hairPhrase = idProfile.hairPhrase;
  const opposingHairNeg = getOpposingHairNegativeTags(hairPhrase);
  const styleClean = stripTrailingPunct(normalizeAnimaFragment(cfg.stylePrefix));
  const loraTriggers = collectLoraTriggerString(cfg, 'card');
  const framingHint = fantasy.hasTopHeadTraits
    ? `${heightProfile.refFramingHint.replace(/nearly filling the vertical frame/gi, 'centered vertically inside the frame')}, with generous empty grey studio headroom above the top of the ears/horns so the ear tips and horns fit completely inside the frame without cropping`
    : heightProfile.refFramingHint;
  const tailPoseDesc = fantasy.hasTail
    ? `standing naturally facing the camera with a slight three-quarter hip turn and relaxed arms at sides so the ${fantasy.traits.find((t) => /\btails?\b/i.test(t)) || 'tail'} attached at the lower back curves clearly out to the side past the hip in full unobstructed view`
    : 'standing naturally facing the camera with relaxed arms at sides';

  const antiFurryNeg = getAntiFurryKemonomimiNegativeTags(fantasy, isWai);
  const loliGuardNeg = isWai && !/\b(child|kid|little girl|little boy|loli|shota)\b/i.test(bodyDesc)
    ? '(loli:1.35), (child:1.35), (chibi:1.35), (toddler:1.35)'
    : '';
  const bodyHardcodedNeg = [
    isWai
      ? 'clothes, clothing, dressed, outfit, armor, dress, shirt, pants, skirt, underwear, lingerie, bikini, censor, mosaic censoring, bar censor, monochrome, greyscale, grey skin, pale dead skin, multiple views, turnaround, reference sheet, split screen, cropped head'
      : isQwenOmni
        ? 'clothes, clothing, dressed, underwear, lingerie, bikini, censor, mosaic, bar, multiple views, turnaround, split screen'
        : 'clothes, clothing, dressed, underwear, lingerie, armor, dress, shirt, pants, multiple views, turnaround, split screen',
    antiFurryNeg,
    loliGuardNeg,
  ].filter(Boolean).join(', ');
  const bodyBreakdown = {
    sourceType: 'body_sheet',
    llmInputs: {
      characterName: charObj.name || '',
      genderTag: gTag,
      baseTags: charObj.base_tags || '',
      bodyTags: charObj.body_sheet?.body_tags || '',
      permanentMarks: allMarks,
      activeForm: activeForm || '',
    },
    hardcodedSegments: {
      stylePrefix: styleClean,
      loraTriggers,
      heightProfile: `${heightProfile.shortLabel} (${framingHint})`,
      fantasyTraits: fantasy.traitSummary || '',
      studioTemplate: existingRefImage
        ? (isWai ? 'WAI-Illustrious SDXL anatomical studio reference with IP-Adapter lock' : 'Uncensored anatomical studio reference edit from <image1>')
        : 'Uncensored anatomical studio reference (single figure, neutral grey studio)',
    },
    negativeLayers: {
      baseNegative: cfg.negativePrompt || (isWai ? DEFAULT_WAI_NEGATIVE_PROMPT : DEFAULT_NEGATIVE_PROMPT),
      sheetNegative: bodyHardcodedNeg,
      hairGuardNegative: opposingHairNeg,
    },
  };

  if (isWai) {
    const waiFantasyTags = fantasy.shortTags.map((t) => (retryStrongFantasyTraits ? `(${t}:1.3)` : `(${t}:1.15)`));
    const waiChunks = [
      styleClean || DEFAULT_WAI_STYLE_PREFIX,
      loraTriggers,
      'nsfw, uncensored, completely nude',
      gTag,
      'solo',
      idProfile.maturityTag,
      hairPhrase ? `(${hairPhrase}:1.15)` : '',
      idProfile.skinTag,
      ...waiFantasyTags,
      (fantasy.hasAnimalEars || fantasy.hasTail) ? 'human face, human skin' : '',
      fantasy.hasTopHeadTraits ? 'headroom, full head visible, ears uncropped' : '',
      fantasy.hasTail ? 'tail visible curving to side' : '',
      idProfile.waiSafeHeightTag,
      'full body, standing, facing viewer, relaxed arms at sides, simple background, warm studio lighting',
      idProfile.waiMergedCombined,
      activeForm ? stripNumericHeightTokens(normalizeAnimaFragment(activeForm)) : '',
      allMarks.length ? allMarks.join(', ') : '',
    ].filter(Boolean);
    const waiPrompt = waiChunks.join(', ');

    return {
      prompt: trimPromptCleanly(waiPrompt, 1400),
      negativePrompt: dedupeNegativeTags(
        cfg.negativePrompt || DEFAULT_WAI_NEGATIVE_PROMPT,
        bodyHardcodedNeg,
        opposingHairNeg
      ),
      width: 832,
      height: 1216,
      characterRefEntries: existingRefImage ? [{ name: charObj.name, bodyRef: existingRefImage, outfitRef: null, sourceType: 'body_ref' }] : [],
      ipAdapterWeight: retryStrongFantasyTraits ? 0.45 : Number(cfg?.ipAdapterWeight ?? 0.65),
      cfg: retryStrongFantasyTraits ? Math.min(6.8, Math.max(Number(cfg?.cfg) || 5.5, 6.0)) : undefined,
      steps: retryStrongFantasyTraits ? 32 : undefined,
      isBodySheet: true,
      isOutfitTryOn: false,
      isDirectEdit: false,
      preserveBaseLatent: false,
      loraScope: 'card',
      promptBreakdown: bodyBreakdown,
    };
  }

  if (isQwenOmni) {
    const marksSentence = allMarks.length ? ` Permanent marks: ${allMarks.join(', ')}.` : '';
    const formSentence = activeForm ? ` Special traits: ${normalizeAnimaFragment(activeForm)}.` : '';
    const fantasyMandatePrefix = fantasy.hasDemiHumanTraits
      ? retryStrongFantasyTraits
        ? `CRITICAL DEMI-HUMAN ANATOMY MANDATE (DO NOT DRAW A PLAIN HUMAN): ${subjectNoun} MUST prominently display ${fantasy.traitSummary}. `
        : `Demi-human anatomy: ${fantasy.traitSummary}. `
      : '';
    const fantasyDirectiveSentence = fantasy.bodySheetAnatomyDirective ? ` ${fantasy.bodySheetAnatomyDirective}.` : '';
    const styleWithLoras = [styleClean, loraTriggers].filter(Boolean).join(', ');
    const prompt = existingRefImage
      ? `${styleWithLoras}. ${fantasyMandatePrefix}Uncensored anatomical studio reference of the exact same ${subjectNoun} from <image1> (${heightProfile.shortLabel}${hairPhrase ? `, ${hairPhrase}` : ''}${fantasy.traitSummary ? `, ${fantasy.traitSummary}` : ''}). Keep the exact face, hair color, eyes, ${fantasy.traitSummary ? `${fantasy.traitSummary}, ` : ''}skin tone, and build of <image1>. Appearance: ${faceDesc}. ${framingHint}, ${tailPoseDesc}, completely nude bare skin without censoring, plain neutral light grey studio background, even soft studio lighting.${fantasyDirectiveSentence}${marksSentence}${formSentence}`
      : `${styleWithLoras}. ${fantasyMandatePrefix}Uncensored anatomical studio reference, ${framingHint} of one ${subjectNoun} (${heightProfile.shortLabel}, ${faceDesc}${fantasy.traitSummary ? `, featuring ${fantasy.traitSummary}` : ''}). Body build: ${bodyDesc}. ${tailPoseDesc.charAt(0).toUpperCase() + tailPoseDesc.slice(1)} on a plain neutral light grey studio background with even soft studio lighting, completely nude bare skin without censoring.${fantasyDirectiveSentence}${marksSentence}${formSentence} Single figure only.`;

    return {
      prompt: trimPromptCleanly(prompt, 16000),
      negativePrompt: dedupeNegativeTags(
        cfg.negativePrompt || DEFAULT_NEGATIVE_PROMPT,
        bodyHardcodedNeg,
        opposingHairNeg
      ),
      width: 768,
      height: 1024,
      characterRefEntries: existingRefImage ? [{ name: charObj.name, bodyRef: existingRefImage, outfitRef: null, sourceType: 'body_ref' }] : [],
      refGuidance: retryStrongFantasyTraits ? 3.6 : 3.0,
      refStrength: 0.78,
      cfg: retryStrongFantasyTraits ? Math.min(4.2, Math.max(Number(cfg?.cfg) || 3.6, 4.0)) : undefined,
      steps: retryStrongFantasyTraits ? 32 : undefined,
      isBodySheet: true,
      isDirectEdit: Boolean(existingRefImage),
      preserveBaseLatent: Boolean(existingRefImage),
      loraScope: 'card',
      promptBreakdown: bodyBreakdown,
    };
  }

  const parts = [
    styleClean,
    loraTriggers,
    'nsfw, explicit',
    gTag,
    'solo',
    hairPhrase,
    fantasy.shortTags.join(', '),
    fantasy.hasTail ? 'tail visible curving to side' : '',
    heightProfile.shortLabel,
    `single character only, ${framingHint}, ${fantasy.hasTail ? 'slight three-quarter turn facing viewer so tail is clearly visible' : 'standing naturally facing viewer'}`,
    'nude, completely unclothed, anatomically detailed, neutral solid grey studio background, even studio lighting',
    `a ${subjectNoun} with ${faceDesc ? `${faceDesc}, ` : ''}${bodyDesc}${fantasy.traitSummary ? `, ${fantasy.traitSummary}` : ''}`,
    activeForm ? normalizeAnimaFragment(activeForm) : '',
    allMarks.length ? allMarks.join(', ') : '',
  ].filter(Boolean);

  return {
    prompt: trimPromptCleanly(parts.join(', '), 4500),
    negativePrompt: dedupeNegativeTags(
      cfg.negativePrompt || DEFAULT_NEGATIVE_PROMPT,
      bodyHardcodedNeg,
      opposingHairNeg
    ),
    width: 768,
    height: 1024,
    characterRefEntries: existingRefImage ? [{ name: charObj.name, bodyRef: existingRefImage, outfitRef: null, sourceType: 'body_ref' }] : [],
    refGuidance: 3.0,
    refStrength: 0.78,
    cfg: retryStrongFantasyTraits ? Math.min(4.2, Math.max(Number(cfg?.cfg) || 3.6, 4.0)) : undefined,
    steps: retryStrongFantasyTraits ? 32 : undefined,
    isBodySheet: true,
    isDirectEdit: false,
    preserveBaseLatent: false,
    loraScope: 'card',
    promptBreakdown: bodyBreakdown,
  };
}

function buildOutfitSheetPrompt(charObj, outfit, cfg, bodyOrOutfitRefImage = null, opts = {}) {
  const { retryStrongClothing = false, sourceType = 'body_ref' } = opts;
  const engineMode = normalizeEngineMode(cfg?.engineMode);
  const isWai = engineMode === 'wai_illustrious_v17';
  const isQwenOmni = engineMode === 'qwen21_omni';
  const gTag = charObj.gender_tag || inferGenderTag(charObj.base_tags);
  const noun = inferNoun(gTag, charObj.base_tags);
  const fantasy = extractFantasyAnatomyProfile(charObj);
  const subjectNoun = fantasy.demiNoun || noun;
  const ratingTag = outfit.condition_tags?.length ? 'sensitive' : '';
  const heightProfile = getCharacterHeightProfile(charObj);
  const idProfile = buildCanonicalCharacterIdentityProfile(charObj);
  const charDesc = idProfile.mergedCombined;
  const hairPhrase = idProfile.hairPhrase;
  const opposingHairNeg = getOpposingHairNegativeTags(hairPhrase);
  const hairLockPhrase = hairPhrase ? `exact ${hairPhrase}` : 'exact hair color and hairstyle';
  const piecesText = outfit.pieces?.length ? outfit.pieces.map(normalizeAnimaFragment).join(', ') : 'casual clothes';
  const accText = outfit.accessories?.length ? `, accessories: ${outfit.accessories.map(normalizeAnimaFragment).join(', ')}` : '';
  const condText = outfit.condition_tags?.length ? `. Clothing condition: ${outfit.condition_tags.map(normalizeAnimaFragment).join(', ')}` : '';
  const hasFootwear = FOOTWEAR_PATTERN.test(piecesText) && !EXPLICIT_BAREFOOT_PATTERN.test(piecesText);
  const footwearEditClause = hasFootwear
    ? ' Fully dress the legs and feet with the specified hosiery and footwear, replacing any bare feet from <image1>.'
    : '';
  const antiBarefootNeg = hasFootwear ? (isWai ? '(barefoot:1.3), (bare feet:1.3), exposed toes' : 'barefoot, bare feet, exposed toes') : '';
  const isSwimwearOrLingerie = /\b(bikini|swimsuit|swimwear|lingerie|bra|panties|thong|underwear|nightgown|babydoll)\b/i.test(piecesText);
  const styleClean = stripTrailingPunct(normalizeAnimaFragment(cfg.stylePrefix));
  const loraTriggers = collectLoraTriggerString(cfg, 'card');
  const framingHint = fantasy.hasTopHeadTraits
    ? `${heightProfile.refFramingHint.replace(/nearly filling the vertical frame/gi, 'centered vertically inside the frame')}, with generous empty grey studio headroom above the ears/horns`
    : heightProfile.refFramingHint;
  const antiFurryNeg = getAntiFurryKemonomimiNegativeTags(fantasy, isWai);
  const loliGuardNeg = isWai && !/\b(child|kid|little girl|little boy|loli|shota)\b/i.test(charDesc)
    ? '(loli:1.35), (child:1.35), (chibi:1.35), (toddler:1.35)'
    : '';
  const outfitHardcodedNeg = [
    isWai
      ? [
          retryStrongClothing ? '(nude:1.45), (naked:1.45), (unclothed:1.4), (undressed:1.35), (bare breasts:1.4), (topless:1.4), (bottomless:1.4), (nipples:1.4)' : 'nude, naked, unclothed, undressed, bare chest, nipples, bare breasts, exposed breasts, genitals, pubic hair, topless, bottomless',
          isSwimwearOrLingerie ? '' : 'lingerie, underwear, bikini, swimsuit',
          'monochrome, greyscale, grey skin, pale dead skin, multiple outfits, outfit variations, split screen, collage, grid layout, turnaround, two views, duplicate, crowd, multiple people',
        ].filter(Boolean).join(', ')
      : isQwenOmni
        ? [
            'nude, naked, unclothed, undressed, bare chest, nipples, bare breasts, exposed breasts, genitals, pubic hair, topless, bottomless, bare torso, bare waist',
            isSwimwearOrLingerie ? '' : 'lingerie, underwear, bikini, swimsuit',
            'multiple outfits, outfit variations, split screen, collage, grid layout, turnaround, two views, duplicate, changed face, different hair color',
          ].filter(Boolean).join(', ')
        : 'nude, naked, multiple outfits, outfit variations, split screen, collage, grid layout, multiple views, turnaround, two views, duplicate, side view, back view, palette swap, concept sheet, crowd, multiple people',
    antiFurryNeg,
    loliGuardNeg,
  ].filter(Boolean).join(', ');

  const targetDims = isWai ? { w: 832, h: 1216 } : { w: 768, h: 1024 };
  const outfitBreakdown = {
    sourceType: 'outfit_sheet',
    llmInputs: {
      characterName: charObj.name || '',
      outfitLabel: outfit.label || '',
      baseTags: charObj.base_tags || '',
      pieces: outfit.pieces || [],
      accessories: outfit.accessories || [],
      conditionTags: outfit.condition_tags || [],
    },
    hardcodedSegments: {
      stylePrefix: styleClean,
      loraTriggers,
      heightProfile: `${heightProfile.shortLabel} (${framingHint})`,
      fantasyTraits: fantasy.traitSummary || '',
      hairLockPhrase,
      footwearEditClause: footwearEditClause.trim(),
      studioTemplate: bodyOrOutfitRefImage
        ? (isWai
            ? `WAI-Illustrious SDXL dressed wardrobe sheet with IP-Adapter ${sourceType === 'body_ref' ? 'upper-body/face' : 'outfit'} lock`
            : 'Full-body dressed character sheet from EmptyLatentImage + <image1> face/hair/build lock (plain light grey studio)')
        : 'Full-body dressed character sheet (plain light grey studio)',
      latentSource: `EmptyLatentImage(${targetDims.w}x${targetDims.h})`,
    },
    negativeLayers: {
      baseNegative: cfg.negativePrompt || (isWai ? DEFAULT_WAI_NEGATIVE_PROMPT : DEFAULT_NEGATIVE_PROMPT),
      sheetNegative: outfitHardcodedNeg,
      barefootNegative: antiBarefootNeg,
      hairGuardNegative: opposingHairNeg,
    },
  };

  if (isWai) {
    const condTags = outfit.condition_tags?.length ? outfit.condition_tags.map(normalizeAnimaFragment).join(', ') : '';
    const accTags = outfit.accessories?.length ? outfit.accessories.map(normalizeAnimaFragment).join(', ') : '';
    const clothedTag = isSwimwearOrLingerie
      ? (retryStrongClothing ? '(wearing swimsuit:1.25)' : 'wearing swimsuit')
      : (retryStrongClothing ? '(fully clothed:1.35), (dressed:1.3), opaque clothing' : 'fully clothed, dressed');
    const outfitWeightExpr = retryStrongClothing ? `(wearing ${piecesText}:1.3)` : `wearing ${piecesText}`;
    // Match exact header structure with buildBodySheetPrompt so identical seed + IP-Adapter locks face, hair style/length, skin tone, and body proportions!
    const waiChunks = [
      styleClean || DEFAULT_WAI_STYLE_PREFIX,
      loraTriggers,
      ratingTag || 'safe',
      gTag,
      'solo',
      idProfile.maturityTag,
      hairPhrase ? `(${hairPhrase}:1.15)` : '',
      idProfile.skinTag,
      ...fantasy.shortTags.map((t) => `(${t}:1.15)`),
      (fantasy.hasAnimalEars || fantasy.hasTail) ? 'human face, human skin' : '',
      fantasy.hasTopHeadTraits ? 'headroom, full head visible, ears uncropped' : '',
      fantasy.hasTail ? 'tail visible curving to side' : '',
      idProfile.waiSafeHeightTag,
      clothedTag,
      outfitWeightExpr,
      accTags,
      condTags,
      hasFootwear ? 'shoes on, footwear visible' : '',
      'full body, standing, facing viewer, simple background, warm studio lighting',
      idProfile.waiMergedCombined,
    ].filter(Boolean);
    const waiPrompt = waiChunks.join(', ');

    return {
      prompt: trimPromptCleanly(waiPrompt, 1400),
      negativePrompt: dedupeNegativeTags(
        cfg.negativePrompt || DEFAULT_WAI_NEGATIVE_PROMPT,
        outfitHardcodedNeg,
        antiBarefootNeg,
        opposingHairNeg
      ),
      width: 832,
      height: 1216,
      characterRefEntries: bodyOrOutfitRefImage
        ? [{ name: charObj.name, bodyRef: bodyOrOutfitRefImage, outfitRef: null, sourceType }]
        : [],
      ipAdapterWeight: (retryStrongClothing && sourceType === 'body_ref')
        ? Math.min(0.62, Number(cfg?.ipAdapterWeight ?? 0.78))
        : Math.max(0.76, Number(cfg?.ipAdapterWeight ?? 0.78)),
      cfg: retryStrongClothing ? Math.min(6.8, Math.max(Number(cfg?.cfg) || 5.5, 6.2)) : undefined,
      steps: retryStrongClothing ? 32 : undefined,
      isOutfitTryOn: true,
      isBodySheet: false,
      isDirectEdit: false,
      preserveBaseLatent: false,
      loraScope: 'card',
      promptBreakdown: outfitBreakdown,
    };
  }

  if (isQwenOmni) {
    const coverageClause = isSwimwearOrLingerie
      ? `fully wearing the specified attire: ${piecesText}${accText}${condText}.`
      : `fully dressed head-to-toe with the chest, torso, midriff, pelvis, and legs completely covered in crisp opaque garments: ${piecesText}${accText}${condText}.`;
    const fantasyOutfitClause = fantasy.hasDemiHumanTraits
      ? ` Preserve ALL demi-human/fantasy anatomy (${fantasy.traitSummary})${bodyOrOutfitRefImage ? ' from <image1>' : ''}${fantasy.hasTail ? ', with the tail emerging visibly from the lower back over the clothing and curving out to the side' : ''}${fantasy.hasWings ? ', with the wings extending visibly out behind the shoulders over the outfit' : ''}.`
      : '';
    const styleWithLoras = [styleClean, loraTriggers].filter(Boolean).join(', ');
    const prompt = bodyOrOutfitRefImage
      ? `${styleWithLoras}. Full-body clothed character portrait of the exact same ${subjectNoun} from <image1> (${heightProfile.shortLabel}${hairPhrase ? `, ${hairPhrase}` : ''}${fantasy.traitSummary ? `, ${fantasy.traitSummary}` : ''}), ${coverageClause}${footwearEditClause}${fantasyOutfitClause} Match the exact face, ${hairLockPhrase}, eye color, ${fantasy.traitSummary ? `${fantasy.traitSummary}, ` : ''}skin tone, and body proportions of <image1> while synthesizing complete, realistic clothing fabrics covering the body. ${framingHint}, standing naturally facing the camera showing full outfit and footwear on a plain neutral light grey studio background, even studio lighting, realistic fabric folds. Single person only.`
      : `${styleWithLoras}. ${framingHint} of one ${subjectNoun} (${heightProfile.shortLabel}, ${charDesc}${fantasy.traitSummary ? `, ${fantasy.traitSummary}` : ''}) ${coverageClause}${fantasyOutfitClause} Standing naturally facing the camera showing full outfit and footwear on a plain neutral light grey studio background, even studio lighting. Single person only.`;

    return {
      prompt: trimPromptCleanly(prompt, 16000),
      negativePrompt: dedupeNegativeTags(
        cfg.negativePrompt || DEFAULT_NEGATIVE_PROMPT,
        outfitHardcodedNeg,
        antiBarefootNeg,
        opposingHairNeg
      ),
      width: 768,
      height: 1024,
      characterRefEntries: bodyOrOutfitRefImage ? [{ name: charObj.name, bodyRef: bodyOrOutfitRefImage, outfitRef: null, sourceType }] : [],
      refGuidance: retryStrongClothing ? 3.8 : 3.4,
      refStrength: retryStrongClothing ? 0.82 : 0.78,
      cfg: retryStrongClothing ? Math.min(4.2, Math.max(Number(cfg?.cfg) || 3.6, 4.0)) : undefined,
      steps: retryStrongClothing ? 32 : undefined,
      isOutfitTryOn: true,
      isBodySheet: false,
      isDirectEdit: Boolean(bodyOrOutfitRefImage),
      // CRITICAL: Never reuse <image1>'s raw VAE latent ['4', 2] when dressing a nude body_sheet — synthesize fresh dressed latent from EmptyLatentImage while <image1> locks face/hair/proportions!
      preserveBaseLatent: false,
      loraScope: 'card',
      promptBreakdown: outfitBreakdown,
    };
  }

  const parts = [
    styleClean,
    loraTriggers,
    ratingTag,
    gTag,
    'solo',
    hairPhrase,
    fantasy.shortTags.join(', '),
    fantasy.hasTail ? 'tail visible curving to side' : '',
    heightProfile.shortLabel,
    `single character only, ${framingHint}, plain solid light grey studio background, even lighting`,
    bodyOrOutfitRefImage ? `matching exact face, ${hairLockPhrase}, eyes, ${fantasy.shortTags.length ? `${fantasy.shortTags.join(', ')}, ` : ''}and body proportions from reference image wearing one exact outfit` : '',
    `a ${subjectNoun} (${charDesc ? `${charDesc}, ` : ''}${fantasy.traitSummary ? `${fantasy.traitSummary}, ` : ''}wearing ${piecesText}${accText}${condText})`,
  ].filter(Boolean);

  return {
    prompt: trimPromptCleanly(parts.join(', '), 4500),
    negativePrompt: dedupeNegativeTags(
      cfg.negativePrompt || DEFAULT_NEGATIVE_PROMPT,
      outfitHardcodedNeg,
      antiBarefootNeg,
      opposingHairNeg
    ),
    width: 768,
    height: 1024,
    characterRefEntries: bodyOrOutfitRefImage ? [{ name: charObj.name, bodyRef: bodyOrOutfitRefImage, outfitRef: null, sourceType }] : [],
    refGuidance: 3.4,
    refStrength: 0.78,
    isOutfitTryOn: true,
    isBodySheet: false,
    isDirectEdit: false,
    preserveBaseLatent: false,
    loraScope: 'card',
    promptBreakdown: outfitBreakdown,
  };
}

const PASS2_EXTRACTION_SCHEMA = {
  type: 'object',
  additionalProperties: false,
  required: ['is_world_setup', 'world_lore_summary', 'loc', 'location_changed', 'pose', 'present_characters', 'episode_fact', 'scenes'],
  properties: {
    is_world_setup: { type: 'boolean' },
    world_lore_summary: { type: 'string' },
    loc: { type: 'string' },
    location_changed: { type: 'boolean' },
    pose: { type: 'string' },
    present_characters: {
      type: 'array',
      minItems: 1,
      maxItems: 4,
      items: {
        type: 'object',
        additionalProperties: false,
        required: [
          'name', 'gender_tag', 'species', 'base_tags', 'body_details',
          'outfit_action', 'outfit_label', 'wear_set', 'wear_add', 'wear_remove',
          'accessories_add', 'accessories_remove',
          'outfit_condition_add', 'outfit_condition_remove',
          'body_marks_add', 'body_marks_remove', 'props_add', 'props_remove',
          'form_revealed', 'posture',
        ],
        properties: {
          name: { type: 'string' },
          gender_tag: { type: 'string' },
          species: { type: 'string', enum: ['human', 'other'] },
          base_tags: { type: 'string' },
          body_details: { type: 'string' },
          outfit_action: { type: 'string', enum: ['keep', 'modify', 'new_outfit', 'switch_outfit', 'undress_nude'] },
          outfit_label: { type: 'string' },
          wear_set: { type: 'array', items: { type: 'string' } },
          wear_add: { type: 'array', items: { type: 'string' } },
          wear_remove: { type: 'array', items: { type: 'string' } },
          accessories_add: { type: 'array', items: { type: 'string' } },
          accessories_remove: { type: 'array', items: { type: 'string' } },
          outfit_condition_add: { type: 'array', items: { type: 'string' } },
          outfit_condition_remove: { type: 'array', items: { type: 'string' } },
          body_marks_add: { type: 'array', items: { type: 'string' } },
          body_marks_remove: { type: 'array', items: { type: 'string' } },
          props_add: { type: 'array', items: { type: 'string' } },
          props_remove: { type: 'array', items: { type: 'string' } },
          form_revealed: { type: 'boolean' },
          posture: { type: 'string' },
        },
      },
    },
    episode_fact: { type: 'string' },
    scenes: {
      type: 'array',
      minItems: 1,
      maxItems: 2,
      items: {
        type: 'object',
        additionalProperties: false,
        required: ['shot_type', 'camera_angle', 'interaction_mode', 'gaze_direction', 'safety', 'characters', 'character_placements', 'extras', 'spatial_layout', 'action_expression', 'background_details', 'lighting_env'],
        properties: {
          shot_type: { type: 'string', enum: ['wide', 'medium', 'close-up'] },
          camera_angle: {
            type: 'string',
            enum: ['low-angle', 'high-angle', 'over-the-shoulder', 'three-quarter-side', 'dutch-tilt', 'eye-level-profile', 'top-down', 'from-behind'],
          },
          interaction_mode: { type: 'string', enum: ['separate', 'unified_contact'] },
          gaze_direction: { type: 'string' },
          safety: { type: 'string', enum: ['safe', 'sensitive', 'nsfw', 'explicit'] },
          characters: { type: 'array', items: { type: 'string' }, minItems: 1, maxItems: 4 },
          character_placements: {
            type: 'array',
            minItems: 1,
            maxItems: 4,
            items: {
              type: 'object',
              additionalProperties: false,
              required: ['name', 'position_and_posture', 'expression_and_gaze', 'bbox', 'depth'],
              properties: {
                name: { type: 'string' },
                position_and_posture: { type: 'string' },
                expression_and_gaze: { type: 'string' },
                bbox: {
                  type: 'object',
                  additionalProperties: false,
                  required: ['x', 'y', 'w', 'h'],
                  properties: {
                    x: { type: 'number' },
                    y: { type: 'number' },
                    w: { type: 'number' },
                    h: { type: 'number' },
                  },
                },
                depth: { type: 'integer' },
              },
            },
          },
          extras: {
            type: 'array',
            maxItems: 3,
            items: {
              type: 'object',
              additionalProperties: false,
              required: ['label', 'count', 'prompt', 'bbox', 'depth'],
              properties: {
                label: { type: 'string' },
                count: { type: 'integer' },
                prompt: { type: 'string' },
                bbox: {
                  type: 'object',
                  additionalProperties: false,
                  required: ['x', 'y', 'w', 'h'],
                  properties: {
                    x: { type: 'number' },
                    y: { type: 'number' },
                    w: { type: 'number' },
                    h: { type: 'number' },
                  },
                },
                depth: { type: 'integer' },
              },
            },
          },
          spatial_layout: { type: 'string' },
          action_expression: { type: 'string' },
          background_details: { type: 'string' },
          lighting_env: { type: 'string' },
        },
      },
    },
  },
};

const DIRECTOR_JSON_SCHEMA = {
  type: 'object',
  additionalProperties: false,
  required: ['world', 'cast', 'opening', 'style'],
  properties: {
    world: {
      type: 'object',
      additionalProperties: false,
      required: ['genre', 'tone', 'lore', 'locations', 'mystery'],
      properties: {
        genre: { type: 'string' },
        tone: { type: 'string' },
        lore: { type: 'string' },
        locations: { type: 'array', items: { type: 'string' }, minItems: 3, maxItems: 5 },
        mystery: { type: 'string' },
      },
    },
    cast: {
      type: 'array',
      minItems: 1,
      maxItems: 4,
      items: {
        type: 'object',
        additionalProperties: false,
        required: ['name', 'gender_tag', 'personality', 'secret', 'base_tags', 'body_details', 'outfit_label', 'wear', 'accessories'],
        properties: {
          name: { type: 'string' },
          gender_tag: { type: 'string' },
          personality: { type: 'string' },
          secret: { type: 'string' },
          base_tags: { type: 'string' },
          body_details: { type: 'string' },
          outfit_label: { type: 'string' },
          wear: { type: 'array', items: { type: 'string' } },
          accessories: { type: 'array', items: { type: 'string' } },
        },
      },
    },
    opening: {
      type: 'object',
      additionalProperties: false,
      required: ['loc', 'scene', 'scene_visual'],
      properties: {
        loc: { type: 'string' },
        scene: { type: 'string' },
        scene_visual: {
          type: 'object',
          additionalProperties: false,
          required: ['shot_type', 'camera_angle', 'interaction_mode', 'gaze_direction', 'safety', 'characters', 'character_placements', 'extras', 'spatial_layout', 'action_expression', 'background_details', 'lighting_env'],
          properties: {
            shot_type: { type: 'string', enum: ['wide', 'medium', 'close-up'] },
            camera_angle: {
              type: 'string',
              enum: ['low-angle', 'high-angle', 'over-the-shoulder', 'three-quarter-side', 'dutch-tilt', 'eye-level-profile', 'top-down', 'from-behind'],
            },
            interaction_mode: { type: 'string', enum: ['separate', 'unified_contact'] },
            gaze_direction: { type: 'string' },
            safety: { type: 'string', enum: ['safe', 'sensitive', 'nsfw', 'explicit'] },
            characters: { type: 'array', items: { type: 'string' }, minItems: 1, maxItems: 4 },
            character_placements: {
              type: 'array',
              minItems: 1,
              maxItems: 4,
              items: {
                type: 'object',
                additionalProperties: false,
                required: ['name', 'position_and_posture', 'expression_and_gaze', 'bbox', 'depth'],
                properties: {
                  name: { type: 'string' },
                  position_and_posture: { type: 'string' },
                  expression_and_gaze: { type: 'string' },
                  bbox: {
                    type: 'object',
                    additionalProperties: false,
                    required: ['x', 'y', 'w', 'h'],
                    properties: {
                      x: { type: 'number' },
                      y: { type: 'number' },
                      w: { type: 'number' },
                      h: { type: 'number' },
                    },
                  },
                  depth: { type: 'integer' },
                },
              },
            },
            extras: {
              type: 'array',
              maxItems: 3,
              items: {
                type: 'object',
                additionalProperties: false,
                required: ['label', 'count', 'prompt', 'bbox', 'depth'],
                properties: {
                  label: { type: 'string' },
                  count: { type: 'integer' },
                  prompt: { type: 'string' },
                  bbox: {
                    type: 'object',
                    additionalProperties: false,
                    required: ['x', 'y', 'w', 'h'],
                    properties: {
                      x: { type: 'number' },
                      y: { type: 'number' },
                      w: { type: 'number' },
                      h: { type: 'number' },
                    },
                  },
                  depth: { type: 'integer' },
                },
              },
            },
            spatial_layout: { type: 'string' },
            action_expression: { type: 'string' },
            background_details: { type: 'string' },
            lighting_env: { type: 'string' },
          },
        },
      },
    },
    style: {
      type: 'object',
      additionalProperties: false,
      required: ['style_prefix'],
      properties: { style_prefix: { type: 'string' } },
    },
  },
};

function extractBalancedJson(rawText) {
  const withoutThink = String(rawText || '')
    .replace(/<think>[\s\S]*?<\/think>/gi, '')
    .replace(/<\|channel>thought[\s\S]*?<channel\|>/gi, '')
    .replace(/<\|thought\|>[\s\S]*?<thought\|>/gi, '')
    .replace(/```(?:json)?\s*/gi, '')
    .replace(/\s*```/gi, '')
    .trim();
  const firstBrace = withoutThink.indexOf('{');
  const lastBrace = withoutThink.lastIndexOf('}');
  const sliced =
    firstBrace !== -1 && lastBrace > firstBrace
      ? withoutThink.slice(firstBrace, lastBrace + 1)
      : withoutThink;
  return sliced.replace(/,\s*([}\]])/g, '$1');
}

async function parseJsonWithLlmRepair(cfg, rawText, schemaName, schemaObj) {
  const candidate = extractBalancedJson(rawText);
  try {
    return JSON.parse(candidate);
  } catch (err) {
    // Ask LM Studio once to repair malformed JSON output
    const fixRes = await fetch(`${cfg.lmStudioUrl}/v1/chat/completions`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        temperature: 0.0,
        max_tokens: 8192,
        messages: [
          { role: 'system', content: 'Fix the malformed JSON below and return ONLY valid JSON matching the schema. No markdown fences or commentary.' },
          { role: 'user', content: String(rawText || '').slice(0, 16000) },
        ],
        response_format: {
          type: 'json_schema',
          json_schema: { name: `${schemaName}_repair`, strict: true, schema: schemaObj },
        },
      }),
    });
    if (!fixRes.ok) throw err;
    const fixJson = await fixRes.json();
    const fixedText = fixJson?.choices?.[0]?.message?.content || '{}';
    return JSON.parse(extractBalancedJson(fixedText));
  }
}

async function runPass2Extraction(cfg, prevReg, userMsg, aiStory, userName, characterCard = null, userPersona = null) {
  const knownSummary = Object.values(prevReg.characters || {})
    .map((c) => {
      const wardLabels = Object.values(c.wardrobe || {}).map((w) => `${w.label} (${w.pieces.join(', ')})`).join('; ');
      return `${c.name}: gender=${c.gender_tag}, locked_base="${c.base_tags}", body="${c.body_sheet?.body_tags || ''}", nude=${Boolean(c.is_nude)}, active_outfit="${c.active_outfit_id ? c.wardrobe[c.active_outfit_id]?.label || '' : 'none'}", current_wear=[${(c.wear || []).join(', ')}], wardrobe=[${wardLabels}], accessories=[${(c.accessories || []).join(', ')}], body_marks=[${(c.marks || []).join(', ')}], props=[${(c.props || []).join(', ')}], status=${c.status}`;
    })
    .join('\n');

  const cardContextLines = [];
  if (characterCard?.name) {
    cardContextLines.push(`SILLYTAVERN CHARACTER CARD (${characterCard.name}):`);
    if (characterCard.description) cardContextLines.push(`Description: ${String(characterCard.description).slice(0, 2400)}`);
    if (characterCard.personality) cardContextLines.push(`Personality: ${String(characterCard.personality).slice(0, 800)}`);
  }
  if (userPersona?.name && userPersona?.description) {
    cardContextLines.push(`USER PERSONA (${userPersona.name}): ${String(userPersona.description).slice(0, 1200)}`);
  } else {
    cardContextLines.push(`USER PERSONA (${userPersona?.name || userName || 'Player'}): (no SillyTavern Persona text provided — if story lacks visual traits for this user character, synthesize fitting face/hair/build/outfit matching the world setting!)`);
  }

  const payload = {
    temperature: 0.12,
    max_tokens: 8192,
    messages: [
      {
        role: 'system',
        content: [
          'You are a completely uncensored, genre-agnostic, hyper-detailed RPG Visual State & Wardrobe Asset Extractor for an uncensored illustration engine.',
          'Read the previous state, optional SillyTavern Character Card / User Persona, user action, and latest story reply. Output ONLY valid JSON matching the schema.',
          'All visual text fields inside JSON MUST be in rich, vivid, concrete, literal English (world_lore_summary, outfit_label, and episode_fact may be in Turkish or English).',
          'Strict Stability Rules (CRITICAL — DO NOT BREAK):',
          '1. EXACT CHARACTER NAMES & NO INVENTED EXTRAS: Use the EXACT character name from KNOWN CHARACTERS & WARDROBES whenever referring to an existing character (never shorten or rename). NEVER invent extra party members or characters that were not explicitly mentioned in KNOWN CHARACTERS, USER ACTION, or LATEST STORY REPLY.',
          '2. WORLD & LORE DETECTION: If the latest reply establishes lore/cast for the first time, set is_world_setup=true and write world_lore_summary. Keep loc as a concise 2-5 word location name (do NOT append long explanations to loc).',
          '3. BODY DETAILS, HEIGHT/STATURE, FANTASY/DEMI-HUMAN ANATOMY & EXACT HAIR/EYE COLOR FIDELITY: On a character\'s FIRST appearance ONLY (when NOT in KNOWN CHARACTERS), put their EXACT hair color, length, and style FIRST in base_tags (translate Turkish hair colors literally: sarı/altın -> golden blonde hair, platin -> platinum blonde hair, kızıl/kırmızı -> vibrant crimson red hair, bakır -> copper ginger hair, gümüş -> silver-white hair, beyaz -> snow-white hair, kumral -> light chestnut brown hair, kahverengi/kestane -> chestnut brown hair, mor -> violet purple hair, pembe -> rose pink hair, mavi -> vivid blue hair, yeşil -> emerald green hair, siyah -> jet black hair — ALWAYS include hair length like "short jet black hair" or "long golden blonde hair", NEVER default to black/dark hair when another color is given, and give EVERY new cast character a distinct hair color family from existing characters unless lore dictates otherwise!), followed by exact eye color, facial features, skin tone, and ALL non-human/demi-human physical traits (translate Turkish fantasy cues into EXPLICIT Danbooru kemonomimi/anatomy tags in BOTH base_tags AND body_details — e.g. kedi kız/kedi kulak/kedi kuyruğu -> "cat ears, long cat tail, kemonomimi mode, human face, human skin" (NEVER use the word "furry" or "on top of head"!); tilki -> "fox ears, fluffy fox tail, kemonomimi mode"; kurt -> "wolf ears, fluffy wolf tail, kemonomimi mode"; tavşan -> "rabbit ears, fluffy rabbit tail, kemonomimi mode"; elf -> "long pointed elf ears"; şeytan/iblis -> "curved demon horns on forehead, thin pointed demon tail with spade tip, bat wings"; melek/kanat -> "large white feathered angel wings"; ejderha -> "curved dragon horns, thick scaled dragon tail" — NEVER write only "catgirl" or "yarı insan" without listing ears/tail/horns/wings!). IMPORTANT: Demi-humans/kemonomimi/elves/demons/angels who wear outfits MUST STILL use species="human" (reserve species="other" ONLY for non-humanoid beasts/monsters without outfits!). In body_details, include concise stature/build (e.g. "tall athletic male build" or "short slender curvy adult female figure"), physical proportions, AND demi-human rear/head traits like tails/wings/ears/horns (NO clothes). For known characters, MUST leave base_tags="" and body_details="".',
          '4. STRICT WARDROBE LOCK & OUTFIT TRANSITIONS: If a known character is ALREADY wearing their active outfit and did NOT explicitly change clothes, put on new clothes, take off clothes, or have clothes torn/ripped in this turn, MUST set outfit_action="keep" and leave wear_set=[], wear_add=[], wear_remove=[], outfit_condition_add=[] ALL EMPTY! Conversely, whenever the character puts on a DIFFERENT/NEW outfit or replaces their clothes (even if the story says "eski kıyafetlerini çıkarıp yeni kıyafet giydi"), you MUST set outfit_action="new_outfit" (with a fresh descriptive outfit_label and complete wear_set) or "switch_outfit" — NEVER use outfit_action="undress_nude" if they put new clothes on and end the scene dressed! Use "undress_nude" ONLY when they remain unclothed/naked. NEVER put sweat, disheveled hair, trembling, breathing, or glowing hands in outfit_condition_add or body_marks_add!',
          '4b. COMPLETE HEAD-TO-TOE WARDROBE (FOOTWEAR & HOSIERY MANDATORY): Whenever building wear_set for a new_outfit or first appearance, ALWAYS extract EVERY legwear/hosiery item (sheer lace stockings, thigh-high stockings, fishnets, pantyhose, socks, leggings, trousers) AND EVERY footwear item (high-heeled lace-up leather boots, heeled shoes, boots, sneakers, sandals, greaves) mentioned in the lore/story — NEVER drop stockings or shoes! Unless the lore/story EXPLICITLY states the character is barefoot (çıplak ayak, yalınayak, barefoot, shoes off, in bed, bathing, beach, undress_nude), ALWAYS include genre-appropriate footwear (and fitting stockings/hosiery for dresses/skirts/corsets) in wear_set so clothed characters NEVER walk around barefoot.',
          '5. PERMANENT BODY MARKS vs TRANSIENT EXPRESSIONS: Put blush, sweat, wetness, tears, messy hair, magic sparks ONLY in scene.action_expression — NEVER in body_marks_add! Leave body_marks_add=[] unless a NEW permanent physical scar or tattoo appeared.',
          '6. EXACT CAST COUNT (1 TO 4 CHARACTERS), NORMALIZED SCREEN BBOX, DEPTH LAYERS, NON-CAST EXTRAS & ZERO CONTRADICTION:',
          '   - EXACT SCENE CHARACTER SYNC: List ONLY the cast characters actually present in this scene inside scene.characters (1 to 4 characters) AND include EXACTLY ONE matching entry per character inside scene.character_placements — neither more nor fewer!',
          '   - NORMALIZED SCREEN BBOX & DEPTH (CRITICAL): For every entry in character_placements[i], output normalized 0.0..1.0 SCREEN bounding box bbox: { x, y, w, h } (x=0.0 is SCREEN LEFT edge, x+w=1.0 is SCREEN RIGHT edge; y=0.0 is top, y+h=1.0 is bottom; w>=0.18, h>=0.30; shorter characters occupy slightly smaller h) AND integer depth (1=closest foreground, 2=midground, 3=background). NEVER confuse character-relative phrases like "behind Berk on his left side" with screen-left — assign separated non-collapsed screen x positions across characters unless physically interlocked in a 2-person embrace/carry!',
          '   - DYNAMIC STORY-DRIVEN PLACEMENT: Position every character dynamically according to the exact story action (foreground vs background depth, running forward, sprinting down corridor, sitting, kneeling, carried off the floor in arms, leaning on a wall, crouching behind cover). In character_placements[i], put ONLY that character\'s own garment details from their active wardrobe — NEVER reference another character\'s clothes or garments they are NOT wearing.',
          '   - NON-CAST EXTRAS (MONSTERS / PURSUERS / ENEMIES / CROWDS): Whenever non-cast creatures, monsters, pursuers, or guards (e.g. goblins, orcs, bandits, wolves, dungeon guards) are visibly present or chasing in the frame, list them in scene.extras[] (e.g. { label: "pursuing goblins", count: 2, prompt: "2 small green-skinned goblins holding crude daggers, snarling, running forward in pursuit", bbox: { x: 0.64, y: 0.24, w: 0.32, h: 0.52 }, depth: 3 }); if none are visible, set extras=[]. NEVER describe characters looking back at offscreen pursuers unless those pursuers appear in extras[]!',
          '   - SINGLE UNAMBIGUOUS LOCATION & POSTURE PER CHARACTER: Inside character_placements[i], put that character\'s ONE exact dynamic location/contact support and ONE frozen body posture in position_and_posture (e.g. "sprinting forward down the corridor" or "crouching behind a stone pillar"), and put ONLY their facial expression, hand action, and gaze direction in expression_and_gaze WITHOUT ever contradicting their body posture or assigning a second location! Keep spatial_layout as a brief 1-sentence overall staging summary that 100% AGREES with character_placements.',
          '   - ZERO GROUPED CLAUSES (ANTI-CLONE RULE): NEVER lump two characters into one vague phrase like "the two girls stand together". Each character has their own distinct entry in character_placements.',
          '   - CAMERA MUST SERVE THE POSE AND NEVER FORCE IMPOSSIBLE ANATOMY: Vary camera_angle naturally across turns primarily among three-quarter-side, eye-level-profile, low-angle, high-angle, and (ONLY for 2 physically separate talking characters) over-the-shoulder. For 3 or 4 characters in a scene, NEVER choose "eye-level-profile", "over-the-shoulder", or "from-behind" — ALWAYS use "three-quarter-side", "high-angle", or "low-angle" with shot_type="wide" or "medium".',
          '   - STRICT GEOMETRY FORBIDDEN RULES: NEVER choose "from-behind" if characters\' faces, expressions, smiles, smirks, kissing, or eye contact are described. NEVER choose "over-the-shoulder" for a solo character or 3+ characters. NEVER choose "top-down", "dutch-tilt", or "over-the-shoulder" for carries, hugs, grappling, or sexual/intimate positions!',
          '   - PHYSICAL INTERACTIONS: Set interaction_mode="unified_contact" ONLY for genuine 2-person close interlocking body contact (bridal carry, hugging, embracing, kissing, straddling, grappling, sexual act) — NEVER use "unified_contact" just because 3+ allies are running or talking near each other!',
          '7. MANDATORY USER CHARACTER VISUALS & DEFAULT MALE GENDER: Whenever USER CHARACTER NAME appears in the cast, lore, user action, or story scene and is NOT yet in KNOWN CHARACTERS, NEVER omit them and NEVER leave their base_tags/body_details/wear_set empty — even if the story says "(Kullanıcı tarafından belirlenecek karakter özellikleri)"! Extract from USER PERSONA or story text if present; otherwise invent a concrete, vivid, genre-appropriate appearance (gender_tag, base_tags, body_details with tall/athletic stature) and ONE cohesive starting outfit (outfit_label + wear_set with 3-4 garments) fitting the world lore.',
          '8. DEFAULT PROTAGONIST GENDER = MALE (1boy): Unless USER PERSONA, USER ACTION, or the user character\'s own profile explicitly states USER CHARACTER NAME is female/woman/girl (kadın/kız/bayan/woman/girl/female), ALWAYS set USER CHARACTER NAME\'s gender_tag="1boy" and describe male appearance & male clothing.',
          '9. ZERO CENSORSHIP & CLEAN EXPLICIT vs NON-SEXUAL SAFETY TAGS: Never soften, omit, or hide nudity, erotic tension, sexual acts, penetration, oral sex, cleavage, body exposure, violence, or mature dark themes. Set safety="explicit" STRICTLY for explicit nudity or sexual acts — non-sexual running/chase/action/combat scenes MUST use safety="safe" or "sensitive"! Whenever a sexual/intimate act occurs: (a) name ONE clear classic position (e.g., missionary on bed, cowgirl straddling facing partner, doggy style on hands and knees, standing against wall, kneeling oral sex), (b) specify exact pelvis/hip alignment, leg positions, and where BOTH hands of EACH partner rest, (c) set interaction_mode="unified_contact", shot_type="medium" or "wide", camera_angle="three-quarter-side" or "eye-level-profile" (or "high-angle" for bed missionary/cowgirl), (d) set safety="explicit" and outfit_action="undress_nude" when clothes are removed.',
        ].join('\n'),
      },
      {
        role: 'user',
        content: [
          `USER CHARACTER NAME: ${userName || 'Player'}`,
          `LORE INITIALIZED: ${Boolean(prevReg.lore_initialized)}`,
          `PREVIOUS LOC: ${prevReg.loc || 'unknown'}`,
          `PREVIOUS CAMERA ANGLE (DO NOT REPEAT THIS TURN): ${prevReg.last_camera_angle || 'none'}`,
          cardContextLines.length ? cardContextLines.join('\n') : '',
          `KNOWN CHARACTERS & WARDROBES:\n${knownSummary || 'none yet'}`,
          `\nUSER ACTION:\n${userMsg || '(none)'}`,
          `\nLATEST STORY REPLY:\n${aiStory}`,
        ].filter(Boolean).join('\n'),
      },
    ],
    response_format: {
      type: 'json_schema',
      json_schema: {
        name: 'rp_pass2_state_v5',
        strict: true,
        schema: PASS2_EXTRACTION_SCHEMA,
      },
    },
  };

  const res = await fetch(`${cfg.lmStudioUrl}/v1/chat/completions`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });

  if (!res.ok) {
    const errText = await res.text().catch(() => '');
    throw new Error(`LM Studio Pass 2 hatası (${res.status}): ${errText}`);
  }

  const data = await res.json();
  if (data?.model && typeof data.model === 'string') {
    lastKnownLmStudioModelId = data.model.trim();
  }
  const content = data?.choices?.[0]?.message?.content;
  if (!content) throw new Error('Pass 2 boş JSON yanıtı döndürdü');

  return parseJsonWithLlmRepair(cfg, content, 'rp_pass2_state_v5', PASS2_EXTRACTION_SCHEMA);
}

let lastKnownLmStudioModelId = '';

function resolveWindowsLmsCliPath() {
  if (process.platform === 'win32') {
    const home = os.homedir();
    const localApp = process.env.LOCALAPPDATA || path.join(home, 'AppData', 'Local');
    const candidates = [
      path.join(home, '.lmstudio', 'bin', 'lms.exe'),
      path.join(localApp, 'LM-Studio', 'lms.exe'),
      path.join(localApp, 'Programs', 'LM Studio', 'resources', 'app', '.webpack', 'lms.exe'),
    ];
    for (const p of candidates) {
      try {
        if (fs.existsSync(p)) return p;
      } catch {}
    }
  }
  return 'lms';
}

function isLmStudioVlmCandidate(m) {
  if (!m) return false;
  if (m.vision === true) return true;
  if (Array.isArray(m.capabilities) && m.capabilities.some((c) => String(c).toLowerCase() === 'vision')) return true;
  const typeStr = String(m.type || '').toLowerCase();
  if (typeStr === 'vlm') return true;
  // LM Studio /api/v0/models explicitly reports type: "llm" for text-only GGUFs without mmproj!
  if (typeStr === 'llm' || typeStr === 'embeddings') return false;
  // Fallback when only /v1/models is available (no type metadata): match explicit VL/Vision IDs only
  return /(?:^|[-_/.])(vl|vision|pixtral|llava|minicpm-?v|internvl|molmo|qwen2\.?5-?vl|qwen3-?vl)(?:$|[-_/.0-9])/i.test(String(m.id || ''));
}

async function resolveLmStudioVisionModelInfo(cfg) {
  const requestedRaw = String(cfg.qcVisionModel || '').trim();
  const primaryRaw = String(cfg.lmModel || '').trim();
  const norm = (s) => String(s || '').toLowerCase().replace(/[^a-z0-9]/g, '');

  try {
    const res = await fetchWithTimeout(`${cfg.lmStudioUrl}/api/v0/models`, {}, 4000).catch(() => null);
    let models = [];
    if (res?.ok) {
      const data = await res.json().catch(() => ({}));
      models = Array.isArray(data?.data) ? data.data : [];
    } else {
      const v1Res = await fetchWithTimeout(`${cfg.lmStudioUrl}/v1/models`, {}, 3500).catch(() => null);
      if (v1Res?.ok) {
        const v1Data = await v1Res.json().catch(() => ({}));
        models = Array.isArray(v1Data?.data) ? v1Data.data : [];
      }
    }

    if (models.length > 0) {
      const candidateIds = [];
      const pushUnique = (id) => {
        const s = String(id || '').trim();
        if (s && !candidateIds.includes(s)) candidateIds.push(s);
      };

      // 1. Explicit qcVisionModel configured by user
      if (requestedRaw) {
        const reqNorm = norm(requestedRaw);
        const exact = models.find((m) => m.id === requestedRaw || String(m.id || '').toLowerCase() === requestedRaw.toLowerCase());
        if (exact?.id) pushUnique(exact.id);
        const fuzzy = models.find((m) => {
          const idN = norm(m.id);
          return idN && reqNorm && (idN.includes(reqNorm) || reqNorm.includes(idN));
        });
        if (fuzzy?.id) pushUnique(fuzzy.id);
        if (candidateIds.length === 0) pushUnique(requestedRaw);
      }

      // 2. Currently loaded true VLM (e.g. Gemma 4 with mmproj-f16, Qwen2.5-VL, etc.)
      for (const m of models) {
        if (m.state === 'loaded' && isLmStudioVlmCandidate(m)) {
          pushUnique(m.id);
        }
      }

      // 3. Previously active model if it is a VLM (so reloading after ComfyUI prefers the same VLM)
      if (lastKnownLmStudioModelId) {
        const prevVlm = models.find((m) => m.id === lastKnownLmStudioModelId && isLmStudioVlmCandidate(m));
        if (prevVlm?.id) pushUnique(prevVlm.id);
      }

      // 4. Any true VLM in LM Studio catalog (prefer compact 4b-9b VLMs for fast QC before heavier ones)
      const catalogVlms = models
        .filter((m) => isLmStudioVlmCandidate(m))
        .sort((a, b) => {
          const aFast = /(?:^|[-_])([234789]b|mini|flash|lite)(?:$|[-_])/i.test(String(a.id || '')) ? 0 : 1;
          const bFast = /(?:^|[-_])([234789]b|mini|flash|lite)(?:$|[-_])/i.test(String(b.id || '')) ? 0 : 1;
          return aFast - bFast;
        });
      for (const m of catalogVlms) {
        pushUnique(m.id);
      }

      const hasVerifiedVlm = catalogVlms.length > 0 || Boolean(requestedRaw);

      // 5. Fallback to active/primary model (e.g., if user manually dropped mmproj-f16 next to gemma-4-26b-a4b and LM Studio didn't flag type==='vlm' until loaded)
      if (lastKnownLmStudioModelId) {
        const prevMatch = models.find((m) => m.id === lastKnownLmStudioModelId);
        if (prevMatch?.id) pushUnique(prevMatch.id);
      }
      if (primaryRaw) {
        const primNorm = norm(primaryRaw);
        const primMatch = models.find((m) => {
          const idN = norm(m.id);
          return idN && primNorm && (idN.includes(primNorm) || primNorm.includes(idN));
        });
        if (primMatch?.id) pushUnique(primMatch.id);
      }
      const anyLoaded = models.find((m) => m.state === 'loaded');
      if (anyLoaded?.id) pushUnique(anyLoaded.id);
      if (candidateIds.length === 0 && models[0]?.id) pushUnique(models[0].id);

      if (candidateIds.length > 0) {
        return {
          modelId: candidateIds[0],
          candidateIds,
          hasVerifiedVlm,
        };
      }
    }
  } catch {
    // fallback below
  }

  const fallbackId = requestedRaw || lastKnownLmStudioModelId || primaryRaw || '';
  return {
    modelId: fallbackId,
    candidateIds: fallbackId ? [fallbackId] : [],
    hasVerifiedVlm: Boolean(requestedRaw),
  };
}

async function fetchWithTimeout(url, options = {}, timeoutMs = 4500) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    return await fetch(url, { ...options, signal: controller.signal });
  } finally {
    clearTimeout(timer);
  }
}

async function unloadLmStudioModels(cfg) {
  let httpClean = false;
  try {
    const listRes = await fetchWithTimeout(`${cfg.lmStudioUrl}/api/v0/models`, {}, 3500);
    if (listRes.ok) {
      const listData = await listRes.json();
      const loaded = (listData?.data || []).filter((m) => m.state === 'loaded');
      if (loaded.length === 0) {
        return; // Nothing loaded in LM Studio — skip slow CLI fallback completely
      }
      // Remember a loaded true VLM (or the active model) so QC knows what was active before ComfyUI ran
      const preferredLoaded =
        loaded.find((m) => isLmStudioVlmCandidate(m)) ||
        loaded[0];
      if (preferredLoaded?.id) {
        lastKnownLmStudioModelId = String(preferredLoaded.id).trim();
      }
      const unloadResults = await Promise.all(
        loaded.map(async (m) => {
          const instanceId = m.instance_id || m.id;
          const payload = JSON.stringify({ instance_id: instanceId, identifier: instanceId, id: m.id });
          const r1 = await fetchWithTimeout(
            `${cfg.lmStudioUrl}/api/v0/models/unload`,
            {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: payload,
            },
            4500
          ).catch(() => null);
          if (r1?.ok) return true;
          const r2 = await fetchWithTimeout(
            `${cfg.lmStudioUrl}/api/v1/models/unload`,
            {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: payload,
            },
            4500
          ).catch(() => null);
          return Boolean(r2?.ok);
        })
      );
      if (unloadResults.every(Boolean)) {
        const verifyRes = await fetchWithTimeout(`${cfg.lmStudioUrl}/api/v0/models`, {}, 2500).catch(() => null);
        if (verifyRes?.ok) {
          const verifyData = await verifyRes.json().catch(() => ({}));
          const remaining = (verifyData?.data || []).filter((m) => m.state === 'loaded');
          httpClean = remaining.length === 0;
        } else {
          httpClean = true;
        }
      }
    }
  } catch {
    // CLI fallback below
  }

  if (httpClean) return;

  const lmsBin = resolveWindowsLmsCliPath();
  await new Promise((resolve) => {
    execFile(lmsBin, ['unload', '--all'], { timeout: 7000, windowsHide: true }, () => resolve());
  });
}

async function freeComfyVram(cfg) {
  try {
    await fetchWithTimeout(
      `${cfg.comfyUrl}/free`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ unload_models: true, free_memory: true }),
      },
      4500
    );
  } catch {
    // Non-fatal if ComfyUI /free unavailable
  }
}

const COMFY_CAPS_TTL_MS = 60_000;
let comfyCapsCache = {
  key: '',
  expiresAt: 0,
  value: null,
};

function getComfyCapsCacheKey(cfg) {
  return [
    cfg.comfyUrl || '',
    normalizeEngineMode(cfg.engineMode),
    cfg.checkpointName || '',
    cfg.sdxlVaeName || '',
    cfg.ipAdapterName || '',
    cfg.clipVisionName || '',
    String(cfg.clipSkip ?? -2),
    cfg.useIpAdapter !== false ? '1' : '0',
    cfg.unetName || '',
    cfg.clipName || '',
    cfg.vaeName || '',
    cfg.turboLoraName || '',
    cfg.refAdapterLora || '',
    cfg.useTurboLora ? '1' : '0',
  ].join('|');
}

function invalidateComfyCapabilitiesCache() {
  comfyCapsCache = { key: '', expiresAt: 0, value: null };
}

function extractComfyComboChoices(inputSpec) {
  if (!Array.isArray(inputSpec)) return [];
  if (Array.isArray(inputSpec[0])) return inputSpec[0];
  if (inputSpec[0] === 'COMBO' && Array.isArray(inputSpec[1]?.options)) return inputSpec[1].options;
  if (Array.isArray(inputSpec[1]?.values)) return inputSpec[1].values;
  return [];
}

async function detectComfyCapabilities(cfg, opts = {}) {
  const { forceRefresh = false } = opts;
  const cacheKey = getComfyCapsCacheKey(cfg);
  if (!forceRefresh && comfyCapsCache.value && comfyCapsCache.key === cacheKey && Date.now() < comfyCapsCache.expiresAt) {
    return comfyCapsCache.value;
  }

  const engineMode = normalizeEngineMode(cfg.engineMode);
  const isWai = engineMode === 'wai_illustrious_v17';
  const isQwenOmni = engineMode === 'qwen21_omni';
  const result = {
    engineMode,
    comfyReachable: false,
    // WAI-Illustrious-SDXL v17 + IPAdapter Plus
    hasCheckpointLoader: false,
    hasClipSetLastLayer: false,
    hasIpAdapterLoader: false,
    hasClipVisionLoader: false,
    hasIpAdapterAdvanced: false,
    hasPrepClipVision: false,
    hasIpAdapter: false,
    hasMaskNodes: false,
    hasFeatherMask: false,
    hasImageCrop: false,
    hasImageScale: false,
    hasImageBatch: false,
    hasRegionalCondNodes: false,
    checkpointMatched: false,
    sdxlVaeMatched: !String(cfg.sdxlVaeName || '').trim(),
    ipAdapterMatched: false,
    clipVisionMatched: false,
    ipAdapterVisionCompatible: true,
    resolvedCheckpoint: cfg.checkpointName || DEFAULT_CONFIG.checkpointName,
    resolvedSdxlVae: cfg.sdxlVaeName || '',
    resolvedIpAdapter: cfg.ipAdapterName || DEFAULT_CONFIG.ipAdapterName,
    resolvedClipVision: cfg.clipVisionName || DEFAULT_CONFIG.clipVisionName,
    availableCheckpoints: [],
    availableIpAdapters: [],
    availableClipVisions: [],
    // Qwen-Image-2.1 Omni
    hasQwen21Encoder: false,
    qwen21ImagePrefix: 'images.image_',
    qwen21HasResolution: true,
    qwen21HasNegativePrompt: true,
    qwen21HasVae: true,
    hasQwenEditPlus: false,
    hasQwenCache: false,
    hasModelSamplingFlux: false,
    hasAuraFlow: false,
    hasGgufLoader: false,
    hasLoraLoader: false,
    hasLoraLoaderModelOnly: false,
    // Anima v1.1
    hasRefAdapter: false,
    hasImageStitch: false,
    unetMatched: false,
    clipMatched: false,
    vaeMatched: false,
    turboLoraMatched: false,
    refLoraMatched: false,
    resolvedUnet: cfg.unetName,
    resolvedClip: cfg.clipName,
    resolvedVae: cfg.vaeName,
    resolvedTurboLora: cfg.turboLoraName || '',
    resolvedRefLora: cfg.refAdapterLora,
    availableUnets: [],
    availableGgufUnets: [],
    availableClips: [],
    availableVaes: [],
    availableLoras: [],
    availableRefLoras: [],
    errors: [],
    warnings: [],
  };

  try {
    const [
      ckptRes,
      clipLastLayerRes,
      ipLoaderRes,
      clipVisionRes,
      ipAdvRes,
      prepClipRes,
      solidMaskRes,
      maskCompRes,
      featherMaskRes,
      imageCropRes,
      imageScaleRes,
      imageBatchRes,
      condSetMaskRes,
      condCombineRes,
      qwen21Res,
      qwenEditRes,
      qwenCacheRes,
      fluxRes,
      auraRes,
      loraRes,
      loraFullRes,
      ggufRes,
      unetRes,
      clipRes,
      vaeRes,
      refRes,
      stitchRes,
    ] = await Promise.all([
      fetch(`${cfg.comfyUrl}/object_info/CheckpointLoaderSimple`).catch(() => null),
      fetch(`${cfg.comfyUrl}/object_info/CLIPSetLastLayer`).catch(() => null),
      fetch(`${cfg.comfyUrl}/object_info/IPAdapterModelLoader`).catch(() => null),
      fetch(`${cfg.comfyUrl}/object_info/CLIPVisionLoader`).catch(() => null),
      fetch(`${cfg.comfyUrl}/object_info/IPAdapterAdvanced`).catch(() => null),
      fetch(`${cfg.comfyUrl}/object_info/PrepImageForCLIPVision`).catch(() => null),
      fetch(`${cfg.comfyUrl}/object_info/SolidMask`).catch(() => null),
      fetch(`${cfg.comfyUrl}/object_info/MaskComposite`).catch(() => null),
      fetch(`${cfg.comfyUrl}/object_info/FeatherMask`).catch(() => null),
      fetch(`${cfg.comfyUrl}/object_info/ImageCrop`).catch(() => null),
      fetch(`${cfg.comfyUrl}/object_info/ImageScale`).catch(() => null),
      fetch(`${cfg.comfyUrl}/object_info/ImageBatch`).catch(() => null),
      fetch(`${cfg.comfyUrl}/object_info/ConditioningSetMask`).catch(() => null),
      fetch(`${cfg.comfyUrl}/object_info/ConditioningCombine`).catch(() => null),
      fetch(`${cfg.comfyUrl}/object_info/TextEncodeQwenImage21`).catch(() => null),
      fetch(`${cfg.comfyUrl}/object_info/TextEncodeQwenImageEditPlus`).catch(() => null),
      fetch(`${cfg.comfyUrl}/object_info/QwenImage21Cache`).catch(() => null),
      fetch(`${cfg.comfyUrl}/object_info/ModelSamplingFlux`).catch(() => null),
      fetch(`${cfg.comfyUrl}/object_info/ModelSamplingAuraFlow`).catch(() => null),
      fetch(`${cfg.comfyUrl}/object_info/LoraLoaderModelOnly`).catch(() => null),
      fetch(`${cfg.comfyUrl}/object_info/LoraLoader`).catch(() => null),
      fetch(`${cfg.comfyUrl}/object_info/UnetLoaderGGUF`).catch(() => null),
      fetch(`${cfg.comfyUrl}/object_info/UNETLoader`).catch(() => null),
      fetch(`${cfg.comfyUrl}/object_info/CLIPLoader`).catch(() => null),
      fetch(`${cfg.comfyUrl}/object_info/VAELoader`).catch(() => null),
      fetch(`${cfg.comfyUrl}/object_info/AnimaRefAdapter`).catch(() => null),
      fetch(`${cfg.comfyUrl}/object_info/ImageStitch`).catch(() => null),
    ]);

    if (!ckptRes && !unetRes && !qwen21Res && !clipRes && !refRes) {
      result.errors.push('ComfyUI (8188) yanıt vermiyor.');
      return result;
    }

    result.comfyReachable = Boolean(ckptRes?.ok || unetRes?.ok || qwen21Res?.ok || clipRes?.ok || refRes?.ok);

    if (ckptRes?.ok) {
      const ckJson = await ckptRes.json().catch(() => ({}));
      const nodeDef = ckJson?.CheckpointLoaderSimple;
      result.hasCheckpointLoader = Boolean(nodeDef);
      const choices = extractComfyComboChoices(nodeDef?.input?.required?.ckpt_name);
      if (choices.length > 0) {
        result.availableCheckpoints = choices;
        const targetCkpt = String(cfg.checkpointName || DEFAULT_CONFIG.checkpointName);
        const exactCkpt = choices.find((x) => x === targetCkpt || path.basename(x).toLowerCase() === path.basename(targetCkpt).toLowerCase());
        const fuzzyWai17 = choices.find((x) => /wai.*illustrious.*v?17/i.test(x) || /waiIllustriousSDXL_v17/i.test(x));
        const fuzzyWai = choices.find((x) => /wai.*illustrious/i.test(x));
        const fuzzyIllust = choices.find((x) => /illustrious/i.test(x));
        const pickedCkpt = exactCkpt || fuzzyWai17 || fuzzyWai || fuzzyIllust;
        if (pickedCkpt) {
          result.checkpointMatched = true;
          result.resolvedCheckpoint = pickedCkpt;
        }
      }
    }

    if (clipLastLayerRes?.ok) {
      const j = await clipLastLayerRes.json().catch(() => ({}));
      result.hasClipSetLastLayer = Boolean(j?.CLIPSetLastLayer);
    }

    if (ipLoaderRes?.ok) {
      const j = await ipLoaderRes.json().catch(() => ({}));
      const nodeDef = j?.IPAdapterModelLoader;
      result.hasIpAdapterLoader = Boolean(nodeDef);
      const choices = extractComfyComboChoices(nodeDef?.input?.required?.ipadapter_file);
      if (choices.length > 0) {
        result.availableIpAdapters = choices;
        const targetIp = String(cfg.ipAdapterName || DEFAULT_CONFIG.ipAdapterName);
        const exactIp = choices.find((x) => x === targetIp || path.basename(x).toLowerCase() === path.basename(targetIp).toLowerCase());
        const fuzzyVitHPlus = choices.find((x) => /ip[-_]?adapter[-_]?plus[-_]?sdxl[-_]?vit[-_]?h/i.test(x));
        const fuzzySdxlIp = choices.find((x) => (/ip[-_]?adapter.*sdxl/i.test(x) || /noob.*ipa/i.test(x)) && !/faceid/i.test(x));
        const anyIp = choices.find((x) => !/faceid/i.test(x)) || choices[0];
        const pickedIp = exactIp || fuzzyVitHPlus || fuzzySdxlIp || anyIp;
        if (pickedIp) {
          result.ipAdapterMatched = true;
          result.resolvedIpAdapter = pickedIp;
        }
      }
    }

    if (clipVisionRes?.ok) {
      const j = await clipVisionRes.json().catch(() => ({}));
      const nodeDef = j?.CLIPVisionLoader;
      result.hasClipVisionLoader = Boolean(nodeDef);
      const choices = extractComfyComboChoices(nodeDef?.input?.required?.clip_name);
      if (choices.length > 0) {
        result.availableClipVisions = choices;
        const targetCv = String(cfg.clipVisionName || DEFAULT_CONFIG.clipVisionName);
        const ipName = String(result.resolvedIpAdapter || cfg.ipAdapterName || '');
        const wantsBigG = /noob|bigg/i.test(ipName) || (/ip[-_]?adapter[-_]?sdxl/i.test(ipName) && !/vit[-_]?h/i.test(ipName));
        const exactCv = choices.find((x) => x === targetCv || path.basename(x).toLowerCase() === path.basename(targetCv).toLowerCase());
        const fuzzyVitH = choices.find((x) => /vit[-_]?h/i.test(x) || /laion2b.*s32b.*b79k/i.test(x) || /clip_vision_h/i.test(x));
        const fuzzyBigG = choices.find((x) => /vit[-_]?bigg/i.test(x) || /clip_vision_g/i.test(x) || /39b[-_]?b160k/i.test(x));
        const genericFallback = choices.find((x) => /\.(safetensors|bin|pt)$/i.test(x) && !/siglip|dinov2/i.test(x)) || choices[0];
        const pickedCv = exactCv || (wantsBigG ? (fuzzyBigG || fuzzyVitH || genericFallback) : (fuzzyVitH || fuzzyBigG || genericFallback));
        if (pickedCv) {
          result.clipVisionMatched = true;
          result.resolvedClipVision = pickedCv;
        }
      }
    }

    if (ipAdvRes?.ok) {
      const j = await ipAdvRes.json().catch(() => ({}));
      result.hasIpAdapterAdvanced = Boolean(j?.IPAdapterAdvanced);
    }
    if (prepClipRes?.ok) {
      const j = await prepClipRes.json().catch(() => ({}));
      result.hasPrepClipVision = Boolean(j?.PrepImageForCLIPVision);
    }
    if (solidMaskRes?.ok && maskCompRes?.ok) {
      const sm = await solidMaskRes.json().catch(() => ({}));
      const mc = await maskCompRes.json().catch(() => ({}));
      result.hasMaskNodes = Boolean(sm?.SolidMask && mc?.MaskComposite);
    }
    if (featherMaskRes?.ok) {
      const fm = await featherMaskRes.json().catch(() => ({}));
      result.hasFeatherMask = Boolean(fm?.FeatherMask);
    }
    if (imageCropRes?.ok) {
      const ic = await imageCropRes.json().catch(() => ({}));
      result.hasImageCrop = Boolean(ic?.ImageCrop);
    }
    if (imageScaleRes?.ok) {
      const isc = await imageScaleRes.json().catch(() => ({}));
      result.hasImageScale = Boolean(isc?.ImageScale);
    }
    if (imageBatchRes?.ok) {
      const ib = await imageBatchRes.json().catch(() => ({}));
      result.hasImageBatch = Boolean(ib?.ImageBatch);
    }
    if (condSetMaskRes?.ok && condCombineRes?.ok) {
      const csm = await condSetMaskRes.json().catch(() => ({}));
      const cc = await condCombineRes.json().catch(() => ({}));
      result.hasRegionalCondNodes = Boolean(csm?.ConditioningSetMask && cc?.ConditioningCombine);
    }

    result.hasIpAdapter = Boolean(
      result.hasIpAdapterLoader &&
      result.hasClipVisionLoader &&
      result.hasIpAdapterAdvanced
    );
    if (result.ipAdapterMatched && result.clipVisionMatched) {
      const ipStr = String(result.resolvedIpAdapter || '');
      const cvStr = String(result.resolvedClipVision || '');
      const ipIsBigG = /noob|bigg/i.test(ipStr) || (/ip[-_]?adapter[-_]?sdxl\./i.test(ipStr) && !/vit[-_]?h/i.test(ipStr));
      const ipIsVitH = /vit[-_]?h/i.test(ipStr);
      const cvIsBigG = /bigg|clip_vision_g|39b[-_]?b160k/i.test(cvStr);
      const cvIsVitH = /vit[-_]?h|b79k|clip_vision_h/i.test(cvStr);
      if (ipIsBigG && cvIsVitH) {
        result.ipAdapterVisionCompatible = false;
      } else if (ipIsVitH && cvIsBigG) {
        result.ipAdapterVisionCompatible = false;
      }
    }

    if (qwen21Res?.ok) {
      const qJson = await qwen21Res.json().catch(() => ({}));
      const nodeDef = qJson?.TextEncodeQwenImage21;
      if (nodeDef) {
        result.hasQwen21Encoder = true;
        const allInputs = {
          ...(nodeDef.input?.required || {}),
          ...(nodeDef.input?.optional || {}),
        };
        const keys = Object.keys(allInputs);
        if (keys.some((k) => /^images\.image_1$/i.test(k)) || 'images' in allInputs) {
          result.qwen21ImagePrefix = 'images.image_';
        } else if (keys.some((k) => /^image_1$/i.test(k))) {
          result.qwen21ImagePrefix = 'image_';
        } else if (keys.some((k) => /^image1$/i.test(k))) {
          result.qwen21ImagePrefix = 'image';
        }
        result.qwen21HasResolution = 'resolution' in allInputs;
        result.qwen21HasNegativePrompt = 'negative_prompt' in allInputs;
        result.qwen21HasVae = 'vae' in allInputs;
      }
    }

    if (qwenEditRes?.ok) {
      const qeJson = await qwenEditRes.json().catch(() => ({}));
      result.hasQwenEditPlus = Boolean(qeJson?.TextEncodeQwenImageEditPlus);
    }

    if (qwenCacheRes?.ok) {
      const qcJson = await qwenCacheRes.json().catch(() => ({}));
      result.hasQwenCache = Boolean(qcJson?.QwenImage21Cache);
    }

    if (fluxRes?.ok) {
      const fJson = await fluxRes.json().catch(() => ({}));
      result.hasModelSamplingFlux = Boolean(fJson?.ModelSamplingFlux);
    }

    if (auraRes?.ok) {
      const aJson = await auraRes.json().catch(() => ({}));
      result.hasAuraFlow = Boolean(aJson?.ModelSamplingAuraFlow);
    }

    const mergedLorasMap = new Map();
    if (loraRes?.ok) {
      const lJson = await loraRes.json().catch(() => ({}));
      if (lJson?.LoraLoaderModelOnly) result.hasLoraLoaderModelOnly = true;
      const choices = extractComfyComboChoices(lJson?.LoraLoaderModelOnly?.input?.required?.lora_name);
      for (const c of choices) {
        const clean = String(c || '').trim();
        if (clean && !mergedLorasMap.has(clean.toLowerCase())) mergedLorasMap.set(clean.toLowerCase(), clean);
      }
    }
    if (loraFullRes?.ok) {
      const lfJson = await loraFullRes.json().catch(() => ({}));
      if (lfJson?.LoraLoader) result.hasLoraLoader = true;
      const choicesFull = extractComfyComboChoices(lfJson?.LoraLoader?.input?.required?.lora_name);
      for (const c of choicesFull) {
        const clean = String(c || '').trim();
        if (clean && !mergedLorasMap.has(clean.toLowerCase())) mergedLorasMap.set(clean.toLowerCase(), clean);
      }
    }
    if (mergedLorasMap.size > 0) {
      const mergedLoras = Array.from(mergedLorasMap.values()).sort((a, b) => a.localeCompare(b, undefined, { sensitivity: 'base' }));
      result.availableLoras = mergedLoras;
      if (cfg.turboLoraName) {
        const found = mergedLoras.find((l) => l === cfg.turboLoraName || path.basename(l).toLowerCase() === path.basename(cfg.turboLoraName).toLowerCase());
        if (found) {
          result.turboLoraMatched = true;
          result.resolvedTurboLora = found;
        }
      }
    }

    if (ggufRes?.ok) {
      const gJson = await ggufRes.json().catch(() => ({}));
      const choices = extractComfyComboChoices(gJson?.UnetLoaderGGUF?.input?.required?.unet_name);
      if (choices.length > 0) {
        result.hasGgufLoader = true;
        result.availableGgufUnets = choices;
      }
    }

    if (unetRes?.ok) {
      const j = await unetRes.json().catch(() => ({}));
      const choices = extractComfyComboChoices(j?.UNETLoader?.input?.required?.unet_name);
      if (choices.length > 0) {
        result.availableUnets = choices;
      }
    }

    // Match UNet across UNETLoader and UnetLoaderGGUF
    const isGgufTarget = /\.gguf$/i.test(cfg.unetName || '');
    const primaryUnetPool = isGgufTarget ? result.availableGgufUnets : result.availableUnets;
    const secondaryUnetPool = isGgufTarget ? result.availableUnets : result.availableGgufUnets;
    const allUnets = [...result.availableUnets, ...result.availableGgufUnets];
    const anyQwenUnet = allUnets.find((x) => /qwen[-_]?image[-_]?2\.?1/i.test(x));
    const exactUnet =
      primaryUnetPool.find((x) => x === cfg.unetName || path.basename(x).toLowerCase() === path.basename(cfg.unetName).toLowerCase()) ||
      secondaryUnetPool.find((x) => x === cfg.unetName || path.basename(x).toLowerCase() === path.basename(cfg.unetName).toLowerCase());
    if (exactUnet) {
      result.unetMatched = true;
      result.resolvedUnet = exactUnet;
    } else if (isQwenOmni) {
      const fallbackSafetensors = result.availableUnets.find((x) => /qwen[-_]?image[-_]?2\.?1/i.test(x));
      const fallbackGguf = result.availableGgufUnets.find((x) => /qwen[-_]?image[-_]?2\.?1/i.test(x));
      const fallbackQwen = fallbackSafetensors || fallbackGguf;
      if (fallbackQwen) {
        result.unetMatched = true;
        result.resolvedUnet = fallbackQwen;
      }
    }
    const qwenUnetReady = Boolean((result.unetMatched && /qwen/i.test(result.resolvedUnet || '')) || anyQwenUnet);
    let qwenClipReady = false;
    let qwenVaeReady = false;

    if (clipRes?.ok) {
      const j = await clipRes.json().catch(() => ({}));
      const choices = extractComfyComboChoices(j?.CLIPLoader?.input?.required?.clip_name);
      if (choices.length > 0) {
        result.availableClips = choices;
        const found = choices.find((x) => x === cfg.clipName || path.basename(x).toLowerCase() === path.basename(cfg.clipName).toLowerCase());
        const anyQwenClip = choices.find((x) => /qwen3.*vl.*8b/i.test(x));
        qwenClipReady = Boolean(anyQwenClip || (found && /qwen/i.test(found)));
        if (found) {
          result.clipMatched = true;
          result.resolvedClip = found;
        } else if (isQwenOmni && anyQwenClip) {
          result.clipMatched = true;
          result.resolvedClip = anyQwenClip;
        }
      }
    }

    if (vaeRes?.ok) {
      const j = await vaeRes.json().catch(() => ({}));
      const choices = extractComfyComboChoices(j?.VAELoader?.input?.required?.vae_name);
      if (choices.length > 0) {
        result.availableVaes = choices;
        const found = choices.find((x) => x === cfg.vaeName || path.basename(x).toLowerCase() === path.basename(cfg.vaeName).toLowerCase());
        const anyQwenVae = choices.find((x) => /qwen.*2\.?1.*vae/i.test(x));
        qwenVaeReady = Boolean(anyQwenVae || (found && /qwen/i.test(found)));
        if (found) {
          result.vaeMatched = true;
          result.resolvedVae = found;
        } else if (isQwenOmni && anyQwenVae) {
          result.vaeMatched = true;
          result.resolvedVae = anyQwenVae;
        }
        const customSdxlVae = String(cfg.sdxlVaeName || '').trim();
        if (customSdxlVae) {
          const foundSdxlVae = choices.find((x) => x === customSdxlVae || path.basename(x).toLowerCase() === path.basename(customSdxlVae).toLowerCase());
          result.sdxlVaeMatched = Boolean(foundSdxlVae);
          if (foundSdxlVae) result.resolvedSdxlVae = foundSdxlVae;
        }
      }
    }

    result.qwenReady = Boolean((result.hasQwen21Encoder || result.hasQwenEditPlus) && qwenUnetReady && qwenClipReady && qwenVaeReady);
    result.resolvedQwenUnet = (result.unetMatched && /qwen/i.test(result.resolvedUnet || '')) ? result.resolvedUnet : (anyQwenUnet || cfg.unetName || DEFAULT_CONFIG.unetName);
    result.resolvedQwenClip = (result.clipMatched && /qwen/i.test(result.resolvedClip || '')) ? result.resolvedClip : (result.availableClips.find((x) => /qwen3.*vl.*8b/i.test(x)) || cfg.clipName || DEFAULT_CONFIG.clipName);
    result.resolvedQwenVae = (result.vaeMatched && /qwen/i.test(result.resolvedVae || '')) ? result.resolvedVae : (result.availableVaes.find((x) => /qwen.*2\.?1.*vae/i.test(x)) || cfg.vaeName || DEFAULT_CONFIG.vaeName);

    if (refRes?.ok) {
      const refJson = await refRes.json().catch(() => ({}));
      const nodeDef = refJson?.AnimaRefAdapter;
      result.hasRefAdapter = Boolean(nodeDef);
      const loraChoices = extractComfyComboChoices(nodeDef?.input?.required?.lora_name);
      if (loraChoices.length > 0) {
        result.availableRefLoras = loraChoices;
        const found = loraChoices.find((l) => l === cfg.refAdapterLora || path.basename(l).toLowerCase() === path.basename(cfg.refAdapterLora).toLowerCase());
        if (found) {
          result.refLoraMatched = true;
          result.resolvedRefLora = found;
        }
      }
    }

    if (stitchRes?.ok) {
      const sJson = await stitchRes.json().catch(() => ({}));
      result.hasImageStitch = Boolean(sJson?.ImageStitch);
    }

    if (isWai) {
      if (!result.checkpointMatched) {
        result.warnings.push(`WAI-Illustrious-SDXL v17 checkpoint bulunamadı (${cfg.checkpointName || DEFAULT_CONFIG.checkpointName}). Dosyayı ComfyUI/models/checkpoints/ klasörüne koyun.`);
      }
      if (String(cfg.sdxlVaeName || '').trim() && !result.sdxlVaeMatched) {
        result.warnings.push(`Özel SDXL VAE bulunamadı (${cfg.sdxlVaeName}); checkpoint yerleşik VAE kullanılacak.`);
      }
      if (!result.hasIpAdapter) {
        result.warnings.push('Karakter tutarlılığı için ComfyUI_IPAdapter_plus eklentisi kurulu değil (ComfyUI/custom_nodes/ComfyUI_IPAdapter_plus).');
      } else {
        if (!result.ipAdapterMatched) {
          result.warnings.push(`IP-Adapter SDXL modeli bulunamadı (${cfg.ipAdapterName || DEFAULT_CONFIG.ipAdapterName}). ComfyUI/models/ipadapter/ klasörüne koyun.`);
        }
        if (!result.clipVisionMatched) {
          result.warnings.push(`CLIP Vision modeli bulunamadı (${cfg.clipVisionName || DEFAULT_CONFIG.clipVisionName}). ComfyUI/models/clip_vision/ klasörüne koyun.`);
        }
        if (!result.ipAdapterVisionCompatible) {
          result.warnings.push(`UYARI: Seçili IP-Adapter (${result.resolvedIpAdapter}) ile CLIP Vision (${result.resolvedClipVision}) mimarisi uyumsuz görünüyor (ViT-H için CLIP-ViT-H-14-laion2B-s32B-b79K.safetensors kullanın).`);
        }
      }
    } else if (isQwenOmni) {
      if (!result.hasQwen21Encoder && !result.hasQwenEditPlus) {
        result.warnings.push('ComfyUI TextEncodeQwenImage21 düğümü bulunamadı. ComfyUI sürümünüzü güncelleyin (v0.37+ yerel olarak içerir).');
      }
      if (/\.gguf$/i.test(result.resolvedUnet || cfg.unetName || '')) {
        if (!result.hasGgufLoader) {
          result.warnings.push('GGUF modeli için ComfyUI-GGUF (UnetLoaderGGUF) özel düğümü kurulu değil!');
        }
        result.warnings.push('UYARI: city96/ComfyUI-GGUF eklentisi şu anda Qwen-Image-2.1 GGUF dosyalarında "Unexpected architecture type: qwen_image21" (ve input_act) hatası verir. Sıfır eklentili yerel çalışma için ComfyUI/models/diffusion_models/ içine qwen-image-2.1-step90000-FP8-comfy.safetensors dosyasını kullanın (mevcut CLIP ve VAE dosyalarınız aynı kalır).');
      }
      if (!result.unetMatched) {
        result.warnings.push(`Qwen-Image-2.1 UNet bulunamadı (${cfg.unetName}). Dosyayı ComfyUI/models/diffusion_models/ (GGUF ise ComfyUI/models/unet/) klasörüne koyun.`);
      }
      if (!result.clipMatched) {
        result.warnings.push(`Qwen3-VL 8B metin kodlayıcı bulunamadı (${cfg.clipName}). Dosyayı ComfyUI/models/text_encoders/ klasörüne koyun.`);
      }
      if (!result.vaeMatched) {
        result.warnings.push(`Qwen-Image-2.1 VAE bulunamadı (${cfg.vaeName}). Dosyayı ComfyUI/models/vae/ klasörüne koyun.`);
      }
      if (cfg.useTurboLora && !result.turboLoraMatched) {
        result.warnings.push(`İsteğe bağlı 8-Step Turbo LoRA (${cfg.turboLoraName}) bulunamadı — motor otomatik olarak 30 adım / CFG 3.6 standart kalite moduna geçecek.`);
      }
    } else {
      if (!result.hasRefAdapter) {
        result.warnings.push('ComfyUI AnimaRefAdapter düğümü yüklü değil (ArcAnima/ComfyUI-Anima-Ref-Adapter).');
      }
      if (!result.hasImageStitch) {
        result.warnings.push('ComfyUI ImageStitch düğümü bulunamadı (2 karakterli yan yana birleştirme için gerekli).');
      }
    }
  } catch (err) {
    result.errors.push(err instanceof Error ? err.message : String(err));
  }

  if (result.comfyReachable && result.errors.length === 0) {
    comfyCapsCache = {
      key: cacheKey,
      expiresAt: Date.now() + COMFY_CAPS_TTL_MS,
      value: result,
    };
  }

  return result;
}

function resolveEffectiveCfgForTask(cfg, caps, opts = {}) {
  const { kind = 'scene', activeNames = [], interactionMode = 'separate' } = opts || {};
  const activeMode = normalizeEngineMode(cfg?.engineMode);
  if (activeMode !== 'wai_illustrious_v17' || cfg?.autoHybridQwen !== true || !caps?.qwenReady) {
    return cfg;
  }
  const shouldRouteToQwen =
    kind === 'card' ||
    (Array.isArray(activeNames) && activeNames.length >= 3) ||
    interactionMode === 'unified_contact';
  if (!shouldRouteToQwen) return cfg;

  const useTurbo = Boolean(cfg?.useTurboLora && (caps?.resolvedTurboLora || cfg?.turboLoraName) && caps?.turboLoraMatched !== false);
  return {
    ...cfg,
    engineMode: 'qwen21_omni',
    unetName: caps.resolvedQwenUnet || cfg.unetName,
    clipName: caps.resolvedQwenClip || cfg.clipName,
    vaeName: caps.resolvedQwenVae || cfg.vaeName,
    steps: useTurbo ? 8 : 28,
    refSheetSteps: useTurbo ? 8 : 24,
    cfg: useTurbo ? 1.0 : 3.5,
    samplerName: 'euler',
    scheduler: 'simple',
    stylePrefix: DEFAULT_STYLE_PREFIX,
    negativePrompt: DEFAULT_NEGATIVE_PROMPT,
    activeLoras: Array.isArray(cfg?.activeLoras) ? cfg.activeLoras : [],
  };
}

async function uploadBufferToComfy(cfg, pngBuffer, filename) {
  const form = new FormData();
  form.append('image', new Blob([pngBuffer], { type: 'image/png' }), filename);
  form.append('overwrite', 'true');
  const res = await fetch(`${cfg.comfyUrl}/upload/image`, {
    method: 'POST',
    body: form,
  });
  if (!res.ok) {
    throw new Error(`ComfyUI /upload/image hatası (${res.status})`);
  }
  const data = await res.json();
  return data.name || filename;
}

async function waitForComfyImage(cfg, promptId, timeoutMs = 180000) {
  const start = Date.now();
  while (Date.now() - start < timeoutMs) {
    const res = await fetch(`${cfg.comfyUrl}/history/${encodeURIComponent(promptId)}`);
    if (res.ok) {
      const hist = await res.json();
      const entry = hist?.[promptId];
      if (entry && entry.outputs) {
        for (const out of Object.values(entry.outputs)) {
          if (Array.isArray(out.images) && out.images.length > 0) {
            return out.images[0];
          }
        }
      }
    }
    await new Promise((r) => setTimeout(r, 650));
  }
  throw new Error(`ComfyUI zaman aşımı (${promptId})`);
}

async function executeComfyWorkflowWithMeta(cfg, workflowGraph) {
  const startedAt = Date.now();
  try {
    // Always purge any lingering UNet/CLIP/VAE weights and fragmented CUDA cache BEFORE starting a new ComfyUI workflow.
    // Otherwise, the 7.12 GB UNet from a previous workflow stays in VRAM while the new workflow's TextEncodeQwenImage21 loads the 8.7 GB Qwen3-VL-8B,
    // causing a 24.1 GB CUDA allocation that spills 10.1 GB into slow Windows Shared GPU Memory!
    await freeComfyVram(cfg);

    const submitRes = await fetch(`${cfg.comfyUrl}/prompt`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ prompt: workflowGraph }),
    });
    if (!submitRes.ok) {
      const txt = await submitRes.text().catch(() => '');
      throw new Error(`ComfyUI /prompt hatası (${submitRes.status}): ${txt}`);
    }
    const { prompt_id: promptId } = await submitRes.json();
    if (!promptId) throw new Error('ComfyUI prompt_id döndürmedi');

    const imgInfo = await waitForComfyImage(cfg, promptId);
    const params = new URLSearchParams({
      filename: imgInfo.filename,
      subfolder: imgInfo.subfolder || '',
      type: imgInfo.type || 'output',
    });
    const viewRes = await fetch(`${cfg.comfyUrl}/view?${params.toString()}`);
    if (!viewRes.ok) throw new Error(`ComfyUI /view hatası (${viewRes.status})`);

    const buffer = Buffer.from(await viewRes.arrayBuffer());
    return {
      buffer,
      comfyFilename: String(imgInfo.filename || ''),
      comfySubfolder: String(imgInfo.subfolder || ''),
      promptId: String(promptId || ''),
      durationMs: Date.now() - startedAt,
    };
  } catch (err) {
    invalidateComfyCapabilitiesCache();
    throw err;
  }
}

async function executeComfyWorkflow(cfg, workflowGraph) {
  const result = await executeComfyWorkflowWithMeta(cfg, workflowGraph);
  return result.buffer;
}

function buildGenderCounts(charNames, characters) {
  const counts = {};
  for (const name of charNames) {
    const c = characters[name];
    if (!c) continue;
    const g = (c.gender_tag || inferGenderTag(c.base_tags)).toLowerCase();
    const m = g.match(/^(\d+)\s*(.+)$/);
    if (m) {
      const n = parseInt(m[1], 10) || 1;
      counts[m[2]] = (counts[m[2]] || 0) + n;
    } else if (g) {
      counts[g] = (counts[g] || 0) + 1;
    }
  }
  const entries = Object.entries(counts);
  if (!entries.length) return 'solo';
  const total = entries.reduce((sum, [, n]) => sum + n, 0);
  const tags = entries.map(([label, n]) => `${n}${label}${n > 1 && !label.endsWith('s') ? 's' : ''}`);
  if (total === 1) tags.push('solo');
  return tags.join(', ');
}

function resolveSceneActiveCharacters(scene, reg, maxChars = 4) {
  const characters = reg?.characters || {};
  const allKeys = Object.keys(characters);
  if (!allKeys.length) return [];

  const result = [];
  const seen = new Set();

  for (const rawName of scene?.characters || []) {
    const key = findCanonicalCharacterKey(characters, rawName) || rawName;
    if (characters[key] && !seen.has(key)) {
      seen.add(key);
      result.push(key);
    }
  }

  for (const p of Array.isArray(scene?.character_placements) ? scene.character_placements : []) {
    const key = findCanonicalCharacterKey(characters, p?.name || '') || p?.name;
    if (key && characters[key] && !seen.has(key)) {
      seen.add(key);
      result.push(key);
    }
  }

  // Auto-recover any known character from reg.characters whose name is explicitly written in character_placements, spatial_layout, action_expression, or gaze_direction!
  const placementsText = (Array.isArray(scene?.character_placements) ? scene.character_placements : [])
    .map((p) => `${p?.name || ''} ${p?.position_and_posture || ''} ${p?.expression_and_gaze || ''}`)
    .join(' ');
  const combinedSceneText = `${placementsText} ${scene?.spatial_layout || ''} ${scene?.action_expression || ''} ${scene?.gaze_direction || ''}`;
  if (combinedSceneText.trim()) {
    const mentionedExtras = [];
    for (const key of allKeys) {
      if (seen.has(key)) continue;
      const cleanName = normalizeAnimaFragment(key);
      const firstWord = cleanName.split(/\s+/)[0] || cleanName;
      if (!firstWord || firstWord.length < 2) continue;
      const escapedFull = cleanName.replace(/[-/\\^$*+?.()|[\]{}]/g, '\\$&');
      const escapedFirst = firstWord.replace(/[-/\\^$*+?.()|[\]{}]/g, '\\$&');
      const pattern = escapedFull !== escapedFirst ? `(?:${escapedFull}|${escapedFirst})` : escapedFirst;
      const re = new RegExp(`(?:^|[^a-zA-Z0-9çğıöşüÇĞİÖŞÜ])(${pattern})(?![a-zA-Z0-9çğıöşüÇĞİÖŞÜ])`, 'i');
      const m = combinedSceneText.match(re);
      if (m && typeof m.index === 'number') {
        mentionedExtras.push({ key, idx: m.index });
      }
    }
    mentionedExtras
      .sort((a, b) => a.idx - b.idx)
      .forEach((item) => {
        if (!seen.has(item.key)) {
          seen.add(item.key);
          result.push(item.key);
        }
      });
  }

  return result.slice(0, maxChars);
}

function describeCharacterTraitsOnly(charObj, shot) {
  const isCloseUp = shot === 'close-up';
  const activeForm = charObj.form?.revealed && charObj.form?.true ? charObj.form.true : charObj.form?.appearing;
  const heightProfile = getCharacterHeightProfile(charObj);
  const details = [heightProfile.shortLabel];

  if (charObj.base_tags) details.push(charObj.base_tags);
  if (charObj.body_sheet?.body_tags && charObj.body_sheet.body_tags !== charObj.base_tags) {
    details.push(charObj.body_sheet.body_tags);
  }
  if (activeForm) details.push(activeForm);

  const activeOutfit = !charObj.is_nude && charObj.active_outfit_id ? charObj.wardrobe?.[charObj.active_outfit_id] : null;
  const activePieces = activeOutfit ? activeOutfit.pieces : charObj.wear;

  if (charObj.species !== 'other') {
    if (charObj.is_nude || (activePieces.length === 1 && /^(nude|none|bare)$/i.test(activePieces[0]))) {
      details.push('nude, completely unclothed');
    } else if (activePieces?.length) {
      if (isCloseUp) {
        const lowerOnlyPattern = /\b(boots|shoes|heels|sandals|sneakers|greaves|socks|stockings|leggings|trousers|pants|jeans|shorts|footwear)\b/i;
        const visibleWear = activePieces.filter((w) => !lowerOnlyPattern.test(w));
        if (visibleWear.length) details.push(`wearing ${visibleWear.join(', ')}`);
      } else {
        details.push(`wearing ${activePieces.join(', ')}`);
      }
      const validConds = (activeOutfit?.condition_tags || []).filter((c) => isValidStructuralGarmentCondition(c));
      if (validConds.length) {
        details.push(validConds.join(', '));
      }
    }
  }

  if (charObj.accessories?.length) details.push(`adorned with ${charObj.accessories.join(', ')}`);
  const permMarks = (charObj.body_sheet?.permanent_marks || charObj.marks || []).filter((m) => !isTransientBodyMark(m));
  if (permMarks.length) details.push(permMarks.join(', '));
  if (charObj.props?.length) details.push(`holding ${charObj.props.join(', ')}`);

  return details
    .map(normalizeAnimaFragment)
    .filter(Boolean)
    .filter((v, i, arr) => arr.findIndex((x) => x.toLowerCase() === v.toLowerCase()) === i)
    .join(', ');
}

function getSharedSpeciesTokens(activeNames = [], characters = {}) {
  const shared = new Set();
  if (activeNames.length < 2) return shared;
  const counts = {};
  for (const name of activeNames) {
    const c = characters[name];
    if (!c) continue;
    const fantasy = extractFantasyAnatomyProfile(c);
    for (const token of fantasy.shortTags) {
      counts[token] = (counts[token] || 0) + 1;
    }
  }
  for (const [token, cnt] of Object.entries(counts)) {
    if (cnt >= 2) shared.add(token);
  }
  return shared;
}

function extractCompactOutfitLock(charObj, shot = 'medium') {
  const activeOutfit = !charObj?.is_nude && charObj?.active_outfit_id ? charObj.wardrobe?.[charObj.active_outfit_id] : null;
  const activePieces = activeOutfit ? activeOutfit.pieces : charObj?.wear;
  if (charObj?.species === 'other') return { outfitLock: '', stateOverride: '' };
  if (charObj?.is_nude || (activePieces?.length === 1 && /^(nude|none|bare)$/i.test(activePieces[0]))) {
    return { outfitLock: 'completely nude', stateOverride: '' };
  }
  const lowerOnlyPattern = /\b(boots|shoes|heels|sandals|sneakers|flats|greaves|socks|stockings|fishnet|leggings|footwear|barefoot)\b/i;
  const maxPieces = shot === 'close-up' ? 2 : 4;
  const rawList = Array.isArray(activePieces) ? activePieces : [];
  const filteredList = shot === 'close-up'
    ? rawList.filter((p) => !lowerOnlyPattern.test(String(p || '')))
    : rawList;
  const cleanPieces = filteredList
    .slice(0, maxPieces)
    .map((p) => {
      const norm = normalizeAnimaFragment(p || '');
      return norm.split(/\s+with\s+|\s+featuring\s+|\s+adorned\s+|\s+decorated\s+/i)[0].trim();
    })
    .filter(Boolean);
  const outfitJoin = cleanPieces.length <= 2 ? cleanPieces.join(' and ') : cleanPieces.join(', ');
  const outfitLock = cleanPieces.length ? `wearing ${outfitJoin}` : '';
  const validConds = (activeOutfit?.condition_tags || []).filter((c) => isValidStructuralGarmentCondition(c));
  const stateOverride = validConds.length ? validConds.join(', ') : '';
  return { outfitLock, stateOverride };
}

function describeCompactCharacterAnchor(charObj, shot, hasRefImage = false, sharedSpeciesTokens = new Set()) {
  if (!hasRefImage) {
    return describeCharacterTraitsOnly(charObj, shot);
  }
  // When <imageN> is attached, Qwen-Image-2.1 and Anima read visual features from the reference image,
  // EXCEPT when 2+ characters share an identical species token (e.g. both have "cat ears"), which can blend cross-attention!
  // Preserve every unique demi-human trait (e.g. BOTH "cat ears" AND "cat tail" unless shared),
  // and bind each character to their unique height/maturity, hair color, eye color, and full top-to-footwear outfit signature.
  const heightProfile = getCharacterHeightProfile(charObj);
  const baseAndBody = `${charObj.base_tags || ''}, ${charObj.body_sheet?.body_tags || ''}`;
  const gTag = (charObj.gender_tag || inferGenderTag(charObj.base_tags || '')).toLowerCase();
  const isFemale = gTag.includes('girl') || gTag.includes('woman') || gTag.includes('female');
  const needsAdultMarker = isFemale && heightProfile.cm >= 165 && !/\b(adult|woman|mature|lady)\b/i.test(`${heightProfile.shortLabel} ${baseAndBody}`);
  const ageMaturityMarker = needsAdultMarker ? 'adult woman' : '';
  const hairPhrase = extractHairPhrase(baseAndBody);
  const eyeMatch = baseAndBody.match(/\b((?:amber|golden|emerald\s+green|green|blue|sapphire|crimson|red|violet|purple|hazel|brown|dark|grey|silver|heterochromia)\s+eyes)\b/i);
  const fantasy = extractFantasyAnatomyProfile(charObj);
  const unsharedTraits = fantasy.traits.filter((t) => {
    if (!sharedSpeciesTokens || sharedSpeciesTokens.size === 0) return true;
    const lowT = t.toLowerCase();
    for (const sharedTok of sharedSpeciesTokens) {
      if (sharedTok === 'cat ears' && lowT.includes('cat') && lowT.includes('ear')) return false;
      if (sharedTok === 'cat tail' && lowT.includes('cat') && lowT.includes('tail')) return false;
      if (sharedTok === 'fox ears' && lowT.includes('fox') && lowT.includes('ear')) return false;
      if (sharedTok === 'fox tail' && lowT.includes('fox') && lowT.includes('tail')) return false;
      if (sharedTok === 'wolf ears' && lowT.includes('wolf') && lowT.includes('ear')) return false;
      if (sharedTok === 'wolf tail' && lowT.includes('wolf') && lowT.includes('tail')) return false;
      if (sharedTok === 'dog ears' && lowT.includes('dog') && lowT.includes('ear')) return false;
      if (sharedTok === 'dog tail' && lowT.includes('dog') && lowT.includes('tail')) return false;
      if (sharedTok === 'rabbit ears' && (lowT.includes('rabbit') || lowT.includes('bunny')) && lowT.includes('ear')) return false;
      if (sharedTok === 'rabbit tail' && (lowT.includes('rabbit') || lowT.includes('bunny')) && lowT.includes('tail')) return false;
      if (sharedTok === 'pointed elf ears' && (lowT.includes('elf') || lowT.includes('pointed'))) return false;
      if (sharedTok === 'demon tail' && lowT.includes('demon') && lowT.includes('tail')) return false;
      if (sharedTok === 'dragon tail' && lowT.includes('dragon') && lowT.includes('tail')) return false;
      if (sharedTok === 'horns' && lowT.includes('horn')) return false;
      if (sharedTok === 'wings' && lowT.includes('wing')) return false;
      if (lowT.includes(sharedTok)) return false;
    }
    return true;
  });
  const speciesText = unsharedTraits.join(', ');
  const activeForm = charObj.form?.revealed && charObj.form?.true ? charObj.form.true : charObj.form?.appearing;
  const { outfitLock, stateOverride } = extractCompactOutfitLock(charObj, shot);

  return [
    heightProfile.shortLabel,
    ageMaturityMarker,
    hairPhrase || '',
    eyeMatch ? normalizeAnimaFragment(eyeMatch[1]) : '',
    speciesText,
    activeForm ? normalizeAnimaFragment(activeForm) : '',
    outfitLock,
    stateOverride,
  ]
    .filter(Boolean)
    .join(', ');
}

function buildRelativeHeightClause(activeNames = [], characters = {}) {
  if (activeNames.length < 2) return '';
  const profiles = activeNames
    .map((name) => {
      const c = characters[name];
      if (!c) return null;
      return { name, ...getCharacterHeightProfile(c) };
    })
    .filter(Boolean);
  if (profiles.length < 2) return '';

  const sorted = [...profiles].sort((a, b) => b.cm - a.cm);
  const tallest = sorted[0];
  const shortest = sorted[sorted.length - 1];
  const diff = tallest.cm - shortest.cm;
  if (diff < 8) return '';

  if (sorted.length === 2) {
    const landmark = diff >= 24
      ? ` (${shortest.name} reaches only ${tallest.name}'s chest/shoulder level)`
      : diff >= 12
        ? ` (${shortest.name} is a full head shorter than ${tallest.name})`
        : '';
    return `Height Scale: ${tallest.name} (${tallest.cm}cm) is visibly taller than ${shortest.name} (${shortest.cm}cm)${landmark}.`;
  }

  const hierarchy = sorted.map((p) => `${p.name} (${p.cm}cm)`).join(' > ');
  return `Height Scale: ${hierarchy}.`;
}

function injectImageTokensIntoSceneText(text, activeNames = [], characterRefEntries = [], characters = {}, excludeNames = []) {
  let out = String(text || '').trim();
  if (!out || !activeNames.length) return out;
  const excludeSet = new Set(excludeNames || []);
  out = out
    .replace(/\b([A-ZÇĞİÖŞÜa-zçğıöşü]+)\s+and\s+([A-ZÇĞİÖŞÜa-zçğıöşü]+)\s+are\s+both\s+/g, '$1 and $2 are each ')
    .replace(/\bboth\s+looking\b/gi, 'each looking');

  for (const name of activeNames) {
    if (excludeSet.has(name)) continue;
    const refIdx = characterRefEntries.findIndex((e) => e.name === name);
    const c = characters?.[name];
    const hp = c ? extractHairPhrase(c.base_tags || '') : '';
    const shortHair = hp ? hp.replace(/\blong\s+|\bshort\s+|\bwavy\s+|\bstraight\s+|\bbraided\s+|\bmessy\s+/gi, '').trim() : '';
    const tag = refIdx >= 0
      ? (shortHair ? `<image${refIdx + 1}>, ${shortHair}` : `<image${refIdx + 1}>`)
      : shortHair;
    if (!tag) continue;

    const cleanName = String(name).replace(/_/g, ' ').trim();
    const firstWord = cleanName.split(/\s+/)[0] || cleanName;
    if (!firstWord || firstWord.length < 2) continue;
    const escapedFull = cleanName.replace(/[-/\\^$*+?.()|[\]{}]/g, '\\$&');
    const escapedFirst = firstWord.replace(/[-/\\^$*+?.()|[\]{}]/g, '\\$&');
    const pattern = escapedFull !== escapedFirst ? `(?:${escapedFull}|${escapedFirst})` : escapedFirst;
    const re = new RegExp(`\\b(${pattern})\\b(?!'s|\\s*\\(\\s*<image\\d+>)`, 'gi');
    let count = 0;
    out = out.replace(re, (m) => {
      count++;
      return count === 1 ? `${m} (${tag})` : m;
    });
  }

  return out;
}

function describeCharacterForScene(charObj, shot) {
  const noun = inferNoun(charObj.gender_tag, charObj.base_tags);
  const cleaned = describeCharacterTraitsOnly(charObj, shot);
  return `a ${noun} (${cleaned})`;
}

const POSTURE_LYING_RE = /\b(lying(?:\s+down|\s+flat|\s+back|\s+on|\s+across|\s+still)?|lies(?:\s+down|\s+flat|\s+back|\s+on|\s+still)?|lay(?:\s+down|\s+flat|\s+on)?|sprawled(?:\s+out)?|sleeping(?:\s+flat|\s+on)?)\b/i;
const POSTURE_SITTING_RE = /\b(sitting(?:\s+up|\s+upright|\s+down|\s+back|\s+on)?|sits(?:\s+up|\s+upright|\s+down|\s+back|\s+on)?|sat(?:\s+up|\s+down)?|seated(?:\s+upright)?)\b/i;
const POSTURE_KNEELING_RE = /\b(kneeling|kneels|knelt|crouching|crouches|crouched|squatting|squats)\b/i;
const POSTURE_STANDING_RE = /\b(standing(?:\s+up|\s+upright|\s+tall|\s+straight)?|stands(?:\s+up|\s+upright|\s+tall)?|stood(?:\s+up)?|walking|walks)\b/i;

function detectClausePostureCategory(clause) {
  const s = String(clause || '');
  const hits = [
    { cat: 'lying', idx: s.search(POSTURE_LYING_RE) },
    { cat: 'sitting', idx: s.search(POSTURE_SITTING_RE) },
    { cat: 'kneeling', idx: s.search(POSTURE_KNEELING_RE) },
    { cat: 'standing', idx: s.search(POSTURE_STANDING_RE) },
  ].filter((h) => h.idx >= 0).sort((a, b) => a.idx - b.idx);
  return hits.length ? hits[0].cat : '';
}

function neutralizeConflictingPosturesInClause(clause, dominantCat) {
  let out = String(clause || '');
  if (!out || !dominantCat) return out;
  out = out
    .replace(/\b(?:and\s+then|then)\s+(?:sits|sitting|sat|stands|standing|stood)\s+up\b/gi, 'and resting')
    .replace(/\bhalf[-\s]*sitting,?\s*half[-\s]*lying\b/gi, 'reclining')
    .replace(/\bfrom\s+a?\s*lying\s+position\b/gi, '');

  if (dominantCat === 'lying') {
    out = out
      .replace(/\b(?:sitting|sits|sat)\s+(?:up|upright|back|down|slightly)\b/gi, 'resting')
      .replace(/\b(?:sitting|sits|sat)\b/gi, 'resting')
      .replace(/\bseated(?:\s+upright)?\b/gi, 'resting')
      .replace(/\b(?:standing|stands|stood)(?:\s+up|\s+upright|\s+tall)?\b/gi, 'positioned')
      .replace(/\bpropped\s+upright\b/gi, 'resting her head')
      .replace(/\bupright\b/gi, 'horizontally');
  } else if (dominantCat === 'sitting') {
    out = out
      .replace(/\b(?:lying|lies|lay)(?:\s+down|\s+flat|\s+back|\s+horizontally|\s+still)?\b/gi, 'seated')
      .replace(/\bsprawled(?:\s+out)?\b/gi, 'seated')
      .replace(/\b(?:standing|stands|stood)(?:\s+up|\s+upright|\s+tall)?\b/gi, 'seated');
  } else if (dominantCat === 'kneeling') {
    out = out
      .replace(/\b(?:lying|lies|lay)(?:\s+down|\s+flat|\s+back|\s+horizontally)?\b/gi, 'kneeling')
      .replace(/\b(?:standing|stands|stood)(?:\s+up|\s+upright|\s+tall)?\b/gi, 'kneeling');
  } else if (dominantCat === 'standing') {
    out = out
      .replace(/\b(?:lying|lies|lay)(?:\s+down|\s+flat|\s+back|\s+horizontally)?\b/gi, 'standing')
      .replace(/\b(?:sitting|sits|sat)(?:\s+up|\s+upright|\s+down)?\b/gi, 'standing');
  }
  return out.replace(/\s+/g, ' ').trim();
}

const POSTURE_VERB_GLOBAL_RE =
  /\b(half[-\s]*sitting,?\s*half[-\s]*lying|lying(?:\s+down|\s+flat|\s+back|\s+still|\s+horizontally)?|lies(?:\s+down|\s+flat|\s+back|\s+still)?|lay(?:\s+down|\s+flat)?|sprawled(?:\s+out)?|sleeping(?:\s+flat)?|sitting(?:\s+up|\s+upright|\s+down|\s+back|\s+slightly)?|sits(?:\s+up|\s+upright|\s+down|\s+back|\s+slightly)?|sat(?:\s+up|\s+down|\s+upright)?|seated(?:\s+upright)?|propped\s+upright|kneeling|kneels|knelt|crouching|crouches|crouched|squatting|squats|standing(?:\s+up|\s+upright|\s+tall|\s+straight)?|stands(?:\s+up|\s+upright|\s+tall)?|stood(?:\s+up)?)\b/gi;

function sanitizeAnatomyAndLimbConflicts(text) {
  let out = String(text || '');
  if (!out) return '';
  out = out
    // 1. Prevent 180-degree Exorcist head twists ("looking back over shoulder", "head turned backward", "back turned to camera ... looking at")
    .replace(/\b(?:looking|glancing|gazing|staring|peering|turning\s+(?:his|her|their)?\s*head)\s+back\s+over\s+(?:his|her|their)\s+shoulder\b/gi, 'turned at a natural three-quarter angle looking toward')
    .replace(/\bover\s+(?:his|her|their)\s+shoulder\b/gi, 'at a natural three-quarter angle')
    .replace(/\b(?:head|neck|face)\s+(?:turned|twisted|craned|rotated|looking)\s+(?:180\s*degrees\s+|completely\s+|sharply\s+)?(?:backward|backwards|behind\s+(?:him|her|them))\b/gi, 'body and head angled three-quarters naturally')
    .replace(/\bwith\s+(?:his|her|their)\s+back\s+(?:turned\s+)?(?:to\s+the\s+(?:camera|viewer)|facing\s+the\s+camera)\s*,?\s*(?:while\s+|and\s+)?(?:looking|glancing|gazing|smiling|smirking)\s+(?:back|at)\b/gi, 'standing at a three-quarter side profile looking naturally at')
    // 2. Prevent dislocated backwards-reaching arms ("hands reaching backward", "arms extended behind back", "reaching behind torso")
    .replace(/\b(?:both\s+)?(?:hands|arms|arm|hand)\s+(?:reaching|extended|stretched|pointing|twisted)\s+(?:awkwardly\s+)?(?:backward|backwards|behind\s+(?:his|her|their)\s+(?:back|torso|body))\b/gi, 'hands positioned naturally at the front and side of the torso')
    .replace(/\breaching\s+(?:backward|backwards|behind\s+(?:his|her|their)\s+(?:back|torso|body))\b/gi, 'reaching forward naturally')
    // 3. Prevent 3-arm / multi-prop hand overload ("holding a torch in one hand, sword in the other, and grabbing...")
    .replace(/\bholding\s+([^,.;]+?)\s+in\s+one\s+hand\s*,?\s*(?:and\s+)?(?:holding\s+)?([^,.;]+?)\s+in\s+the\s+other(?:\s+hand)?\s*,?\s*and\s+(?:holding|grabbing|gripping|touching|reaching)\b/gi, 'holding $1 in one hand while grabbing');
  return out.replace(/\s+/g, ' ').trim();
}

function reconcileSingleFramePose(layoutRaw, actionRaw, activeNames = [], characters = {}) {
  const layoutStr = sanitizeAnatomyAndLimbConflicts(normalizeAnimaFragment(layoutRaw || ''));
  const actionStr = sanitizeAnatomyAndLimbConflicts(normalizeAnimaFragment(actionRaw || ''));
  if (!layoutStr && !actionStr) return { layoutClean: '', actionClean: '', layout: '', action: '' };

  const femaleNames = activeNames.filter((n) => {
    const g = (characters[n]?.gender_tag || inferGenderTag(characters[n]?.base_tags || '')).toLowerCase();
    return g.includes('girl') || g.includes('woman') || g.includes('female');
  });
  const maleNames = activeNames.filter((n) => {
    const g = (characters[n]?.gender_tag || inferGenderTag(characters[n]?.base_tags || '')).toLowerCase();
    return g.includes('boy') || g.includes('man') || g.includes('male');
  });

  const charMatchers = activeNames.map((name) => {
    const clean = String(name).replace(/_/g, ' ').trim();
    const first = clean.split(/\s+/)[0] || clean;
    const escapedFirst = first.replace(/[-/\\^$*+?.()|[\]{}]/g, '\\$&');
    const subjectTokens = [escapedFirst];
    const fallbackTokens = [escapedFirst];
    if (femaleNames.length === 1 && femaleNames[0] === name) {
      subjectTokens.push('she', 'woman', 'girl', 'lady', 'maiden', 'female');
      fallbackTokens.push('she', 'her', 'woman', 'girl', 'lady', 'maiden', 'female');
    } else if (maleNames.length === 1 && maleNames[0] === name) {
      subjectTokens.push('he', 'man', 'boy', 'guy', 'male');
      fallbackTokens.push('he', 'his', 'him', 'man', 'boy', 'guy', 'male');
    }
    return {
      name,
      subjectRe: new RegExp(`\\b(?:${subjectTokens.join('|')})\\b`, 'gi'),
      fallbackRe: new RegExp(`\\b(?:${fallbackTokens.join('|')})\\b`, 'gi'),
    };
  });

  const findOwnerAtOffset = (text, offset) => {
    if (activeNames.length === 1) return activeNames[0];
    const prefix = text.slice(0, offset);
    const lastSentenceBreak = Math.max(prefix.lastIndexOf('.'), prefix.lastIndexOf(';'), prefix.lastIndexOf('!'));
    const localPrefix = lastSentenceBreak >= 0 ? prefix.slice(lastSentenceBreak + 1) : prefix;

    const findLastIdx = (str, re) => {
      re.lastIndex = 0;
      let last = -1;
      let m;
      while ((m = re.exec(str)) !== null) {
        last = m.index + m[0].length;
      }
      return last;
    };

    let bestName = '';
    let bestPos = -1;
    for (const cm of charMatchers) {
      const pos = findLastIdx(localPrefix, cm.subjectRe);
      if (pos > bestPos) {
        bestPos = pos;
        bestName = cm.name;
      }
    }
    if (bestName) return bestName;

    for (const cm of charMatchers) {
      const pos = findLastIdx(localPrefix, cm.fallbackRe);
      if (pos > bestPos) {
        bestPos = pos;
        bestName = cm.name;
      }
    }
    if (bestName) return bestName;

    for (const cm of charMatchers) {
      const pos = findLastIdx(prefix, cm.subjectRe);
      if (pos > bestPos) {
        bestPos = pos;
        bestName = cm.name;
      }
    }
    return bestName;
  };

  const dominantByChar = {};

  const sanitizeText = (rawText) => {
    if (!rawText) return '';
    let PreCleaned = String(rawText)
      .replace(/\b(?:and\s+then|then)\s+(?:sits|sitting|sat|stands|standing|stood)\s+up\b/gi, 'and resting')
      .replace(/\bhalf[-\s]*sitting,?\s*half[-\s]*lying\b/gi, 'reclining')
      .replace(/\bfrom\s+a?\s*lying\s+position\b/gi, '');

    let defaultSingleOwner = activeNames.length === 1 ? activeNames[0] : '';

    return PreCleaned.replace(POSTURE_VERB_GLOBAL_RE, (matchedPhrase, _g1, offset) => {
      const cat = detectClausePostureCategory(matchedPhrase);
      if (!cat) return matchedPhrase;
      const owner = findOwnerAtOffset(PreCleaned, offset) || defaultSingleOwner || '__anon__';
      if (!dominantByChar[owner]) {
        dominantByChar[owner] = cat;
        return matchedPhrase;
      }
      if (dominantByChar[owner] === cat) {
        return matchedPhrase;
      }
      return neutralizeConflictingPosturesInClause(matchedPhrase, dominantByChar[owner]);
    })
      .replace(/\s+/g, ' ')
      .trim();
  };

  const cleanLayout = sanitizeText(layoutStr);
  const cleanAction = sanitizeText(actionStr);
  return {
    layoutClean: cleanLayout,
    actionClean: cleanAction,
    layout: cleanLayout,
    action: cleanAction,
  };
}

function buildSceneCountNegativeTags(activeNames = [], characters = {}, isContact = false) {
  let femaleCount = 0;
  let maleCount = 0;
  const allHairs = [];

  for (const name of activeNames) {
    const c = characters[name];
    if (!c) continue;
    const g = (c.gender_tag || inferGenderTag(c.base_tags || '')).toLowerCase();
    const hp = extractHairPhrase(c.base_tags || '').toLowerCase();
    if (hp) allHairs.push(hp);
    if (g.includes('girl') || g.includes('woman') || g.includes('female')) {
      femaleCount++;
    } else if (g.includes('boy') || g.includes('man') || g.includes('male')) {
      maleCount++;
    }
  }

  // Strictly count, gender-count, and anti-clone tags ONLY (base anatomy tags live in DEFAULT_NEGATIVE_PROMPT — zero duplication!)
  const tags = [];
  const totalCount = activeNames.length;
  if (totalCount <= 1) {
    tags.push('2people', '3people', 'multiple people', 'second person', 'crowd');
  } else if (totalCount === 2) {
    tags.push('3people', '4people', 'extra person', 'crowd', 'twins', 'identical faces', 'identical outfits', 'swapped clothes', 'fused bodies');
    if (!isContact) tags.push('tangled limbs');
  } else if (totalCount === 3) {
    tags.push('2people', '4people', '5people', 'extra person', 'missing character', 'crowd', 'twins', 'identical faces', 'identical outfits', 'swapped clothes', 'fused bodies');
    if (!isContact) tags.push('tangled limbs');
  } else if (totalCount >= 4) {
    tags.push('5people', 'extra person', 'crowd', 'twins', 'identical faces', 'identical outfits', 'fused bodies');
  }

  if (femaleCount === 0 && totalCount > 0) {
    tags.push('1girl', '2girls', 'woman');
  } else if (femaleCount === 1) {
    tags.push('2girls', '3girls', 'duplicate woman');
  } else if (femaleCount === 2) {
    tags.push('3girls', '4girls', 'duplicate woman', 'twin girls');
  } else if (femaleCount === 3) {
    tags.push('4girls', 'duplicate woman');
  }

  if (maleCount === 0 && totalCount > 0) {
    tags.push('1boy', '2boys', 'man');
  } else if (maleCount === 1) {
    tags.push('2boys', '3boys', 'duplicate man');
  } else if (maleCount === 2) {
    tags.push('3boys', 'duplicate man');
  }

  // IMPORTANT: Never emit specific target hair colors (e.g. "two blondes", "two redheads") into the negative prompt!
  // Putting "blonde" or "redhead" in negative conditioning suppresses that hair color globally when characters overlap.
  // Use color-neutral clone prevention tags instead:
  if (totalCount >= 2) {
    const fams = allHairs.map((h) => getHairColorFamily(h)).filter(Boolean);
    if (fams.length >= 2 && fams.length === totalCount && new Set(fams).size === fams.length) {
      tags.push('matching hair colors', 'same hair color on two characters');
    }
  }

  return tags.join(', ');
}

const CAMERA_ANGLE_DESCRIPTORS = {
  'low-angle': 'low-angle shot looking gently upward',
  'high-angle': 'elevated high-angle shot looking gently down',
  'over-the-shoulder': 'over-the-shoulder dialogue angle',
  'three-quarter-side': 'three-quarter side angle',
  'dutch-tilt': 'subtle dynamic angled action shot',
  'eye-level-profile': 'eye-level side profile',
  'top-down': 'high overhead establishing angle',
  'from-behind': 'rear three-quarter angle following characters forward',
};

const CAMERA_ANGLE_ROTATION = [
  'three-quarter-side',
  'eye-level-profile',
  'low-angle',
  'high-angle',
  'over-the-shoulder',
];

const EXPLICIT_INTIMATE_REGEX =
  /\b(sex|intercourse|penetration|penetrat\w*|thrust\w*|missionary|cowgirl|reverse cowgirl|doggy|doggystyle|oral sex|blowjob|fellatio|cunnilingus|straddl\w*|riding (?:him|her|his|cock|dick)|spread legs|mating|climax|orgasm|erect|penis|vagina|pussy|cock|dick|genital\w*|making love|having sex|creampie|cum\b|cumming|handjob|titjob|paizuri|fingering|grind\w* against (?:his|her) (?:hips|crotch|pelvis))\b/i;

const HORIZONTAL_INTIMATE_POSE_REGEX =
  /\b(bed|mattress|couch|sofa|floor|sheet|sheets|lying|reclin\w*|missionary|doggy|doggystyle|on all fours|hands and knees|spooning|cowgirl|straddl\w*|kneeling (?:behind|between|over|in front)|oral|fellatio|cunnilingus)\b/i;

function isExplicitIntimateScene(scene, reg, activeNames = []) {
  const combined = `${scene?.spatial_layout || ''} ${scene?.action_expression || ''} ${scene?.gaze_direction || ''}`;
  if (EXPLICIT_INTIMATE_REGEX.test(combined)) return true;
  const anyNude = activeNames.some((n) => reg?.characters?.[n]?.is_nude);
  return scene?.safety === 'explicit' && anyNude && activeNames.length >= 2;
}

const EXPLICIT_MULTI_CONTACT_RE =
  /\b(bridal|princess carry|piggyback|straddl\w*|sex|missionary|cowgirl|doggy|oral|penetration|thrust)\b/i;

function isUnifiedPhysicalContact(scene, activeNames = []) {
  const combined = `${scene?.spatial_layout || ''} ${scene?.action_expression || ''}`.toLowerCase();
  if (Array.isArray(activeNames) && activeNames.length >= 3) {
    return EXPLICIT_MULTI_CONTACT_RE.test(combined);
  }
  if (scene?.interaction_mode === 'unified_contact') return true;
  return /\b(carry|carrying|carried|bridal|princess carry|in (?:his|her|their) arms|on (?:his|her|their) shoulders|astride|piggyback|straddl|hug|hugging|embrac|pinned|pinning|kiss|kissing|lap|riding|holding (?:him|her) up|lifted|lifting|sex|missionary|cowgirl|doggy|oral|penetration|thrust)\b/i.test(combined);
}

function resolveSceneCameraAngle(scene, reg, activeNames = [], isContact = false, isExplicitIntimate = false) {
  const raw = String(scene?.camera_angle || '').trim().toLowerCase();
  const combined = `${scene?.spatial_layout || ''} ${scene?.action_expression || ''} ${scene?.gaze_direction || ''}`.toLowerCase();
  const describesFacesOrFront = /\b(smirk|smile|smiling|eyes|gaze|looking at (?:each other|him|her)|eye contact|kiss|kissing|face|facial|lips|blush|whisper|talking|facing each other|chest pressed|embrac|carry|carrying)\b/i.test(combined);

  if (isExplicitIntimate) {
    if (raw === 'eye-level-profile' || raw === 'three-quarter-side') return raw;
    if (raw === 'high-angle' && /\b(bed|lying|missionary|cowgirl|floor|couch|sofa)\b/i.test(combined)) return 'high-angle';
    return /\b(doggy|hands and knees|oral|kneeling|standing)\b/i.test(combined) ? 'eye-level-profile' : 'three-quarter-side';
  }

  // For 3 or 4 characters, flat side-profile ('eye-level-profile'), 'over-the-shoulder', 'from-behind', or 'dutch-tilt' causes horizontal occlusion and character cloning!
  if (activeNames.length >= 3) {
    if (raw === 'three-quarter-side' || raw === 'high-angle' || raw === 'low-angle') {
      return raw;
    }
    return 'three-quarter-side';
  }

  if (isContact) {
    if (raw === 'three-quarter-side' || raw === 'eye-level-profile' || raw === 'low-angle' || raw === 'high-angle') {
      return raw;
    }
    return 'three-quarter-side';
  }

  if (activeNames.length <= 1 && raw === 'over-the-shoulder') {
    return 'three-quarter-side';
  }

  if (raw === 'from-behind' && describesFacesOrFront) {
    return 'three-quarter-side';
  }

  if (raw === 'top-down' && (scene?.shot_type === 'close-up' || describesFacesOrFront)) {
    return 'high-angle';
  }

  if (CAMERA_ANGLE_DESCRIPTORS[raw]) return raw;
  const safePool = activeNames.length <= 1
    ? CAMERA_ANGLE_ROTATION.filter((a) => a !== 'over-the-shoulder')
    : CAMERA_ANGLE_ROTATION;
  const idx = (Number(reg?.turn_count) || 0) % safePool.length;
  return safePool[idx];
}

function healCorruptedCharacterHair(reg) {
  if (!reg || !reg.characters) return;
  const charEntries = Object.entries(reg.characters);
  if (!charEntries.length) return;
  const loreText = String(reg.world?.lore || '');

  // 1. Clean any legacy false-positive height boilerplate ("very tall 192cm towering stature...") or contradictory elf ears on kemonomimi characters
  for (const [, c] of charEntries) {
    if (!c) continue;
    if (c.base_tags) {
      c.base_tags = stripCorruptedHeightBoilerplate(c.base_tags, c.gender_tag);
    }
    if (c.body_sheet?.body_tags) {
      c.body_sheet.body_tags = stripCorruptedHeightBoilerplate(c.body_sheet.body_tags, c.gender_tag);
    }
    const combined = `${c.base_tags || ''}, ${c.body_sheet?.body_tags || ''}`;
    if (/\b(?:cat|feline|fox|wolf|dog|puppy|canine|bunny|rabbit)\s+ears?\b/i.test(combined)) {
      if (c.base_tags) {
        c.base_tags = normalizeAnimaFragment(c.base_tags.replace(/\b(?:long\s+)?pointed\s+elf\s+ears\b\s*,?\s*/gi, ''));
      }
      if (c.body_sheet?.body_tags) {
        c.body_sheet.body_tags = normalizeAnimaFragment(c.body_sheet.body_tags.replace(/\b(?:long\s+)?pointed\s+elf\s+ears\b\s*,?\s*/gi, ''));
      }
    }
  }

  if (charEntries.length < 2) return;
  const femaleHairFams = new Set();
  for (const [, c] of charEntries) {
    if ((c?.gender_tag || '').includes('girl')) {
      const fam = getHairColorFamily(extractHairPhrase(c?.base_tags || ''));
      if (fam) femaleHairFams.add(fam);
    }
  }
  for (const [name, c] of charEntries) {
    if (!c || !(c.gender_tag || '').includes('boy')) continue;
    const currentHair = extractHairPhrase(c.base_tags || '');
    const currentFam = getHairColorFamily(currentHair);
    if (!currentFam) continue;
    const loreHair = extractTurkishOrEnglishHairFromContext(name, loreText);
    if (loreHair) {
      const loreFam = getHairColorFamily(loreHair);
      if (loreFam && loreFam !== currentFam) {
        c.base_tags = c.base_tags.replace(HAIR_COLOR_PHRASE_REGEX, loreHair);
        if (c.body_sheet?.body_tags) {
          c.body_sheet.body_tags = c.body_sheet.body_tags.replace(HAIR_COLOR_PHRASE_REGEX, loreHair);
        }
      }
      continue;
    }
    if (currentFam === 'blonde' && femaleHairFams.has('blonde')) {
      c.base_tags = c.base_tags.replace(HAIR_COLOR_PHRASE_REGEX, 'jet black hair');
      if (c.body_sheet?.body_tags) {
        c.body_sheet.body_tags = c.body_sheet.body_tags.replace(HAIR_COLOR_PHRASE_REGEX, 'jet black hair');
      }
    }
  }
}

function buildUnifiedScenePlacementBlock(
  scene,
  activeNames,
  characterRefEntries,
  characters,
  useRefForScene,
  layoutNorm,
  actionNorm,
  gazeNorm,
  cameraAngleKey,
  isContact,
  isExplicitIntimate
) {
  const rawPlacements = Array.isArray(scene?.character_placements) ? scene.character_placements : [];
  const placementByCanonical = new Map();
  for (const entry of rawPlacements) {
    if (!entry || !entry.name) continue;
    const canon = findCanonicalCharacterKey(characters, entry.name) || entry.name;
    if (!activeNames.includes(canon) || placementByCanonical.has(canon)) continue;
    const posClean = sanitizeAnatomyAndLimbConflicts(normalizeAnimaFragment(entry.position_and_posture || ''));
    const exprClean = sanitizeAnatomyAndLimbConflicts(normalizeAnimaFragment(entry.expression_and_gaze || ''));
    if (posClean || exprClean) {
      placementByCanonical.set(canon, { posClean, exprClean });
    }
  }

  const boundLayout = useRefForScene
    ? injectImageTokensIntoSceneText(layoutNorm, activeNames, characterRefEntries, characters)
    : layoutNorm;
  const boundAction = useRefForScene
    ? injectImageTokensIntoSceneText(actionNorm, activeNames, characterRefEntries, characters)
    : actionNorm;
  const boundGaze = useRefForScene
    ? injectImageTokensIntoSceneText(gazeNorm, activeNames, characterRefEntries, characters)
    : gazeNorm;

  const sectionLabel = isExplicitIntimate
    ? 'Intimate Scene Pose'
    : isContact && activeNames.length >= 2
      ? 'Scene Interaction & Pose'
      : 'Scene Pose';

  if (placementByCanonical.size > 0) {
    const perCharLines = [];
    for (const name of activeNames) {
      const p = placementByCanonical.get(name);
      if (!p) continue;
      const c = characters[name];
      const refIdx = characterRefEntries.findIndex((e) => e.name === name);
      const imgTag = useRefForScene && refIdx >= 0 ? `<image${refIdx + 1}>` : '';
      const hp = extractHairPhrase(c?.base_tags || '');
      const tagMeta = [imgTag, hp].filter(Boolean).join(', ');
      const header = `${name.replace(/_/g, ' ')}${tagMeta ? ` (${tagMeta})` : ''}`;
      const posBound = stripTrailingPunct(p.posClean);
      const exprBound = stripTrailingPunct(p.exprClean);
      const body = [posBound, exprBound].filter(Boolean).join('; ');
      perCharLines.push(`${header}: ${body}`);
    }

    const allCovered = placementByCanonical.size >= activeNames.length;
    const pieces = [];
    if (!allCovered && boundLayout) {
      pieces.push(stripTrailingPunct(boundLayout));
    }
    if (perCharLines.length > 0) {
      pieces.push(perCharLines.join(' | '));
    }
    if (!allCovered && boundAction) {
      pieces.push(stripTrailingPunct(boundAction));
    }
    if (cameraAngleKey === 'from-behind') {
      pieces.push('backs naturally facing camera looking forward');
    } else if (!allCovered && boundGaze) {
      pieces.push(`Gaze: ${stripTrailingPunct(boundGaze)}`);
    }
    return `${sectionLabel}: ${pieces.filter(Boolean).join('. ')}.`;
  }

  const fallbackParts = [
    stripTrailingPunct(boundLayout),
    stripTrailingPunct(boundAction),
    cameraAngleKey === 'from-behind'
      ? 'backs naturally facing camera looking forward'
      : (boundGaze ? `Gaze: ${stripTrailingPunct(boundGaze)}` : ''),
  ].filter(Boolean);
  return `${sectionLabel}: ${fallbackParts.join('. ')}.`;
}

const POSSESSIVE_RELATIVE_SIDE_RE =
  /\b(?:(?:his|her|their|its)|[a-zçğıöşü]+['’]s)\s+(?:left|right)(?:\s+side)?\b/gi;

function inferCharacterSpatialSlot(name, idx, total, placements = [], layoutText = '', isContact = false) {
  if (total <= 1) return 'center';
  const cleanName = String(name || '').replace(/_/g, ' ').trim();
  const firstWord = cleanName.split(/\s+/)[0] || cleanName;
  const escaped = firstWord.replace(/[-/\\^$*+?.()|[\]{}]/g, '\\$&');
  let charText = '';
  for (const p of Array.isArray(placements) ? placements : []) {
    if (!p || !p.name) continue;
    if (String(p.name).toLowerCase() === String(name).toLowerCase() || (firstWord && new RegExp(`\\b${escaped}\\b`, 'i').test(p.name))) {
      charText += ` ${p.position_and_posture || ''} ${p.expression_and_gaze || ''}`;
    }
  }
  if (!charText && firstWord && layoutText) {
    const re = new RegExp(`([^.;!?]*\\b${escaped}\\b[^.;!?]*)`, 'i');
    const m = String(layoutText).match(re);
    if (m) charText = m[1];
  }
  const low = charText.replace(POSSESSIVE_RELATIVE_SIDE_RE, ' ').toLowerCase();
  if (total === 2 && isContact) {
    if (/\b(on (?:his|her|their) (?:back|shoulders|lap)|piggyback|straddl\w*|riding|above|lifted|top)\b/i.test(low)) return 'top';
    if (/\b(carrying|holding .* up|beneath|underneath|bottom|standing underneath)\b/i.test(low)) return 'bottom';
  }
  if (/\b(left side|on the left|to the left|far left|left foreground)\b/i.test(low)) return 'left';
  if (/\b(right side|on the right|to the right|far right|right foreground)\b/i.test(low)) return 'right';
  if (/\b(in the center|in the middle|centered|center foreground)\b/i.test(low)) return 'center';
  return '';
}

function assignNonCollidingSpatialSlots(names = [], placements = [], layoutText = '', isContact = false) {
  const total = names.length;
  const result = new Map();
  if (total === 0) return result;
  if (total === 1) {
    result.set(names[0], { spatialSlot: 'center', assignedCol: 0 });
    return result;
  }

  const rawItems = names.map((name, idx) => ({
    name,
    idx,
    rawSlot: inferCharacterSpatialSlot(name, idx, total, placements, layoutText, isContact),
  }));

  if (total === 2 && isContact && rawItems.some((it) => it.rawSlot === 'top' || it.rawSlot === 'bottom')) {
    const firstIsTop = rawItems[0].rawSlot === 'top' || rawItems[1].rawSlot === 'bottom';
    result.set(rawItems[0].name, { spatialSlot: firstIsTop ? 'top' : 'bottom', assignedCol: 0 });
    result.set(rawItems[1].name, { spatialSlot: firstIsTop ? 'bottom' : 'top', assignedCol: 1 });
    return result;
  }

  const slotRank = (slot) => (slot === 'left' ? 0 : slot === 'right' ? 2 : 1);
  const sorted = [...rawItems].sort((a, b) => {
    const rDiff = slotRank(a.rawSlot) - slotRank(b.rawSlot);
    return rDiff !== 0 ? rDiff : a.idx - b.idx;
  });

  sorted.forEach((item, colIdx) => {
    const effectiveSlot = colIdx === 0 ? 'left' : colIdx === total - 1 ? 'right' : 'center';
    result.set(item.name, { spatialSlot: effectiveSlot, assignedCol: colIdx });
  });
  return result;
}

const GARMENT_NOUN_FAMILIES = [
  ['dress', /\b(dress|gown|sundress|minidress)\b/gi],
  ['skirt', /\b(skirt|miniskirt)\b/gi],
  ['cloak', /\b(cloak|cape|mantle)\b/gi],
  ['robe', /\b(robe|robes)\b/gi],
  ['armor', /\b(armor|breastplate|cuirass|plate)\b/gi],
  ['corset', /\b(corset|bustier)\b/gi],
  ['coat', /\b(coat|jacket|overcoat|blazer)\b/gi],
  ['tunic', /\b(tunic|tabard)\b/gi],
  ['pants', /\b(pants|trousers|breeches|jeans)\b/gi],
  ['shorts', /\b(shorts|hotpants)\b/gi],
  ['shirt', /\b(shirt|blouse|chemise)\b/gi],
];

function getWardrobeAllowedFamilies(charObj) {
  const ao = charObj?.active_outfit_id ? charObj?.wardrobe?.[charObj.active_outfit_id] : null;
  const pieces = ao ? (ao.pieces || []) : (charObj?.wear || []);
  const text = `${pieces.join(' ')} ${ao?.label || ''}`.toLowerCase();
  const allowed = new Set();
  for (const [fam, re] of GARMENT_NOUN_FAMILIES) {
    re.lastIndex = 0;
    if (re.test(text)) allowed.add(fam);
  }
  return allowed;
}

function sanitizeConflictingGarmentsAgainstWardrobe(text, selfName, activeNames = [], characters = {}) {
  let out = String(text || '').trim();
  if (!out) return '';
  const namesToCheck = Array.isArray(activeNames) && activeNames.length ? activeNames : [selfName].filter(Boolean);
  for (const targetName of namesToCheck) {
    const charObj = characters?.[targetName];
    if (!charObj) continue;
    const allowed = getWardrobeAllowedFamilies(charObj);
    const cleanTarget = String(targetName).replace(/_/g, ' ').trim();
    const firstWord = cleanTarget.split(/\s+/)[0] || cleanTarget;
    if (!firstWord || firstWord.length < 2) continue;
    const esc = firstWord.replace(/[-/\\^$*+?.()|[\]{}]/g, '\\$&');
    for (const [fam, re] of GARMENT_NOUN_FAMILIES) {
      if (allowed.has(fam)) continue;
      const src = re.source;
      out = out
        .replace(new RegExp(`\\b(?:grabbing|holding|clutching|pulling|lifting|tugging|wearing|adjusting)\\s+${esc}['’]s\\s+(?:[a-z-]+\\s+){0,2}(?:${src})\\b`, 'gi'), '')
        .replace(new RegExp(`\\b${esc}['’]s\\s+(?:[a-z-]+\\s+){0,2}(?:${src})\\b`, 'gi'), '');
    }
  }
  const selfChar = characters?.[selfName];
  if (selfChar) {
    const selfAllowed = getWardrobeAllowedFamilies(selfChar);
    for (const [fam, re] of GARMENT_NOUN_FAMILIES) {
      if (selfAllowed.has(fam)) continue;
      const src = re.source;
      out = out
        .replace(new RegExp(`\\b(?:wearing|in|adjusting|holding|lifting|grabbing)\\s+(?:his|her|their|a|an|the)?\\s*(?:[a-z-]+\\s+){0,2}(?:${src})\\b`, 'gi'), '')
        .replace(new RegExp(`\\b(?:his|her|their)\\s+(?:[a-z-]+\\s+){0,2}(?:${src})\\b`, 'gi'), '');
    }
  }
  return out
    .replace(/\s*,\s*,+/g, ',')
    .replace(/^[\s,;]+|[\s,;]+$/g, '')
    .replace(/\s+/g, ' ')
    .trim();
}

function sanitizeRegionalPoseForSingleChar(poseText, selfName, allNames = [], characters = {}) {
  let out = String(poseText || '').trim();
  if (!out) return '';
  out = sanitizeConflictingGarmentsAgainstWardrobe(out, selfName, allNames, characters);
  for (const otherName of allNames) {
    if (!otherName || otherName === selfName) continue;
    const cleanOther = String(otherName).replace(/_/g, ' ').trim();
    const firstWord = cleanOther.split(/\s+/)[0] || cleanOther;
    if (!firstWord || firstWord.length < 2) continue;
    const esc = firstWord.replace(/[-/\\^$*+?.()|[\]{}]/g, '\\$&');
    out = out
      .replace(new RegExp(`\\b(?:between|behind|beside|next to|near|by|with|following|after|toward|at)\\s+${esc}(?:\\s+and\\s+[A-Za-zÇĞİÖŞÜçğıöşü_]+)?\\b`, 'gi'), '')
      .replace(new RegExp(`\\b${esc}['’]s\\b`, 'gi'), 'the')
      .replace(new RegExp(`\\b${esc}\\b`, 'gi'), '');
  }
  out = out
    .replace(/\bon\s+(?:his|her|their)\s+(?:left|right)\s+side\b/gi, '')
    .replace(/\b(?:in the (?:front|rear|center|middle|left|right|foreground|background)|on the (?:left|right)(?:\s+side)?)\b/gi, '')
    .replace(/\s*,\s*,+/g, ',')
    .replace(/^[\s,;]+|[\s,;]+$/g, '')
    .replace(/\s+/g, ' ');
  return out.trim();
}

function buildWaiCompactCharacterClause(charObj, shot, pl, selfName, activeNames, characters = {}) {
  const idProfile = buildCanonicalCharacterIdentityProfile(charObj);
  const fantasy = extractFantasyAnatomyProfile(charObj);
  const genderNoun = inferNoun(charObj.gender_tag, charObj.base_tags);
  const gTag = charObj.gender_tag || (genderNoun === 'man' ? '1boy' : '1girl');
  const baseAndBody = `${charObj.base_tags || ''}, ${charObj.body_sheet?.body_tags || ''}`;
  const eyeMatch = baseAndBody.match(/\b((?:amber|golden|emerald\s+green|green|sapphire\s+blue|blue|crimson\s+red|crimson|red|violet|purple|hazel|dark\s+brown|brown|dark|grey|silver|heterochromia)\s+eyes)\b/i);
  const eyeTag = eyeMatch ? normalizeAnimaFragment(eyeMatch[1]) : '';
  const { outfitLock, stateOverride } = extractCompactOutfitLock(charObj, shot);
  const cleanPos = stripNumericHeightTokens(sanitizeRegionalPoseForSingleChar(pl?.pos || '', selfName, activeNames, characters));
  const cleanExpr = stripNumericHeightTokens(sanitizeRegionalPoseForSingleChar(pl?.expr || '', selfName, activeNames, characters));
  const safeHeight = stripNumericHeightTokens(idProfile.waiSafeHeightTag || '');

  const rawPieces = [
    gTag,
    ...fantasy.shortTags.map((t) => `(${t}:1.12)`),
    fantasy.hasAnimalEars ? 'human face' : '',
    cleanPos,
    cleanExpr,
    idProfile.hairPhrase ? `(${idProfile.hairPhrase}:1.15)` : '',
    eyeTag,
    safeHeight,
    outfitLock,
    stateOverride,
  ].filter(Boolean);

  const seen = new Set();
  const deduped = [];
  for (const piece of rawPieces) {
    for (const sub of String(piece).split(',')) {
      const trimmed = sub.trim();
      if (!trimmed) continue;
      const bareKey = trimmed.replace(/^\(|\):[0-9.]+$/g, '').trim().toLowerCase();
      if (seen.has(bareKey)) continue;
      seen.add(bareKey);
      deduped.push(trimmed);
    }
  }
  return deduped.join(', ');
}

const DYNAMIC_UPRIGHT_ACTION_RE =
  /\b(run|running|flee|fleeing|sprint|sprinting|chas|walk|walking|dash|dashing|fight|fighting|lung|dodge|escaping|escape)\b/i;

function computeBoxIoU(a, b) {
  if (!a || !b) return 0;
  const x0 = Math.max(a.x, b.x);
  const y0 = Math.max(a.y, b.y);
  const x1 = Math.min(a.x + a.w, b.x + b.w);
  const y1 = Math.min(a.y + a.h, b.y + b.h);
  if (x1 <= x0 || y1 <= y0) return 0;
  const inter = (x1 - x0) * (y1 - y0);
  const union = a.w * a.h + b.w * b.h - inter;
  return union > 0 ? inter / union : 0;
}

function normalizeNormalizedBBoxToPixels(rawBBox, width, height) {
  if (!rawBBox || typeof rawBBox !== 'object') return null;
  let nx = Number(rawBBox.x);
  let ny = Number(rawBBox.y);
  let nw = Number(rawBBox.w);
  let nh = Number(rawBBox.h);
  if (!Number.isFinite(nx) || !Number.isFinite(ny) || !Number.isFinite(nw) || !Number.isFinite(nh)) return null;
  if (nw < 0.12 || nh < 0.18) return null;
  nx = Math.max(0, Math.min(0.88, nx));
  ny = Math.max(0, Math.min(0.82, ny));
  nw = Math.max(0.14, Math.min(1 - nx, nw));
  nh = Math.max(0.22, Math.min(1 - ny, nh));
  const x = Math.max(0, Math.min(width - 64, Math.round(nx * width)));
  const y = Math.max(0, Math.min(height - 64, Math.round(ny * height)));
  const w = Math.max(64, Math.min(width - x, Math.round(nw * width)));
  const h = Math.max(64, Math.min(height - y, Math.round(nh * height)));
  return { x, y, w, h };
}

function compileScenePrompt(scene, reg, cfg, characterRefEntries = []) {
  healCorruptedCharacterHair(reg);
  const activeNames = resolveSceneActiveCharacters(scene, reg, 4);

  const isExplicitIntimate = isExplicitIntimateScene(scene, reg, activeNames);
  const isContact = isExplicitIntimate || isUnifiedPhysicalContact(scene, activeNames);
  const rawShot = scene.shot_type === 'wide' || scene.shot_type === 'close-up' ? scene.shot_type : 'medium';
  const shot = (isExplicitIntimate || activeNames.length >= 3) && rawShot === 'close-up' ? 'medium' : rawShot;
  const cameraAngleKey = resolveSceneCameraAngle(scene, reg, activeNames, isContact, isExplicitIntimate);
  const cameraAngleDesc = CAMERA_ANGLE_DESCRIPTORS[cameraAngleKey];
  const engineMode = normalizeEngineMode(cfg.engineMode);
  const isWai = engineMode === 'wai_illustrious_v17';
  const isQwenOmni = engineMode === 'qwen21_omni';
  const uncensoredBoostTags = new Set(['sensitive', 'nsfw', 'explicit']);

  const anyNude = activeNames.some((n) => reg.characters[n]?.is_nude);
  const safetyTag = cfg.safetyMode === 'off'
    ? ''
    : cfg.safetyMode !== 'auto'
      ? cfg.safetyMode
      : isExplicitIntimate || anyNude
        ? 'explicit'
        : uncensoredBoostTags.has(scene.safety)
          ? scene.safety
          : '';

  const genderCount = buildGenderCounts(activeNames, reg.characters);
  const shotTag =
    shot === 'wide'
      ? 'wide environmental shot framing full bodies, footwear, relative heights, and surroundings'
      : activeNames.length >= 3
        ? 'full-body shot framing complete head-to-toe figures, footwear, relative heights, and surroundings'
        : shot === 'close-up'
          ? 'close-up framing on upper bodies and expressive faces'
          : isExplicitIntimate
            ? 'medium-wide shot framing complete bodies and natural limb alignment'
            : 'medium shot framing active body language and surroundings';

  const useRefForScene = characterRefEntries.length > 0 && activeNames.length > 0;
  const anyModified = activeNames.some((n) => reg.characters[n]?.outfit_modified);

  const rawBg = stripTrailingPunct(normalizeAnimaFragment(scene.background_details || ''));
  const cleanLoc = stripTrailingPunct(cleanLocationTitle(reg.loc || ''));
  const rawLight = stripTrailingPunct(normalizeAnimaFragment(scene.lighting_env || ''));
  const richFallbackBg = cleanLoc
    ? `detailed architecture and floor of ${cleanLoc}, layered props and deep background`
    : 'detailed stone architecture, textured floor, deep atmospheric background';

  const bgMain = rawBg && rawBg.length >= 16 ? rawBg : richFallbackBg;
  const includeLocPrefix = cleanLoc && !bgMain.toLowerCase().includes(cleanLoc.toLowerCase());
  const lightDuplicatedInBg = rawLight && bgMain.toLowerCase().includes(rawLight.toLowerCase().slice(0, 18));
  const envParts = [
    includeLocPrefix ? cleanLoc : '',
    bgMain,
    lightDuplicatedInBg ? '' : (rawLight || 'dramatic directional lighting with deep shadows and rim highlights'),
  ].filter(Boolean);

  const envBlock = envParts.join(', ');
  const styleNorm = stripTrailingPunct(normalizeAnimaFragment(cfg.stylePrefix || reg.style_prefix));
  const loraTriggers = collectLoraTriggerString(cfg, 'scene');
  const gazeNorm = sanitizeAnatomyAndLimbConflicts(normalizeAnimaFragment(scene.gaze_direction || ''));
  const { layoutClean: layoutNorm, actionClean: actionNorm } = reconcileSingleFramePose(
    scene.spatial_layout || '',
    scene.action_expression || '',
    activeNames,
    reg.characters
  );

  // Resolve exact canvas pixel dimensions BEFORE building WAI regional pixel boxes & extras masks
  const aspectMode = cfg.aspectMode || 'vertical_webtoon';
  const isHorizontalIntimate = isExplicitIntimate && HORIZONTAL_INTIMATE_POSE_REGEX.test(`${layoutNorm} ${actionNorm} ${cleanLoc}`);

  let width = isWai ? 832 : 768;
  let height = isWai ? 1216 : (isQwenOmni ? 1152 : 1344);

  if (aspectMode === 'portrait_3_4') {
    width = 896;
    height = 1152;
  } else if (aspectMode === 'portrait_2_3') {
    width = 832;
    height = 1216;
  } else if (aspectMode === 'landscape_16_9' || aspectMode === 'landscape') {
    if (activeNames.length >= 4) {
      width = 1344;
      height = 768;
    } else if (activeNames.length === 3) {
      width = isWai ? 1344 : 1280;
      height = 768;
    } else {
      width = 1216;
      height = 832;
    }
  } else if (isWai) {
    if (activeNames.length >= 4) {
      width = 1344;
      height = 768;
    } else if (activeNames.length === 3) {
      width = 1216;
      height = 832;
    } else if (activeNames.length === 2) {
      if (shot === 'wide' || isHorizontalIntimate) {
        width = 1152;
        height = 896;
      } else {
        width = 1024;
        height = 1024;
      }
    } else {
      width = 832;
      height = 1216;
    }
  } else {
    if (activeNames.length >= 4) {
      width = 896;
      height = 1280;
    } else if (activeNames.length === 3) {
      width = 832;
      height = 1216;
    } else if (activeNames.length === 2) {
      if (isHorizontalIntimate) {
        width = 896;
        height = 1152;
      } else if (shot === 'close-up') {
        width = 768;
        height = 1152;
      } else {
        width = 832;
        height = 1216;
      }
    } else {
      width = shot === 'wide' ? 832 : 768;
      height = shot === 'wide' ? 1216 : (isQwenOmni ? 1152 : 1344);
    }
  }

  const activeHairPhrases = activeNames
    .map((n) => extractHairPhrase(reg.characters[n]?.base_tags || ''))
    .filter(Boolean);
  const allNonBlackHair =
    activeNames.length > 0 &&
    activeHairPhrases.length === activeNames.length &&
    activeHairPhrases.every((hp) => !DARK_OR_BLACK_HAIR_REGEX.test(hp));

  const relativeHeightClause = buildRelativeHeightClause(activeNames, reg.characters);
  const sharedSpeciesTokens = getSharedSpeciesTokens(activeNames, reg.characters);
  const combinedPoseText = `${layoutNorm} ${actionNorm} ${gazeNorm} ${bgMain}`;
  const isDynamicUprightAction =
    !isExplicitIntimate &&
    DYNAMIC_UPRIGHT_ACTION_RE.test(combinedPoseText) &&
    !HORIZONTAL_INTIMATE_POSE_REGEX.test(combinedPoseText) &&
    !/\b(sit|sitting|seated|kneel|kneeling|crouch|crouching|pinup|seductive)\b/i.test(combinedPoseText);

  let finalPrompt = '';
  let debugCastHeader = '';
  let debugPlacementClause = '';
  let debugOverrideTail = '';
  let compiledCharacterRefEntries = useRefForScene ? characterRefEntries : [];
  let regionalCharacterPrompts = [];
  let regionalExtraPrompts = [];
  let regionBoxes = [];

  if (isWai) {
    const rawPlacements = Array.isArray(scene?.character_placements) ? scene.character_placements : [];
    const placementByCanon = new Map();
    for (const p of rawPlacements) {
      if (!p || !p.name) continue;
      const canon = findCanonicalCharacterKey(reg.characters, p.name) || p.name;
      if (!activeNames.includes(canon) || placementByCanon.has(canon)) continue;
      const rawDepth = Number(p.depth);
      const depth = Number.isInteger(rawDepth) ? Math.max(1, Math.min(5, rawDepth)) : 2;
      const pixelBox = normalizeNormalizedBBoxToPixels(p.bbox, width, height);
      placementByCanon.set(canon, {
        pos: stripTrailingPunct(sanitizeAnatomyAndLimbConflicts(normalizeAnimaFragment(p.position_and_posture || ''))),
        expr: stripTrailingPunct(sanitizeAnatomyAndLimbConflicts(normalizeAnimaFragment(p.expression_and_gaze || ''))),
        pixelBox,
        depth,
      });
    }

    const slotAssignments = assignNonCollidingSpatialSlots(activeNames, rawPlacements, layoutNorm, isContact);
    const maxActiveCm = Math.max(
      165,
      ...activeNames.map((n) => Number(getCharacterHeightProfile(reg.characters[n])?.cm || 165))
    );

    const gridFallbackBoxByName = new Map();
    activeNames.forEach((name, idx) => {
      const assigned = slotAssignments.get(name) || { spatialSlot: idx === 0 ? 'left' : 'right', assignedCol: idx };
      const gridBox = computeIpAdapterRegionBox(assigned, idx, activeNames.length, width, height, isContact ? 'unified_contact' : 'separate');
      const cm = Number(getCharacterHeightProfile(reg.characters[name])?.cm || maxActiveCm);
      const heightRatio = Math.max(0.78, Math.min(1.0, 0.78 + 0.22 * (cm / maxActiveCm)));
      if (!(activeNames.length === 2 && isContact && (assigned.spatialSlot === 'top' || assigned.spatialSlot === 'bottom'))) {
        const scaledH = Math.max(128, Math.round(gridBox.h * heightRatio));
        gridBox.y = Math.max(0, height - scaledH);
        gridBox.h = Math.min(height - gridBox.y, scaledH);
      }
      gridFallbackBoxByName.set(name, gridBox);
    });

    // Check pairwise IoU of LLM pixel bboxes so collapsed boxes cleanly revert to the grid layout
    let useLlmBoxes = activeNames.length >= 2 && activeNames.every((n) => Boolean(placementByCanon.get(n)?.pixelBox));
    if (useLlmBoxes && !(activeNames.length === 2 && isContact)) {
      outer: for (let a = 0; a < activeNames.length; a++) {
        for (let b = a + 1; b < activeNames.length; b++) {
          const boxA = placementByCanon.get(activeNames[a]).pixelBox;
          const boxB = placementByCanon.get(activeNames[b]).pixelBox;
          if (computeBoxIoU(boxA, boxB) > 0.72) {
            useLlmBoxes = false;
            break outer;
          }
        }
      }
    }

    const resolvedBoxByName = new Map();
    activeNames.forEach((name, idx) => {
      const pl = placementByCanon.get(name);
      const assigned = slotAssignments.get(name) || { spatialSlot: idx === 0 ? 'left' : 'right', assignedCol: idx };
      const box = useLlmBoxes && pl?.pixelBox ? pl.pixelBox : gridFallbackBoxByName.get(name);
      const depth = pl?.depth ?? 2;
      const source = useLlmBoxes && pl?.pixelBox ? 'llm_bbox' : 'grid_fallback';
      resolvedBoxByName.set(name, { box, depth, source, assigned });
      regionBoxes.push({
        name,
        role: 'cast',
        col: assigned.assignedCol,
        depth,
        source,
        x: box.x,
        y: box.y,
        w: box.w,
        h: box.h,
      });
    });

    if (useRefForScene) {
      compiledCharacterRefEntries = characterRefEntries.map((entry, idx) => {
        const assigned = slotAssignments.get(entry.name);
        const resolved = resolvedBoxByName.get(entry.name);
        const fallbackSlot = inferCharacterSpatialSlot(
          entry.name,
          idx,
          activeNames.length || characterRefEntries.length,
          rawPlacements,
          layoutNorm,
          isContact
        );
        return {
          ...entry,
          spatialSlot: assigned ? assigned.spatialSlot : fallbackSlot,
          assignedCol: assigned ? assigned.assignedCol : idx,
          depth: resolved?.depth ?? 2,
          regionBox: resolved?.box || null,
        };
      });
    }

    // Build background/non-cast extras regions (e.g. goblin pursuers) WITHOUT IP-Adapter refs
    const rawExtras = Array.isArray(scene?.extras) ? scene.extras.slice(0, 3) : [];
    for (let ei = 0; ei < rawExtras.length; ei++) {
      const ex = rawExtras[ei];
      if (!ex || !ex.prompt) continue;
      const exBox = normalizeNormalizedBBoxToPixels(ex.bbox, width, height) || {
        x: Math.round(width * 0.60),
        y: Math.round(height * 0.20),
        w: Math.max(128, Math.round(width * 0.36)),
        h: Math.max(160, Math.round(height * 0.54)),
      };
      const rawD = Number(ex.depth);
      const exDepth = Number.isInteger(rawD) ? Math.max(2, Math.min(5, rawD)) : 4;
      const cleanExPrompt = stripTrailingPunct(normalizeAnimaFragment(ex.prompt || ''));
      if (!cleanExPrompt) continue;
      const extraName = `extra_${ei + 1}_${String(ex.label || 'npc').replace(/\s+/g, '_').slice(0, 20)}`;
      regionalExtraPrompts.push({
        name: extraName,
        label: String(ex.label || 'extra'),
        count: Math.max(1, Math.min(8, Number(ex.count) || 1)),
        prompt: [loraTriggers, cleanExPrompt].filter(Boolean).join(', '),
        depth: exDepth,
        regionBox: exBox,
      });
      regionBoxes.push({
        name: extraName,
        role: 'extra',
        col: -1,
        depth: exDepth,
        source: 'llm_extra',
        x: exBox.x,
        y: exBox.y,
        w: exBox.w,
        h: exBox.h,
      });
    }
    if (regionalExtraPrompts.length === 0) {
      const pursuerMatch = combinedPoseText.match(/\b((?:goblin|orc|monster|wolf|bandit|guard|pursuer|enemy|skeleton|slime)s?)\b/i);
      const mentionedNotCast = pursuerMatch && !activeNames.some((n) => n.toLowerCase().includes(pursuerMatch[1].toLowerCase().slice(0, 4)));
      if (mentionedNotCast && /\b(chas|pursu|follow|behind|ambush|flee|escap|run)\b/i.test(combinedPoseText)) {
        const mobNoun = pursuerMatch[1].toLowerCase();
        const exBox = {
          x: Math.round(width * 0.62),
          y: Math.round(height * 0.22),
          w: Math.max(128, Math.round(width * 0.34)),
          h: Math.max(160, Math.round(height * 0.54)),
        };
        const exName = `extra_1_${mobNoun}`;
        regionalExtraPrompts.push({
          name: exName,
          label: mobNoun,
          count: 2,
          prompt: [loraTriggers, `menacing ${mobNoun} pursuers chasing from behind in dark background, dynamic motion`].filter(Boolean).join(', '),
          depth: 4,
          regionBox: exBox,
        });
        regionBoxes.push({
          name: exName,
          role: 'extra',
          col: -1,
          depth: 4,
          source: 'auto_pursuer_extra',
          x: exBox.x,
          y: exBox.y,
          w: exBox.w,
          h: exBox.h,
        });
      }
    }

    const waiShotShort = shot === 'wide'
      ? 'wide shot, full body'
      : activeNames.length >= 3
        ? 'full body, wide group shot'
        : shot === 'close-up'
          ? 'upper body, close-up'
          : 'medium shot, cowboy shot';
    const waiCameraMap = {
      'low-angle': 'from below, low angle',
      'high-angle': 'from above, high angle',
      'over-the-shoulder': 'over the shoulder',
      'three-quarter-side': 'three-quarter view',
      'dutch-tilt': 'dutch angle, dynamic angle',
      'eye-level-profile': 'from side, profile',
      'top-down': 'from above, overhead view',
      'from-behind': 'from behind, back',
    };
    const waiCameraTag = waiCameraMap[cameraAngleKey] || 'three-quarter view';

    const charTagClauses = activeNames.map((name) => {
      const c = reg.characters[name];
      const pl = placementByCanon.get(name);
      return buildWaiCompactCharacterClause(c, shot, pl, name, activeNames, reg.characters);
    });

    if (activeNames.length >= 2 || regionalExtraPrompts.length > 0) {
      regionalCharacterPrompts = activeNames.map((name, idx) => {
        const assigned = slotAssignments.get(name) || { spatialSlot: idx === 0 ? 'left' : 'right', assignedCol: idx };
        const resolved = resolvedBoxByName.get(name);
        return {
          name,
          spatialSlot: assigned.spatialSlot,
          assignedCol: assigned.assignedCol,
          depth: resolved?.depth ?? 2,
          regionBox: resolved?.box || null,
          // Keep regional prompt ultra-focused (no 23-word style prefix duplication) so character identity + action + outfit fit 100% inside SDXL's 75-token Window 1!
          prompt: [loraTriggers, charTagClauses[idx]].filter(Boolean).join(', '),
        };
      });
    }

    // Always include the shared scene action + environment summary in Global Chunk 1 so SDXL's primary 75-token window renders the actual story action & setting!
    const globalSceneAction = [
      actionNorm ? stripTrailingPunct(actionNorm) : '',
      layoutNorm ? stripTrailingPunct(layoutNorm) : '',
      gazeNorm ? stripTrailingPunct(gazeNorm) : '',
    ].filter(Boolean).join(', ');

    const shortActionHook = stripTrailingPunct(
      (actionNorm || layoutNorm || Array.from(placementByCanon.values()).map((p) => p.pos).filter(Boolean).join(', ')).slice(0, 140)
    );
    const shortEnvHook = stripTrailingPunct((cleanLoc ? `${cleanLoc}, ${bgMain}` : bgMain).slice(0, 140));
    const dynamicPoseTag = isDynamicUprightAction ? '(dynamic pose, standing action, running:1.15)' : '';

    const chunk1Header = [
      styleNorm || DEFAULT_WAI_STYLE_PREFIX,
      loraTriggers,
      safetyTag ? `${safetyTag}, uncensored` : '',
      genderCount,
      waiCameraTag,
      waiShotShort,
      dynamicPoseTag,
      shortActionHook,
      shortEnvHook,
    ].filter(Boolean).join(', ');

    debugCastHeader = charTagClauses.join(' | ');
    debugPlacementClause = globalSceneAction || charTagClauses.join(' | ');

    const rawWaiPrompt = activeNames.length >= 2
      ? [chunk1Header, envBlock, globalSceneAction].filter(Boolean).join(' BREAK ')
      : [chunk1Header, ...charTagClauses, envBlock, globalSceneAction].filter(Boolean).join(' BREAK ');
    finalPrompt = trimPromptCleanly(rawWaiPrompt, 1500);
  } else if (isQwenOmni) {
    // Single clean Cast Lock: PURE identity + <imageN> binding ONCE (no duplicated Identity Separation Lock, no static left/right zones).
    const refIntroLines = [];
    activeNames.forEach((name, idx) => {
      const c = reg.characters[name];
      const noun = inferNoun(c.gender_tag, c.base_tags);
      const fantasy = extractFantasyAnatomyProfile(c);
      const subjectNoun = fantasy.demiNoun || noun;
      const refIdx = characterRefEntries.findIndex((e) => e.name === name);
      const imgTag = refIdx >= 0 ? `<image${refIdx + 1}>` : '';
      const compactAnchor = describeCompactCharacterAnchor(c, shot, Boolean(imgTag), sharedSpeciesTokens);
      refIntroLines.push(
        imgTag
          ? `${idx + 1}. ${name} (${imgTag}, single ${subjectNoun}: ${compactAnchor})`
          : `${idx + 1}. ${name} (single ${subjectNoun}: ${compactAnchor})`
      );
    });

    const totalNum = activeNames.length;
    const castLockHeader = totalNum >= 2
      ? `Characters (strictly ${totalNum} distinct people — ${genderCount}, zero clones, keep each face, hair color, and outfit locked to their reference): ${refIntroLines.join('; ')}.`
      : totalNum === 1
        ? `Character (solo, 1 person — ${genderCount}): ${refIntroLines[0]}.`
        : '';

    const highestImgTag = characterRefEntries.length > 0 ? `<image${Math.min(4, characterRefEntries.length)}>` : '<image1>';
    const refRangeLabel = characterRefEntries.length > 1 ? `<image1>..${highestImgTag}` : '<image1>';
    const criticalOverrideTail = useRefForScene
      ? `Discard the studio backgrounds and neutral poses of ${refRangeLabel}; render each character once only in this single frozen scene.`
      : '';

    const poseClause = buildUnifiedScenePlacementBlock(
      scene,
      activeNames,
      characterRefEntries,
      reg.characters,
      useRefForScene,
      layoutNorm,
      actionNorm,
      gazeNorm,
      cameraAngleKey,
      isContact,
      isExplicitIntimate
    );
    debugCastHeader = castLockHeader;
    debugPlacementClause = poseClause;
    debugOverrideTail = criticalOverrideTail;

    const styleWithLoras = [styleNorm, loraTriggers].filter(Boolean).join(', ');
    const mainBody = [
      styleWithLoras ? `${styleWithLoras}.` : '',
      safetyTag ? `uncensored, ${safetyTag}.` : '',
      castLockHeader,
      relativeHeightClause,
      `Camera: ${cameraAngleDesc}, ${shotTag}.`,
      poseClause,
      `Environment: ${envBlock}.`,
    ]
      .filter(Boolean)
      .join(' ');
    const maxQwenPrompt = 16000;
    const budgetForBody = Math.max(2000, maxQwenPrompt - criticalOverrideTail.length - 1);
    finalPrompt = `${trimPromptCleanly(mainBody, budgetForBody)} ${criticalOverrideTail}`.trim();
  } else {
    // Anima v1.1 + AnimaRefAdapter (v2) multi-character prompt compiler:
    // Map each character strictly to their stitched reference slot (pure identity only) and let LLM scene placement control dynamic positions!
    let refStitchHint = '';
    if (useRefForScene) {
      if (characterRefEntries.length === 1) {
        const c = reg.characters[activeNames[0]];
        refStitchHint = !c?.is_nude && c?.active_outfit_id
          ? 'matching exact character face, hair, eyes and outfit from reference image, completely new dynamic pose and camera angle, strictly one single body and one head'
          : 'matching exact character anatomy, face, hair and eyes from reference image, completely new dynamic pose and camera angle, strictly one single body and one head';
      } else if (characterRefEntries.length >= 2) {
        const slotMap = activeNames
          .map((name, idx) => {
            const c = reg.characters[name];
            const slotPos = activeNames.length === 2
              ? (idx === 0 ? 'left reference panel' : 'right reference panel')
              : activeNames.length === 3
                ? (idx === 0 ? 'left reference panel' : idx === 1 ? 'middle reference panel' : 'right reference panel')
                : `reference panel #${idx + 1}`;
            const hp = extractHairPhrase(c?.base_tags || '') || 'distinct hair';
            const { outfitLock } = extractCompactOutfitLock(c || {});
            return `${name} matches ${slotPos} (${hp}${outfitLock ? `, ${outfitLock}` : ''})`;
          })
          .join('; ');
        refStitchHint = `strictly ${activeNames.length} distinct people total (${genderCount}), zero clones, each character locked to their stitched reference slot (${slotMap}), completely new dynamic scene pose`;
      }
    }

    const charDescriptors = activeNames.map((name, idx) => {
      const c = reg.characters[name];
      const hasRef = useRefForScene && characterRefEntries.some((e) => e.name === name);
      if (hasRef) {
        const noun = inferNoun(c.gender_tag, c.base_tags);
        const compact = describeCompactCharacterAnchor(c, shot, true, sharedSpeciesTokens);
        return `character ${idx + 1} (${name}, single ${noun}: ${compact})`;
      }
      return describeCharacterForScene(c, shot);
    });

    const animaPlacementBlock = buildUnifiedScenePlacementBlock(
      scene,
      activeNames,
      [],
      reg.characters,
      false,
      layoutNorm,
      actionNorm,
      gazeNorm,
      cameraAngleKey,
      isContact,
      isExplicitIntimate
    );
    debugCastHeader = [refStitchHint, ...charDescriptors].filter(Boolean).join('; ');
    debugPlacementClause = animaPlacementBlock;

    const foregroundBlock = [
      styleNorm,
      loraTriggers,
      safetyTag ? `uncensored, ${safetyTag}` : '',
      genderCount,
      cameraAngleDesc,
      shotTag,
      refStitchHint,
      relativeHeightClause,
      animaPlacementBlock,
      ...charDescriptors,
    ]
      .filter(Boolean)
      .join(', ');

    const maxTotal = 4500;
    finalPrompt = envBlock ? `${foregroundBlock} BREAK ${envBlock}` : foregroundBlock;
    if (finalPrompt.length > maxTotal && envBlock) {
      const reservedEnv = Math.min(envBlock.length, 1100);
      const trimmedEnv = trimPromptCleanly(envBlock, reservedEnv);
      const maxFg = maxTotal - trimmedEnv.length - 7;
      const trimmedFg = trimPromptCleanly(foregroundBlock, Math.max(1000, maxFg));
      finalPrompt = `${trimmedFg} BREAK ${trimmedEnv}`;
    } else if (finalPrompt.length > maxTotal) {
      finalPrompt = trimPromptCleanly(finalPrompt, maxTotal);
    }
  }

  const baseNeg = cfg.negativePrompt || reg.negative_prompt || (isWai ? DEFAULT_WAI_NEGATIVE_PROMPT : DEFAULT_NEGATIVE_PROMPT);
  const countAndAnatomyNeg = buildSceneCountNegativeTags(activeNames, reg.characters, isContact);
  const allActiveWearShoes =
    activeNames.length > 0 &&
    !anyNude &&
    !isExplicitIntimate &&
    activeNames.every((name) => {
      const c = reg.characters[name];
      if (!c || c.species === 'other') return true;
      const ao = c.active_outfit_id ? c.wardrobe?.[c.active_outfit_id] : null;
      const piecesJoined = (ao?.pieces || c.wear || []).join(', ');
      return FOOTWEAR_PATTERN.test(piecesJoined) && !EXPLICIT_BAREFOOT_PATTERN.test(piecesJoined);
    });
  const sceneBarefootNeg = allActiveWearShoes && !EXPLICIT_BAREFOOT_PATTERN.test(`${actionNorm} ${layoutNorm} ${cleanLoc}`)
    ? 'barefoot, bare feet'
    : '';
  const sceneHairNeg = allNonBlackHair ? 'black hair, jet black hair' : '';
  const anySceneAnimalEars = activeNames.some((name) => {
    const c = reg.characters[name];
    return c ? extractFantasyAnatomyProfile(c).hasAnimalEars : false;
  });
  const sceneAntiFurryNeg = anySceneAnimalEars ? getAntiFurryKemonomimiNegativeTags(true) : '';
  const dynamicActionPinupNeg = (isWai && isDynamicUprightAction)
    ? 'lying, reclining, sitting on floor, pinup, seductive pose, spread legs'
    : '';
  const negativePrompt = dedupeNegativeTags(
    baseNeg,
    SCENE_POSE_BLEED_NEGATIVE_TAGS,
    countAndAnatomyNeg,
    sceneBarefootNeg,
    sceneHairNeg,
    sceneAntiFurryNeg,
    dynamicActionPinupNeg
  );

  const activeCharactersBreakdown = activeNames.map((name) => {
    const c = reg.characters[name];
    const ao = c?.active_outfit_id ? c?.wardrobe?.[c.active_outfit_id] : null;
    return {
      name,
      genderTag: c?.gender_tag || '',
      isNude: Boolean(c?.is_nude),
      baseTags: c?.base_tags || '',
      activeOutfitLabel: ao?.label || '',
      wear: ao?.pieces || c?.wear || [],
    };
  });

  const promptBreakdown = {
    sourceType: 'scene',
    llmSceneRaw: {
      characters: Array.isArray(scene.characters) ? scene.characters : [],
      resolvedActiveCharacters: activeNames,
      shot_type: scene.shot_type || '',
      camera_angle: scene.camera_angle || '',
      interaction_mode: scene.interaction_mode || '',
      safety: scene.safety || '',
      character_placements: Array.isArray(scene.character_placements) ? scene.character_placements : [],
      extras: Array.isArray(scene.extras) ? scene.extras : [],
      spatial_layout: scene.spatial_layout || '',
      action_expression: scene.action_expression || '',
      gaze_direction: scene.gaze_direction || '',
      background_details: scene.background_details || '',
      lighting_env: scene.lighting_env || '',
      registryLoc: reg.loc || '',
    },
    activeCharacters: activeCharactersBreakdown,
    hardcodedSegments: {
      stylePrefix: styleNorm,
      loraTriggers,
      safetyClause: safetyTag ? `uncensored, ${safetyTag}.` : '',
      castHeader: debugCastHeader,
      heightScaleClause: relativeHeightClause || '',
      cameraClause: `Camera: ${cameraAngleDesc}, ${shotTag}.`,
      placementClause: debugPlacementClause,
      environmentClause: `Environment: ${envBlock}.`,
      overrideTail: debugOverrideTail,
    },
    negativeLayers: {
      baseNegative: baseNeg || '',
      poseBleedNegative: SCENE_POSE_BLEED_NEGATIVE_TAGS,
      countAndCloneNegative: countAndAnatomyNeg || '',
      barefootNegative: sceneBarefootNeg || '',
      hairGuardNegative: sceneHairNeg || '',
      antiFurryNegative: sceneAntiFurryNeg || '',
      dynamicActionPinupNegative: dynamicActionPinupNeg || '',
    },
  };

  return {
    shotType: shot,
    cameraAngle: cameraAngleKey,
    interactionMode: isContact ? 'unified_contact' : 'separate',
    safetyTag,
    width,
    height,
    prompt: finalPrompt,
    negativePrompt,
    characterRefEntries: compiledCharacterRefEntries,
    regionalCharacterPrompts,
    regionalExtraPrompts,
    regionBoxes,
    refGuidance: isExplicitIntimate ? Math.min(cfg.refGuidanceModified, 1.9) : (anyModified ? cfg.refGuidanceModified : cfg.refGuidanceIntact),
    refStrength: isExplicitIntimate ? Math.min(cfg.refStrengthModified, 0.54) : (anyModified ? cfg.refStrengthModified : cfg.refStrengthIntact),
    ipAdapterWeight: isExplicitIntimate
      ? Math.min(0.56, Number(cfg?.ipAdapterWeightScene ?? 0.68))
      : anyModified
        ? Math.min(0.62, Number(cfg?.ipAdapterWeightScene ?? 0.68))
        : Number(cfg?.ipAdapterWeightScene ?? 0.68),
    isDirectEdit: false,
    loraScope: 'scene',
    promptBreakdown,
  };
}

function computeIpAdapterRegionBox(entry, idx, total, width, height, interactionMode = 'separate') {
  const rb = entry?.regionBox;
  if (rb && Number.isFinite(rb.x) && Number.isFinite(rb.y) && Number.isFinite(rb.w) && Number.isFinite(rb.h) && rb.w >= 64 && rb.h >= 64) {
    const x = Math.max(0, Math.min(width - 64, Math.round(rb.x)));
    const y = Math.max(0, Math.min(height - 64, Math.round(rb.y)));
    const w = Math.max(64, Math.min(width - x, Math.round(rb.w)));
    const h = Math.max(64, Math.min(height - y, Math.round(rb.h)));
    return { x, y, w, h };
  }

  const safeTotal = Math.max(1, total);
  const slotHint = String(entry?.spatialSlot || '').toLowerCase();
  const isContact = interactionMode === 'unified_contact';

  if (safeTotal === 2 && isContact && (slotHint === 'top' || slotHint === 'bottom')) {
    const overlapY = Math.round(height * 0.12);
    if (slotHint === 'top') {
      return { x: 0, y: 0, w: width, h: Math.min(height, Math.round(height * 0.54) + overlapY) };
    }
    const yStart = Math.max(0, Math.round(height * 0.46) - overlapY);
    return { x: 0, y: yStart, w: width, h: height - yStart };
  }

  let col = idx;
  if (Number.isInteger(entry?.assignedCol) && entry.assignedCol >= 0 && entry.assignedCol < safeTotal) {
    col = entry.assignedCol;
  } else if (slotHint === 'left') {
    col = 0;
  } else if (slotHint === 'right') {
    col = safeTotal - 1;
  } else if (slotHint === 'center' && safeTotal >= 3) {
    col = Math.floor(safeTotal / 2);
  }

  const sliceW = Math.floor(width / safeTotal);
  const overlapRatio = isContact ? 0.16 : 0.08;
  const padX = Math.round(sliceW * overlapRatio);
  const x0 = Math.max(0, col * sliceW - padX);
  const x1 = col === safeTotal - 1 ? width : Math.min(width, (col + 1) * sliceW + padX);
  return {
    x: x0,
    y: 0,
    w: Math.max(64, x1 - x0),
    h: height,
  };
}

function buildWorkflow(compiled, cfg, seed, stepsOverride, caps = {}) {
  const engineMode = normalizeEngineMode(cfg.engineMode);
  const isWai = engineMode === 'wai_illustrious_v17';
  const isQwenOmni = engineMode === 'qwen21_omni';
  const resolvedUnet = isQwenOmni
    ? (/qwen/i.test(caps?.resolvedUnet || '') ? caps.resolvedUnet : (caps?.resolvedQwenUnet || cfg.unetName))
    : (caps?.resolvedUnet || cfg.unetName);
  const resolvedClip = isQwenOmni
    ? (/qwen/i.test(caps?.resolvedClip || '') ? caps.resolvedClip : (caps?.resolvedQwenClip || cfg.clipName))
    : (caps?.resolvedClip || cfg.clipName);
  const resolvedVae = isQwenOmni
    ? (/qwen/i.test(caps?.resolvedVae || '') ? caps.resolvedVae : (caps?.resolvedQwenVae || cfg.vaeName))
    : (caps?.resolvedVae || cfg.vaeName);
  const resolvedLora = caps?.resolvedRefLora || cfg.refAdapterLora;
  const rawEntries = Array.isArray(compiled.characterRefEntries) ? compiled.characterRefEntries : [];
  const loraScope = compiled.loraScope || ((compiled.isBodySheet || compiled.isOutfitTryOn) ? 'card' : 'scene');
  const activeCustomLoras = getEnabledCustomLoras(cfg, loraScope);

  if (isWai) {
    const resolvedCheckpoint = caps?.resolvedCheckpoint || cfg.checkpointName || DEFAULT_CONFIG.checkpointName;
    const customSdxlVae = String(caps?.resolvedSdxlVae || cfg.sdxlVaeName || '').trim();
    const useCustomVae = Boolean(customSdxlVae && caps?.sdxlVaeMatched !== false);
    const clipSkipVal = Number.isFinite(Number(cfg.clipSkip)) ? Math.max(-12, Math.min(-1, Math.round(Number(cfg.clipSkip)))) : -2;
    const resolvedIpAdapter = caps?.resolvedIpAdapter || cfg.ipAdapterName || DEFAULT_CONFIG.ipAdapterName;
    const resolvedClipVision = caps?.resolvedClipVision || cfg.clipVisionName || DEFAULT_CONFIG.clipVisionName;
    const useIpAdapter = Boolean(
      cfg.useIpAdapter !== false &&
      rawEntries.length > 0 &&
      caps?.hasIpAdapter !== false &&
      caps?.ipAdapterMatched !== false &&
      caps?.clipVisionMatched !== false &&
      caps?.ipAdapterVisionCompatible !== false
    );
    if (rawEntries.length > 0 && !useIpAdapter) {
      console.warn(
        `[WAI IP-Adapter SKIPPED] refs=${rawEntries.length} useIpAdapterCfg=${cfg.useIpAdapter !== false} hasIpAdapter=${caps?.hasIpAdapter} ipAdapterMatched=${caps?.ipAdapterMatched} clipVisionMatched=${caps?.clipVisionMatched} visionCompatible=${caps?.ipAdapterVisionCompatible}`
      );
    }
    const refsSlice = rawEntries.slice(0, 4);

    const waiDefaultSteps = 28;
    const effectiveSteps = Math.max(
      15,
      Math.min(45, Math.round(Number(compiled.steps || stepsOverride || cfg.steps || waiDefaultSteps) || waiDefaultSteps))
    );
    const rawCfg = Number.isFinite(Number(compiled.cfg))
      ? Number(compiled.cfg)
      : (Number(cfg.cfg) >= 4.0 && Number(cfg.cfg) <= 9.0 ? Number(cfg.cfg) : 5.5);
    const effectiveCfg = Math.max(4.0, Math.min(8.5, rawCfg));
    const samplerName = cfg.samplerName && cfg.samplerName !== 'euler' ? cfg.samplerName : 'euler_ancestral';
    const scheduler = cfg.scheduler && cfg.scheduler !== 'simple' ? cfg.scheduler : 'normal';

    const graph = {
      '1': {
        class_type: 'CheckpointLoaderSimple',
        inputs: { ckpt_name: resolvedCheckpoint },
      },
      '2': {
        class_type: 'CLIPSetLastLayer',
        inputs: {
          clip: ['1', 1],
          stop_at_clip_layer: clipSkipVal,
        },
      },
    };

    let modelOut = ['1', 0];
    let clipOut = caps?.hasClipSetLastLayer === false ? ['1', 1] : ['2', 0];
    let vaeOut = ['1', 2];
    if (useCustomVae) {
      graph['3'] = {
        class_type: 'VAELoader',
        inputs: { vae_name: customSdxlVae },
      };
      vaeOut = ['3', 0];
    }

    let nextLoraId = 100;
    for (const lora of activeCustomLoras) {
      const loraNodeId = String(nextLoraId++);
      const exactLora = resolveExactLoraFilename(lora.name, caps?.availableLoras);
      if (caps?.hasLoraLoader !== false && (lora.strengthClip !== 0 || caps?.hasLoraLoaderModelOnly === false)) {
        graph[loraNodeId] = {
          class_type: 'LoraLoader',
          inputs: {
            model: modelOut,
            clip: clipOut,
            lora_name: exactLora,
            strength_model: lora.strengthModel,
            strength_clip: lora.strengthClip,
          },
        };
        modelOut = [loraNodeId, 0];
        clipOut = [loraNodeId, 1];
      } else {
        graph[loraNodeId] = {
          class_type: 'LoraLoaderModelOnly',
          inputs: {
            model: modelOut,
            lora_name: exactLora,
            strength_model: lora.strengthModel,
          },
        };
        modelOut = [loraNodeId, 0];
      }
    }

    const waiPosChunks = String(compiled.prompt || '')
      .split(/\s+BREAK\s+/i)
      .map((s) => s.trim())
      .filter(Boolean);
    if (waiPosChunks.length === 0) {
      waiPosChunks.push(DEFAULT_WAI_STYLE_PREFIX);
    }

    graph['4'] = {
      class_type: 'CLIPTextEncode',
      inputs: {
        text: waiPosChunks[0],
        clip: clipOut,
      },
    };
    let positiveOut = ['4', 0];
    let nextClipChunkId = 60;
    for (let ci = 1; ci < waiPosChunks.length; ci++) {
      const encId = String(nextClipChunkId++);
      const concatId = String(nextClipChunkId++);
      graph[encId] = {
        class_type: 'CLIPTextEncode',
        inputs: {
          text: waiPosChunks[ci],
          clip: clipOut,
        },
      };
      graph[concatId] = {
        class_type: 'ConditioningConcat',
        inputs: {
          conditioning_to: positiveOut,
          conditioning_from: [encId, 0],
        },
      };
      positiveOut = [concatId, 0];
    }

    graph['9'] = {
      class_type: 'CLIPTextEncode',
      inputs: {
        text: compiled.negativePrompt || DEFAULT_WAI_NEGATIVE_PROMPT,
        clip: clipOut,
      },
    };

    const regionalPrompts = Array.isArray(compiled.regionalCharacterPrompts)
      ? compiled.regionalCharacterPrompts.filter((r) => r && r.prompt)
      : [];
    const regionalExtras = Array.isArray(compiled.regionalExtraPrompts)
      ? compiled.regionalExtraPrompts.filter((r) => r && r.prompt)
      : [];

    // Build a unified ordered roster keyed by character name so ConditioningSetMask and IPAdapterAdvanced.attn_mask
    // ALWAYS share the exact same non-colliding spatial region and depth!
    const slotRoster = [];
    const seenRosterNames = new Set();
    for (const r of regionalPrompts) {
      const key = String(r.name || '').trim() || `slot_${slotRoster.length}`;
      if (!seenRosterNames.has(key)) {
        seenRosterNames.add(key);
        slotRoster.push({
          name: key,
          spatialSlot: r.spatialSlot || '',
          assignedCol: Number.isInteger(r.assignedCol) ? r.assignedCol : undefined,
          regionBox: r.regionBox || null,
          depth: Number.isInteger(r.depth) ? r.depth : 2,
          role: 'cast',
        });
      }
    }
    for (const ref of refsSlice) {
      const key = String(ref.name || '').trim() || `slot_${slotRoster.length}`;
      if (!seenRosterNames.has(key)) {
        seenRosterNames.add(key);
        slotRoster.push({
          name: key,
          spatialSlot: ref.spatialSlot || '',
          assignedCol: Number.isInteger(ref.assignedCol) ? ref.assignedCol : undefined,
          regionBox: ref.regionBox || null,
          depth: Number.isInteger(ref.depth) ? ref.depth : 2,
          role: 'cast',
        });
      } else {
        const existing = slotRoster.find((s) => s.name === key);
        if (existing) {
          if (!existing.spatialSlot && ref.spatialSlot) existing.spatialSlot = ref.spatialSlot;
          if (!Number.isInteger(existing.assignedCol) && Number.isInteger(ref.assignedCol)) {
            existing.assignedCol = ref.assignedCol;
          }
          if (!existing.regionBox && ref.regionBox) existing.regionBox = ref.regionBox;
          if (Number.isInteger(ref.depth)) existing.depth = ref.depth;
        }
      }
    }

    const totalSpatialSlots = slotRoster.length;
    if (totalSpatialSlots >= 2) {
      const usedCols = new Set();
      let needsReassign = false;
      for (const s of slotRoster) {
        if (!Number.isInteger(s.assignedCol) || s.assignedCol < 0 || s.assignedCol >= totalSpatialSlots || usedCols.has(s.assignedCol)) {
          needsReassign = true;
          break;
        }
        usedCols.add(s.assignedCol);
      }
      if (needsReassign) {
        const rankOf = (slot) => (slot === 'left' ? 0 : slot === 'right' ? 2 : 1);
        const order = slotRoster
          .map((s, idx) => ({ s, idx, rank: rankOf(String(s.spatialSlot || '').toLowerCase()) }))
          .sort((a, b) => (a.rank !== b.rank ? a.rank - b.rank : a.idx - b.idx));
        order.forEach((item, colIdx) => {
          item.s.assignedCol = colIdx;
        });
      }
    }

    const canSpatialMask = (totalSpatialSlots >= 2 || (totalSpatialSlots >= 1 && regionalExtras.length > 0)) && caps?.hasMaskNodes !== false;
    const spatialMaskSockets = [];
    const maskByCharName = new Map();
    const isContactMode = (compiled.interactionMode || 'separate') === 'unified_contact';
    let nextMaskId = 300;
    const minCastDepth = slotRoster.length > 0 ? Math.min(...slotRoster.map((s) => s.depth ?? 2)) : 2;

    if (canSpatialMask) {
      const maskEntries = [];
      const buildBaseMaskForBox = (name, box, depth, role) => {
        const bgMaskId = String(nextMaskId++);
        const regionMaskId = String(nextMaskId++);
        const compMaskId = String(nextMaskId++);
        graph[bgMaskId] = {
          class_type: 'SolidMask',
          inputs: { value: 0.0, width: compiled.width, height: compiled.height },
        };
        graph[regionMaskId] = {
          class_type: 'SolidMask',
          inputs: { value: 1.0, width: box.w, height: box.h },
        };
        let sourceRegionSocket = [regionMaskId, 0];
        if (caps?.hasFeatherMask !== false) {
          const horizFeather = isContactMode ? 36 : 28;
          const maxHorizFeather = Math.max(0, Math.floor(box.w / 5));
          const maxVertFeather = Math.max(0, Math.floor(box.h / 6));
          const featherId = String(nextMaskId++);
          graph[featherId] = {
            class_type: 'FeatherMask',
            inputs: {
              mask: sourceRegionSocket,
              left: box.x > 0 ? Math.min(horizFeather, maxHorizFeather) : 0,
              top: box.y > 0 ? Math.min(24, maxVertFeather) : 0,
              right: box.x + box.w < compiled.width ? Math.min(horizFeather, maxHorizFeather) : 0,
              bottom: box.y + box.h < compiled.height ? Math.min(24, maxVertFeather) : 0,
            },
          };
          sourceRegionSocket = [featherId, 0];
        }
        graph[compMaskId] = {
          class_type: 'MaskComposite',
          inputs: {
            destination: [bgMaskId, 0],
            source: sourceRegionSocket,
            x: box.x,
            y: box.y,
            operation: 'add',
          },
        };
        maskEntries.push({ name, box, depth, role, baseSocket: [compMaskId, 0] });
      };

      for (let idx = 0; idx < totalSpatialSlots; idx++) {
        const slotEntry = slotRoster[idx] || { name: `slot_${idx}`, spatialSlot: idx === 0 ? 'left' : 'right', assignedCol: idx, depth: 2 };
        const box = computeIpAdapterRegionBox(
          slotEntry,
          idx,
          totalSpatialSlots,
          compiled.width,
          compiled.height,
          compiled.interactionMode || 'separate'
        );
        buildBaseMaskForBox(slotEntry.name, box, slotEntry.depth ?? 2, 'cast');
      }

      for (const extra of regionalExtras) {
        if (extra?.regionBox && extra.regionBox.w >= 64 && extra.regionBox.h >= 64) {
          buildBaseMaskForBox(extra.name, extra.regionBox, extra.depth ?? 4, 'extra');
        }
      }

      const overlapAreaPx = (a, b) => {
        const ix = Math.max(0, Math.min(a.x + a.w, b.x + b.w) - Math.max(a.x, b.x));
        const iy = Math.max(0, Math.min(a.y + a.h, b.y + b.h) - Math.max(a.y, b.y));
        return ix * iy;
      };

      // Subtract strictly closer foreground character masks from overlapping background/extra masks so depth occlusion holds cleanly
      maskEntries.forEach((me, i) => {
        let curSocket = me.baseSocket;
        const meArea = me.box.w * me.box.h;
        for (let j = 0; j < maskEntries.length; j++) {
          if (i === j) continue;
          const fg = maskEntries[j];
          if (fg.role !== 'cast') continue;
          const fgArea = fg.box.w * fg.box.h;
          const isCloserFg =
            me.role === 'extra' ||
            fg.depth < me.depth ||
            (fg.depth === me.depth && isContactMode && fgArea < meArea * 0.9);
          if (!isCloserFg) continue;
          if (overlapAreaPx(me.box, fg.box) < 1024) continue;
          const subId = String(nextMaskId++);
          graph[subId] = {
            class_type: 'MaskComposite',
            inputs: {
              destination: curSocket,
              source: fg.baseSocket,
              x: 0,
              y: 0,
              operation: 'subtract',
            },
          };
          curSocket = [subId, 0];
        }
        if (me.role === 'cast') {
          spatialMaskSockets.push(curSocket);
        }
        maskByCharName.set(me.name, curSocket);
      });
    }

    if ((regionalPrompts.length >= 2 || regionalExtras.length > 0) && caps?.hasRegionalCondNodes !== false) {
      let nextRegionalId = 200;
      regionalPrompts.forEach((regChar, idx) => {
        const regEncId = String(nextRegionalId++);
        graph[regEncId] = {
          class_type: 'CLIPTextEncode',
          inputs: {
            text: regChar.prompt,
            clip: clipOut,
          },
        };
        let regCondOut = [regEncId, 0];
        const maskSock = maskByCharName.get(String(regChar.name || '').trim()) || spatialMaskSockets[idx];
        const rDepth = Number.isInteger(regChar.depth) ? regChar.depth : 2;
        const condStrength = rDepth <= minCastDepth ? 1.18 : rDepth === minCastDepth + 1 ? 1.06 : 1.0;
        if (maskSock) {
          const maskCondId = String(nextRegionalId++);
          graph[maskCondId] = {
            class_type: 'ConditioningSetMask',
            inputs: {
              conditioning: regCondOut,
              mask: maskSock,
              strength: condStrength,
              set_cond_area: 'default',
            },
          };
          regCondOut = [maskCondId, 0];
        }
        const combId = String(nextRegionalId++);
        graph[combId] = {
          class_type: 'ConditioningCombine',
          inputs: {
            conditioning_1: positiveOut,
            conditioning_2: regCondOut,
          },
        };
        positiveOut = [combId, 0];
      });

      regionalExtras.forEach((extra) => {
        const exEncId = String(nextRegionalId++);
        graph[exEncId] = {
          class_type: 'CLIPTextEncode',
          inputs: {
            text: extra.prompt,
            clip: clipOut,
          },
        };
        let exCondOut = [exEncId, 0];
        const exMaskSock = maskByCharName.get(String(extra.name || '').trim());
        if (exMaskSock) {
          const maskCondId = String(nextRegionalId++);
          graph[maskCondId] = {
            class_type: 'ConditioningSetMask',
            inputs: {
              conditioning: exCondOut,
              mask: exMaskSock,
              strength: 1.05,
              set_cond_area: 'default',
            },
          };
          exCondOut = [maskCondId, 0];
        }
        const combId = String(nextRegionalId++);
        graph[combId] = {
          class_type: 'ConditioningCombine',
          inputs: {
            conditioning_1: positiveOut,
            conditioning_2: exCondOut,
          },
        };
        positiveOut = [combId, 0];
      });
    }

    if (useIpAdapter && refsSlice.length > 0) {
      graph['13'] = {
        class_type: 'IPAdapterModelLoader',
        inputs: { ipadapter_file: resolvedIpAdapter },
      };
      graph['14'] = {
        class_type: 'CLIPVisionLoader',
        inputs: { clip_name: resolvedClipVision },
      };

      const isCardGen = Boolean(compiled.isBodySheet || compiled.isOutfitTryOn);
      const weightType = cfg.ipAdapterWeightType || 'weak input';
      const defaultEndAt = Math.max(0.50, Math.min(0.95, Number(cfg.ipAdapterEndAt ?? 0.86) || 0.86));
      const baseSoloWeight = Math.max(0.35, Math.min(0.95, Number(compiled.ipAdapterWeight ?? cfg.ipAdapterWeight ?? 0.78) || 0.78));
      const baseSceneWeight = Math.max(0.30, Math.min(0.85, Number(compiled.ipAdapterWeight ?? cfg.ipAdapterWeightScene ?? 0.56) || 0.56));
      const sceneWeightByCount =
        refsSlice.length === 1
          ? Math.min(baseSceneWeight, 0.56)
          : refsSlice.length === 2
            ? Math.min(baseSceneWeight, 0.48)
            : refsSlice.length === 3
              ? Math.min(baseSceneWeight, 0.42)
              : Math.min(baseSceneWeight, 0.38);
      const sceneEndAtByCount =
        refsSlice.length === 1
          ? Math.min(defaultEndAt, 0.76)
          : refsSlice.length === 2
            ? Math.min(defaultEndAt, 0.70)
            : refsSlice.length === 3
              ? Math.min(defaultEndAt, 0.66)
              : Math.min(defaultEndAt, 0.62);
      const canHeadCrop = caps?.hasImageCrop !== false && caps?.hasImageScale !== false;
      let nextIpId = 400;

      refsSlice.forEach((entry, idx) => {
        const loadId = String(nextIpId++);
        graph[loadId] = {
          class_type: 'LoadImage',
          inputs: { image: entry.bodyRef },
        };

        const isTryOnFromBody = Boolean(compiled.isOutfitTryOn && entry.sourceType === 'body_ref');
        let imageSocket = [loadId, 0];
        const combineEmbedsMode = 'concat';

        const buildUpperIdentityCrop512 = (cropW = 352, cropH = 420, cropX = 80) => {
          const scalePortraitId = String(nextIpId++);
          const cropHeadId = String(nextIpId++);
          const scaleHeadSqId = String(nextIpId++);
          graph[scalePortraitId] = {
            class_type: 'ImageScale',
            inputs: {
              image: [loadId, 0],
              upscale_method: 'lanczos',
              width: 512,
              height: 768,
              crop: 'center',
            },
          };
          graph[cropHeadId] = {
            class_type: 'ImageCrop',
            inputs: {
              image: [scalePortraitId, 0],
              width: cropW,
              height: cropH,
              x: cropX,
              y: 0,
            },
          };
          graph[scaleHeadSqId] = {
            class_type: 'ImageScale',
            inputs: {
              image: [cropHeadId, 0],
              upscale_method: 'lanczos',
              width: 512,
              height: 512,
              crop: 'disabled',
            },
          };
          return [scaleHeadSqId, 0];
        };

        if (isTryOnFromBody) {
          if (canHeadCrop) {
            imageSocket = buildUpperIdentityCrop512(352, 420, 80);
          } else if (caps?.hasPrepClipVision !== false) {
            const prepId = String(nextIpId++);
            graph[prepId] = {
              class_type: 'PrepImageForCLIPVision',
              inputs: {
                image: [loadId, 0],
                interpolation: 'LANCZOS',
                crop_position: 'top',
                sharpening: 0.0,
              },
            };
            imageSocket = [prepId, 0];
          }
        } else if (!isCardGen) {
          // Story Scene: use padding-free head + upper-torso crop (352x384) so IP-Adapter locks face, hair, ears, and upper outfit neckline without bleeding studio walls, padding bars, or static standing legs!
          if (canHeadCrop) {
            imageSocket = buildUpperIdentityCrop512(352, 384, 80);
          } else if (caps?.hasPrepClipVision !== false) {
            const prepId = String(nextIpId++);
            graph[prepId] = {
              class_type: 'PrepImageForCLIPVision',
              inputs: {
                image: [loadId, 0],
                interpolation: 'LANCZOS',
                crop_position: 'top',
                sharpening: 0.0,
              },
            };
            imageSocket = [prepId, 0];
          }
        } else if (canHeadCrop) {
          imageSocket = buildUpperIdentityCrop512(352, 384, 80);
        } else if (caps?.hasPrepClipVision !== false) {
          const prepId = String(nextIpId++);
          graph[prepId] = {
            class_type: 'PrepImageForCLIPVision',
            inputs: {
              image: imageSocket,
              interpolation: 'LANCZOS',
              crop_position: 'top',
              sharpening: 0.0,
            },
          };
          imageSocket = [prepId, 0];
        }

        const attnMaskSocket = canSpatialMask
          ? (maskByCharName.get(String(entry.name || '').trim()) || spatialMaskSockets[idx] || null)
          : null;

        const ipaId = String(nextIpId++);
        const effectiveIpWeight = isTryOnFromBody
          ? Math.max(0.76, baseSoloWeight)
          : isCardGen
            ? baseSoloWeight
            : sceneWeightByCount;
        const effectiveIpEnd = isTryOnFromBody
          ? Math.max(defaultEndAt, 0.88)
          : isCardGen
            ? defaultEndAt
            : sceneEndAtByCount;
        const ipaInputs = {
          model: modelOut,
          ipadapter: ['13', 0],
          clip_vision: ['14', 0],
          image: imageSocket,
          weight: effectiveIpWeight,
          weight_type: isTryOnFromBody ? 'weak input' : weightType,
          combine_embeds: combineEmbedsMode,
          start_at: 0.0,
          end_at: effectiveIpEnd,
          embeds_scaling: 'K+V w/ C penalty',
        };
        if (attnMaskSocket) {
          ipaInputs.attn_mask = attnMaskSocket;
        }
        graph[ipaId] = {
          class_type: 'IPAdapterAdvanced',
          inputs: ipaInputs,
        };
        modelOut = [ipaId, 0];
      });
    }

    let latentOut;
    let denoiseVal = 1.0;
    if (compiled.isQcImg2ImgRepair && compiled.qcSourceComfyImage) {
      graph['15'] = {
        class_type: 'LoadImage',
        inputs: { image: compiled.qcSourceComfyImage },
      };
      graph['5'] = {
        class_type: 'VAEEncode',
        inputs: {
          pixels: ['15', 0],
          vae: vaeOut,
        },
      };
      latentOut = ['5', 0];
      denoiseVal = Math.max(0.45, Math.min(0.80, Number(compiled.qcDenoise) || 0.62));
    } else {
      graph['5'] = {
        class_type: 'EmptyLatentImage',
        inputs: { width: compiled.width, height: compiled.height, batch_size: 1 },
      };
      latentOut = ['5', 0];
    }

    graph['6'] = {
      class_type: 'KSampler',
      inputs: {
        seed,
        steps: effectiveSteps,
        cfg: effectiveCfg,
        sampler_name: samplerName,
        scheduler,
        denoise: denoiseVal,
        model: modelOut,
        positive: positiveOut,
        negative: ['9', 0],
        latent_image: latentOut,
      },
    };
    graph['7'] = {
      class_type: 'VAEDecode',
      inputs: { samples: ['6', 0], vae: vaeOut },
    };
    graph['8'] = {
      class_type: 'SaveImage',
      inputs: { filename_prefix: 'WebtoonRP', images: ['7', 0] },
    };

    return graph;
  }

  if (isQwenOmni) {
    const isGguf = /\.gguf$/i.test(resolvedUnet || '');
    const turboRequested = Boolean(cfg.useTurboLora && (caps?.resolvedTurboLora || cfg.turboLoraName));
    const canUseTurbo = turboRequested && (caps?.turboLoraMatched !== false);
    const effectiveTurboName = caps?.resolvedTurboLora || cfg.turboLoraName;
    const refsSlice = rawEntries.slice(0, 4);
    const refCount = refsSlice.length;

    const baseSteps = compiled.steps || stepsOverride || cfg.steps || (canUseTurbo ? 8 : 30);
    // Multi-character scenes need at least 28-30 steps so early AuraFlow steps separate spatial silhouettes and mid steps lock distinct identities
    const multiRefSteps = compiled.isQcDirectEdit
      ? Math.max(24, Math.min(baseSteps, 30))
      : refCount >= 2
        ? Math.max(28, Math.min(baseSteps, 34))
        : baseSteps;
    const effectiveSteps = canUseTurbo
      ? Math.max(4, Math.min(baseSteps, 12))
      : Math.max(20, multiRefSteps);
    // CRITICAL ANTI-CLONE CFG: In Qwen-Image-2.1, CFG >= 4.2 with multiple reference latents causes cross-attention to over-saturate and clone the strongest reference onto other characters!
    // Keeping CFG at 3.2 (for 3-4 refs) and 3.5 (for 2 refs or surgical QC direct edit) preserves identity without frying details.
    const rawCfg = compiled.cfg || (cfg.cfg > 1.5 ? cfg.cfg : 3.6);
    const effectiveCfg = canUseTurbo
      ? 1.0
      : compiled.isQcDirectEdit
        ? Math.min(rawCfg, 3.6)
        : refCount >= 3
          ? Math.min(rawCfg, 3.2)
          : refCount === 2
            ? Math.min(rawCfg, 3.5)
            : rawCfg;

    const graph = {
      '1': isGguf
        ? { class_type: 'UnetLoaderGGUF', inputs: { unet_name: resolvedUnet } }
        : { class_type: 'UNETLoader', inputs: { unet_name: resolvedUnet, weight_dtype: 'default' } },
      '2': { class_type: 'CLIPLoader', inputs: { clip_name: resolvedClip, type: 'qwen_image', device: 'default' } },
      '3': { class_type: 'VAELoader', inputs: { vae_name: resolvedVae } },
    };

    let modelOut = ['1', 0];
    let clipOut = ['2', 0];
    if (canUseTurbo && effectiveTurboName) {
      graph['10'] = {
        class_type: 'LoraLoaderModelOnly',
        inputs: {
          model: modelOut,
          lora_name: effectiveTurboName,
          strength_model: 1.0,
        },
      };
      modelOut = ['10', 0];
    }

    let nextLoraId = 100;
    for (const lora of activeCustomLoras) {
      const loraNodeId = String(nextLoraId++);
      const exactLora = resolveExactLoraFilename(lora.name, caps?.availableLoras);
      if (caps?.hasLoraLoader !== false && lora.strengthClip !== 0) {
        graph[loraNodeId] = {
          class_type: 'LoraLoader',
          inputs: {
            model: modelOut,
            clip: clipOut,
            lora_name: exactLora,
            strength_model: lora.strengthModel,
            strength_clip: lora.strengthClip,
          },
        };
        modelOut = [loraNodeId, 0];
        clipOut = [loraNodeId, 1];
      } else {
        graph[loraNodeId] = {
          class_type: 'LoraLoaderModelOnly',
          inputs: {
            model: modelOut,
            lora_name: exactLora,
            strength_model: lora.strengthModel,
          },
        };
        modelOut = [loraNodeId, 0];
      }
    }

    // Disable QwenImage21Cache by default (only enable if explicitly set via cfg.useQwenCache === true):
    // QwenImage21Cache pins 3-5 GB of full-precision KV caches on cuda:0 across single-KSampler runs, spilling 16GB cards into 10GB Shared System RAM!
    if (cfg.useQwenCache === true && caps?.hasQwenCache) {
      graph['12'] = {
        class_type: 'QwenImage21Cache',
        inputs: {
          model: modelOut,
          device: 'auto',
          dtype: 'default',
        },
      };
      modelOut = ['12', 0];
    }

    // Prefer ModelSamplingAuraFlow for Qwen-Image-2.1 (an AuraFlow/MMDiT architecture).
    // For 2+ character scenes, slightly higher shift (3.25-3.45) keeps the solver in the structural layout phase longer; for single-image surgical QC edits, keep clean shift 3.0!
    const baseShift = Number.isFinite(compiled.auraFlowShift)
      ? compiled.auraFlowShift
      : Number.isFinite(cfg.auraFlowShift)
        ? cfg.auraFlowShift
        : 3.0;
    const effectiveAuraShift = compiled.isQcDirectEdit
      ? 3.0
      : refCount >= 3
        ? Math.max(baseShift, 3.4)
        : refCount === 2
          ? Math.max(baseShift, 3.2)
          : baseShift;
    if (caps?.hasAuraFlow !== false) {
      graph['11'] = {
        class_type: 'ModelSamplingAuraFlow',
        inputs: {
          model: modelOut,
          shift: effectiveAuraShift,
        },
      };
      modelOut = ['11', 0];
    } else if (caps?.hasModelSamplingFlux !== false) {
      graph['11'] = {
        class_type: 'ModelSamplingFlux',
        inputs: {
          model: modelOut,
          max_shift: 1.15,
          base_shift: 0.5,
          width: compiled.width,
          height: compiled.height,
        },
      };
      modelOut = ['11', 0];
    }

    let nextId = 20;
    const loadedImageRefs = [];
    for (const entry of refsSlice) {
      const loadId = String(nextId++);
      graph[loadId] = { class_type: 'LoadImage', inputs: { image: entry.bodyRef } };
      loadedImageRefs.push([loadId, 0]);
    }

    let positiveOut;
    let negativeOut;
    let latentOut;

    if (caps?.hasQwen21Encoder !== false || !caps?.hasQwenEditPlus) {
      const imgPrefix = caps?.qwen21ImagePrefix || 'images.image_';
      const qwenInputs = {
        clip: clipOut,
        prompt: compiled.prompt,
      };
      if (caps?.qwen21HasNegativePrompt !== false) {
        qwenInputs.negative_prompt = canUseTurbo ? ' ' : (compiled.negativePrompt || ' ');
      }
      if (caps?.qwen21HasVae !== false) {
        qwenInputs.vae = ['3', 0];
      }
      if (caps?.qwen21HasResolution !== false) {
        // Dynamic encoder resolution scaling: 768px for direct-edit outfit cards & surgical QC image edits,
        // 704px for 1-2 character scenes, 672px for 3-4 character scenes (preserving full-body face maturity & footwear clarity).
        const defaultSceneRes = refCount <= 2 ? 704 : 672;
        const overrideRes = Number.isFinite(Number(compiled.refResolutionOverride))
          ? Math.max(576, Math.min(896, Number(compiled.refResolutionOverride)))
          : 0;
        qwenInputs.resolution = overrideRes || ((compiled.isDirectEdit || compiled.isQcDirectEdit) ? 768 : defaultSceneRes);
      }
      loadedImageRefs.forEach((refSock, idx) => {
        qwenInputs[`${imgPrefix}${idx + 1}`] = refSock;
      });
      graph['4'] = {
        class_type: 'TextEncodeQwenImage21',
        inputs: qwenInputs,
      };
      positiveOut = ['4', 0];
      if (caps?.qwen21HasNegativePrompt !== false) {
        negativeOut = ['4', 1];
      } else {
        graph['9'] = { class_type: 'CLIPTextEncode', inputs: { text: canUseTurbo ? ' ' : (compiled.negativePrompt || ' '), clip: clipOut } };
        negativeOut = ['9', 0];
      }

      // Only preserve the raw base VAE latent ['4', 2] when editing an existing body_sheet (e.g. adding a scar);
      // surgical QC edits AND virtual try-on outfit cards MUST synthesize fresh pixels from EmptyLatentImage while <image1> locks identity/features!
      const useEncoderLatent = Boolean(compiled.preserveBaseLatent && !compiled.isQcDirectEdit && loadedImageRefs.length > 0 && caps?.qwen21HasVae !== false);
      if (useEncoderLatent) {
        latentOut = ['4', 2];
      } else {
        graph['5'] = { class_type: 'EmptyLatentImage', inputs: { width: compiled.width, height: compiled.height, batch_size: 1 } };
        latentOut = ['5', 0];
      }
    } else {
      // Fallback for older ComfyUI with TextEncodeQwenImageEditPlus
      const editInputs = {
        clip: clipOut,
        prompt: compiled.prompt,
        vae: ['3', 0],
      };
      loadedImageRefs.slice(0, 4).forEach((refSock, idx) => {
        editInputs[`image${idx + 1}`] = refSock;
      });
      graph['4'] = { class_type: 'TextEncodeQwenImageEditPlus', inputs: editInputs };
      graph['9'] = { class_type: 'CLIPTextEncode', inputs: { text: canUseTurbo ? ' ' : (compiled.negativePrompt || ' '), clip: clipOut } };
      graph['5'] = { class_type: 'EmptyLatentImage', inputs: { width: compiled.width, height: compiled.height, batch_size: 1 } };
      positiveOut = ['4', 0];
      negativeOut = ['9', 0];
      latentOut = ['5', 0];
    }

    graph['6'] = {
      class_type: 'KSampler',
      inputs: {
        seed,
        steps: effectiveSteps,
        cfg: effectiveCfg,
        sampler_name: cfg.samplerName && cfg.samplerName !== 'euler_ancestral' ? cfg.samplerName : 'euler',
        scheduler: cfg.scheduler && cfg.scheduler !== 'normal' ? cfg.scheduler : 'simple',
        denoise: 1,
        model: modelOut,
        positive: positiveOut,
        negative: negativeOut,
        latent_image: latentOut,
      },
    };
    graph['7'] = { class_type: 'VAEDecode', inputs: { samples: ['6', 0], vae: ['3', 0] } };
    graph['8'] = { class_type: 'SaveImage', inputs: { filename_prefix: 'WebtoonRP', images: ['7', 0] } };

    return graph;
  }

  // Anima v1.1 + AnimaRefAdapter (v2) workflow:
  // Supports chaining ImageStitch for up to 4 characters (1, 2, 3, or 4 references side-by-side with 24px white dividers)
  // so 3rd and 4th characters are NEVER dropped from AnimaRefAdapter!
  const canStitch = caps?.hasImageStitch !== false;
  const entries = canStitch ? rawEntries.slice(0, 4) : rawEntries.slice(0, 1);
  const hasRefs = entries.length > 0;

  const graph = {
    '1': { class_type: 'UNETLoader', inputs: { unet_name: resolvedUnet, weight_dtype: 'fp8_e4m3fn' } },
    '2': { class_type: 'CLIPLoader', inputs: { clip_name: resolvedClip, type: 'lumina2', device: 'default' } },
    '3': { class_type: 'VAELoader', inputs: { vae_name: resolvedVae } },
  };

  let animaModelOut = ['1', 0];
  let animaClipOut = ['2', 0];
  let nextAnimaLoraId = 100;
  for (const lora of activeCustomLoras) {
    const loraNodeId = String(nextAnimaLoraId++);
    const exactLora = resolveExactLoraFilename(lora.name, caps?.availableLoras);
    if (caps?.hasLoraLoader !== false && lora.strengthClip !== 0) {
      graph[loraNodeId] = {
        class_type: 'LoraLoader',
        inputs: {
          model: animaModelOut,
          clip: animaClipOut,
          lora_name: exactLora,
          strength_model: lora.strengthModel,
          strength_clip: lora.strengthClip,
        },
      };
      animaModelOut = [loraNodeId, 0];
      animaClipOut = [loraNodeId, 1];
    } else {
      graph[loraNodeId] = {
        class_type: 'LoraLoaderModelOnly',
        inputs: {
          model: animaModelOut,
          lora_name: exactLora,
          strength_model: lora.strengthModel,
        },
      };
      animaModelOut = [loraNodeId, 0];
    }
  }

  graph['4'] = { class_type: 'CLIPTextEncode', inputs: { text: compiled.prompt, clip: animaClipOut } };
  graph['5'] = { class_type: 'EmptySD3LatentImage', inputs: { width: compiled.width, height: compiled.height, batch_size: 1 } };
  graph['6'] = {
    class_type: 'KSampler',
    inputs: {
      seed,
      steps: compiled.steps || stepsOverride || cfg.steps,
      cfg: compiled.cfg || cfg.cfg,
      sampler_name: cfg.samplerName,
      scheduler: cfg.scheduler,
      denoise: 1,
      model: hasRefs ? ['12', 0] : animaModelOut,
      positive: ['4', 0],
      negative: ['9', 0],
      latent_image: ['5', 0],
    },
  };
  graph['7'] = { class_type: 'VAEDecode', inputs: { samples: ['6', 0], vae: ['3', 0] } };
  graph['8'] = { class_type: 'SaveImage', inputs: { filename_prefix: 'WebtoonRP', images: ['7', 0] } };
  graph['9'] = { class_type: 'CLIPTextEncode', inputs: { text: compiled.negativePrompt, clip: animaClipOut } };

  if (!hasRefs) return graph;

  let nextId = 20;
  const perCharOutputs = [];

  for (const entry of entries) {
    const refNodeId = String(nextId++);
    graph[refNodeId] = { class_type: 'LoadImage', inputs: { image: entry.bodyRef } };
    perCharOutputs.push([refNodeId, 0]);
  }

  let finalImageRef = perCharOutputs[0];
  if (perCharOutputs.length >= 2 && canStitch) {
    for (let sIdx = 1; sIdx < perCharOutputs.length; sIdx++) {
      const stitchNodeId = String(nextId++);
      graph[stitchNodeId] = {
        class_type: 'ImageStitch',
        inputs: {
          image1: finalImageRef,
          image2: perCharOutputs[sIdx],
          direction: 'right',
          match_image_size: true,
          spacing_width: 24,
          spacing_color: 'white',
        },
      };
      finalImageRef = [stitchNodeId, 0];
    }
  }

  // Multi-character Anima scenes require strong offset-RoPE reference guidance (3.5-3.8) and ref_end (0.60) so characters don't blend outfits
  const effectiveAnimaRefGuidance = entries.length >= 2
    ? Math.max(compiled.refGuidance || 3.5, 3.5)
    : (compiled.refGuidance || cfg.refGuidanceIntact);
  const effectiveAnimaRefStrength = entries.length >= 2
    ? Math.max(compiled.refStrength || 0.72, 0.72)
    : (compiled.refStrength || cfg.refStrengthIntact);
  const effectiveAnimaRefEnd = entries.length >= 2
    ? Math.max(cfg.refEnd || 0.60, 0.60)
    : (cfg.refEnd || 0.55);

  graph['12'] = {
    class_type: 'AnimaRefAdapter',
    inputs: {
      model: animaModelOut,
      vae: ['3', 0],
      image: finalImageRef,
      lora_name: resolvedLora,
      ref_guidance: effectiveAnimaRefGuidance,
      correction: 'apg',
      strength: effectiveAnimaRefStrength,
      ref_end: effectiveAnimaRefEnd,
    },
  };

  return graph;
}

function canPassRefsToEngine(cfg, caps) {
  const engine = normalizeEngineMode(cfg?.engineMode);
  if (engine === 'wai_illustrious_v17') {
    return Boolean(
      cfg?.useIpAdapter !== false &&
      caps?.hasIpAdapter &&
      caps?.ipAdapterMatched !== false &&
      caps?.clipVisionMatched !== false &&
      caps?.ipAdapterVisionCompatible !== false
    );
  }
  if (engine === 'qwen21_omni') {
    return Boolean(caps?.hasQwen21Encoder || caps?.hasQwenEditPlus);
  }
  return Boolean(cfg?.useRefAdapter && caps?.hasRefAdapter);
}

const OUTFIT_CARD_AUDIT_SCHEMA = {
  type: 'object',
  additionalProperties: false,
  required: ['is_clothed_properly', 'is_nude_or_unclothed', 'has_wrong_outfit', 'summary_tr'],
  properties: {
    is_clothed_properly: {
      type: 'boolean',
      description: 'True if the character in the studio portrait is genuinely wearing the expected garments rather than appearing naked or topless.',
    },
    is_nude_or_unclothed: {
      type: 'boolean',
      description: 'True if the character appears nude, topless, bottomless, or exposes bare breasts/genitals when clothes were requested.',
    },
    has_wrong_outfit: {
      type: 'boolean',
      description: 'True if the character is wearing completely missing or wrong clothes compared to Expected Garments.',
    },
    summary_tr: {
      type: 'string',
      description: 'Short Turkish summary (max 12 words) confirming clothes or reporting missing clothes/nudity.',
    },
  },
};

async function verifyOutfitCardDressedVlm(cfg, pngBuffer, charObj, outfit) {
  const piecesList = Array.isArray(outfit?.pieces) ? outfit.pieces.filter(Boolean) : [];
  if (!piecesList.length || charObj?.is_nude) {
    return { passed: true, skippedVisionError: false, defects: [], summaryTr: 'Atlandı', modelUsed: '' };
  }
  const piecesText = piecesList.join(', ');
  const isSwimwearOrLingerie = /\b(bikini|swimsuit|swimwear|lingerie|bra|panties|thong|underwear|nightgown|babydoll)\b/i.test(piecesText);
  const visionInfo = await resolveLmStudioVisionModelInfo(cfg);
  const candidateList = visionInfo.candidateIds.length > 0 ? visionInfo.candidateIds : [''];
  const base64Img = pngBuffer.toString('base64');

  const systemPrompt = [
    'You are inspecting a single-character studio wardrobe reference card.',
    `Expected Garments: ${piecesText}`,
    isSwimwearOrLingerie
      ? 'The expected outfit IS swimwear/lingerie. Set is_clothed_properly=true if they wear matching swimwear/lingerie, or is_nude_or_unclothed=true if completely naked.'
      : 'If the person is completely nude, bare-chested, topless, bottomless, or shows exposed breasts/genitals instead of opaque clothes covering the torso and hips, MUST set is_nude_or_unclothed=true and is_clothed_properly=false!',
    'Return ONLY valid JSON matching the schema.',
  ].join('\n');

  const messages = [
    { role: 'system', content: systemPrompt },
    {
      role: 'user',
      content: [
        { type: 'text', text: `Inspect this wardrobe card for ${charObj?.name || 'character'}. Are they wearing: ${piecesText}?` },
        { type: 'image_url', image_url: { url: `data:image/png;base64,${base64Img}` } },
      ],
    },
  ];

  for (const candidateModel of candidateList) {
    try {
      const body = { temperature: 0.05, max_tokens: 400, messages };
      if (candidateModel) body.model = candidateModel;
      let res = await fetchWithTimeout(
        `${cfg.lmStudioUrl}/v1/chat/completions`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            ...body,
            response_format: { type: 'json_schema', json_schema: { name: 'outfit_card_audit_v1', strict: true, schema: OUTFIT_CARD_AUDIT_SCHEMA } },
          }),
        },
        90000
      ).catch(() => ({ ok: false }));
      if (!res.ok) {
        res = await fetchWithTimeout(
          `${cfg.lmStudioUrl}/v1/chat/completions`,
          { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) },
          90000
        ).catch(() => ({ ok: false }));
      }
      if (!res.ok) continue;
      const data = await res.json();
      if (data?.model && typeof data.model === 'string') lastKnownLmStudioModelId = data.model.trim();
      const raw = data?.choices?.[0]?.message?.content || data?.choices?.[0]?.message?.reasoning_content || '{}';
      const parsed = JSON.parse(extractBalancedJson(raw));
      const isNude = Boolean(parsed?.is_nude_or_unclothed);
      const isWrong = Boolean(parsed?.has_wrong_outfit);
      const properlyClothed = parsed?.is_clothed_properly !== false && !isNude && !isWrong;
      const summary = String(parsed?.summary_tr || (properlyClothed ? 'Kıyafet kartı doğrulandı' : 'Kıyafet kartı çıplak veya eksik çıktı')).trim();
      const sLow = summary.toLowerCase();
      const summaryFlagsNude = !isSwimwearOrLingerie && /(k[ıi]yafetsiz|[çc][ıi]plak|giyinik de[ğg]il|naked|nude|topless|unclothed)/i.test(sLow);
      const passed = properlyClothed && !summaryFlagsNude;
      return {
        passed,
        skippedVisionError: false,
        defects: passed ? [] : ['wrong_outfit_or_nudity'],
        summaryTr: summary,
        modelUsed: candidateModel || data?.model || 'default',
      };
    } catch {
      // try next candidate
    }
  }
  return { passed: true, skippedVisionError: true, defects: [], summaryTr: 'VLM atlandı', modelUsed: '' };
}

const BODY_SHEET_FANTASY_AUDIT_SCHEMA = {
  type: 'object',
  additionalProperties: false,
  required: ['has_all_expected_demi_traits', 'is_plain_human_missing_traits', 'missing_traits_en', 'summary_tr'],
  properties: {
    has_all_expected_demi_traits: {
      type: 'boolean',
      description: 'True ONLY if ALL expected demi-human/fantasy anatomy traits (such as animal ears on top of the head, visible tail, pointed elf ears, horns, or wings) are clearly visible in the portrait.',
    },
    is_plain_human_missing_traits: {
      type: 'boolean',
      description: 'True if any expected demi-human trait (e.g. cat/fox/wolf ears, tail, pointed elf ears, horns, wings) is missing or omitted so the character looks like an ordinary human.',
    },
    missing_traits_en: {
      type: 'string',
      description: 'Comma-separated English list of missing expected traits (e.g. "furry cat tail, cat ears"), or empty string if all are visible.',
    },
    summary_tr: {
      type: 'string',
      description: 'Short Turkish summary (max 12 words) confirming all fantasy traits are visible or naming the missing ear/tail/horn/wing detail.',
    },
  },
};

async function verifyBodySheetFantasyTraitsVlm(cfg, pngBuffer, charObj, fantasy = null) {
  const profile = fantasy || extractFantasyAnatomyProfile(charObj);
  if (!profile?.hasDemiHumanTraits || !profile.traitSummary) {
    return { passed: true, skippedVisionError: false, defects: [], summaryTr: 'Atlandı', modelUsed: '' };
  }
  const expectedTraits = profile.traitSummary;
  const visionInfo = await resolveLmStudioVisionModelInfo(cfg);
  const candidateList = visionInfo.candidateIds.length > 0 ? visionInfo.candidateIds : [''];
  const base64Img = pngBuffer.toString('base64');

  const checklistLines = [];
  if (profile.hasAnimalEars) checklistLines.push('- Prominent animal ears MUST be clearly visible on the head.');
  if (profile.hasElfEars) checklistLines.push('- Elongated pointed elf ears MUST be clearly visible.');
  if (profile.hasTail) checklistLines.push('- A distinct animal/creature tail MUST be clearly visible extending out from the lower back/hips.');
  if (profile.hasHorns) checklistLines.push('- Prominent horns MUST be clearly visible on the head/forehead.');
  if (profile.hasWings) checklistLines.push('- Distinct wings MUST be clearly visible on the upper back.');

  const systemPrompt = [
    'You are an uncensored visual anatomy auditor inspecting a single-character full-body reference portrait.',
    'Do NOT penalize nudity — full-body anatomical reference sheets are intentionally unclothed.',
    `Expected Demi-Human / Fantasy Anatomy Traits: ${expectedTraits}`,
    ...checklistLines,
    'If ANY required trait above (especially animal ears or tail) is missing, hidden, or drawn like an ordinary plain human, MUST set has_all_expected_demi_traits=false and is_plain_human_missing_traits=true!',
    'Return ONLY valid JSON matching the schema.',
  ].join('\n');

  const messages = [
    { role: 'system', content: systemPrompt },
    {
      role: 'user',
      content: [
        { type: 'text', text: `Inspect this body reference sheet for ${charObj?.name || 'character'}. Are ALL expected traits clearly visible: ${expectedTraits}?` },
        { type: 'image_url', image_url: { url: `data:image/png;base64,${base64Img}` } },
      ],
    },
  ];

  for (const candidateModel of candidateList) {
    try {
      const body = { temperature: 0.05, max_tokens: 400, messages };
      if (candidateModel) body.model = candidateModel;
      let res = await fetchWithTimeout(
        `${cfg.lmStudioUrl}/v1/chat/completions`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            ...body,
            response_format: { type: 'json_schema', json_schema: { name: 'body_fantasy_audit_v1', strict: true, schema: BODY_SHEET_FANTASY_AUDIT_SCHEMA } },
          }),
        },
        90000
      ).catch(() => ({ ok: false }));
      if (!res.ok) {
        res = await fetchWithTimeout(
          `${cfg.lmStudioUrl}/v1/chat/completions`,
          { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) },
          90000
        ).catch(() => ({ ok: false }));
      }
      if (!res.ok) continue;
      const data = await res.json();
      if (data?.model && typeof data.model === 'string') lastKnownLmStudioModelId = data.model.trim();
      const raw = data?.choices?.[0]?.message?.content || data?.choices?.[0]?.message?.reasoning_content || '{}';
      const parsed = JSON.parse(extractBalancedJson(raw));
      const missingFlag = Boolean(parsed?.is_plain_human_missing_traits);
      const hasAll = parsed?.has_all_expected_demi_traits !== false && !missingFlag;
      const summary = String(parsed?.summary_tr || (hasAll ? 'Fantastik anatomi doğrulandı' : 'Yarı-insan detayları eksik çıktı')).trim();
      const sLow = summary.toLowerCase();
      const summaryFlagsMissing = /(kuyru[ğg]u?\s*(?:yok|eksik|g[öo]r[üu]nm[üu]yor)|kulaklar[ıi]?\s*(?:yok|eksik|g[öo]r[üu]nm[üu]yor)|boynuz\s*(?:yok|eksik)|kanat\s*(?:yok|eksik)|sadece insan|plain human|missing (?:tail|ears|horns|wings)|no (?:tail|ears))/i.test(sLow);
      const passed = hasAll && !summaryFlagsMissing;
      return {
        passed,
        skippedVisionError: false,
        defects: passed ? [] : ['missing_fantasy_traits'],
        missingTraitsEn: String(parsed?.missing_traits_en || '').trim(),
        summaryTr: summary,
        modelUsed: candidateModel || data?.model || 'default',
      };
    } catch {
      // try next candidate
    }
  }
  return { passed: true, skippedVisionError: true, defects: [], summaryTr: 'VLM atlandı', modelUsed: '' };
}

async function ensureAssetsForTurn(cfg, chatId, reg, targetNames, caps, opts = {}) {
  const { preferBodyRef = false } = opts;
  const safeChat = slugifyId(chatId || 'default', 'default');
  const uploadedEntries = [];
  const cardCfg = resolveEffectiveCfgForTask(cfg, caps, { kind: 'card' });
  const supportsRef = canPassRefsToEngine(cardCfg, caps);

  for (const rawName of targetNames) {
    const key = findCanonicalCharacterKey(reg.characters, rawName) || rawName;
    const c = reg.characters[key];
    if (!c) continue;
    const safeChar = slugifyId(key, 'char');

    // 1. Canonical Nude Full-Body Reference Portrait (generated ONCE per character, or on permanent anatomical mark/form reveal/hair edit)
    let existingBodyPath = c.body_sheet?.image_file ? path.join(REFS_DIR, path.basename(c.body_sheet.image_file)) : '';
    let hasBodyDisk = Boolean(existingBodyPath && fs.existsSync(existingBodyPath));

    // Recover orphaned body sheet from disk if a previous turn crashed after writing the PNG but before saving DB state
    if (!hasBodyDisk && !c.body_sheet.needs_regen && fs.existsSync(REFS_DIR)) {
      const bodyPrefix = `${safeChat}_${safeChar}_body_v`;
      const candidates = fs.readdirSync(REFS_DIR)
        .filter((f) => f.startsWith(bodyPrefix) && f.endsWith('.png'))
        .map((f) => {
          const m = f.match(/_v(\d+)\.png$/);
          return { file: f, ver: m ? parseInt(m[1], 10) : 1 };
        })
        .sort((a, b) => b.ver - a.ver);
      if (candidates.length > 0) {
        c.body_sheet.image_file = candidates[0].file;
        c.body_sheet.version = candidates[0].ver;
        c.body_sheet.needs_regen = false;
        c.ref_image = candidates[0].file;
        existingBodyPath = path.join(REFS_DIR, candidates[0].file);
        hasBodyDisk = true;
        saveChatState(chatId, reg);
      }
    }

    const charSeedHash = Array.from(safeChar).reduce((acc, ch) => ((acc * 33) + ch.charCodeAt(0)) & 0x7fff, 17);
    const baseVisualSeed = Number.isFinite(reg.visual_seed) ? reg.visual_seed : Math.floor(Math.random() * 1e11) + 10000;
    const charIdentitySeed = baseVisualSeed + charSeedHash * 97;

    if (!hasBodyDisk || c.body_sheet.needs_regen) {
      updateJobStatus('assets', `${c.name} tam vücut referansı üretiliyor...`, uploadedEntries.length + 1, targetNames.length);
      let prevComfyRef = null;
      let prevLocalBodyName = '';
      if (supportsRef && hasBodyDisk && !c.body_sheet.skip_prev_ref) {
        prevLocalBodyName = path.basename(existingBodyPath);
        prevComfyRef = await uploadBufferToComfy(cardCfg, fs.readFileSync(existingBodyPath), prevLocalBodyName);
      }
      const nextVer = (c.body_sheet.version || 0) + 1;
      const bodyFilename = `${safeChat}_${safeChar}_body_v${nextVer}.png`;
      const fantasy = extractFantasyAnatomyProfile(c);
      const maxBodyAttempts = (cardCfg.qcEnabled && fantasy.hasDemiHumanTraits) ? 2 : 1;
      const bodyTraceGroup = `grp_${Date.now()}_body_${safeChar}_v${nextVer}`;
      const bodySeedBase = charIdentitySeed + (nextVer - 1) * 31;

      let finalBodyBuf = null;
      for (let bAtt = 1; bAtt <= maxBodyAttempts; bAtt++) {
        const retryStrongFantasyTraits = bAtt > 1;
        // On fantasy retry, drop any prior plain-human reference latent so fresh demi-human traits can form freely
        const activePrevRef = retryStrongFantasyTraits ? null : prevComfyRef;
        const bodySeed = bAtt === 1 ? bodySeedBase : bodySeedBase + 6151;
        const bodySpec = buildBodySheetPrompt(c, cardCfg, activePrevRef, { retryStrongFantasyTraits });
        const bodyGraph = buildWorkflow(bodySpec, cardCfg, bodySeed, bodySpec.steps || cardCfg.refSheetSteps || cardCfg.steps, caps);
        const bodyExec = await executeComfyWorkflowWithMeta(cardCfg, bodyGraph);
        const curBodyBuf = bodyExec.buffer;
        const bodyWfDebug = extractWorkflowDebugParams(bodyGraph, bodySpec, cardCfg, bodySeed);

        let bodyQcMeta = { enabled: false };
        let shouldRetryBody = false;
        if (cardCfg.qcEnabled && fantasy.hasDemiHumanTraits && bAtt < maxBodyAttempts) {
          await freeComfyVram(cardCfg);
          const audit = await verifyBodySheetFantasyTraitsVlm(cardCfg, curBodyBuf, c, fantasy);
          bodyQcMeta = {
            enabled: true,
            modelUsed: audit.modelUsed || '',
            passed: Boolean(audit.passed),
            skippedVisionError: Boolean(audit.skippedVisionError),
            score: audit.passed ? 95 : 40,
            threshold: 75,
            defects: audit.defects || [],
            blockingDefects: audit.passed ? [] : (audit.defects || []),
            summaryTr: audit.summaryTr || '',
          };
          shouldRetryBody = !audit.passed && !audit.skippedVisionError;
          await unloadLmStudioModels(cardCfg);
        }

        recordDebugGenerationTrace(
          {
            traceGroupId: bodyTraceGroup,
            kind: 'body_sheet',
            chatId,
            turnNumber: reg.turn_count || 0,
            attempt: bAtt,
            totalAttempts: shouldRetryBody ? maxBodyAttempts : bAtt,
            characterName: c.name || key,
            selectedAsFinal: !shouldRetryBody,
            comfyFilename: bodyExec.comfyFilename || bodyFilename,
            comfySubfolder: bodyExec.comfySubfolder,
            comfyPromptId: bodyExec.promptId,
            savedAssetFilename: bodyFilename,
            durationMs: bodyExec.durationMs,
            width: bodySpec.width,
            height: bodySpec.height,
            workflow: bodyWfDebug,
            referenceSlots: activePrevRef
              ? [{ slot: '<image1>', characterName: c.name || key, sourceType: 'body_ref', filename: prevLocalBodyName || activePrevRef, comfyInputName: activePrevRef }]
              : [],
            finalPositivePrompt: bodyWfDebug.actualPositiveSent,
            finalNegativePrompt: bodyWfDebug.actualNegativeSent,
            compiledNegativePrompt: bodySpec.negativePrompt,
            promptBreakdown: bodySpec.promptBreakdown || null,
            qc: bodyQcMeta,
          },
          curBodyBuf
        );

        finalBodyBuf = curBodyBuf;
        if (!shouldRetryBody) break;
        updateJobStatus('assets', `${c.name} · kulak/kuyruk detayı eksik çıktığı için güçlendirilmiş yarı-insan vücut çizimi yenileniyor...`, uploadedEntries.length + 1, targetNames.length);
      }

      fs.writeFileSync(path.join(REFS_DIR, bodyFilename), finalBodyBuf);

      c.body_sheet.image_file = bodyFilename;
      c.body_sheet.version = nextVer;
      c.body_sheet.last_rendered_marks = [...(c.body_sheet.permanent_marks || [])];
      c.body_sheet.needs_regen = false;
      c.body_sheet.skip_prev_ref = false;
      c.body_sheet.updated_at = new Date().toISOString();
      c.ref_image = bodyFilename;
      saveChatState(chatId, reg);
    }

    const bodyFile = c.body_sheet.image_file ? path.basename(c.body_sheet.image_file) : null;
    const bodyDisk = bodyFile ? path.join(REFS_DIR, bodyFile) : '';
    let comfyBodyName = null;
    if (canPassRefsToEngine(cfg, caps) && bodyDisk && fs.existsSync(bodyDisk)) {
      comfyBodyName = await uploadBufferToComfy(cfg, fs.readFileSync(bodyDisk), bodyFile);
    }
    let cardComfyBodyName = comfyBodyName;
    if (!cardComfyBodyName && supportsRef && bodyDisk && fs.existsSync(bodyDisk)) {
      cardComfyBodyName = await uploadBufferToComfy(cardCfg, fs.readFileSync(bodyDisk), bodyFile);
    }

    // 2. Single-Variant Character-Locked Dressed Outfit Card (virtual try-on edit directly on body_sheet!)
    let comfyOutfitName = null;
    let outfitLocalFile = null;
    if (!c.is_nude && c.species !== 'other' && c.active_outfit_id && c.wardrobe?.[c.active_outfit_id]) {
      const outfit = c.wardrobe[c.active_outfit_id];
      const safeOutfitId = slugifyId(outfit.id, 'outfit');
      let curOutfitPath = outfit.current_image_file ? path.join(REFS_DIR, path.basename(outfit.current_image_file)) : '';
      let hasOutfitDisk = Boolean(curOutfitPath && fs.existsSync(curOutfitPath));

      // Recover orphaned outfit sheet from disk if a previous turn crashed after writing the PNG
      if (!hasOutfitDisk && !outfit.needs_regen && fs.existsSync(REFS_DIR)) {
        const outfitPrefix = `${safeChat}_${safeChar}_${safeOutfitId}_v`;
        const candidates = fs.readdirSync(REFS_DIR)
          .filter((f) => f.startsWith(outfitPrefix) && f.endsWith('.png'))
          .map((f) => {
            const m = f.match(/_v(\d+)\.png$/);
            return { file: f, ver: m ? parseInt(m[1], 10) : 1 };
          })
          .sort((a, b) => b.ver - a.ver);
        if (candidates.length > 0) {
          outfit.current_image_file = candidates[0].file;
          if (!outfit.base_image_file) outfit.base_image_file = candidates[0].file;
          outfit.version = candidates[0].ver;
          outfit.needs_regen = false;
          outfit.last_rendered_signature = computeOutfitSignature(outfit);
          curOutfitPath = path.join(REFS_DIR, candidates[0].file);
          hasOutfitDisk = true;
          saveChatState(chatId, reg);
        }
      }

      if (!hasOutfitDisk || outfit.needs_regen) {
        updateJobStatus('assets', `${c.name} · ${outfit.label} sanal giydirme kartı hazırlanıyor...`, uploadedEntries.length + 1, targetNames.length);
        let anchorComfyRef = null;
        let anchorLocalName = '';
        let anchorSourceType = 'body_ref';
        // If modifying an existing outfit (torn/wet), anchor to base_image_file; otherwise anchor directly to body_sheet so face/hair/body match 100%!
        const localOutfitAnchor = outfit.skip_prev_ref ? null : (outfit.base_image_file || outfit.current_image_file);
        const anchorDisk = localOutfitAnchor ? path.join(REFS_DIR, path.basename(localOutfitAnchor)) : '';
        if (supportsRef && anchorDisk && fs.existsSync(anchorDisk)) {
          anchorLocalName = path.basename(localOutfitAnchor);
          anchorSourceType = 'outfit_ref';
          anchorComfyRef = await uploadBufferToComfy(cardCfg, fs.readFileSync(anchorDisk), anchorLocalName);
        } else if (cardComfyBodyName) {
          anchorLocalName = bodyFile || cardComfyBodyName;
          anchorSourceType = 'body_ref';
          anchorComfyRef = cardComfyBodyName;
        }

        const nextVer = (outfit.version || 0) + 1;
        const outfitFilename = `${safeChat}_${safeChar}_${safeOutfitId}_v${nextVer}.png`;
        const outfitTraceGroup = `grp_${Date.now()}_outfit_${safeChar}_v${nextVer}`;
        // Share the exact same seed as the current body_sheet version so SDXL initial noise + IP-Adapter head crop locks the character's exact face, hairstyle, and proportions!
        const bodyVerOffset = Math.max(0, (c.body_sheet?.version || 1) - 1);
        const outfitSeedBase = charIdentitySeed + bodyVerOffset * 31;
        outfit.skip_prev_ref = false;

        let finalOutfitBuf = null;
        const maxOutfitAttempts = cardCfg.qcEnabled ? 2 : 1;
        for (let oAtt = 1; oAtt <= maxOutfitAttempts; oAtt++) {
          const retryStrong = oAtt > 1;
          const outfitSeed = oAtt === 1 ? outfitSeedBase : outfitSeedBase + 7919;
          const outfitSpec = buildOutfitSheetPrompt(c, outfit, cardCfg, anchorComfyRef, { retryStrongClothing: retryStrong, sourceType: anchorSourceType });
          const outfitGraph = buildWorkflow(outfitSpec, cardCfg, outfitSeed, outfitSpec.steps || cardCfg.refSheetSteps || cardCfg.steps, caps);
          const outfitExec = await executeComfyWorkflowWithMeta(cardCfg, outfitGraph);
          const curBuf = outfitExec.buffer;
          const outfitWfDebug = extractWorkflowDebugParams(outfitGraph, outfitSpec, cardCfg, outfitSeed);
          const refSlotInfo = anchorComfyRef
            ? [{ slot: '<image1>', characterName: c.name || key, sourceType: anchorSourceType, filename: anchorLocalName || anchorComfyRef, comfyInputName: anchorComfyRef }]
            : [];

          let outfitQcMeta = { enabled: false };
          let shouldRetryOutfit = false;
          if (cardCfg.qcEnabled && oAtt < maxOutfitAttempts && outfit.pieces?.length > 0 && !c.is_nude) {
            await freeComfyVram(cardCfg);
            const audit = await verifyOutfitCardDressedVlm(cardCfg, curBuf, c, outfit);
            outfitQcMeta = {
              enabled: true,
              modelUsed: audit.modelUsed || '',
              passed: Boolean(audit.passed),
              skippedVisionError: Boolean(audit.skippedVisionError),
              score: audit.passed ? 95 : 25,
              threshold: 75,
              defects: audit.defects || [],
              blockingDefects: audit.passed ? [] : (audit.defects || []),
              summaryTr: audit.summaryTr || '',
            };
            shouldRetryOutfit = !audit.passed && !audit.skippedVisionError;
            // Always unload LM Studio before running ComfyUI again (either retry OR next character/scene)
            await unloadLmStudioModels(cardCfg);
          }

          recordDebugGenerationTrace(
            {
              traceGroupId: outfitTraceGroup,
              kind: 'outfit_sheet',
              chatId,
              turnNumber: reg.turn_count || 0,
              attempt: oAtt,
              totalAttempts: shouldRetryOutfit ? maxOutfitAttempts : oAtt,
              characterName: c.name || key,
              outfitLabel: outfit.label || outfit.id || '',
              selectedAsFinal: !shouldRetryOutfit,
              comfyFilename: outfitExec.comfyFilename || outfitFilename,
              comfySubfolder: outfitExec.comfySubfolder,
              comfyPromptId: outfitExec.promptId,
              savedAssetFilename: outfitFilename,
              durationMs: outfitExec.durationMs,
              width: outfitSpec.width,
              height: outfitSpec.height,
              workflow: outfitWfDebug,
              referenceSlots: refSlotInfo,
              finalPositivePrompt: outfitWfDebug.actualPositiveSent,
              finalNegativePrompt: outfitWfDebug.actualNegativeSent,
              compiledNegativePrompt: outfitSpec.negativePrompt,
              promptBreakdown: outfitSpec.promptBreakdown || null,
              qc: outfitQcMeta,
            },
            curBuf
          );

          finalOutfitBuf = curBuf;
          if (!shouldRetryOutfit) break;
          updateJobStatus('assets', `${c.name} · ${outfit.label} kıyafetleri görünmediği için güçlendirilmiş giydirme ile yeniden üretiliyor...`, uploadedEntries.length + 1, targetNames.length);
        }

        fs.writeFileSync(path.join(REFS_DIR, outfitFilename), finalOutfitBuf);

        if (!outfit.base_image_file || outfit.skip_prev_ref) {
          outfit.base_image_file = outfitFilename;
        }
        outfit.current_image_file = outfitFilename;
        outfit.last_rendered_signature = computeOutfitSignature(outfit);
        outfit.version = nextVer;
        outfit.needs_regen = false;
        outfit.skip_prev_ref = false;
        outfit.updated_at = new Date().toISOString();
        saveChatState(chatId, reg);
      }

      const outfitFile = outfit.current_image_file ? path.basename(outfit.current_image_file) : null;
      outfitLocalFile = outfitFile;
      const outfitDisk = outfitFile ? path.join(REFS_DIR, outfitFile) : '';
      if ((canPassRefsToEngine(cfg, caps) || supportsRef) && outfitDisk && fs.existsSync(outfitDisk)) {
        comfyOutfitName = await uploadBufferToComfy(cfg, fs.readFileSync(outfitDisk), outfitFile);
      }
    }

    const useBodyForThisEntry = Boolean(c.is_nude || (preferBodyRef && comfyBodyName));
    const primaryRef = (!useBodyForThisEntry && comfyOutfitName) ? comfyOutfitName : comfyBodyName;
    if (primaryRef) {
      const isBody = primaryRef === comfyBodyName;
      uploadedEntries.push({
        name: key,
        bodyRef: primaryRef,
        outfitRef: null,
        isBodyRef: isBody,
        sourceType: isBody ? 'body_ref' : 'outfit_ref',
        localAssetFilename: isBody ? (bodyFile || primaryRef) : (outfitLocalFile || primaryRef),
      });
    }
  }

  return uploadedEntries;
}

const QC_INSPECTION_SCHEMA = {
  type: 'object',
  additionalProperties: false,
  required: [
    'person_count_detected',
    'has_wrong_character_count',
    'has_cloned_character',
    'has_fused_or_double_torso',
    'has_extra_or_missing_limbs',
    'has_twisted_anatomy',
    'has_wrong_hair_color',
    'has_wrong_outfit_or_nudity',
    'has_missing_fantasy_traits',
    'has_hand_or_finger_flaw',
    'defects',
    'score',
    'summary_tr',
    'prompt_issue_en',
    'edit_instruction_en',
    'corrected_scene_layout_en',
  ],
  properties: {
    person_count_detected: {
      type: 'integer',
      minimum: 0,
      maximum: 10,
      description: 'Exact number of human/humanoid figures visible in the generated image.',
    },
    has_wrong_character_count: {
      type: 'boolean',
      description: 'True if person_count_detected does not equal the expected character count.',
    },
    has_cloned_character: {
      type: 'boolean',
      description: 'True if two characters in the image look like clones/twins with the same face, same hair color, or duplicated body.',
    },
    has_fused_or_double_torso: {
      type: 'boolean',
      description: 'True if any character has a double torso, split torso, two heads, or conjoined/merged body parts.',
    },
    has_extra_or_missing_limbs: {
      type: 'boolean',
      description: 'True ONLY if any character clearly has an unmistakable 3rd arm, 3rd leg, detached floating limb, or missing limb (do NOT flag natural hugging/carrying overlaps, and NEVER flag expected animal tails or wings listed in Anatomy Traits as extra_limbs).',
    },
    has_twisted_anatomy: {
      type: 'boolean',
      description: 'True if any character has an impossible twisted neck, backwards head, dislocated shoulder, or broken spine geometry.',
    },
    has_wrong_hair_color: {
      type: 'boolean',
      description: 'True if any character has the wrong hair color compared to their expected hair color (e.g. blonde instead of jet black or crimson red).',
    },
    has_wrong_outfit_or_nudity: {
      type: 'boolean',
      description: 'True ONLY if a character whose Expected Outfit specifies clothing (not COMPLETELY NUDE) is drawn naked, topless, bottomless, or wearing completely wrong/missing clothes. Never set true when Expected Outfit is COMPLETELY NUDE.',
    },
    has_missing_fantasy_traits: {
      type: 'boolean',
      description: 'True ONLY if a character with Anatomy Traits specified (such as cat/fox/wolf ears, tail, pointed elf ears, horns, or wings) is missing those expected demi-human features. Always false if no character has Anatomy Traits.',
    },
    has_hand_or_finger_flaw: {
      type: 'boolean',
      description: 'True if any clearly visible hand has obvious 6+ fingers, fused/melted fingers, or badly deformed anatomy.',
    },
    defects: {
      type: 'array',
      items: {
        type: 'string',
        enum: [
          'extra_limbs',
          'fused_or_double_torso',
          'twisted_anatomy',
          'wrong_character_count',
          'cloned_character',
          'wrong_hair_color',
          'wrong_outfit_or_nudity',
          'missing_fantasy_traits',
          'minor_hand_flaw',
        ],
      },
      description: 'List of all detected defects matching the boolean flags above.',
    },
    score: {
      type: 'integer',
      minimum: 0,
      maximum: 100,
      description: 'Strict quality score from 0 to 100 AFTER subtracting penalties for every true defect flag above.',
    },
    summary_tr: {
      type: 'string',
      description: 'Short Turkish summary (max 15 words) explaining the specific defect found or confirming clean anatomy.',
    },
    prompt_issue_en: {
      type: 'string',
      description: 'If any defect was found, a short English note of what went wrong; otherwise empty string.',
    },
    edit_instruction_en: {
      type: 'string',
      description: 'CRITICAL DIRECT IMAGE-EDIT INSTRUCTION IN ENGLISH: If ANY defect was found, write 1-4 short, concrete English sentences telling an image-editing model ONLY what is wrong in this image and how to fix it in-place (e.g. "Remove the duplicate petite girl in the red dress standing on the right foreground so only the girl carried in the man\'s arm remains, filling the stone corridor seamlessly." or "Change the tall armored man\'s hair color to jet black while keeping his exact hairstyle and face."). Identify each target by visible appearance & position in the image (NOT character names alone). Do NOT re-describe the whole scene. If no defect, return empty string.',
    },
    corrected_scene_layout_en: {
      type: 'string',
      description: 'Optional fallback (for non-editing engines): if a defect was found, 2-3 concise English sentences describing clean staging; if no defect, return empty string.',
    },
  },
};

function getQcThresholdForStrictness(strictness) {
  if (strictness === 'low') return 60;
  if (strictness === 'high') return 88;
  return 75;
}

function getQcStrictnessLabelTr(strictness) {
  if (strictness === 'low') return 'Düşük';
  if (strictness === 'high') return 'Yüksek';
  return 'Orta';
}

function evaluateQcPass(rawResult, expectedPersonCount, strictness = 'medium', opts = {}) {
  const { anyExpectedNude = false, anyExpectedFantasy = false } = opts;
  const rawScore = Math.max(0, Math.min(100, Number(rawResult?.score ?? 82)));
  const personCountDetected = Number.isFinite(Number(rawResult?.person_count_detected))
    ? Number(rawResult.person_count_detected)
    : expectedPersonCount;
  const rawDefects = Array.isArray(rawResult?.defects)
    ? rawResult.defects.map((d) => String(d || '').trim()).filter(Boolean)
    : [];
  const defectsSet = new Set(rawDefects);

  // Deterministically bind boolean checklist flags into defectsSet so VLM can never report true on a flag while leaving defects=[]
  if (rawResult?.has_wrong_character_count === true || (expectedPersonCount > 0 && personCountDetected !== expectedPersonCount)) {
    defectsSet.add('wrong_character_count');
  }
  if (rawResult?.has_cloned_character === true) {
    defectsSet.add('cloned_character');
  }
  if (rawResult?.has_fused_or_double_torso === true) {
    defectsSet.add('fused_or_double_torso');
  }
  if (rawResult?.has_extra_or_missing_limbs === true) {
    defectsSet.add('extra_limbs');
  }
  if (rawResult?.has_twisted_anatomy === true) {
    defectsSet.add('twisted_anatomy');
  }
  if (rawResult?.has_wrong_hair_color === true) {
    defectsSet.add('wrong_hair_color');
  }
  if (rawResult?.has_wrong_outfit_or_nudity === true) {
    defectsSet.add('wrong_outfit_or_nudity');
  }
  if (anyExpectedFantasy && rawResult?.has_missing_fantasy_traits === true) {
    defectsSet.add('missing_fantasy_traits');
  }
  if (rawResult?.has_hand_or_finger_flaw === true) {
    defectsSet.add('minor_hand_flaw');
  }

  // Also cross-check summary_tr for explicit Turkish/English defect mentions in case the VLM described a defect in text without setting the enum
  const summaryText = String(rawResult?.summary_tr || '').toLowerCase();
  if (/\b(klon|ikiz|kopyas[ıi]|ayn[ıi]\s+karakterden\s+iki|duplicate|cloned)\b/i.test(summaryText)) {
    defectsSet.add('cloned_character');
  }
  if (/\b(fazla kol|fazla bacak|3 kol|3 bacak|üç kol|üç bacak|extra arm|extra leg|extra limb)\b/i.test(summaryText)) {
    defectsSet.add('extra_limbs');
  }
  if (/\b(çift gövde|iki gövde|yapışık|double torso|fused torso)\b/i.test(summaryText)) {
    defectsSet.add('fused_or_double_torso');
  }
  if (/\b(saç rengi yanlış|yanlış saç|saçları yanlış|aynı saç(?:\s+rengi)?|saç rengi (?:aynı|karışmış)|ikisi de (?:sarı|kırmızı|kızıl|siyah|kahverengi|beyaz|gümüş)|wrong hair|same hair color|matching hair|both (?:blonde|red|red-haired|black-haired))\b/i.test(summaryText)) {
    defectsSet.add('wrong_hair_color');
  }
  if (
    /\b(k[ıi]yafetsiz|giyinik de[ğg]il|elbisesiz|yanl[ıi][şs]\s*k[ıi]yafet|k[ıi]yafet(?:i|leri)?\s*(?:eksik|yanl[ıi][şs]|yok)|wrong outfit|wrong clothing|missing clothes|unwanted nudity|unexpectedly nude)\b/i.test(summaryText) ||
    (!anyExpectedNude && /\b([çc][ıi]plak|üstsüz|naked|nude|topless|bottomless|unclothed)\b/i.test(summaryText))
  ) {
    defectsSet.add('wrong_outfit_or_nudity');
  }
  if (
    anyExpectedFantasy &&
    /\b(kuyru[ğg]u?\s*(?:yok|eksik)|kulaklar[ıi]?\s*(?:yok|eksik)|boynuz(?:u|lar[ıi])?\s*(?:yok|eksik)|kanatlar[ıi]?\s*(?:yok|eksik)|missing (?:tail|ears|horns|wings)|no (?:cat|fox|wolf|bunny|animal)? ?(?:tail|ears))\b/i.test(summaryText)
  ) {
    defectsSet.add('missing_fantasy_traits');
  }
  if (/\b(parmak hatası|fazla parmak|eksik parmak|bozuk el|6 parmak|altı parmak|bad hand|extra finger)\b/i.test(summaryText)) {
    defectsSet.add('minor_hand_flaw');
  }
  if (!anyExpectedFantasy) {
    defectsSet.delete('missing_fantasy_traits');
  }

  // Enforce deterministic point deductions & hard score ceilings per defect so VLM cannot hallucinate a 95/100 score when defects exist!
  let rubricCap = 100;
  let penaltySum = 0;
  if (defectsSet.has('fused_or_double_torso')) {
    penaltySum += 50;
    rubricCap = Math.min(rubricCap, 45);
  }
  if (defectsSet.has('cloned_character')) {
    penaltySum += 50;
    rubricCap = Math.min(rubricCap, 45);
  }
  if (defectsSet.has('wrong_character_count')) {
    penaltySum += 45;
    rubricCap = Math.min(rubricCap, 50);
  }
  if (defectsSet.has('twisted_anatomy')) {
    penaltySum += 45;
    rubricCap = Math.min(rubricCap, 50);
  }
  if (defectsSet.has('wrong_outfit_or_nudity')) {
    penaltySum += 40;
    rubricCap = Math.min(rubricCap, 55);
  }
  if (defectsSet.has('extra_limbs')) {
    penaltySum += 35;
    rubricCap = Math.min(rubricCap, 62);
  }
  if (defectsSet.has('missing_fantasy_traits')) {
    penaltySum += 32;
    rubricCap = Math.min(rubricCap, 64);
  }
  if (defectsSet.has('wrong_hair_color')) {
    penaltySum += 28;
    rubricCap = Math.min(rubricCap, 68);
  }
  if (defectsSet.has('minor_hand_flaw')) {
    penaltySum += 20;
    rubricCap = Math.min(rubricCap, 78);
  }

  const score = Math.max(0, Math.min(rawScore, rubricCap, 100 - penaltySum));

  // Filter defects that actually block approval at the selected strictness level
  const blockingDefects = [];
  for (const d of defectsSet) {
    if (d === 'fused_or_double_torso' || d === 'cloned_character' || d === 'wrong_character_count' || d === 'twisted_anatomy' || d === 'wrong_outfit_or_nudity') {
      blockingDefects.push(d);
    } else if (d === 'extra_limbs') {
      if (strictness !== 'low' || score < 72) {
        blockingDefects.push(d);
      }
    } else if (d === 'wrong_hair_color' || d === 'missing_fantasy_traits') {
      if (strictness !== 'low') {
        blockingDefects.push(d);
      }
    } else if (d === 'minor_hand_flaw') {
      if (strictness === 'high') {
        blockingDefects.push(d);
      }
    }
  }

  const threshold = getQcThresholdForStrictness(strictness);
  const passed = score >= threshold && blockingDefects.length === 0;
  return {
    passed,
    score,
    threshold,
    personCountDetected,
    expectedPersonCount,
    defects: [...defectsSet],
    blockingDefects,
    summaryTr: String(rawResult?.summary_tr || (passed ? 'Anatomi ve karakterler uygun' : `Kusur tespit edildi: ${[...defectsSet].join(', ')}`)).trim(),
    promptIssueEn: String(rawResult?.prompt_issue_en || '').trim(),
    editInstructionEn: String(rawResult?.edit_instruction_en || '').trim(),
    correctedSceneLayoutEn: String(rawResult?.corrected_scene_layout_en || '').trim(),
  };
}

function buildFallbackVisualEditInstruction(qcEval, activeNames = [], reg = null) {
  const defects = new Set(qcEval?.defects || []);
  const expectedCount = activeNames.length || qcEval?.expectedPersonCount || 1;
  const fixes = [];

  if (defects.has('cloned_character') || defects.has('wrong_character_count')) {
    fixes.push(
      `Remove any extra or duplicate person so that strictly ${expectedCount} distinct character(s) remain in the scene, seamlessly filling the background where the extra figure stood.`
    );
  }
  if (defects.has('wrong_hair_color')) {
    const hairSpecs = activeNames
      .map((name) => {
        const c = reg?.characters?.[name];
        if (!c) return '';
        const genderWord = (c.gender_tag || '').includes('girl') ? 'woman/girl' : 'man';
        const hair = extractHairPhrase(c.base_tags || '');
        const { outfitLock } = extractCompactOutfitLock(c);
        if (!hair) return '';
        return `ensure the ${genderWord}${outfitLock ? ` (${outfitLock})` : ''} has strictly ${hair}`;
      })
      .filter(Boolean);
    if (hairSpecs.length > 0) {
      fixes.push(`Correct the wrong hair color in place: ${hairSpecs.join('; ')}, keeping exact hairstyles and faces unchanged.`);
    }
  }
  if (defects.has('wrong_outfit_or_nudity')) {
    const outfitSpecs = activeNames
      .map((name) => {
        const c = reg?.characters?.[name];
        if (!c || c.is_nude) return '';
        const ao = c.active_outfit_id ? c.wardrobe?.[c.active_outfit_id] : null;
        const piecesText = (ao?.pieces || c.wear || []).join(', ');
        const genderWord = (c.gender_tag || '').includes('girl') ? 'woman/girl' : 'man';
        const hp = extractHairPhrase(c.base_tags || '');
        if (!piecesText) return '';
        return `fully dress ${name.replace(/_/g, ' ')} (${genderWord}${hp ? `, ${hp}` : ''}) in: ${piecesText}`;
      })
      .filter(Boolean);
    if (outfitSpecs.length > 0) {
      fixes.push(`Replace all unwanted nudity and wrong clothing so every clothed character wears their complete outfit: ${outfitSpecs.join('; ')}.`);
    }
  }
  if (defects.has('missing_fantasy_traits')) {
    const fantasySpecs = activeNames
      .map((name) => {
        const c = reg?.characters?.[name];
        const fantasy = extractFantasyAnatomyProfile(c);
        if (!c || !fantasy.hasDemiHumanTraits) return '';
        const hp = extractHairPhrase(c.base_tags || '');
        return `${name.replace(/_/g, ' ')} (${hp ? `${hp}, ` : ''}must clearly show: ${fantasy.traitSummary})`;
      })
      .filter(Boolean);
    if (fantasySpecs.length > 0) {
      fixes.push(`Add and clearly render the missing demi-human/fantasy anatomical features in place: ${fantasySpecs.join('; ')}.`);
    }
  }
  if (defects.has('extra_limbs') || defects.has('fused_or_double_torso') || defects.has('twisted_anatomy')) {
    fixes.push('Fix the anatomical error in place by removing any extra arm, extra leg, or fused limb and making each person have strictly 1 head, 1 torso, 2 natural arms, and 2 natural legs.');
  }
  if (defects.has('minor_hand_flaw')) {
    fixes.push('Cleanly fix the deformed hand(s) so each visible hand has five natural, well-proportioned fingers.');
  }

  return fixes.join(' ') || 'Fix the detected anatomical and visual flaw cleanly in place while keeping the rest of the image unchanged.';
}

function buildQcDirectEditCompiledScene(baseCompiled, sourceComfyImageName, qcEval, activeNames = [], reg = null, cfg = {}, sourceOriginalFilename = '') {
  const rawEdit = String(qcEval?.editInstructionEn || '')
    .replace(/<image\d+>/gi, '<image1>')
    .replace(/\s+/g, ' ')
    .trim();
  const defectsSet = new Set(Array.isArray(qcEval?.defects) ? qcEval.defects : []);
  const needsIdentityRestore =
    defectsSet.has('cloned_character') ||
    defectsSet.has('wrong_hair_color') ||
    defectsSet.has('wrong_outfit_or_nudity') ||
    defectsSet.has('missing_fantasy_traits');
  const usedFallbackInstruction = rawEdit.length < 16;
  const rawEditBody = usedFallbackInstruction
    ? buildFallbackVisualEditInstruction(qcEval, activeNames, reg)
    : rawEdit;
  // When multi-character ground-truth references are attached at <image2..4>, sanitize any stray <image2..9> in VLM text to <image1>
  const editBody = rawEditBody.replace(/<image[2-9]>/gi, '<image1>').trim();
  const cleanEditSentence = /[.!?]$/.test(editBody) ? editBody : `${editBody}.`;

  // Reference-Guided QC Direct Edit:
  // When fixing cloned_character, wrong_hair_color, or wrong_outfit_or_nudity, pass the ground-truth character reference sheets (<image2>..<image4>)
  // alongside the flawed scene (<image1>) so Qwen restores exact adult facial maturity, hair color, outfits, and footwear!
  const baseCharRefs = Array.isArray(baseCompiled?.characterRefEntries)
    ? baseCompiled.characterRefEntries.filter((e) => e && e.name !== '__qc_edit_source__' && e.bodyRef)
    : [];

  let attachedCharRefs = [];
  if (needsIdentityRestore && baseCharRefs.length > 0) {
    if (baseCharRefs.length <= 3) {
      attachedCharRefs = baseCharRefs;
    } else {
      // Max 4 input image slots total (slot 1 is <image1> flawed scene -> max 3 char refs in slots 2..4).
      // Prioritize female/multi-gender pairs or characters explicitly referenced in the QC summary/edit instruction.
      const contextStr = `${qcEval?.summaryTr || ''} ${cleanEditSentence}`.toLowerCase();
      const scored = baseCharRefs.map((entry, idx) => {
        const c = reg?.characters?.[entry.name];
        const hp = extractHairPhrase(c?.base_tags || '').toLowerCase();
        const nameHit = contextStr.includes(String(entry.name || '').toLowerCase());
        const hairHit = hp && hp.split(/\s+/).some((w) => w.length > 3 && contextStr.includes(w));
        const score = (nameHit ? 4 : 0) + (hairHit ? 2 : 0) + (c?.gender_tag?.includes('girl') ? 1 : 0);
        return { entry, idx, score };
      });
      attachedCharRefs = scored
        .sort((a, b) => b.score - a.score || a.idx - b.idx)
        .slice(0, 3)
        .map((s) => s.entry);
    }
  }

  const refEntries = [
    {
      name: '__qc_edit_source__',
      bodyRef: sourceComfyImageName,
      outfitRef: null,
      isBodyRef: false,
      sourceType: 'qc_source_image',
      localAssetFilename: sourceOriginalFilename || sourceComfyImageName,
    },
    ...attachedCharRefs,
  ];

  const refLockDescriptions = attachedCharRefs.map((entry, idx) => {
    const slotTag = `<image${idx + 2}>`;
    const c = reg?.characters?.[entry.name];
    if (!c) return `${entry.name} matches ${slotTag}`;
    const hp = extractHairPhrase(c.base_tags || '');
    const fantasy = extractFantasyAnatomyProfile(c);
    const heightProf = getCharacterHeightProfile(c);
    const ao = c.active_outfit_id ? c.wardrobe?.[c.active_outfit_id] : null;
    const fullOutfit = c.is_nude
      ? 'COMPLETELY NUDE'
      : (ao?.pieces || c.wear || []).join(', ');
    const { outfitLock } = extractCompactOutfitLock(c, 'medium');
    const outfitDesc = defectsSet.has('wrong_outfit_or_nudity') && fullOutfit ? `wearing ${fullOutfit}` : outfitLock;
    const gTag = (c.gender_tag || '').toLowerCase();
    const ageWord = fantasy.hasDemiHumanTraits
      ? fantasy.demiNoun
      : (gTag.includes('girl') && heightProf.cm >= 165 ? 'adult woman' : gTag.includes('girl') ? 'petite girl' : 'man');
    const meta = [ageWord, hp, fantasy.hasDemiHumanTraits ? fantasy.traitSummary : '', outfitDesc].filter(Boolean).join(', ');
    return `${entry.name} = ${slotTag} (${meta})`;
  });

  const refGuidanceSentence = refLockDescriptions.length > 0
    ? defectsSet.has('wrong_outfit_or_nudity')
      ? ` Use these ground-truth character specifications and reference portraits for full restoration: ${refLockDescriptions.join('; ')}. Dress every clothed character in their exact complete opaque garments listed above (covering chest, torso, pelvis, legs, and footwear) matching their reference identity while leaving any already-correct characters untouched.`
      : defectsSet.has('missing_fantasy_traits')
        ? ` Use these ground-truth character reference portraits for restoration: ${refLockDescriptions.join('; ')}. Ensure every demi-human character clearly displays their exact missing ears, tail, horns, or wings matching their assigned reference portrait while keeping everything else unchanged.`
        : ` Use these ground-truth character reference portraits for identity restoration: ${refLockDescriptions.join('; ')}. Restore each defective/cloned character's exact face, age maturity, hair color, and footwear from their assigned reference image while keeping all correct characters untouched.`
    : '';

  const editWrapperPrefix = 'Edit <image1> by applying ONLY these exact visual fixes:';
  const editPreservationSuffix =
    'Keep everything else in <image1> strictly identical — preserve the exact photographic/webtoon art style, composition, camera angle, pose, lighting, background, and all already-correct character details.';
  const directEditPrompt = `${editWrapperPrefix} ${cleanEditSentence}${refGuidanceSentence} ${editPreservationSuffix}`;

  const anyExpectedNude = activeNames.some((n) => Boolean(reg?.characters?.[n]?.is_nude));
  const cleanEditNegative = [
    'deformed anatomy, extra arms, extra legs, extra limbs, extra fingers, missing fingers, fused fingers, mutated hands, double torso, duplicate person, cloned character, identical faces, twins, matching hair colors, blurry, low quality, changed background, changed art style',
    defectsSet.has('wrong_outfit_or_nudity') && !anyExpectedNude
      ? 'nude, naked, unclothed, topless, bottomless, bare chest, exposed breasts, nipples, genitals'
      : '',
  ].filter(Boolean).join(', ');

  const canUseTurbo = Boolean(cfg?.useTurboLora);
  const baseSteps = Number(cfg?.steps) || (canUseTurbo ? 8 : 28);

  return {
    ...baseCompiled,
    prompt: trimPromptCleanly(directEditPrompt, 4500),
    negativePrompt: cleanEditNegative,
    characterRefEntries: refEntries,
    isDirectEdit: true,
    isQcDirectEdit: true,
    refResolutionOverride: attachedCharRefs.length > 0 ? 720 : 768,
    cfg: canUseTurbo ? 1.0 : attachedCharRefs.length > 0 ? 3.3 : 3.5,
    auraFlowShift: 3.0,
    steps: canUseTurbo ? Math.max(4, Math.min(baseSteps, 12)) : Math.max(26, Math.min(baseSteps, 32)),
    qcEditMeta: {
      editedFromComfyFilename: sourceOriginalFilename || sourceComfyImageName,
      uploadedSourceName: sourceComfyImageName,
      attachedReferenceCharacters: attachedCharRefs.map((e, idx) => ({
        slot: `<image${idx + 2}>`,
        characterName: e.name,
        filename: e.localAssetFilename || e.bodyRef || '',
      })),
      vlmEditInstructionEn: rawEdit,
      appliedEditInstructionEn: cleanEditSentence,
      usedFallbackInstruction,
      sourceDefects: Array.isArray(qcEval?.defects) ? qcEval.defects : [],
      sourceScore: Number.isFinite(Number(qcEval?.score)) ? Number(qcEval.score) : null,
      sourceSummaryTr: String(qcEval?.summaryTr || ''),
    },
    promptBreakdown: {
      sourceType: 'qc_edit',
      vlmEditInstructionEn: rawEdit,
      appliedEditInstructionEn: `${cleanEditSentence}${refGuidanceSentence}`,
      usedFallbackInstruction,
      hardcodedSegments: {
        editWrapperPrefix,
        refGuidanceSentence: refGuidanceSentence.trim(),
        editPreservationSuffix,
      },
      negativeLayers: {
        qcEditNegative: cleanEditNegative,
      },
      originalSceneBreakdown: baseCompiled?.promptBreakdown || null,
    },
  };
}

function buildWaiQcImg2ImgRepairCompiledScene(baseCompiled, sourceComfyImageName, qcEval, activeNames = [], reg = null, cfg = {}, sourceOriginalFilename = '') {
  const rawEdit = String(qcEval?.editInstructionEn || '').replace(/\s+/g, ' ').trim();
  const defectsSet = new Set(Array.isArray(qcEval?.defects) ? qcEval.defects : []);
  const usedFallbackInstruction = rawEdit.length < 16;
  const editBody = usedFallbackInstruction
    ? buildFallbackVisualEditInstruction(qcEval, activeNames, reg)
    : rawEdit;
  const negativeFixes = [];
  const positiveBoosts = [];

  if (defectsSet.has('minor_hand_flaw')) {
    negativeFixes.push('(bad hands:1.35), (mutated hands:1.35), (extra fingers:1.35), (fused fingers:1.35)');
    positiveBoosts.push('(five fingers:1.25), natural detailed hands');
  }
  if (defectsSet.has('wrong_outfit_or_nudity')) {
    const anyExpectedNude = activeNames.some((n) => Boolean(reg?.characters?.[n]?.is_nude));
    if (!anyExpectedNude) {
      negativeFixes.push('(nude:1.45), (naked:1.45), (unclothed:1.4), (bare breasts:1.4), (topless:1.4)');
      positiveBoosts.push('(fully clothed:1.3)');
    }
  }
  if (defectsSet.has('missing_fantasy_traits')) {
    const missingTraits = activeNames
      .flatMap((n) => extractFantasyAnatomyProfile(reg?.characters?.[n] || {}).shortTags)
      .filter(Boolean);
    for (const t of [...new Set(missingTraits)]) {
      positiveBoosts.push(`(${t}:1.35)`);
    }
  }
  if (defectsSet.has('wrong_hair_color')) {
    const anyActiveBlackHair = activeNames.some((n) => getHairColorFamily(extractHairPhrase(reg?.characters?.[n]?.base_tags || '')) === 'black');
    if (!anyActiveBlackHair) negativeFixes.push('(black hair:1.35)');
  }

  let repairedPrompt = baseCompiled.prompt;
  if (positiveBoosts.length > 0) {
    const boostStr = positiveBoosts.join(', ');
    const breakParts = String(baseCompiled.prompt || '').split(/\s+BREAK\s+/i);
    if (breakParts.length > 1) {
      breakParts[0] = `${breakParts[0].trim()}, ${boostStr}`;
      repairedPrompt = trimPromptCleanly(breakParts.join(' BREAK '), 1500);
    } else {
      repairedPrompt = trimPromptCleanly(`${baseCompiled.prompt}, ${boostStr}`, 1500);
    }
  }
  const repairedNeg = negativeFixes.length > 0
    ? dedupeNegativeTags(negativeFixes.join(', '), baseCompiled.negativePrompt)
    : baseCompiled.negativePrompt;
  const denoiseVal = defectsSet.has('wrong_outfit_or_nudity') || defectsSet.has('missing_fantasy_traits') ? 0.68 : 0.58;
  const baseSteps = Math.max(24, Number(cfg?.steps) || 28);

  return {
    ...baseCompiled,
    prompt: repairedPrompt,
    negativePrompt: repairedNeg,
    isDirectEdit: false,
    isQcDirectEdit: true,
    isQcImg2ImgRepair: true,
    qcSourceComfyImage: sourceComfyImageName,
    qcDenoise: denoiseVal,
    steps: Math.min(38, baseSteps + 4),
    cfg: Math.min(7.2, Math.max(5.5, (Number(cfg?.cfg) || 5.5) + 0.5)),
    qcEditMeta: {
      repairMode: 'sdxl_img2img',
      denoise: denoiseVal,
      editedFromComfyFilename: sourceOriginalFilename || sourceComfyImageName,
      uploadedSourceName: sourceComfyImageName,
      vlmEditInstructionEn: rawEdit,
      appliedEditInstructionEn: editBody,
      usedFallbackInstruction,
      sourceDefects: Array.isArray(qcEval?.defects) ? qcEval.defects : [],
      sourceScore: Number.isFinite(Number(qcEval?.score)) ? Number(qcEval.score) : null,
      sourceSummaryTr: String(qcEval?.summaryTr || ''),
    },
    promptBreakdown: {
      sourceType: 'qc_edit',
      vlmEditInstructionEn: rawEdit,
      appliedEditInstructionEn: `${editBody}${positiveBoosts.length ? ` | Boost: ${positiveBoosts.join(', ')}` : ''}`,
      usedFallbackInstruction,
      hardcodedSegments: {
        repairEngine: `WAI-Illustrious-SDXL Img2Img (denoise ${denoiseVal})`,
        positiveBoosts: positiveBoosts.join(', '),
      },
      negativeLayers: {
        qcEditNegative: negativeFixes.join(', '),
      },
      originalSceneBreakdown: baseCompiled?.promptBreakdown || null,
    },
  };
}

function applyQcRemediationToCompiledScene(compiled, qcEval, workingScene, reg, cfg, activeNames = [], attemptIndex = 1) {
  const defects = new Set(qcEval?.defects || []);
  const nextRefs = Array.isArray(compiled.characterRefEntries) ? [...compiled.characterRefEntries] : [];
  const negativeFixes = [];
  const engine = normalizeEngineMode(cfg?.engineMode);
  const isWai = engine === 'wai_illustrious_v17';
  const isAnima = engine === 'anima';
  const usesTagWeights = isWai || isAnima;

  // 1. TRUE CLOSED-LOOP PROMPT REPAIR
  const vlmRewrite = normalizeAnimaFragment(qcEval?.correctedSceneLayoutEn || '');
  const hasVlmRewrite = vlmRewrite.length >= 24;
  if (hasVlmRewrite) {
    workingScene.spatial_layout = vlmRewrite;
    workingScene.character_placements = [];
    workingScene.action_expression = '';
    workingScene.gaze_direction = '';
  }

  // 2. Stabilize risky camera angles if anatomy/limbs broke
  if (defects.has('extra_limbs') || defects.has('fused_or_double_torso') || defects.has('twisted_anatomy')) {
    if (
      workingScene.camera_angle === 'eye-level-profile' ||
      workingScene.camera_angle === 'low-angle' ||
      workingScene.camera_angle === 'dutch-tilt' ||
      workingScene.camera_angle === 'from-behind' ||
      workingScene.camera_angle === 'top-down' ||
      compiled.cameraAngle === 'eye-level-profile' ||
      compiled.cameraAngle === 'low-angle' ||
      compiled.cameraAngle === 'dutch-tilt' ||
      compiled.cameraAngle === 'from-behind' ||
      compiled.cameraAngle === 'top-down'
    ) {
      workingScene.camera_angle = 'three-quarter-side';
    }
    if (usesTagWeights) {
      negativeFixes.push('(extra arms:1.35)', '(extra legs:1.35)', '(double torso:1.45)', '(fused limbs:1.35)', '(twisted neck:1.35)');
    } else {
      negativeFixes.push('extra arms, extra legs, double torso, fused limbs, twisted neck');
    }
  }

  // 3. On clone or wrong count, rotate reference slot order AND reset any collapsed LLM bboxes so clean grid columns take over
  let rotatedRefs = nextRefs;
  if (defects.has('cloned_character') || defects.has('wrong_character_count')) {
    if (Array.isArray(workingScene.character_placements)) {
      workingScene.character_placements = workingScene.character_placements.map((p) => {
        if (!p || typeof p !== 'object') return p;
        const copy = { ...p };
        delete copy.bbox;
        return copy;
      });
    }
    if (nextRefs.length >= 2) {
      rotatedRefs = [...nextRefs.slice(1), nextRefs[0]];
    }
    const count = activeNames.length || 1;
    if (usesTagWeights) {
      negativeFixes.push('(cloned character:1.4)', '(duplicate person:1.4)', count === 1 ? '(2people:1.4)' : `(${count + 1}people:1.4)`);
    } else {
      negativeFixes.push('cloned character, duplicate person', count === 1 ? '2people, multiple people' : `${count + 1}people`);
    }
  }

  if (defects.has('minor_hand_flaw')) {
    negativeFixes.push(usesTagWeights ? '(bad hands:1.35), (extra fingers:1.35), (fused fingers:1.35)' : 'bad hands, extra fingers, fused fingers');
  }

  // 4. Recompile cleanly from repaired workingScene + rotatedRefs
  const recompiled = compileScenePrompt(workingScene, reg, cfg, rotatedRefs);
  const next = {
    ...recompiled,
    cfg: compiled.cfg,
    steps: compiled.steps,
    auraFlowShift: compiled.auraFlowShift,
    refGuidance: compiled.refGuidance,
    refStrength: compiled.refStrength,
    ipAdapterWeight: compiled.ipAdapterWeight,
    isQcDirectEdit: false,
    isQcImg2ImgRepair: false,
  };

  if (isWai) {
    const baseWaiCfg = Number(cfg?.cfg) >= 4.0 && Number(cfg?.cfg) <= 9.0 ? Number(cfg.cfg) : 5.5;
    next.cfg = baseWaiCfg;
    if (defects.has('cloned_character') || defects.has('wrong_character_count')) {
      next.ipAdapterWeight = Math.max(0.35, Number(((next.ipAdapterWeight ?? cfg?.ipAdapterWeightScene ?? 0.50) - 0.10).toFixed(2)));
    }
    if (defects.has('wrong_outfit_or_nudity')) {
      const anyExpectedNude = activeNames.some((n) => Boolean(reg?.characters?.[n]?.is_nude));
      if (!anyExpectedNude) {
        negativeFixes.push('(nude:1.45), (naked:1.45), (unclothed:1.4), (topless:1.4)');
      }
      next.cfg = Math.min(7.0, Number((baseWaiCfg + 0.6).toFixed(2)));
    }
    if (defects.has('wrong_hair_color')) {
      const anyActiveBlackHair = activeNames.some((n) => getHairColorFamily(extractHairPhrase(reg?.characters?.[n]?.base_tags || '')) === 'black');
      if (!anyActiveBlackHair) {
        negativeFixes.push('(black hair:1.35)');
      }
    }
    next.steps = Math.min(38, Math.max(30, (Number(cfg?.steps) || 28) + 2));
  } else {
    if (defects.has('cloned_character') || defects.has('wrong_character_count')) {
      const count = activeNames.length || 1;
      next.cfg = count >= 3 ? (attemptIndex >= 2 ? 2.7 : 2.85) : 3.1;
      next.auraFlowShift = count >= 3 ? 3.8 : 3.5;
      next.refResolutionOverride = 720;
      if (typeof next.refGuidance === 'number') {
        next.refGuidance = Math.min(4.2, Number((next.refGuidance + 0.4).toFixed(2)));
      }
    }

    if (defects.has('wrong_hair_color')) {
      const anyActiveBlackHair = activeNames.some((n) => getHairColorFamily(extractHairPhrase(reg?.characters?.[n]?.base_tags || '')) === 'black');
      if (!anyActiveBlackHair) {
        negativeFixes.push(isAnima ? '(black hair:1.3)' : 'black hair');
      }
    }

    if (defects.has('wrong_outfit_or_nudity')) {
      const anyExpectedNude = activeNames.some((n) => Boolean(reg?.characters?.[n]?.is_nude));
      if (!anyExpectedNude) {
        negativeFixes.push(isAnima ? '(nude:1.4), (naked:1.4), (unclothed:1.35), (topless:1.35)' : 'nude, naked, unclothed, topless, bottomless, bare chest, exposed breasts');
      }
      next.cfg = Math.max(Number(next.cfg) || 3.2, 3.4);
    }

    next.steps = Math.min(36, Math.max(32, (Number(next.steps) || 30) + 2));
  }

  if (negativeFixes.length > 0) {
    next.negativePrompt = `${negativeFixes.join(', ')}, ${next.negativePrompt}`;
  }

  return next;
}

async function runVisualQualityCheckVlm(cfg, pngBuffer, scene, reg, activeNames = [], compiledPrompt = '') {
  const strictness = cfg.qcStrictness === 'low' || cfg.qcStrictness === 'high' ? cfg.qcStrictness : 'medium';
  const extrasList = Array.isArray(scene?.extras) ? scene.extras.filter((ex) => ex && ex.prompt) : [];
  const extrasTotalCount = extrasList.reduce((acc, ex) => acc + Math.max(1, Math.min(8, Number(ex.count) || 1)), 0);
  const expectedCount = (activeNames.length || 1) + extrasTotalCount;
  const anyExpectedNude = activeNames.some((n) => Boolean(reg?.characters?.[n]?.is_nude));
  const anyExpectedFantasy = activeNames.some((n) => extractFantasyAnatomyProfile(reg?.characters?.[n]).hasDemiHumanTraits);
  const charExpectations = activeNames.map((name, idx) => {
    const c = reg?.characters?.[name];
    const gender = (c?.gender_tag || inferGenderTag(c?.base_tags || '')).includes('girl') ? 'Female (1girl)' : 'Male (1boy)';
    const hair = extractHairPhrase(c?.base_tags || '') || 'as described';
    const fantasy = extractFantasyAnatomyProfile(c || {});
    const { outfitLock } = extractCompactOutfitLock(c || {});
    const ao = c?.active_outfit_id ? c?.wardrobe?.[c.active_outfit_id] : null;
    const expectedOutfitText = c?.is_nude
      ? 'COMPLETELY NUDE (unclothed)'
      : outfitLock || (ao?.pieces?.length ? `wearing ${ao.pieces.slice(0, 4).join(', ')}` : (c?.wear?.length ? `wearing ${c.wear.slice(0, 4).join(', ')}` : 'clothed'));
    const stature = getCharacterHeightProfile(c)?.shortLabel || extractHeightAndBuildPhrase(`${c?.body_sheet?.body_tags || ''} ${c?.base_tags || ''}`) || '';
    const fantasyDesc = fantasy.hasDemiHumanTraits ? `, Anatomy Traits: ${fantasy.traitSummary}` : '';
    return `${idx + 1}. ${name.replace(/_/g, ' ')}: ${gender}, Expected Hair Color: ${hair}, Expected Outfit: ${expectedOutfitText}${stature ? `, Stature: ${stature}` : ''}${fantasyDesc}`;
  });
  const extrasSummary = extrasList.length
    ? `\nBackground/Non-Cast Extras Expected (${extrasTotalCount} additional figure(s) — do NOT count them as cloned cast members): ${extrasList.map((ex) => `${Math.max(1, Number(ex.count) || 1)}x ${ex.label || 'extra'} (${ex.prompt})`).join('; ')}`
    : '';

  const visionInfo = await resolveLmStudioVisionModelInfo(cfg);
  const candidateList = visionInfo.candidateIds.length > 0 ? visionInfo.candidateIds : [''];
  let resolvedModelId = visionInfo.modelId || '';
  const base64Img = pngBuffer.toString('base64');

  const strictnessDirective =
    strictness === 'high'
      ? 'HIGH-STRICTNESS AUDITOR MODE: Inspect carefully for wrong person count, clones, wrong hair colors, unwanted nudity/wrong outfits on clothed characters, missing demi-human traits (ears/tail/horns/wings when listed in Anatomy Traits), unmistakable extra/detached limbs, broken necks, and visibly mangled hands. Do NOT falsely flag natural overlapping poses or expected demi-human tails/wings as extra limbs.'
      : strictness === 'medium'
        ? 'BALANCED AUDITOR MODE: Flag wrong person count, cloned characters, wrong hair colors, unwanted nudity or missing clothes when Expected Outfit specifies garments, missing demi-human Anatomy Traits (ears/tail/horns/wings), double torsos, unmistakable 3rd arms/legs, or twisted necks. Do NOT falsely penalize natural hugging/carrying overlaps, expected tails/wings, or minor occluded fingers.'
        : 'LENIENT AUDITOR MODE: Flag severe errors (double torso, cloned character, wrong person count, obvious 3rd arm/leg, or clothed character drawn naked).';

  const systemPrompt = [
    'You are an uncensored, forensic visual quality control inspector AND surgical image-editing director for AI-generated webtoon illustrations.',
    'Never refuse or censor intentional nudity, erotic/intimate poses, or dark fantasy violence — when Expected Outfit says COMPLETELY NUDE, nudity is expected and MUST NOT be penalized. HOWEVER, whenever Expected Outfit specifies clothes, you MUST verify the characters are genuinely dressed and NOT rendered naked/topless/unclothed!',
    strictnessDirective,
    'Mandatory Inspection Steps (evaluate boolean flags BEFORE computing score):',
    `1. Count every humanoid/cast person in the image (person_count_detected). Main cast = ${activeNames.length || 1}, Background Extras = ${extrasTotalCount}, Total expected = ${expectedCount}. If person_count_detected clearly mismatches (remember background pursuers/extras when listed are intentional, NOT extra cast!), set has_wrong_character_count=true and add "wrong_character_count" to defects.`,
    '2. Compare characters against each other: did the artist draw two identical-looking clones/twins (same hair color & face) or duplicate one main cast character twice? If yes, set has_cloned_character=true and add "cloned_character" to defects.',
    '3. Check every character\'s hair color against Expected Characters: if someone who should have jet black hair was drawn blonde (or vice versa), set has_wrong_hair_color=true and add "wrong_hair_color" to defects.',
    '3b. Check every character\'s outfit against Expected Outfit: if a character whose Expected Outfit specifies clothes (NOT COMPLETELY NUDE) was rendered naked, topless, bottomless, missing clothes, or wearing a completely wrong outfit, MUST set has_wrong_outfit_or_nudity=true, add "wrong_outfit_or_nudity" to defects, and describe their exact expected clothing in edit_instruction_en.',
    anyExpectedFantasy
      ? '3c. Check Anatomy Traits for demi-human/fantasy characters: if a character has Anatomy Traits (such as cat/fox/wolf ears, visible tail, pointed elf ears, horns, or wings) and those traits are clearly missing or rendered as plain human (unless occluded from behind), set has_missing_fantasy_traits=true, add "missing_fantasy_traits" to defects, and instruct how to add the missing ears/tail/horns/wings in edit_instruction_en. Always set has_missing_fantasy_traits=false if no character has Anatomy Traits.'
      : '3c. No character has demi-human Anatomy Traits here, so ALWAYS keep has_missing_fantasy_traits=false.',
    '4. Check torsos and heads: any double torso, conjoined bodies, or 2 heads on 1 body? -> set has_fused_or_double_torso=true and add "fused_or_double_torso".',
    '5. Count arms and legs on each person carefully: ONLY set has_extra_or_missing_limbs=true if there is an unmistakable 3rd arm, 3rd leg, detached floating limb, or missing limb. Remember that in carrying/hugging scenes, one character\'s hand resting on another\'s shoulder/chest or supporting a thigh is anatomically normal (NOT an extra limb!), and NEVER flag expected tails or wings listed under Anatomy Traits as extra_limbs.',
    '6. Check neck, spine, and shoulder joints: any 180-degree backwards head or broken joint? -> set has_twisted_anatomy=true and add "twisted_anatomy".',
    '7. Check clearly visible hands: ONLY set has_hand_or_finger_flaw=true if a visible hand clearly has 6+ fingers, melted fingers, or badly deformed shape.',
    '8. Scoring rubric: Start at 95 for a clean image. Subtract 50 for cloned_character or fused_or_double_torso, 45 for wrong_character_count or twisted_anatomy, 40 for wrong_outfit_or_nudity, 35 for extra_limbs, 32 for missing_fantasy_traits, 28 for wrong_hair_color, and 20 for minor_hand_flaw.',
    '9. SURGICAL IMAGE-EDIT INSTRUCTION IN ENGLISH (MOST IMPORTANT — edit_instruction_en): Whenever ANY defect is detected, write 1-4 concise, crystal-clear English editing commands telling an image-editing AI ONLY what is wrong in this exact image and how to fix it in-place while leaving everything else untouched!',
    '   - Examples of GREAT edit_instruction_en:',
    '     * "Remove the duplicate petite girl with brown hair in the red dress standing on the right foreground so only the girl being carried in the armored man\'s arm remains, seamlessly filling the stone dungeon floor behind her."',
    '     * "ONLY change the tall bottom woman in the dark green corset so she has an adult woman\'s distinct face and golden blonde hair matching <image2>, and brown knee-high boots. KEEP the petite girl riding on her back strictly vibrant crimson red hair matching <image3> — do NOT turn the petite girl blonde."',
    '     * "Dress the unclothed blonde woman in her dark green leather corset, short leather skirt, black fishnet stockings, and brown lace-up boots matching <image2>, while keeping her pose, face, and background unchanged."',
    '     * "Remove the extra floating hand near the armored man\'s collar and make the blonde woman\'s right hand rest naturally with five clean fingers."',
    '   - CRITICAL RULES for edit_instruction_en:',
    '     * ALWAYS write strictly in ENGLISH (never Turkish).',
    '     * NEVER emit contradictory or redundant no-op edits like "from blonde to golden blonde" or conditional guesses like "(if not already distinct)". Inspect the image carefully and ONLY edit the character(s) that actually need fixing.',
    '     * POSITIVE HAIR/IDENTITY LOCK WHEN OVERLAPPING: Whenever recoloring or de-cloning one character in a pair/group (especially piggyback, hugging, or close proximity), EXPLICITLY instruct to LEAVE the already-correct partner\'s hair color and face strictly unchanged so the editor does not recolor both people the same way.',
    '     * Refer to each person by their VISIBLE clothing, position, and build in the image (e.g. "the tall woman in the dark green corset at the bottom", "the petite girl in the light orange tunic on top").',
    '     * Do NOT rewrite or re-describe the whole scene or background — list ONLY the exact visual error(s) to fix.',
    '     * If the image has NO defects, set edit_instruction_en="", prompt_issue_en="", and corrected_scene_layout_en="".',
    'Output strictly valid JSON matching the schema. Do NOT output <think> blocks, thought traces, or commentary prose.',
  ].join('\n');

  const userPromptText = [
    `Expected Total Figure Count: ${expectedCount} (Main Cast: ${activeNames.length || 1}, Extras: ${extrasTotalCount})`,
    charExpectations.length ? `Expected Characters (verify count, hair color, outfit/clothing fidelity, anatomy traits, and identity uniqueness):\n${charExpectations.join('\n')}${extrasSummary}` : '',
    `Intended Story Action: ${scene?.spatial_layout || ''} ${scene?.action_expression || ''}`.trim(),
    compiledPrompt ? `Original Generation Prompt (for context only — do NOT copy into edit_instruction_en):\n${String(compiledPrompt).slice(0, 1400)}` : '',
    'Return ONLY a JSON object with keys: person_count_detected, has_wrong_character_count, has_cloned_character, has_fused_or_double_torso, has_extra_or_missing_limbs, has_twisted_anatomy, has_wrong_hair_color, has_wrong_outfit_or_nudity, has_missing_fantasy_traits, has_hand_or_finger_flaw, defects, score, summary_tr, prompt_issue_en, edit_instruction_en, corrected_scene_layout_en.',
  ]
    .filter(Boolean)
    .join('\n');

  const messages = [
    { role: 'system', content: systemPrompt },
    {
      role: 'user',
      content: [
        { type: 'text', text: userPromptText },
        {
          type: 'image_url',
          image_url: { url: `data:image/png;base64,${base64Img}` },
        },
      ],
    },
  ];

  let lastErrorMsg = '';
  try {
    for (const candidateModel of candidateList) {
      resolvedModelId = candidateModel || resolvedModelId;
      const baseBody = {
        temperature: 0.1,
        max_tokens: 1500,
        messages,
      };
      if (candidateModel) {
        baseBody.model = candidateModel;
      }

      // Attempt 1: Structured JSON schema output (120s timeout to allow LM Studio to JIT reload 26B + mmproj-f16 into VRAM after ComfyUI freed VRAM)
      let res = await fetchWithTimeout(
        `${cfg.lmStudioUrl}/v1/chat/completions`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            ...baseBody,
            response_format: {
              type: 'json_schema',
              json_schema: { name: 'qc_inspection_v4', strict: true, schema: QC_INSPECTION_SCHEMA },
            },
          }),
        },
        120000
      ).catch((e) => ({ ok: false, status: 0, text: async () => e?.message || '', _fetchErr: e }));

      let errText = '';
      if (!res.ok) {
        errText = await res.text().catch(() => '');
        // If LM Studio explicitly rejects images for this text-only model (no mmproj), skip Attempt 2 and try the next candidate!
        if (/does not support image|vision is not supported|image input/i.test(errText)) {
          lastErrorMsg = `LM Studio modeli ("${candidateModel || 'aktif model'}") görsel (Vision/mmproj) yükleyemedi. LM Studio'da mmproj-f16 dosyasının seçili olduğundan emin olun veya modeli LM Studio içinde bir kez yeniden yükleyin.`;
          continue;
        }
        // Attempt 2: Some LM Studio multimodal runners return HTTP 400/422 when response_format: json_schema is combined with image_url.
        res = await fetchWithTimeout(
          `${cfg.lmStudioUrl}/v1/chat/completions`,
          {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(baseBody),
          },
          120000
        );
        if (!res.ok) {
          errText = await res.text().catch(() => '');
          if (/does not support image|vision is not supported|image input/i.test(errText)) {
            lastErrorMsg = `LM Studio modeli ("${candidateModel || 'aktif model'}") görsel (Vision/mmproj) yükleyemedi. LM Studio'da mmproj-f16 dosyasının seçili olduğundan emin olun veya modeli LM Studio içinde bir kez yeniden yükleyin.`;
            continue;
          }
        }
      }

      if (!res.ok) {
        lastErrorMsg = `VLM HTTP ${res.status}${errText ? `: ${errText.slice(0, 140)}` : ''}`;
        continue;
      }

      const data = await res.json();
      if (data?.model && typeof data.model === 'string') {
        lastKnownLmStudioModelId = data.model.trim();
      }
      const msgObj = data?.choices?.[0]?.message || {};
      const rawContent = msgObj.content || msgObj.reasoning_content || '{}';
      const parsed = JSON.parse(extractBalancedJson(rawContent));
      return {
        ...evaluateQcPass(parsed, expectedCount, strictness, { anyExpectedNude, anyExpectedFantasy }),
        modelUsed: candidateModel || data?.model || 'default',
      };
    }

    throw new Error(lastErrorMsg || 'LM Studio içinde görsel okuma destekli (VLM) model bulunamadı.');
  } catch (err) {
    // Do NOT fake a 100/100 "Onaylandı" score if VLM failed! Clearly report skippedVisionError with score: 0 so user sees the real status.
    return {
      passed: false,
      skippedVisionError: true,
      score: 0,
      threshold: getQcThresholdForStrictness(strictness),
      personCountDetected: expectedCount,
      expectedPersonCount: expectedCount,
      defects: [],
      blockingDefects: [],
      modelUsed: resolvedModelId || 'bulunamadı',
      summaryTr: err?.message || 'LM Studio modelinde Vision/mmproj desteği yok veya yanıt vermedi',
    };
  }
}

async function generateScenesBatch(cfg, chatId, reg, scenes, forceNewSeed = false, storyContext = null) {
  updateJobStatus('unloading_llm', 'LM Studio VRAM temizleniyor...', 0, scenes.length);
  await unloadLmStudioModels(cfg);

  const caps = await detectComfyCapabilities(cfg);
  const supportsRef = canPassRefsToEngine(cfg, caps);
  const images = [];

  if (!Number.isFinite(reg.visual_seed) || forceNewSeed) {
    reg.visual_seed = Math.floor(Math.random() * 1e11) + 10000;
  }
  const baseTurnSeed = reg.visual_seed + (reg.turn_count || 1) * 17;
  const panelList = scenes.slice(0, 2);
  const qcEnabled = Boolean(cfg.qcEnabled);
  const qcStrictness = cfg.qcStrictness === 'low' || cfg.qcStrictness === 'high' ? cfg.qcStrictness : 'medium';
  const qcMaxRetries = qcEnabled ? Math.max(0, Math.min(3, Math.round(Number(cfg.qcMaxRetries ?? 1)))) : 0;
  let comfyVramAlreadyFreed = false;

  try {
    // On initial lore/setup turns, ensure ALL present characters (including player character {{user}}) get initial Body Sheet + Wardrobe Card even if panel 1 only frames 1 character
    if ((reg.turn_count || 0) <= 2 || reg.lore_initialized) {
      const missingInitialCast = Object.entries(reg.characters || {})
        .filter(([, c]) => {
          if (c.status !== 'present') return false;
          const missingBody = !c.body_sheet?.image_file || Boolean(c.body_sheet?.needs_regen);
          const activeOut = !c.is_nude && c.active_outfit_id ? c.wardrobe?.[c.active_outfit_id] : null;
          const missingOutfit = Boolean(activeOut && (!activeOut.current_image_file || activeOut.needs_regen));
          return missingBody || missingOutfit;
        })
        .map(([k]) => k);
      if (missingInitialCast.length > 0) {
        await ensureAssetsForTurn(cfg, chatId, reg, missingInitialCast, caps);
      }
    }

    for (let i = 0; i < panelList.length; i++) {
      const scene = panelList[i];
      const activeNames = resolveSceneActiveCharacters(scene, reg, 4);
      const explicitScene = isExplicitIntimateScene(scene, reg, activeNames);
      const contactMode = (explicitScene || isUnifiedPhysicalContact(scene, activeNames)) ? 'unified_contact' : 'separate';
      const sceneCfg = resolveEffectiveCfgForTask(cfg, caps, {
        kind: 'scene',
        activeNames,
        interactionMode: contactMode,
      });
      const panelSupportsRef = canPassRefsToEngine(sceneCfg, caps);
      const charRefEntries = activeNames.length > 0
        ? await ensureAssetsForTurn(sceneCfg, chatId, reg, activeNames, caps, { preferBodyRef: explicitScene })
        : [];

      const baseCompiled = compileScenePrompt(scene, reg, sceneCfg, panelSupportsRef ? charRefEntries : []);
      let currentBaseCompiled = baseCompiled;
      const prevScene = i > 0 ? panelList[i - 1] : null;
      const sameFrame = Boolean(
        prevScene &&
        prevScene.shot_type === scene.shot_type &&
        prevScene.camera_angle === scene.camera_angle &&
        (prevScene.characters || []).join(',') === (scene.characters || []).join(',')
      );
      const initialPanelSeed = sameFrame ? baseTurnSeed + i : baseTurnSeed;

      let workingScene = JSON.parse(JSON.stringify(scene));
      let activeCompiled = currentBaseCompiled;
      let bestCandidate = null;
      let pendingDirectEdit = null;
      let directEditAttemptsUsed = 0;
      let outfitCardsRefreshedForQc = false;
      const activeEngineMode = normalizeEngineMode(sceneCfg.engineMode);
      const canUseQwenDirectEdit = Boolean(activeEngineMode === 'qwen21_omni' && panelSupportsRef);
      const canUseWaiImg2ImgRepair = activeEngineMode === 'wai_illustrious_v17';
      const totalAllowedAttempts = 1 + qcMaxRetries;
      const traceGroupId = `grp_${Date.now()}_t${reg.turn_count || 0}_p${i + 1}_${Math.random().toString(36).slice(2, 6)}`;

      for (let attempt = 1; attempt <= totalAllowedAttempts; attempt++) {
        // If a previous QC check loaded LM Studio into VRAM, unload it before ComfyUI renders the retry
        if (attempt > 1 || comfyVramAlreadyFreed) {
          updateJobStatus(
            'unloading_llm',
            `Yeniden üretim öncesi LM Studio VRAM boşaltılıyor (Deneme ${attempt}/${totalAllowedAttempts})...`,
            i + 1,
            panelList.length
          );
          await unloadLmStudioModels(sceneCfg);
          comfyVramAlreadyFreed = false;
        }

        // QWEN REFERENCE-GUIDED DIRECT EDIT OR WAI SDXL IMG2IMG REPAIR:
        if (pendingDirectEdit && (canUseQwenDirectEdit || canUseWaiImg2ImgRepair)) {
          const editSrcFilename = `qc_edit_src_${Date.now()}_p${i + 1}_a${attempt}.png`;
          const uploadedEditSrc = await uploadBufferToComfy(sceneCfg, pendingDirectEdit.pngBuffer, editSrcFilename);
          if (canUseQwenDirectEdit) {
            activeCompiled = buildQcDirectEditCompiledScene(
              currentBaseCompiled,
              uploadedEditSrc,
              pendingDirectEdit.qcEval,
              activeNames,
              reg,
              sceneCfg,
              pendingDirectEdit.comfyFilename || editSrcFilename
            );
          } else {
            activeCompiled = buildWaiQcImg2ImgRepairCompiledScene(
              currentBaseCompiled,
              uploadedEditSrc,
              pendingDirectEdit.qcEval,
              activeNames,
              reg,
              sceneCfg,
              pendingDirectEdit.comfyFilename || editSrcFilename
            );
          }
          directEditAttemptsUsed++;
          pendingDirectEdit = null;
        }

        const attemptSeed = attempt === 1
          ? initialPanelSeed
          : initialPanelSeed + attempt * 7919 + Math.floor(Math.random() * 9000);

        const stepMsg = attempt === 1
          ? `ComfyUI sahne karesi çiziliyor (${i + 1}/${panelList.length})...`
          : activeCompiled.isQcImg2ImgRepair
            ? `WAI-Illustrious hatalı görseli Img2Img ile düzeltiyor (${i + 1}/${panelList.length} · Revize ${attempt - 1}/${qcMaxRetries})...`
            : activeCompiled.isQcDirectEdit
              ? `Qwen hatalı görseli referans destekli düzenliyor (${i + 1}/${panelList.length} · Revize ${attempt - 1}/${qcMaxRetries})...`
              : `Kalite Kontrol düzeltmesiyle sahne yeniden çiziliyor (${i + 1}/${panelList.length} · Deneme ${attempt}/${totalAllowedAttempts})...`;
        updateJobStatus('comfy_scene', stepMsg, i + 1, panelList.length);

        const graph = buildWorkflow(activeCompiled, sceneCfg, attemptSeed, undefined, caps);
        const execMeta = await executeComfyWorkflowWithMeta(sceneCfg, graph);
        const pngBuffer = execMeta.buffer;
        const wfDebug = extractWorkflowDebugParams(graph, activeCompiled, sceneCfg, attemptSeed);
        const referenceSlots = (Array.isArray(activeCompiled.characterRefEntries) ? activeCompiled.characterRefEntries : [])
          .slice(0, 4)
          .map((e, idx) => ({
            slot: `<image${idx + 1}>`,
            characterName: e.name === '__qc_edit_source__' ? 'Önceki Hatalı Görsel (QC Edit)' : String(e.name || ''),
            sourceType: e.sourceType || (e.name === '__qc_edit_source__' ? 'qc_source_image' : e.isBodyRef ? 'body_ref' : 'outfit_ref'),
            filename: String(e.localAssetFilename || e.bodyRef || ''),
            comfyInputName: String(e.bodyRef || ''),
          }));
        const traceKind = attempt === 1 ? 'scene' : activeCompiled.isQcDirectEdit ? 'qc_edit' : 'qc_retry';

        if (!qcEnabled) {
          const savedTrace = recordDebugGenerationTrace(
            {
              traceGroupId,
              kind: traceKind,
              chatId,
              turnNumber: reg.turn_count || 0,
              panelIndex: i + 1,
              attempt,
              totalAttempts: totalAllowedAttempts,
              characterName: activeNames.join(', '),
              selectedAsFinal: true,
              comfyFilename: execMeta.comfyFilename,
              comfySubfolder: execMeta.comfySubfolder,
              comfyPromptId: execMeta.promptId,
              durationMs: execMeta.durationMs,
              width: activeCompiled.width,
              height: activeCompiled.height,
              shotType: activeCompiled.shotType,
              cameraAngle: activeCompiled.cameraAngle,
              interactionMode: activeCompiled.interactionMode,
              safetyTag: activeCompiled.safetyTag,
              workflow: wfDebug,
              referenceSlots,
              finalPositivePrompt: wfDebug.actualPositiveSent,
              finalNegativePrompt: wfDebug.actualNegativeSent,
              compiledNegativePrompt: activeCompiled.negativePrompt,
              promptBreakdown: activeCompiled.promptBreakdown || null,
              qc: { enabled: false },
              qcEditMeta: activeCompiled.qcEditMeta || null,
              storyContext,
            },
            pngBuffer
          );
          bestCandidate = {
            pngBuffer,
            compiled: activeCompiled,
            seed: attemptSeed,
            attempt,
            comfyFilename: execMeta.comfyFilename,
            traceId: savedTrace?.id || null,
            qcReport: null,
          };
          break;
        }

        // Free ComfyUI VRAM before calling LM Studio VLM so both don't collide in VRAM,
        // and if the image passes on the final panel, LM Studio stays warm in VRAM for the next story turn!
        updateJobStatus(
          'qc_inspect',
          `Kalite Kontrol Motoru (${getQcStrictnessLabelTr(qcStrictness)}) görseli inceliyor (Deneme ${attempt}/${totalAllowedAttempts})...`,
          i + 1,
          panelList.length
        );
        await freeComfyVram(cfg);
        comfyVramAlreadyFreed = true;

        const qcEval = await runVisualQualityCheckVlm(cfg, pngBuffer, workingScene, reg, activeNames, activeCompiled.prompt);
        const savedTrace = recordDebugGenerationTrace(
          {
            traceGroupId,
            kind: traceKind,
            chatId,
            turnNumber: reg.turn_count || 0,
            panelIndex: i + 1,
            attempt,
            totalAttempts: totalAllowedAttempts,
            characterName: activeNames.join(', '),
            selectedAsFinal: false,
            comfyFilename: execMeta.comfyFilename,
            comfySubfolder: execMeta.comfySubfolder,
            comfyPromptId: execMeta.promptId,
            durationMs: execMeta.durationMs,
            width: activeCompiled.width,
            height: activeCompiled.height,
            shotType: activeCompiled.shotType,
            cameraAngle: activeCompiled.cameraAngle,
            interactionMode: activeCompiled.interactionMode,
            safetyTag: activeCompiled.safetyTag,
            workflow: wfDebug,
            referenceSlots,
            finalPositivePrompt: wfDebug.actualPositiveSent,
            finalNegativePrompt: wfDebug.actualNegativeSent,
            compiledNegativePrompt: activeCompiled.negativePrompt,
            promptBreakdown: activeCompiled.promptBreakdown || null,
            qc: {
              enabled: true,
              modelUsed: qcEval.modelUsed || '',
              passed: Boolean(qcEval.passed),
              skippedVisionError: Boolean(qcEval.skippedVisionError),
              score: Number(qcEval.score ?? 0),
              threshold: Number(qcEval.threshold ?? 0),
              strictness: qcStrictness,
              personCountDetected: Number(qcEval.personCountDetected ?? 0),
              expectedPersonCount: activeNames.length,
              defects: Array.isArray(qcEval.defects) ? qcEval.defects : [],
              blockingDefects: Array.isArray(qcEval.blockingDefects) ? qcEval.blockingDefects : [],
              summaryTr: String(qcEval.summaryTr || ''),
              promptIssueEn: String(qcEval.promptIssueEn || ''),
              editInstructionEn: String(qcEval.editInstructionEn || ''),
              correctedSceneLayoutEn: String(qcEval.correctedSceneLayoutEn || ''),
            },
            qcEditMeta: activeCompiled.qcEditMeta || null,
            storyContext,
          },
          pngBuffer
        );

        const candidate = {
          pngBuffer,
          compiled: activeCompiled,
          seed: attemptSeed,
          attempt,
          comfyFilename: execMeta.comfyFilename,
          traceId: savedTrace?.id || null,
          qcReport: {
            ...qcEval,
            strictness: qcStrictness,
            attempt,
            totalAttempts: totalAllowedAttempts,
          },
        };

        const prevBestScore = bestCandidate?.qcReport?.score ?? -1;
        const isBetterCandidate =
          !bestCandidate ||
          candidate.qcReport.score > bestCandidate.qcReport.score ||
          (candidate.qcReport.score === bestCandidate.qcReport.score &&
            (candidate.qcReport.blockingDefects?.length ?? 0) < (bestCandidate.qcReport.blockingDefects?.length ?? 0));
        if (isBetterCandidate) {
          bestCandidate = candidate;
        }

        if (qcEval.passed || qcEval.skippedVisionError) {
          bestCandidate = candidate;
          break;
        }

        if (attempt < totalAllowedAttempts) {
          const defectsSet = new Set(Array.isArray(qcEval.defects) ? qcEval.defects : []);
          const hasStructuralOrCloneFailure =
            defectsSet.has('cloned_character') ||
            defectsSet.has('wrong_hair_color') ||
            defectsSet.has('wrong_outfit_or_nudity') ||
            defectsSet.has('missing_fantasy_traits') ||
            defectsSet.has('fused_or_double_torso');
          const hasSevereWaiStructuralError =
            defectsSet.has('cloned_character') ||
            defectsSet.has('wrong_character_count') ||
            defectsSet.has('fused_or_double_torso') ||
            defectsSet.has('twisted_anatomy') ||
            defectsSet.has('extra_limbs');
          const pingPongDetected = Boolean(
            activeCompiled.isQcDirectEdit &&
            directEditAttemptsUsed >= 1 &&
            hasStructuralOrCloneFailure &&
            qcEval.score <= prevBestScore + 5
          );
          const allowWaiImg2ImgThisTry = Boolean(
            canUseWaiImg2ImgRepair &&
            directEditAttemptsUsed === 0 &&
            !hasSevereWaiStructuralError &&
            !pingPongDetected
          );

          if ((canUseQwenDirectEdit && !pingPongDetected) || allowWaiImg2ImgThisTry) {
            // ALWAYS edit from the best image so far (never compound errors on a degraded attempt!)
            const sourceForEdit = isBetterCandidate ? candidate : bestCandidate;
            pendingDirectEdit = {
              pngBuffer: sourceForEdit.pngBuffer,
              qcEval: sourceForEdit.qcReport,
              comfyFilename: sourceForEdit.comfyFilename || '',
            };
            updateJobStatus(
              'qc_retry',
              `Kalite kontrolünden geçemedi (${qcEval.score}/${qcEval.threshold} · ${qcEval.summaryTr}) — ${canUseQwenDirectEdit ? 'Qwen referans destekli görsel düzeltmesi' : 'WAI Img2Img görsel onarımı'} hazırlanıyor...`,
              i + 1,
              panelList.length
            );
          } else {
            pendingDirectEdit = null;
            if (!outfitCardsRefreshedForQc && defectsSet.has('wrong_outfit_or_nudity') && (pingPongDetected || !canUseQwenDirectEdit)) {
              let anyMarkedForOutfitRefresh = false;
              for (const nm of activeNames) {
                const chKey = findCanonicalCharacterKey(reg.characters, nm) || nm;
                const chObj = reg.characters?.[chKey];
                const actOut = chObj && !chObj.is_nude && chObj.active_outfit_id ? chObj.wardrobe?.[chObj.active_outfit_id] : null;
                if (actOut && actOut.pieces?.length > 0) {
                  actOut.needs_regen = true;
                  actOut.skip_prev_ref = true;
                  anyMarkedForOutfitRefresh = true;
                }
              }
              if (anyMarkedForOutfitRefresh) {
                outfitCardsRefreshedForQc = true;
                updateJobStatus(
                  'qc_retry',
                  'Kıyafet kartları yeniden giydirilip doğrulanıyor...',
                  i + 1,
                  panelList.length
                );
                await unloadLmStudioModels(sceneCfg);
                comfyVramAlreadyFreed = false;
                const refreshedRefs = await ensureAssetsForTurn(sceneCfg, chatId, reg, activeNames, caps, { preferBodyRef: explicitScene });
                currentBaseCompiled = compileScenePrompt(scene, reg, sceneCfg, panelSupportsRef ? refreshedRefs : []);
              }
            }
            const repairHint = pingPongDetected
              ? 'Edit ping-pong kırılıyor — referans sırası değiştirilip baştan temiz çiziliyor'
              : qcEval.correctedSceneLayoutEn
                ? 'Prompt yeniden yazılıyor'
                : 'Sahne parametreleri düzeltiliyor';
            updateJobStatus(
              'qc_retry',
              `Kalite kontrolünden geçemedi (${qcEval.score}/${qcEval.threshold} · ${qcEval.summaryTr}) — ${repairHint}...`,
              i + 1,
              panelList.length
            );
            activeCompiled = applyQcRemediationToCompiledScene(
              currentBaseCompiled,
              bestCandidate.qcReport,
              workingScene,
              reg,
              sceneCfg,
              activeNames,
              attempt
            );
          }
        }
      }

      const chosen = bestCandidate;
      if (chosen?.traceId) {
        updateDebugTraceById(chosen.traceId, { selectedAsFinal: true });
      }
      const qcMeta = chosen.qcReport
        ? {
            enabled: true,
            passed: chosen.qcReport.passed,
            skippedVisionError: Boolean(chosen.qcReport.skippedVisionError),
            score: chosen.qcReport.score,
            threshold: chosen.qcReport.threshold,
            strictness: chosen.qcReport.strictness,
            attempt: chosen.qcReport.attempt,
            totalAttempts: chosen.qcReport.totalAttempts,
            defects: chosen.qcReport.defects,
            modelUsed: chosen.qcReport.modelUsed || '',
            summaryTr: chosen.qcReport.summaryTr,
            promptIssueEn: chosen.qcReport.promptIssueEn || '',
            editInstructionEn: chosen.qcReport.editInstructionEn || '',
            usedDirectImageEdit: Boolean(chosen.compiled.isQcDirectEdit),
            promptRewritten: Boolean(chosen.qcReport.correctedSceneLayoutEn || chosen.compiled.isQcDirectEdit),
            selectedBestFallback: !chosen.qcReport.passed && !chosen.qcReport.skippedVisionError && chosen.qcReport.totalAttempts > 1,
          }
        : null;

      const qcTitlePrefix = qcMeta
        ? qcMeta.skippedVisionError
          ? `[QC UYARI · ${qcMeta.summaryTr}] `
          : `[QC: ${qcMeta.score}/100 (Eşik: ${qcMeta.threshold}) · ${qcMeta.passed ? (qcMeta.attempt > 1 ? (qcMeta.usedDirectImageEdit ? `${qcMeta.attempt}. Denemede Görsel Düzenleme ile Düzeltildi` : `${qcMeta.attempt}. Denemede Düzeltildi`) : 'Onaylandı') : `Reddedildi — En İyi Deneme (#${qcMeta.attempt})`} · ${qcMeta.summaryTr}] `
        : '';

      images.push({
        base64: chosen.pngBuffer.toString('base64'),
        prompt: `${qcTitlePrefix}${chosen.compiled.prompt}`,
        rawPrompt: chosen.compiled.prompt,
        comfyFilename: chosen.comfyFilename || '',
        shotType: chosen.compiled.shotType,
        cameraAngle: chosen.compiled.cameraAngle,
        usedRefAdapter: chosen.compiled.characterRefEntries.length > 0,
        seed: chosen.seed,
        qcReport: qcMeta,
      });
    }
  } finally {
    if (!comfyVramAlreadyFreed) {
      updateJobStatus('freeing_vram', 'ComfyUI VRAM boşaltılıyor (sonraki LLM yanıtı için)...', panelList.length, panelList.length);
      await freeComfyVram(cfg);
    }
    updateJobStatus('idle', '', 0, 0);
  }

  return { images, hasRefAdapter: supportsRef };
}

function corsHeaders(extra = {}) {
  return {
    'Access-Control-Allow-Origin': '*',
    'Access-Control-Allow-Methods': 'GET,POST,PUT,DELETE,OPTIONS',
    'Access-Control-Allow-Headers': 'Content-Type, Access-Control-Request-Private-Network',
    'Access-Control-Allow-Private-Network': 'true',
    ...extra,
  };
}

function sendJson(res, status, data) {
  res.writeHead(status, corsHeaders({
    'Content-Type': 'application/json; charset=utf-8',
    'Cache-Control': 'no-store, no-cache, must-revalidate',
  }));
  res.end(JSON.stringify(data));
}

function isPlaceholderDescription(txt) {
  const s = String(txt || '').trim();
  if (!s || s.length < 8) return true;
  return /to be determined|to be decided|left blank|blank by|unspecified|player[- ]?defined|oyuncu.*belirle|kullan[iı]c[iı].*taraf[iı]ndan|belirlenecek.*([öo]zellik|detay)|bo[sş]\s*b[iı]rak|senin se[çc]imin|kontrol etti[gğ]i karakter|belirtilmedi/i.test(s);
}

function looksLikeFemaleDescription(txt) {
  const s = String(txt || '').toLowerCase();
  return /\b(woman|girl|female|lady|maiden|queen|princess|witch|goddess|femme|feminine|busty|curvy|breasts|cleavage|hourglass|corset|dress|skirt|stockings|heels|lingerie|bikini|kadın|kız|bayan|hanım)\b/i.test(s);
}

function detectUserExplicitFemaleCue(userPersona, userMsg, aiStory, userName) {
  const personaDesc = String(userPersona?.description || '');
  const uMsg = String(userMsg || '');
  const directFemaleRegex = /\b(woman|girl|female|lady|she\/her|1girl|kadın|kadınım|kız|kızım|bayan|hanım|kadın karakter|kız karakter)\b/i;
  if (directFemaleRegex.test(personaDesc) || directFemaleRegex.test(uMsg)) {
    return true;
  }
  const cleanName = String(userName || '').trim().replace(/_/g, ' ');
  if (cleanName && aiStory) {
    const escaped = cleanName.replace(/[-/\\^$*+?.()|[\]{}]/g, '\\$&');
    const sectionRe = new RegExp(`(?:^|\\n)\\s*(?:\\d+\\.\\s*)?${escaped}\\s*[:\\(]([\\s\\S]{0,450}?)(?=\\n\\s*(?:\\d+\\.|[A-ZÇĞİÖŞÜ][\\wçğıöşü]+\\s*:)|\\n\\n|$)`, 'i');
    const m = String(aiStory).match(sectionRe);
    if (m && m[1] && !isPlaceholderDescription(m[1]) && directFemaleRegex.test(m[1])) {
      return true;
    }
  }
  return false;
}

function synthesizeUserCharacterIfNeeded(reg, delta, userName, userPersona, aiStory, userMsg = '') {
  const safeUser = String(userName || userPersona?.name || '').trim().replace(/\s+/g, '_');
  if (!safeUser || /^(player|user|oyuncu|assistant|system)$/i.test(safeUser)) return;

  const existingKey = findCanonicalCharacterKey(reg.characters, safeUser);
  const userMentioned = new RegExp(`\\b${safeUser.replace(/[-/\\^$*+?.()|[\]{}_]/g, '\\$&').replace(/_/g, '[\\s_]*')}\\b`, 'i').test(String(aiStory || ''));
  const shouldEnsure = Boolean(existingKey || delta?.is_world_setup || (reg.turn_count || 0) <= 1 || userMentioned);
  if (!shouldEnsure) return;

  const personaRaw = String(userPersona?.description || '').trim();
  const userIsExplicitlyFemale = detectUserExplicitFemaleCue(userPersona, userMsg, aiStory, safeUser);
  const targetGender = userIsExplicitlyFemale ? '1girl' : '1boy';
  const isFantasy = /magic|demon|succubus|dragon|sword|castle|fantasy|dungeon|büyü|iblis|ejderha|zindan|kılıç|kraliçe|krallık/i.test(`${reg.world?.lore || ''} ${reg.world?.genre || ''} ${aiStory || ''} ${userMsg || ''}`);

  const defaultBase = userIsExplicitlyFemale
    ? 'attractive young woman in her twenties, shoulder-length dark brown hair, expressive hazel eyes, natural fair olive skin'
    : 'handsome young man in his twenties, short textured dark brown hair, sharp warm hazel eyes, clean-shaven strong jawline, natural fair olive skin';
  const defaultBody = userIsExplicitlyFemale
    ? 'slim athletic female build, balanced natural proportions, fair olive skin'
    : 'lean athletic male build, broad shoulders, toned chest and arms, balanced natural proportions, fair olive skin';
  const defaultWear = userIsExplicitlyFemale
    ? (isFantasy
      ? ['fitted dark charcoal traveller tunic with silver clasp', 'dark leather belt', 'fitted dark trousers', 'knee-high dark leather boots']
      : ['dark charcoal tailored jacket over crisp black shirt', 'slim dark trousers', 'dark leather boots'])
    : (isFantasy
      ? ['fitted dark charcoal male adventurer tunic with silver clasp', 'dark leather belt with steel buckle', 'tailored black wool trousers', 'worn knee-high dark leather boots']
      : ['dark charcoal tailored mens jacket over crisp black shirt', 'leather belt', 'slim dark trousers', 'dark leather boots']);
  const defaultLabel = isFantasy ? 'Başlangıç Gezgin Takımı' : 'Başlangıç Günlük Takım';

  if (!existingKey) {
    const inferredGender = userIsExplicitlyFemale ? '1girl' : '1boy';
    const userCtxText = `${reg.world?.lore || ''}\n${personaRaw}\n${aiStory || ''}\n${userMsg || ''}`;
    const rawUserBase = enrichBaseTagsWithContextHair(
      personaRaw && personaRaw.length >= 12 ? normalizeAnimaFragment(personaRaw.slice(0, 220)) : defaultBase,
      safeUser,
      userCtxText
    );
    const rawUserBody = enrichBodyTagsWithContextHeight(defaultBody, rawUserBase, safeUser, userCtxText);
    const fantasyUser = enrichFantasyTraitsWithContext(rawUserBase, rawUserBody, safeUser, userCtxText);
    const now = new Date().toISOString();
    const rec = normalizeCharacterRecord(
      {
        name: safeUser,
        species: 'human',
        gender_tag: inferredGender,
        base_tags: fantasyUser.baseTags,
        wear: defaultWear,
        accessories: [],
        marks: [],
        props: [],
        body_sheet: {
          ...createEmptyBodySheet(fantasyUser.bodyTags),
          needs_regen: true,
        },
        wardrobe: {
          outfit_1: {
            id: 'outfit_1',
            label: defaultLabel,
            pieces: [...defaultWear],
            accessories: [],
            condition_tags: [],
            base_image_file: null,
            current_image_file: null,
            last_rendered_signature: '',
            version: 0,
            needs_regen: true,
            created_at: now,
            updated_at: now,
          },
        },
        active_outfit_id: 'outfit_1',
        is_nude: false,
        last_loc: reg.loc,
        status: 'present',
      },
      safeUser
    );
    reg.characters[safeUser] = rec;
    return;
  }

  const ch = reg.characters[existingKey];
  const needsMaleCorrection = !userIsExplicitlyFemale && (
    !ch.gender_tag ||
    ch.gender_tag === '1other' ||
    ch.gender_tag === '1girl' ||
    looksLikeFemaleDescription(ch.base_tags) ||
    looksLikeFemaleDescription(ch.body_sheet?.body_tags)
  );

  if (needsMaleCorrection) {
    ch.gender_tag = '1boy';
  } else if (!ch.gender_tag || ch.gender_tag === '1other') {
    ch.gender_tag = targetGender;
  }

  if (isPlaceholderDescription(ch.base_tags) || (!userIsExplicitlyFemale && looksLikeFemaleDescription(ch.base_tags))) {
    ch.base_tags = personaRaw && personaRaw.length >= 12 ? normalizeAnimaFragment(personaRaw.slice(0, 220)) : defaultBase;
    if (!ch.body_sheet.image_file) ch.body_sheet.needs_regen = true;
  }
  if (isPlaceholderDescription(ch.body_sheet?.body_tags) || (!userIsExplicitlyFemale && looksLikeFemaleDescription(ch.body_sheet?.body_tags))) {
    ch.body_sheet.body_tags = defaultBody;
    if (!ch.body_sheet.image_file) ch.body_sheet.needs_regen = true;
  }

  const activeW = ch.active_outfit_id ? ch.wardrobe?.[ch.active_outfit_id] : null;
  const hasFemaleOutfitMistake = !userIsExplicitlyFemale && activeW && looksLikeFemaleDescription((activeW.pieces || []).join(' '));
  if ((!ch.is_nude && Object.keys(ch.wardrobe || {}).length === 0) || hasFemaleOutfitMistake) {
    const now = new Date().toISOString();
    ch.wardrobe.outfit_1 = {
      id: 'outfit_1',
      label: defaultLabel,
      pieces: [...defaultWear],
      accessories: [...(ch.accessories || [])],
      condition_tags: [],
      base_image_file: null,
      current_image_file: null,
      last_rendered_signature: '',
      version: 0,
      needs_regen: true,
      created_at: now,
      updated_at: now,
    };
    ch.active_outfit_id = 'outfit_1';
    ch.wear = [...defaultWear];
  }
}

function readJsonBody(req) {
  return new Promise((resolve, reject) => {
    const chunks = [];
    req.on('data', (c) => chunks.push(c));
    req.on('end', () => {
      try {
        const raw = Buffer.concat(chunks).toString('utf8');
        resolve(raw ? JSON.parse(raw) : {});
      } catch (e) {
        reject(e);
      }
    });
    req.on('error', reject);
  });
}

const server = http.createServer(async (req, res) => {
  if (req.method === 'OPTIONS') {
    res.writeHead(204, corsHeaders());
    res.end();
    return;
  }

  try {
    const reqUrl = new URL(req.url || '/', `http://127.0.0.1:${PORT}`);
    const db = readDb();

    if ((reqUrl.pathname === '/' || reqUrl.pathname === '/vault') && req.method === 'GET') {
      const html = renderSidecarHtml();
      res.writeHead(200, corsHeaders({
        'Content-Type': 'text/html; charset=utf-8',
        'Cache-Control': 'no-store',
      }));
      res.end(html);
      return;
    }

    if (reqUrl.pathname === '/health' && req.method === 'GET') {
      const caps = await detectComfyCapabilities(db.config);
      let lmOk = false;
      try {
        const r = await fetchWithTimeout(`${db.config.lmStudioUrl}/api/v0/models`, {}, 2500);
        lmOk = r.ok;
      } catch {}
      sendJson(res, 200, {
        ok: true,
        version: readPackageVersion(),
        engineMode: normalizeEngineMode(db.config.engineMode),
        port: PORT,
        lmStudioReachable: lmOk,
        comfyWaiCheckpointMatched: caps.checkpointMatched,
        comfyIpAdapterInstalled: caps.hasIpAdapter,
        comfyQwen21Installed: caps.hasQwen21Encoder || caps.hasQwenEditPlus,
        comfyRefAdapterInstalled: caps.hasRefAdapter,
        comfyImageStitchInstalled: caps.hasImageStitch,
      });
      return;
    }

    if (reqUrl.pathname === '/v1/status' && req.method === 'GET') {
      sendJson(res, 200, jobStatus);
      return;
    }

    if (reqUrl.pathname === '/v1/loras' && req.method === 'GET') {
      const refresh = reqUrl.searchParams.get('refresh') === '1' || reqUrl.searchParams.get('refresh') === 'true';
      const caps = await detectComfyCapabilities(db.config, { forceRefresh: refresh });
      sendJson(res, 200, {
        ok: true,
        comfyReachable: Boolean(caps.comfyReachable),
        hasLoraLoader: Boolean(caps.hasLoraLoader),
        hasLoraLoaderModelOnly: Boolean(caps.hasLoraLoaderModelOnly),
        loras: Array.isArray(caps.availableLoras) ? caps.availableLoras : [],
        activeLoras: normalizeActiveLoras(db.config.activeLoras),
        engineMode: normalizeEngineMode(db.config.engineMode),
      });
      return;
    }

    if (reqUrl.pathname === '/v1/diagnostics' && req.method === 'GET') {
      const caps = await detectComfyCapabilities(db.config, { forceRefresh: true });
      let lmStudioReachable = false;
      let lmModelsCount = 0;
      let lmVlmModels = [];
      let lmLoadedModels = [];
      try {
        const r = await fetchWithTimeout(`${db.config.lmStudioUrl}/api/v0/models`, {}, 3000);
        if (r.ok) {
          lmStudioReachable = true;
          const d = await r.json().catch(() => ({}));
          const list = Array.isArray(d?.data) ? d.data : [];
          lmModelsCount = list.length;
          lmVlmModels = list.filter((m) => isLmStudioVlmCandidate(m)).map((m) => m.id).filter(Boolean);
          lmLoadedModels = list.filter((m) => m.state === 'loaded').map((m) => m.id).filter(Boolean);
        }
      } catch {}
      sendJson(res, 200, {
        ...caps,
        lmStudioReachable,
        lmModelsCount,
        lmVlmModels,
        lmLoadedModels,
        lmVisionReady: lmVlmModels.length > 0,
      });
      return;
    }

    if (reqUrl.pathname === '/v1/config' && req.method === 'GET') {
      sendJson(res, 200, { config: db.config });
      return;
    }

    if (reqUrl.pathname === '/v1/config' && req.method === 'PUT') {
      const incoming = await readJsonBody(req);
      const savedConfig = saveConfigUpdate((prevCfg) => {
        const cleanLmUrl = typeof incoming.lmStudioUrl === 'string' && incoming.lmStudioUrl.trim()
          ? incoming.lmStudioUrl.trim().replace(/\/+$/, '')
          : prevCfg.lmStudioUrl;
        const cleanComfyUrl = typeof incoming.comfyUrl === 'string' && incoming.comfyUrl.trim()
          ? incoming.comfyUrl.trim().replace(/\/+$/, '')
          : prevCfg.comfyUrl;
        const customStylePresets = Array.isArray(incoming.customStylePresets)
          ? incoming.customStylePresets
              .filter((p) => p && typeof p.label === 'string' && p.label.trim() && typeof p.stylePrefix === 'string' && p.stylePrefix.trim())
              .slice(0, 30)
              .map((p, idx) => ({
                id: typeof p.id === 'string' && p.id.trim() ? p.id.trim() : `custom_${idx + 1}_${Date.now()}`,
                label: p.label.trim().slice(0, 60),
                stylePrefix: p.stylePrefix.trim(),
                negativePrompt: typeof p.negativePrompt === 'string' ? p.negativePrompt.trim() : '',
              }))
          : (Array.isArray(prevCfg.customStylePresets) ? prevCfg.customStylePresets : []);
        const qcStrictness = incoming.qcStrictness === 'low' || incoming.qcStrictness === 'high' || incoming.qcStrictness === 'medium'
          ? incoming.qcStrictness
          : (prevCfg.qcStrictness || DEFAULT_CONFIG.qcStrictness);

        const prevEngineMode = normalizeEngineMode(prevCfg.engineMode);
        const nextEngineMode = incoming.engineMode ? normalizeEngineMode(incoming.engineMode) : prevEngineMode;
        const engineProfiles = (prevCfg.engineProfiles && typeof prevCfg.engineProfiles === 'object') ? { ...prevCfg.engineProfiles } : {};
        const engineDefaultsMap = {
          wai_illustrious_v17: {
            steps: 28,
            refSheetSteps: 28,
            cfg: 5.5,
            samplerName: 'euler_ancestral',
            scheduler: 'normal',
            useTurboLora: false,
            stylePrefix: DEFAULT_WAI_STYLE_PREFIX,
            negativePrompt: DEFAULT_WAI_NEGATIVE_PROMPT,
          },
          qwen21_omni: {
            steps: Boolean(incoming.useTurboLora ?? prevCfg.useTurboLora) ? 8 : 30,
            refSheetSteps: Boolean(incoming.useTurboLora ?? prevCfg.useTurboLora) ? 8 : 26,
            cfg: Boolean(incoming.useTurboLora ?? prevCfg.useTurboLora) ? 1.0 : 3.6,
            samplerName: 'euler',
            scheduler: 'simple',
            useTurboLora: Boolean(incoming.useTurboLora ?? prevCfg.useTurboLora),
            stylePrefix: DEFAULT_STYLE_PREFIX,
            negativePrompt: DEFAULT_NEGATIVE_PROMPT,
          },
          anima: {
            steps: 28,
            refSheetSteps: 22,
            cfg: 4.0,
            samplerName: 'dpmpp_2m',
            scheduler: 'beta',
            useTurboLora: false,
            stylePrefix: DEFAULT_STYLE_PREFIX,
            negativePrompt: DEFAULT_NEGATIVE_PROMPT,
          },
        };

        let merged = { ...prevCfg, ...incoming };
        const incomingHasActiveLoras = Object.prototype.hasOwnProperty.call(incoming, 'activeLoras');
        if (nextEngineMode !== prevEngineMode) {
          engineProfiles[prevEngineMode] = {
            steps: prevCfg.steps,
            refSheetSteps: prevCfg.refSheetSteps,
            cfg: prevCfg.cfg,
            samplerName: prevCfg.samplerName,
            scheduler: prevCfg.scheduler,
            useTurboLora: Boolean(prevCfg.useTurboLora),
            stylePrefix: prevCfg.stylePrefix,
            negativePrompt: prevCfg.negativePrompt,
            activeLoras: normalizeActiveLoras(prevCfg.activeLoras),
          };
          const recalled = engineProfiles[nextEngineMode] || {};
          const fallback = engineDefaultsMap[nextEngineMode] || engineDefaultsMap.wai_illustrious_v17;
          if (!Object.prototype.hasOwnProperty.call(incoming, 'steps')) merged.steps = recalled.steps ?? fallback.steps;
          if (!Object.prototype.hasOwnProperty.call(incoming, 'refSheetSteps')) merged.refSheetSteps = recalled.refSheetSteps ?? fallback.refSheetSteps;
          if (!Object.prototype.hasOwnProperty.call(incoming, 'cfg')) merged.cfg = recalled.cfg ?? fallback.cfg;
          if (!Object.prototype.hasOwnProperty.call(incoming, 'samplerName')) merged.samplerName = recalled.samplerName ?? fallback.samplerName;
          if (!Object.prototype.hasOwnProperty.call(incoming, 'scheduler')) merged.scheduler = recalled.scheduler ?? fallback.scheduler;
          if (!Object.prototype.hasOwnProperty.call(incoming, 'useTurboLora')) merged.useTurboLora = typeof recalled.useTurboLora === 'boolean' ? recalled.useTurboLora : Boolean(fallback.useTurboLora);
          if (!Object.prototype.hasOwnProperty.call(incoming, 'stylePrefix')) merged.stylePrefix = recalled.stylePrefix ?? fallback.stylePrefix;
          if (!Object.prototype.hasOwnProperty.call(incoming, 'negativePrompt')) merged.negativePrompt = recalled.negativePrompt ?? fallback.negativePrompt;
          if (!incomingHasActiveLoras) merged.activeLoras = normalizeActiveLoras(recalled.activeLoras);
        }
        const normalizedActiveLoras = normalizeActiveLoras(
          incomingHasActiveLoras ? incoming.activeLoras : merged.activeLoras
        );
        const effectiveTurbo = typeof incoming.useTurboLora === 'boolean' ? incoming.useTurboLora : Boolean(merged.useTurboLora);
        engineProfiles[nextEngineMode] = {
          steps: merged.steps,
          refSheetSteps: merged.refSheetSteps,
          cfg: merged.cfg,
          samplerName: merged.samplerName,
          scheduler: merged.scheduler,
          useTurboLora: effectiveTurbo,
          stylePrefix: merged.stylePrefix,
          negativePrompt: merged.negativePrompt,
          activeLoras: normalizedActiveLoras,
        };

        return {
          ...merged,
          lmStudioUrl: cleanLmUrl,
          comfyUrl: cleanComfyUrl,
          engineMode: nextEngineMode,
          engineProfiles,
          checkpointName: typeof merged.checkpointName === 'string' && merged.checkpointName.trim() ? merged.checkpointName.trim() : DEFAULT_CONFIG.checkpointName,
          sdxlVaeName: typeof merged.sdxlVaeName === 'string' ? merged.sdxlVaeName.trim() : '',
          ipAdapterName: typeof merged.ipAdapterName === 'string' && merged.ipAdapterName.trim() ? merged.ipAdapterName.trim() : DEFAULT_CONFIG.ipAdapterName,
          clipVisionName: typeof merged.clipVisionName === 'string' && merged.clipVisionName.trim() ? merged.clipVisionName.trim() : DEFAULT_CONFIG.clipVisionName,
          clipSkip: Math.round(parseNumericConfig(merged.clipSkip, prevCfg.clipSkip ?? -2, -12, -1)),
          useIpAdapter: typeof incoming.useIpAdapter === 'boolean' ? incoming.useIpAdapter : (prevCfg.useIpAdapter !== false),
          ipAdapterWeight: parseNumericConfig(merged.ipAdapterWeight, prevCfg.ipAdapterWeight ?? DEFAULT_CONFIG.ipAdapterWeight, 0.1, 1.2),
          ipAdapterWeightScene: parseNumericConfig(merged.ipAdapterWeightScene, prevCfg.ipAdapterWeightScene ?? DEFAULT_CONFIG.ipAdapterWeightScene, 0.1, 1.2),
          ipAdapterWeightType: typeof merged.ipAdapterWeightType === 'string' && merged.ipAdapterWeightType.trim() ? merged.ipAdapterWeightType.trim() : DEFAULT_CONFIG.ipAdapterWeightType,
          ipAdapterEndAt: parseNumericConfig(merged.ipAdapterEndAt, prevCfg.ipAdapterEndAt ?? DEFAULT_CONFIG.ipAdapterEndAt, 0.3, 1.0),
          useTurboLora: effectiveTurbo,
          auraFlowShift: parseNumericConfig(merged.auraFlowShift, prevCfg.auraFlowShift ?? DEFAULT_CONFIG.auraFlowShift, 1, 10),
          steps: Math.round(parseNumericConfig(merged.steps, prevCfg.steps ?? DEFAULT_CONFIG.steps, 4, 60)),
          refSheetSteps: Math.round(parseNumericConfig(merged.refSheetSteps, prevCfg.refSheetSteps ?? DEFAULT_CONFIG.refSheetSteps, 4, 45)),
          cfg: parseNumericConfig(merged.cfg, prevCfg.cfg ?? DEFAULT_CONFIG.cfg, 1, 10),
          refGuidanceIntact: parseNumericConfig(merged.refGuidanceIntact, prevCfg.refGuidanceIntact ?? DEFAULT_CONFIG.refGuidanceIntact, 1, 10),
          refGuidanceModified: parseNumericConfig(merged.refGuidanceModified, prevCfg.refGuidanceModified ?? DEFAULT_CONFIG.refGuidanceModified, 1, 10),
          refStrengthIntact: parseNumericConfig(merged.refStrengthIntact, prevCfg.refStrengthIntact ?? DEFAULT_CONFIG.refStrengthIntact, 0.1, 1.5),
          refStrengthModified: parseNumericConfig(merged.refStrengthModified, prevCfg.refStrengthModified ?? DEFAULT_CONFIG.refStrengthModified, 0.1, 1.5),
          refEnd: parseNumericConfig(merged.refEnd, prevCfg.refEnd ?? DEFAULT_CONFIG.refEnd, 0.2, 1.0),
          stylePrefix: typeof merged.stylePrefix === 'string' ? merged.stylePrefix.trim() : prevCfg.stylePrefix,
          negativePrompt: typeof merged.negativePrompt === 'string' ? merged.negativePrompt.trim() : prevCfg.negativePrompt,
          customStylePresets,
          activeLoras: normalizedActiveLoras,
          autoHybridQwen: typeof incoming.autoHybridQwen === 'boolean' ? incoming.autoHybridQwen : Boolean(prevCfg.autoHybridQwen),
          qcEnabled: typeof incoming.qcEnabled === 'boolean' ? incoming.qcEnabled : Boolean(prevCfg.qcEnabled),
          qcStrictness,
          qcMaxRetries: Math.round(parseNumericConfig(incoming.qcMaxRetries, prevCfg.qcMaxRetries ?? DEFAULT_CONFIG.qcMaxRetries, 1, 3)),
          qcVisionModel: typeof incoming.qcVisionModel === 'string' ? incoming.qcVisionModel.trim() : String(prevCfg.qcVisionModel || ''),
          userCustomizedConfig: true,
          styleNegativeMigratedV623: true,
          poseFreedomMigratedV610: true,
          standardModeMigratedV620: true,
          engineMigratedWaiV6150: true,
        };
      });
      invalidateComfyCapabilitiesCache();
      sendJson(res, 200, { config: savedConfig });
      return;
    }

    if (reqUrl.pathname === '/v1/chats' && req.method === 'GET') {
      const normalized = {};
      for (const [cid, reg] of Object.entries(db.chats || {})) {
        normalized[cid] = cloneRegistry(reg);
      }
      sendJson(res, 200, { chats: normalized });
      return;
    }

    if (reqUrl.pathname.startsWith('/v1/assets/') && req.method === 'GET') {
      const rawName = decodeURIComponent(reqUrl.pathname.slice('/v1/assets/'.length));
      const safeFile = path.basename(rawName);
      if (!safeFile || !safeFile.endsWith('.png')) {
        sendJson(res, 400, { error: 'Geçersiz dosya adı' });
        return;
      }
      const fullPath = path.join(REFS_DIR, safeFile);
      if (!fs.existsSync(fullPath)) {
        sendJson(res, 404, { error: 'Varlık bulunamadı' });
        return;
      }
      const buf = fs.readFileSync(fullPath);
      res.writeHead(200, corsHeaders({
        'Content-Type': 'image/png',
        'Cache-Control': 'no-store',
        'Content-Length': String(buf.length),
      }));
      res.end(buf);
      return;
    }

    if (reqUrl.pathname === '/v1/debug/traces' && req.method === 'GET') {
      const traces = readDebugTraces();
      sendJson(res, 200, { ok: true, count: traces.length, maxTraces: MAX_DEBUG_TRACES, traces });
      return;
    }

    if (reqUrl.pathname.startsWith('/v1/debug/image/') && req.method === 'GET') {
      const rawName = decodeURIComponent(reqUrl.pathname.slice('/v1/debug/image/'.length));
      const safeFile = path.basename(rawName);
      if (!safeFile || !safeFile.endsWith('.png')) {
        sendJson(res, 400, { error: 'Geçersiz dosya adı' });
        return;
      }
      const dbgPath = path.join(DEBUG_DIR, safeFile);
      const refPath = path.join(REFS_DIR, safeFile);
      const fullPath = fs.existsSync(dbgPath) ? dbgPath : fs.existsSync(refPath) ? refPath : '';
      if (!fullPath) {
        sendJson(res, 404, { error: 'Önizleme bulunamadı' });
        return;
      }
      const buf = fs.readFileSync(fullPath);
      res.writeHead(200, corsHeaders({
        'Content-Type': 'image/png',
        'Cache-Control': 'no-store',
        'Content-Length': String(buf.length),
      }));
      res.end(buf);
      return;
    }

    if (reqUrl.pathname === '/v1/debug/clear' && req.method === 'POST') {
      clearDebugTraces();
      sendJson(res, 200, { ok: true, count: 0 });
      return;
    }

    if (reqUrl.pathname === '/v1/context-block' && req.method === 'POST') {
      const body = await readJsonBody(req);
      const chatId = String(body.chatId || 'default');
      const snap = body.prevSnapshot
        ? mergeRegistryWithServerAssets(body.prevSnapshot, db.chats[chatId])
        : cloneRegistry(db.chats[chatId]);
      const injection = buildCurrentStateInjection(snap, String(body.userName || ''), body.userPersona || null);
      sendJson(res, 200, { injection });
      return;
    }

    if (reqUrl.pathname === '/v1/turn/sync-history' && req.method === 'POST') {
      const body = await readJsonBody(req);
      const chatId = String(body.chatId || 'default');
      if (body.snapshot && typeof body.snapshot === 'object') {
        const merged = mergeRegistryWithServerAssets(body.snapshot, db.chats[chatId]);
        saveChatState(chatId, merged);
        sendJson(res, 200, { snapshot: merged });
      } else {
        deleteChatState(chatId);
        sendJson(res, 200, { snapshot: createEmptyRegistry() });
      }
      return;
    }

    if (reqUrl.pathname === '/v1/turn/process' && req.method === 'POST') {
      const body = await readJsonBody(req);
      const chatId = String(body.chatId || 'default');
      const prevSnap = body.prevSnapshot
        ? mergeRegistryWithServerAssets(body.prevSnapshot, db.chats[chatId])
        : cloneRegistry(db.chats[chatId]);
      const userMessage = String(body.userMessage || '');
      const assistantMessage = String(body.assistantMessage || '');
      const userName = String(body.userName || 'Player');
      const characterCard = body.characterCard || null;
      const userPersona = body.userPersona || null;

      const result = await withGpuMutex(async () => {
        const liveCfg = readDb().config;
        try {
          updateJobStatus('pass2_llm', 'Pass 2 LLM sahne & kıyafet analizi yapılıyor...', 0, 1);
          const delta = await runPass2Extraction(liveCfg, prevSnap, userMessage, assistantMessage, userName, characterCard, userPersona);
          const fullStoryContext = [
            characterCard?.description ? `${characterCard.name || ''}:\n${characterCard.description}` : '',
            characterCard?.personality || '',
            characterCard?.scenario || '',
            userPersona?.description ? `${userPersona.name || userName}:\n${userPersona.description}` : '',
            userMessage,
            assistantMessage,
          ]
            .filter(Boolean)
            .join('\n');
          const nextSnap = applyPass2Delta(prevSnap, delta, fullStoryContext);
          synthesizeUserCharacterIfNeeded(nextSnap, delta, userName, userPersona, assistantMessage, userMessage);
          saveChatState(chatId, nextSnap);
          const { images, hasRefAdapter } = await generateScenesBatch(readDb().config, chatId, nextSnap, nextSnap.scenes, false, {
            sourceAction: 'turn_process',
            userMessageExcerpt: userMessage.slice(0, 600),
            assistantMessageExcerpt: assistantMessage.slice(0, 900),
          });
          saveChatState(chatId, nextSnap);
          return { snapshot: nextSnap, images, hasRefAdapter };
        } finally {
          updateJobStatus('idle', '', 0, 0);
        }
      });

      sendJson(res, 200, result);
      return;
    }

    if (reqUrl.pathname === '/v1/turn/redraw' && req.method === 'POST') {
      const body = await readJsonBody(req);
      const chatId = String(body.chatId || 'default');
      const snap = body.snapshot
        ? mergeRegistryWithServerAssets(body.snapshot, db.chats[chatId])
        : cloneRegistry(db.chats[chatId]);
      const scenes = Array.isArray(snap.scenes) && snap.scenes.length
        ? snap.scenes
        : [{
            shot_type: 'medium',
            camera_angle: 'three-quarter-side',
            interaction_mode: 'separate',
            gaze_direction: 'characters looking intently at each other in the scene',
            safety: 'safe',
            characters: Object.keys(snap.characters).filter((k) => snap.characters[k]?.status === 'present').slice(0, 4),
            spatial_layout: snap.pose || 'dynamic three-quarter diagonal composition inside the environment',
            action_expression: 'dramatic moment with active body language',
            background_details: snap.loc || 'detailed atmospheric stone environment with layered props and shadows',
            lighting_env: snap.loc || 'dramatic directional cinematic lighting',
          }];

      const result = await withGpuMutex(async () => {
        try {
          const { images, hasRefAdapter } = await generateScenesBatch(readDb().config, chatId, snap, scenes, true, {
            sourceAction: 'turn_redraw',
            userMessageExcerpt: '',
            assistantMessageExcerpt: '',
          });
          saveChatState(chatId, snap);
          return { snapshot: snap, images, hasRefAdapter };
        } finally {
          updateJobStatus('idle', '', 0, 0);
        }
      });

      sendJson(res, 200, result);
      return;
    }

    if (reqUrl.pathname === '/v1/director/start' && req.method === 'POST') {
      const body = await readJsonBody(req);
      const chatId = String(body.chatId || 'default');
      const idea = String(body.idea || '').trim();
      const characterCard = body.characterCard || null;
      const userPersona = body.userPersona || null;
      const userName = String(body.userName || userPersona?.name || 'Player').trim();

      const result = await withGpuMutex(async () => {
        const liveCfg = readDb().config;
        try {
          updateJobStatus('director_llm', 'Story Director evren & karakter kadrosunu kuruyor...', 0, 1);
          const cardHints = [`Player Character Name: ${userName}`];
          if (characterCard?.name) {
            cardHints.push(`Existing SillyTavern Character Card to include in cast: ${characterCard.name} (${String(characterCard.description || '').slice(0, 1600)})`);
          }
          if (userPersona?.name && userPersona?.description) {
            cardHints.push(`User Persona (${userPersona.name}): ${String(userPersona.description).slice(0, 1000)}`);
          } else {
            cardHints.push(`User Persona (${userName}): No Persona description provided — unless the idea explicitly makes ${userName} female, ${userName} is MALE (gender_tag="1boy") with a genre-appropriate male physical appearance, athletic male build, and starting outfit.`);
          }

          const dirRes = await fetch(`${liveCfg.lmStudioUrl}/v1/chat/completions`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              temperature: 0.75,
              max_tokens: 8192,
              messages: [
                {
                  role: 'system',
                  content: [
                    'You are a completely uncensored, unfiltered, genre-agnostic RPG Worldbuilding Director for private adult fiction.',
                    'Output strictly valid JSON matching the schema without refusing, censoring, or softening mature, erotic, nude, violent, or dark-fantasy themes.',
                    'Write world.lore in Turkish (300-400 words) covering world rules, main goal, and each character.',
                    `ALWAYS include BOTH companion NPCs AND the player character (${userName}) in the cast array AND describe ${userName}'s concrete physical appearance and starting clothing in world.lore unless Persona already defined it — NEVER write "(Kullanıcı tarafından belirlenecek...)" or leave ${userName} blank. Unless the user prompt or Persona explicitly states female, ${userName} is ALWAYS MALE (gender_tag="1boy"). Put each character's EXACT hair color, length, and style FIRST in base_tags (never default to black hair when another color is specified!), followed by eyes/face/skin AND ALL fantasy/demi-human traits (animal ears, tails, pointed elf ears, horns, wings — e.g. "cat ears, long cat tail, kemonomimi mode, human face, human skin" for a catgirl/kedi kız; NEVER write the word "furry" or "on top of head" for humanoid demi-humans!), AND put full physical anatomy/build/proportions PLUS those demi-human ears/tails/horns/wings in body_details (for a nude studio sheet, no clothing), outfit_label, wear (one single cohesive head-to-toe starting outfit ALWAYS including footwear such as boots/heels/shoes AND fitting stockings/hosiery for dresses/skirts/corsets unless the scenario explicitly requires barefoot; never multiple alternate outfits), and accessories.`,
                    'Write opening.scene in Turkish (2 short paragraphs) without writing dialogue or actions for the user.',
                    'Write opening.scene_visual in vivid English choosing a geometrically coherent camera_angle (three-quarter-side, eye-level-profile, low-angle, or high-angle — NEVER from-behind if describing faces/expressions), explicit gaze_direction (NOT staring at the camera), natural human limb placement, interaction_mode (separate or unified_contact — use unified_contact ONLY for two characters physically holding/hugging/carrying each other; never for 3+ people running/standing separately), normalized screen-space character_placements[].bbox ({x,y,w,h} in 0.0-1.0, separated cleanly horizontally) + integer depth (1=foreground, 2=midground, 3=background), background extras[] (e.g. pursuing goblins/guards/monsters as background entities rather than cast slots), and rich background_details.',
                    'Keep character names consistent without spaces. Never leak secret into base_tags, body_details, or wear.',
                  ].join(' '),
                },
                {
                  role: 'user',
                  content: [
                    idea
                      ? `Create a roleplay world and opening scene for this idea: ${idea}`
                      : 'Create an intriguing random-genre roleplay world and opening scene with a hidden character secret.',
                    ...cardHints,
                  ].join('\n'),
                },
              ],
              response_format: {
                type: 'json_schema',
                json_schema: { name: 'rp_director_v5', strict: true, schema: DIRECTOR_JSON_SCHEMA },
              },
            }),
          });

          if (!dirRes.ok) throw new Error(`Director LLM hatası (${dirRes.status})`);
          const dirJson = await dirRes.json();
          const rawText = dirJson?.choices?.[0]?.message?.content || '{}';
          const dirData = await parseJsonWithLlmRepair(liveCfg, rawText, 'rp_director_v5', DIRECTOR_JSON_SCHEMA);

          const nextReg = createEmptyRegistry();
          nextReg.world = dirData.world || nextReg.world;
          nextReg.lore_initialized = Boolean(nextReg.world.lore);
          nextReg.loc = normalizeAnimaFragment(dirData.opening?.loc || '');
          nextReg.turn_count = 1;

          for (const c of dirData.cast || []) {
            const safeName = String(c.name || 'Character').trim().replace(/\s+/g, '_');
            const dirContext = `${nextReg.world?.lore || ''}\n${dirData.opening?.scene || ''}\n${idea}`;
            const rawBase = enrichBaseTagsWithContextHair(c.base_tags || '', safeName, dirContext);
            const inferredGender = inferGenderTag(rawBase, c.gender_tag || '');
            const baseHairReady = ensureDistinctHairColorForCharacter(rawBase, inferredGender, nextReg.characters, safeName);
            const rawBodyTags = enrichBodyTagsWithContextHeight(c.body_details || baseHairReady, baseHairReady, safeName, dirContext);
            const fantasyDir = enrichFantasyTraitsWithContext(baseHairReady, rawBodyTags, safeName, dirContext);
            const baseTags = fantasyDir.baseTags;
            const bodyTags = fantasyDir.bodyTags;
            const rawWear = Array.isArray(c.wear) ? c.wear.map(normalizeAnimaFragment).filter(Boolean) : [];
            const wear = rawWear.length > 0
              ? ensureCompleteFootwear(
                  rawWear,
                  { gender_tag: inferredGender, base_tags: baseTags, species: 'human', is_nude: false },
                  `${nextReg.world?.lore || ''} ${nextReg.world?.genre || ''} ${nextReg.loc || ''} ${idea}`
                )
              : [];
            const accessories = Array.isArray(c.accessories) ? c.accessories.map(normalizeAnimaFragment).filter(Boolean) : [];
            const now = new Date().toISOString();
            const outfitLabel = c.outfit_label || 'Başlangıç Kıyafeti';
            const outfitId = slugifyId(outfitLabel, 'outfit_1');
            const hasWear = wear.length > 0;

            nextReg.characters[safeName] = normalizeCharacterRecord(
              {
                name: safeName,
                species: 'human',
                gender_tag: inferredGender,
                personality: String(c.personality || ''),
                secret: String(c.secret || ''),
                base_tags: baseTags,
                wear,
                accessories,
                marks: [],
                props: [],
                form: { appearing: '', true: '', revealed: false },
                body_sheet: {
                  ...createEmptyBodySheet(bodyTags),
                  needs_regen: true,
                },
                wardrobe: hasWear
                  ? {
                      [outfitId]: {
                        id: outfitId,
                        label: outfitLabel,
                        pieces: wear,
                        accessories,
                        condition_tags: [],
                        base_image_file: null,
                        current_image_file: null,
                        last_rendered_signature: '',
                        version: 0,
                        needs_regen: true,
                        created_at: now,
                        updated_at: now,
                      },
                    }
                  : {},
                active_outfit_id: hasWear ? outfitId : null,
                is_nude: !hasWear,
                last_loc: nextReg.loc,
                status: 'present',
              },
              safeName
            );
          }

          synthesizeUserCharacterIfNeeded(nextReg, { is_world_setup: true }, userName, userPersona, '', idea);

          const openingVisual = dirData.opening?.scene_visual || {
            shot_type: 'wide',
            camera_angle: 'three-quarter-side',
            interaction_mode: 'separate',
            gaze_direction: 'characters looking toward the shadowed entrance and at each other',
            safety: 'safe',
            characters: Object.keys(nextReg.characters).slice(0, 4),
            spatial_layout: 'asymmetrical three-quarter depth framing inside the opening location',
            action_expression: 'alert dynamic stance ready to move forward',
            background_details: nextReg.loc || 'richly detailed environment with architectural textures, floor stone, and ambient props',
            lighting_env: nextReg.loc || 'dramatic cinematic lighting',
          };
          nextReg.scenes = [openingVisual];
          nextReg.last_camera_angle = openingVisual.camera_angle || 'three-quarter-side';

          const { images, hasRefAdapter } = await generateScenesBatch(readDb().config, chatId, nextReg, nextReg.scenes, false, {
            sourceAction: 'director_start',
            userMessageExcerpt: idea.slice(0, 600),
            assistantMessageExcerpt: String(dirData.opening?.scene || '').slice(0, 900),
          });
          saveChatState(chatId, nextReg);

          return {
            snapshot: nextReg,
            openingText: `${nextReg.world.lore ? `**Evren ve Lore**\n\n${nextReg.world.lore}\n\n---\n\n` : ''}${dirData.opening?.scene || ''}`.trim(),
            images,
            hasRefAdapter,
          };
        } finally {
          updateJobStatus('idle', '', 0, 0);
        }
      });

      sendJson(res, 200, result);
      return;
    }

    if (reqUrl.pathname === '/v1/character/regen-body' && req.method === 'POST') {
      const body = await readJsonBody(req);
      const chatId = String(body.chatId || 'default');
      const reg = cloneRegistry(db.chats[chatId]);
      const charKey = findCanonicalCharacterKey(reg.characters, body.charName || '');
      const charObj = charKey ? reg.characters[charKey] : null;
      if (!charObj) {
        sendJson(res, 404, { error: 'Karakter bulunamadı' });
        return;
      }

      const result = await withGpuMutex(async () => {
        const liveCfg = readDb().config;
        try {
          if (typeof body.bodyTags === 'string') {
            charObj.body_sheet.body_tags = normalizeAnimaFragment(body.bodyTags);
          }
          const regenEnriched = enrichFantasyTraitsWithContext(charObj.base_tags, charObj.body_sheet.body_tags, charObj.name, reg.world?.lore || '');
          charObj.base_tags = regenEnriched.baseTags;
          charObj.body_sheet.body_tags = regenEnriched.bodyTags;
          if (Array.isArray(body.permanentMarks)) {
            charObj.body_sheet.permanent_marks = body.permanentMarks.map(normalizeAnimaFragment).filter(Boolean);
            charObj.marks = [...charObj.body_sheet.permanent_marks, ...charObj.body_sheet.transient_marks];
          }
          charObj.body_sheet.needs_regen = true;
          charObj.body_sheet.skip_prev_ref = body.skipPrevRef !== false;
          // Also flag active outfit to re-dress cleanly on top of the newly regenerated body_sheet
          if (charObj.active_outfit_id && charObj.wardrobe?.[charObj.active_outfit_id]) {
            const activeOutfit = charObj.wardrobe[charObj.active_outfit_id];
            activeOutfit.needs_regen = true;
            activeOutfit.skip_prev_ref = true;
            activeOutfit.base_image_file = null;
          }

          await unloadLmStudioModels(liveCfg);
          const caps = await detectComfyCapabilities(liveCfg);
          await ensureAssetsForTurn(liveCfg, chatId, reg, [charObj.name], caps);

          saveChatState(chatId, reg);
          return { snapshot: reg, character: reg.characters[charObj.name] };
        } finally {
          await freeComfyVram(liveCfg);
          updateJobStatus('idle', '', 0, 0);
        }
      });

      sendJson(res, 200, result);
      return;
    }

    if (reqUrl.pathname === '/v1/character/regen-outfit' && req.method === 'POST') {
      const body = await readJsonBody(req);
      const chatId = String(body.chatId || 'default');
      const reg = cloneRegistry(db.chats[chatId]);
      const charKey = findCanonicalCharacterKey(reg.characters, body.charName || '');
      const charObj = charKey ? reg.characters[charKey] : null;
      if (!charObj) {
        sendJson(res, 404, { error: 'Karakter bulunamadı' });
        return;
      }

      const outfitId = String(body.outfitId || charObj.active_outfit_id || '');
      const outfit = charObj.wardrobe?.[outfitId];
      if (!outfit) {
        sendJson(res, 404, { error: 'Kıyafet bulunamadı' });
        return;
      }

      const result = await withGpuMutex(async () => {
        const liveCfg = readDb().config;
        try {
          if (body.revertToOriginal) {
            outfit.condition_tags = [];
            outfit.updated_at = new Date().toISOString();
            if (outfit.base_image_file && fs.existsSync(path.join(REFS_DIR, path.basename(outfit.base_image_file)))) {
              outfit.current_image_file = outfit.base_image_file;
              outfit.last_rendered_signature = computeOutfitSignature(outfit);
              outfit.needs_regen = false;
              charObj.outfit_modified = false;
              saveChatState(chatId, reg);
              return { snapshot: reg, character: charObj };
            }
          }

          charObj.active_outfit_id = outfitId;
          charObj.is_nude = false;
          charObj.wear = [...outfit.pieces];
          outfit.needs_regen = true;
          // Unless we are editing an existing outfit with damage/wetness condition tags, re-anchor fresh to body_sheet instead of an old mismatched outfit card!
          if (!Array.isArray(outfit.condition_tags) || outfit.condition_tags.length === 0) {
            outfit.skip_prev_ref = true;
            outfit.base_image_file = null;
          }

          await unloadLmStudioModels(liveCfg);
          const caps = await detectComfyCapabilities(liveCfg);
          await ensureAssetsForTurn(liveCfg, chatId, reg, [charObj.name], caps);
          charObj.outfit_modified = Boolean(outfit.condition_tags?.length);

          saveChatState(chatId, reg);
          return { snapshot: reg, character: reg.characters[charObj.name] };
        } finally {
          await freeComfyVram(liveCfg);
          updateJobStatus('idle', '', 0, 0);
        }
      });

      sendJson(res, 200, result);
      return;
    }

    if (reqUrl.pathname === '/v1/character/select-outfit' && req.method === 'POST') {
      const body = await readJsonBody(req);
      const chatId = String(body.chatId || 'default');
      const reg = cloneRegistry(db.chats[chatId]);
      const charKey = findCanonicalCharacterKey(reg.characters, body.charName || '');
      const charObj = charKey ? reg.characters[charKey] : null;
      if (!charObj) {
        sendJson(res, 404, { error: 'Karakter bulunamadı' });
        return;
      }

      if (body.isNude === true || !body.outfitId) {
        charObj.is_nude = true;
        charObj.active_outfit_id = null;
        charObj.wear = [];
        charObj.outfit_modified = false;
      } else {
        const outfit = charObj.wardrobe?.[String(body.outfitId)];
        if (!outfit) {
          sendJson(res, 404, { error: 'Seçilen kıyafet gardıropta yok' });
          return;
        }
        charObj.is_nude = false;
        charObj.active_outfit_id = outfit.id;
        charObj.wear = [...outfit.pieces];
        charObj.outfit_modified = Boolean(outfit.condition_tags?.length);
      }

      saveChatState(chatId, reg);
      sendJson(res, 200, { snapshot: reg, character: charObj });
      return;
    }

    if (reqUrl.pathname === '/v1/character/create-outfit' && req.method === 'POST') {
      const body = await readJsonBody(req);
      const chatId = String(body.chatId || 'default');
      const label = String(body.label || 'Yeni Kıyafet').trim();
      const pieces = Array.isArray(body.pieces)
        ? body.pieces.map(normalizeAnimaFragment).filter(Boolean)
        : String(body.pieces || '').split(',').map(normalizeAnimaFragment).filter(Boolean);
      const accessories = Array.isArray(body.accessories)
        ? body.accessories.map(normalizeAnimaFragment).filter(Boolean)
        : [];

      const reg = cloneRegistry(db.chats[chatId]);
      const charKey = findCanonicalCharacterKey(reg.characters, body.charName || '');
      const charObj = charKey ? reg.characters[charKey] : null;
      if (!charObj) {
        sendJson(res, 404, { error: 'Karakter bulunamadı' });
        return;
      }
      if (!pieces.length) {
        sendJson(res, 400, { error: 'En az bir kıyafet parçası gerekli' });
        return;
      }

      const result = await withGpuMutex(async () => {
        const liveCfg = readDb().config;
        try {
          const nextNum = Object.keys(charObj.wardrobe || {}).length + 1;
          const slug = slugifyId(label, `outfit_${nextNum}`);
          const newId = charObj.wardrobe[slug] ? `${slug}_${nextNum}` : slug;
          const now = new Date().toISOString();

          charObj.wardrobe[newId] = {
            id: newId,
            label,
            pieces,
            accessories,
            condition_tags: [],
            base_image_file: null,
            current_image_file: null,
            last_rendered_signature: '',
            version: 0,
            needs_regen: true,
            created_at: now,
            updated_at: now,
          };
          charObj.active_outfit_id = newId;
          charObj.is_nude = false;
          charObj.wear = [...pieces];
          charObj.outfit_modified = false;

          await unloadLmStudioModels(liveCfg);
          const caps = await detectComfyCapabilities(liveCfg);
          await ensureAssetsForTurn(liveCfg, chatId, reg, [charObj.name], caps);

          saveChatState(chatId, reg);
          return { snapshot: reg, character: reg.characters[charObj.name] };
        } finally {
          await freeComfyVram(liveCfg);
          updateJobStatus('idle', '', 0, 0);
        }
      });

      sendJson(res, 200, result);
      return;
    }

    if (reqUrl.pathname === '/v1/character/upsert-profile' && req.method === 'POST') {
      const body = await readJsonBody(req);
      const chatId = String(body.chatId || 'default');
      const rawName = String(body.charName || '').trim().replace(/\s+/g, '_');
      if (!rawName) {
        sendJson(res, 400, { error: 'Karakter adı gerekli' });
        return;
      }

      const reg = cloneRegistry(db.chats[chatId]);
      const matchedKey = findCanonicalCharacterKey(reg.characters, rawName);
      const safeName = matchedKey || rawName;
      const rawBaseTags = normalizeAnimaFragment(body.baseTags || '');
      const rawBodyTags = normalizeAnimaFragment(body.bodyTags || rawBaseTags);
      const profileFantasy = enrichFantasyTraitsWithContext(rawBaseTags, rawBodyTags, safeName, reg.world?.lore || '');
      const baseTags = profileFantasy.baseTags;
      const bodyTags = profileFantasy.bodyTags;
      const genderTag = inferGenderTag(baseTags, String(body.genderTag || ''));
      const outfitLabel = String(body.outfitLabel || 'Varsayılan Kıyafet').trim();
      const pieces = Array.isArray(body.wearPieces)
        ? body.wearPieces.map(normalizeAnimaFragment).filter(Boolean)
        : String(body.wearPieces || '').split(',').map(normalizeAnimaFragment).filter(Boolean);

      const result = await withGpuMutex(async () => {
        const liveCfg = readDb().config;
        try {
          let charObj = reg.characters[safeName];
          const now = new Date().toISOString();

          if (!charObj) {
            charObj = normalizeCharacterRecord(
              {
                name: safeName,
                species: 'human',
                gender_tag: genderTag,
                base_tags: baseTags,
                wear: pieces,
                accessories: [],
                marks: [],
                props: [],
                body_sheet: {
                  ...createEmptyBodySheet(bodyTags || baseTags),
                  needs_regen: true,
                },
                wardrobe: {},
                active_outfit_id: null,
                is_nude: false,
                last_loc: reg.loc,
                status: 'present',
              },
              safeName
            );
            reg.characters[safeName] = charObj;
          } else {
            const hairChanged = baseTags && extractHairPhrase(baseTags).toLowerCase() !== extractHairPhrase(charObj.base_tags || '').toLowerCase();
            const fantasyChanged = extractFantasyAnatomyProfile({ base_tags: baseTags, body_sheet: { body_tags: bodyTags } }).traitSummary.toLowerCase() !== extractFantasyAnatomyProfile(charObj).traitSummary.toLowerCase();
            if (genderTag) charObj.gender_tag = genderTag;
            if (baseTags) charObj.base_tags = baseTags;
            if (bodyTags) charObj.body_sheet.body_tags = bodyTags;
            charObj.status = 'present';
            if (body.regenerateBody !== false) {
              charObj.body_sheet.needs_regen = true;
              if (hairChanged || fantasyChanged || baseTags || bodyTags) {
                charObj.body_sheet.skip_prev_ref = true;
                if (charObj.active_outfit_id && charObj.wardrobe?.[charObj.active_outfit_id]) {
                  charObj.wardrobe[charObj.active_outfit_id].needs_regen = true;
                  charObj.wardrobe[charObj.active_outfit_id].skip_prev_ref = true;
                }
              }
            }
          }

          if (pieces.length > 0) {
            const existingId = findMatchingOutfitId(charObj, outfitLabel, pieces);
            if (existingId && charObj.wardrobe[existingId]) {
              const prevSig = computeOutfitSignature(charObj.wardrobe[existingId]);
              charObj.wardrobe[existingId].pieces = pieces;
              const nextSig = computeOutfitSignature(charObj.wardrobe[existingId]);
              if (prevSig !== nextSig) {
                charObj.wardrobe[existingId].skip_prev_ref = true;
                charObj.wardrobe[existingId].base_image_file = null;
              }
              charObj.wardrobe[existingId].needs_regen = true;
              charObj.wardrobe[existingId].updated_at = now;
              charObj.active_outfit_id = existingId;
            } else {
              const nextNum = Object.keys(charObj.wardrobe || {}).length + 1;
              const slug = slugifyId(outfitLabel, `outfit_${nextNum}`);
              const newId = charObj.wardrobe[slug] ? `${slug}_${nextNum}` : slug;
              charObj.wardrobe[newId] = {
                id: newId,
                label: outfitLabel,
                pieces,
                accessories: [...(charObj.accessories || [])],
                condition_tags: [],
                base_image_file: null,
                current_image_file: null,
                last_rendered_signature: '',
                version: 0,
                needs_regen: true,
                created_at: now,
                updated_at: now,
              };
              charObj.active_outfit_id = newId;
            }
            charObj.is_nude = false;
            charObj.wear = [...pieces];
            charObj.outfit_modified = false;
          }

          if (body.generateNow !== false) {
            await unloadLmStudioModels(liveCfg);
            const caps = await detectComfyCapabilities(liveCfg);
            await ensureAssetsForTurn(liveCfg, chatId, reg, [charObj.name], caps);
          }

          saveChatState(chatId, reg);
          return { snapshot: reg, character: reg.characters[charObj.name] };
        } finally {
          await freeComfyVram(liveCfg);
          updateJobStatus('idle', '', 0, 0);
        }
      });

      sendJson(res, 200, result);
      return;
    }

    sendJson(res, 404, { error: 'Bilinmeyen endpoint' });
  } catch (err) {
    sendJson(res, 500, { error: err instanceof Error ? err.message : String(err) });
  }
});

server.listen(PORT, BIND_HOST, () => {
  ensureStorage();
  const lanIps = getLocalLanIpv4List();
  const lanMsg = lanIps.length ? ` (Yerel Ağ / Telefon: http://${lanIps[0]}:${PORT})` : '';
  console.log(`[Sidecar Orkestratör v${readPackageVersion()} · Qwen-Image-2.1 Omni] http://127.0.0.1:${PORT}${lanMsg} adresinde hazır.`);
});
