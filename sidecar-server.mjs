#!/usr/bin/env node
// SillyTavern Webtoon RPG — Pure Krea 2 Local Sidecar Orchestrator (v8.0.1)
// v8.0.1: Sohbete Girişte Otomatik Pass 2 Tetikleme Önleme + Konsolide Tek-Pass2 Mimarisi (Güç/Yetenek/XP + Görsel Tek Çağrıda), 0ms Kural Motoru Hakem, Tekli Model Çözücü (HTTP 400 Multiple Models Fix) & Tek Unload-Reload Döngüsü
// Stack: UNETLoader (krea2_turbo_fp8_scaled · default scaled dtype) + CLIPLoader (qwen3vl_4b bf16, type: krea2)
//        + VAELoader (qwen_image_vae) + LoraLoaderModelOnly (krea2_identity_edit_v2)
//        + TextEncodeKrea2Reference (character1..character4) + EmptySD3LatentImage + Native WebP Output
//        + Strict Serialized Pipeline Mutex, Verified LM/ComfyUI Offload Barriers & Full-GPU LLM Reload
//        + Universal Gemma 4 Behavioral Engine (Warrior Tier 3+ Baseline, Stubborn Refusal, 0ms Rule Referee, Diegetic Injuries, Witness Isolation)

import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import crypto from 'node:crypto';
import { execFile } from 'node:child_process';
import { URL, fileURLToPath } from 'node:url';
import { renderSidecarHtml } from './sidecar-ui.mjs';
import {
  activatePlayerPersonaInSillyTavern,
  buildCharacterCardMessages,
  buildCompilePartToWorldInfoMessages,
  buildDeterministicCharacterCard,
  buildOutlineMessages,
  buildPartGenerationMessages,
  buildSillyTavernCharacterCardV2,
  buildSillyTavernWorldInfoFile,
  buildSummaryAndAnchorUpdateMessages,
  computeLorebookStats,
  countWords,
  createDefaultGuideTemplate,
  extractJsonObjectFromText,
  fallbackCompilePartDeterministic,
  getSillyTavernUserPaths,
  normalizeCardMode,
  normalizeSillyTavernEntry,
  parseCharacterCardLlmJson,
  parseGuideStructure,
  parseSillyTavernWorldInfoFile,
  readCharaChunkFromPng,
  readSillyTavernActiveWorlds,
  sanitizeBookFilename,
  sanitizeCardFilename,
  scanSillyTavernCharactersFolder,
  scanSillyTavernUserPersonas,
  scanSillyTavernWorldsFolder,
  setSillyTavernGlobalActiveLorebook,
  writeCharacterCardToSillyTavern,
  writeLorebookToSillyTavern,
  writePlayerPersonaToSillyTavern,
} from './lore-engine.mjs';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.WEBTOON_RPG_PORT || 3847);
const DATA_DIR = path.join(__dirname, 'sidecar-data');
const DB_FILE = path.join(DATA_DIR, 'sidecar-db.json');
const LORE_DB_FILE = path.join(DATA_DIR, 'lore-db.json');
const JOBS_FILE = path.join(DATA_DIR, 'jobs.json');
const JOB_OUTPUTS_DIR = path.join(DATA_DIR, 'job-outputs');
const REFS_DIR = path.join(DATA_DIR, 'refs');
const DEBUG_IMAGES_DIR = path.join(DATA_DIR, 'debug');
const DEBUG_TRACES_FILE = path.join(DATA_DIR, 'debug-traces.json');
const DEBUG_TRACES_LIMIT = 50;
const PASS2_TRACES_FILE = path.join(DATA_DIR, 'pass2-traces.json');
const PASS2_TRACES_LIMIT = 20;

fs.mkdirSync(DATA_DIR, { recursive: true });
fs.mkdirSync(REFS_DIR, { recursive: true });
fs.mkdirSync(JOB_OUTPUTS_DIR, { recursive: true });
fs.mkdirSync(DEBUG_IMAGES_DIR, { recursive: true });

const DEFAULT_STYLE_PREFIX =
  'Cinematic semi-realistic webtoon illustration with finely detailed expressive faces, natural skin texture, luminous eyes, realistic fabric folds and material shading, dramatic atmospheric lighting, crisp depth of field, and cohesive painterly-cinematic rendering';

const DEFAULT_NEGATIVE_PROMPT =
  'low quality, blurry, deformed anatomy, extra arms, extra legs, extra fingers, mutated hands, fused bodies, cloned duplicate person, split screen, comic panels, speech bubbles, text, watermark, signature, monochrome greyscale';

const DEFAULT_CONFIG = {
  lmStudioUrl: 'http://127.0.0.1:1234',
  lmModel: 'local-model',
  comfyUrl: 'http://127.0.0.1:8188',
  unetName: 'krea2_turbo_fp8_scaled.safetensors',
  clipName: 'qwen3vl_4b_bf16.safetensors',
  vaeName: 'qwen_image_vae.safetensors',
  useRefLora: true,
  refLoraName: 'krea2_identity_edit_v2.safetensors',
  refLoraTextFusion: 1.0,
  refLoraDitBody: 1.0,
  refImageDetail: 'auto',
  refLayoutSplit: 0.0,
  samplingShift: 0.0,
  steps: 8,
  refSheetSteps: 6,
  cfg: 1.0,
  samplerName: 'euler',
  scheduler: 'simple',
  aspectMode: 'vertical_webtoon',
  safetyMode: 'auto',
  stylePrefix: DEFAULT_STYLE_PREFIX,
  negativePrompt: DEFAULT_NEGATIVE_PROMPT,
  customStylePresets: [],
  activeLoras: [],
  qcEnabled: false,
  qcStrictness: 'medium',
  qcMaxRetries: 1,
  qcVisionModel: '',
  imageGenerationEnabled: true,
  // v7.7.0 Native WebP Output & Strict Verified Offload Barriers
  imageFormat: 'webp',
  webpQuality: 88,
  strictOffloadBarrier: true,
  autoReloadLmOnGpu: true,
  // v7.5.1 Lossless Performance & 16 GB VRAM/RAM Safe Optimizations
  unetWeightDtype: 'default',
  useSageAttention: 'auto',
  useTorchCompile: false,
  torchCompileMode: 'max-autotune-no-cudagraphs',
  useFirstBlockCache: false,
  firstBlockCacheThreshold: 0.12,
  lazyBodySheet: false,
  smartSceneSkip: true,
  threatRefereeEnabled: true,
  vramStrategy: 'smart_16gb',
  maxPanelsPerTurn: 2,
  pass2Model: '',
  pass2FastReasoning: true,
  pass2SchemaMode: 'hybrid_compact',
};

const sseClients = new Set();
let jobStatus = { busy: false, pipelineLocked: false, phase: 'idle', message: '', stepLabel: '', current: 0, currentStep: 0, total: 0, totalSteps: 0, activeJobId: '', activeChatId: '', updatedAt: new Date().toISOString() };
let currentActiveJobMeta = { jobId: '', chatId: '' };
let pipelineActiveDepth = 0;
let lastUnloadedLmModel = null;
let lastOffloadHealth = null;
function isPipelineLocked() {
  return pipelineActiveDepth > 0 || jobStatus.phase !== 'idle';
}
function broadcastSseEvent(eventName, payload) {
  if (!sseClients.size) return;
  const line = `event: ${eventName}\ndata: ${JSON.stringify(payload)}\n\n`;
  for (const res of sseClients) {
    try { res.write(line); } catch { sseClients.delete(res); }
  }
}
function updateJobStatus(phase, message, current = 0, total = 0) {
  const locked = phase !== 'idle' || pipelineActiveDepth > 0;
  jobStatus = {
    busy: locked,
    pipelineLocked: locked,
    phase,
    message,
    stepLabel: message,
    current,
    currentStep: current,
    total,
    totalSteps: total,
    activeJobId: phase !== 'idle' ? currentActiveJobMeta.jobId : '',
    activeChatId: phase !== 'idle' ? currentActiveJobMeta.chatId : '',
    updatedAt: new Date().toISOString(),
  };
  broadcastSseEvent('status', jobStatus);
}

function detectImageFormat(buf, fallbackFilename = '') {
  if (Buffer.isBuffer(buf) && buf.length >= 12) {
    if (buf[0] === 0x52 && buf[1] === 0x49 && buf[2] === 0x46 && buf[3] === 0x46 && buf[8] === 0x57 && buf[9] === 0x45 && buf[10] === 0x42 && buf[11] === 0x50) {
      return { ext: 'webp', mime: 'image/webp' };
    }
    if (buf[0] === 0x89 && buf[1] === 0x50 && buf[2] === 0x4e && buf[3] === 0x47) {
      return { ext: 'png', mime: 'image/png' };
    }
    if (buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff) {
      return { ext: 'jpg', mime: 'image/jpeg' };
    }
  }
  const low = String(fallbackFilename || '').toLowerCase();
  if (low.endsWith('.webp')) return { ext: 'webp', mime: 'image/webp' };
  if (low.endsWith('.jpg') || low.endsWith('.jpeg')) return { ext: 'jpg', mime: 'image/jpeg' };
  return { ext: 'png', mime: 'image/png' };
}

function getMimeTypeForFile(filename, buf = null) {
  return detectImageFormat(buf, filename).mime;
}

function isTailscaleIpv4(ip) {
  const parts = String(ip || '').split('.').map(Number);
  if (parts.length !== 4 || parts.some((n) => !Number.isInteger(n) || n < 0 || n > 255)) return false;
  return parts[0] === 100 && parts[1] >= 64 && parts[1] <= 127;
}

function getSidecarNetworkInfo() {
  const tailscaleIps = [];
  const lanIps = [];
  try {
    const nets = os.networkInterfaces();
    for (const [ifaceName, entries] of Object.entries(nets || {})) {
      const lowerName = String(ifaceName || '').toLowerCase();
      for (const info of entries || []) {
        if (!info || info.family !== 'IPv4' || info.internal || !info.address) continue;
        if (isTailscaleIpv4(info.address) || /tailscale/i.test(lowerName)) {
          if (!tailscaleIps.includes(info.address)) tailscaleIps.push(info.address);
        } else if (!/vethernet|wsl|docker|hyper-v|virtualbox|vmware/i.test(lowerName)) {
          if (!lanIps.includes(info.address)) lanIps.push(info.address);
        }
      }
    }
  } catch {}
  return { tailscaleIps, lanIps };
}

let cachedPackageVersion = '';
function readPackageVersion() {
  if (cachedPackageVersion) return cachedPackageVersion;
  try {
    const vf = path.join(__dirname, 'version.json');
    if (fs.existsSync(vf)) {
      const p = JSON.parse(fs.readFileSync(vf, 'utf8'));
      if (p?.version) return (cachedPackageVersion = String(p.version));
    }
  } catch {}
  return (cachedPackageVersion = '8.0.1');
}

const normTxt = (t) => String(t || '').replace(/\r?\n/g, ' ').replace(/\s+/g, ' ').replace(/^[\s,.;]+|[\s,;]+$/g, '').trim();
const stripPunct = (t) => normTxt(t).replace(/[.!?]+$/, '').trim();
const clampNum = (v, min, max, fb) => (Number.isFinite(Number(v)) ? Math.max(min, Math.min(max, Number(v))) : fb);
const slugifyId = (s, fb = 'item') => String(s || '').toLowerCase().replace(/[^a-z0-9]+/g, '_').replace(/^_+|_+$/g, '').slice(0, 36) || fb;
const escapeRegex = (s) => String(s || '').replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const buildUnicodeWordRe = (pattern, flags = 'giu') => new RegExp(`(?<![\\p{L}\\p{N}_])${pattern}(?![\\p{L}\\p{N}_])`, flags);
const HONORIFIC_PREFIX_RE = /^(?:captain|kaptan|sir|lady|lord|guard|muhaf[ıi]z|dr|doctor|prof|professor|unit|birim|dark|komutan|commander|kral|king|krali[çc]e|queen|general|agent|ajan|master|usta|elder|chief|saint|aziz|azize|bay|bayan|mr|mrs|ms|miss|detective|officer|lieutenant|sergeant|major|colonel)$/i;
const isClipFp8 = (n) => /(?:^|[-_.\s])(fp8|e4m3|e5m2|int8|nf4|nvfp4|q4|q5|q6|q8)(?:$|[-_.\s])/i.test(String(n || ''));
const isPlaceholderPersonaName = (raw) => {
  const s = String(raw || '').replace(/[\[\]()]/g, '').trim().toLowerCase().replace(/[\s_-]+/g, ' ');
  return !s || /^(unnamed persona|unnamed|default persona|player|user|oyuncu|assistant|system|none|null|unknown)$/.test(s);
};

function normalizeActiveLoras(raw) {
  if (!Array.isArray(raw)) return [];
  const out = [];
  const seen = new Set();
  for (let i = 0; i < raw.length; i++) {
    const it = raw[i];
    if (!it || typeof it !== 'object') continue;
    const name = String(it.name || it.loraName || it.filename || '').trim();
    if (!name || seen.has(name.toLowerCase())) continue;
    seen.add(name.toLowerCase());
    const rawApply = String(it.applyTo || '').trim().toLowerCase();
    const isObviousNsfwLora = /snofs|expressiveh|nsfw|explicit|nudity|nude|hentai|sex|uncensor/i.test(name);
    const applyTo =
      rawApply === 'scenes_only'
        ? 'scenes_only'
        : rawApply === 'nsfw_only'
          ? 'nsfw_only'
          : rawApply === 'all'
            ? 'all'
            : (isObviousNsfwLora ? 'nsfw_only' : 'all');
    out.push({
      id: String(it.id || `lora_${i + 1}_${slugifyId(name, 'lora')}`),
      name,
      enabled: it.enabled !== false,
      strengthModel: Math.round(clampNum(it.strengthModel, -2, 2, 0.8) * 100) / 100,
      strengthClip: Math.round(clampNum(it.strengthClip, -2, 2, 0.8) * 100) / 100,
      triggerWords: String(it.triggerWords || '').trim().slice(0, 300),
      applyTo,
    });
  }
  return out;
}

function explainLoraSkipReason(lora, scope = 'scene', safetyTag = 'safe', isBodySheet = false) {
  if (!lora) return 'invalid_entry';
  if (!lora.enabled) return 'disabled';
  if (scope === 'card' && lora.applyTo === 'scenes_only') return 'scope_card_excluded';
  if (lora.applyTo === 'nsfw_only') {
    const sf = String(safetyTag || 'safe').toLowerCase();
    if (!isBodySheet && sf !== 'nsfw' && sf !== 'explicit') return `safety_${sf}_not_nsfw`;
  }
  return '';
}

function shouldApplyLora(lora, scope = 'scene', safetyTag = 'safe', isBodySheet = false) {
  return explainLoraSkipReason(lora, scope, safetyTag, isBodySheet) === '';
}

function collectLoraTriggers(cfg, scope = 'scene', safetyTag = 'safe', isBodySheet = false) {
  return normalizeActiveLoras(cfg?.activeLoras)
    .filter((l) => shouldApplyLora(l, scope, safetyTag, isBodySheet) && normTxt(l.triggerWords))
    .map((l) => normTxt(l.triggerWords))
    .join(', ');
}

function sanitizeConfigObject(raw) {
  const s = raw && typeof raw === 'object' ? raw : {};
  const presets = Array.isArray(s.customStylePresets)
    ? s.customStylePresets
        .filter((p) => p && typeof p === 'object' && String(p.label || '').trim() && String(p.stylePrefix || '').trim())
        .map((p, idx) => ({
          id: String(p.id || `custom_${idx}_${Date.now()}`),
          label: String(p.label).trim().slice(0, 60),
          stylePrefix: String(p.stylePrefix).trim().slice(0, 1200),
          negativePrompt: typeof p.negativePrompt === 'string' ? p.negativePrompt.trim().slice(0, 1200) : '',
        }))
    : [];
  return {
    lmStudioUrl: String(s.lmStudioUrl || DEFAULT_CONFIG.lmStudioUrl).trim().replace(/\/+$/, ''),
    lmModel: String(s.lmModel || DEFAULT_CONFIG.lmModel).trim(),
    comfyUrl: String(s.comfyUrl || DEFAULT_CONFIG.comfyUrl).trim().replace(/\/+$/, ''),
    unetName: String(s.unetName || DEFAULT_CONFIG.unetName).trim(),
    clipName: String(s.clipName || DEFAULT_CONFIG.clipName).trim(),
    vaeName: String(s.vaeName || DEFAULT_CONFIG.vaeName).trim(),
    useRefLora: s.useRefLora !== false,
    refLoraName: (() => {
      const rawName = String(s.refLoraName || DEFAULT_CONFIG.refLoraName).trim();
      return /reference_v1/i.test(rawName) ? DEFAULT_CONFIG.refLoraName : rawName;
    })(),
    refLoraTextFusion: Math.round(clampNum(s.refLoraTextFusion, 0, 2, 1.0) * 100) / 100,
    refLoraDitBody: Math.round(clampNum(s.refLoraDitBody, 0, 2, 1.0) * 100) / 100,
    refImageDetail: ['auto', 'low', 'normal', 'high', 'max'].includes(s.refImageDetail) ? s.refImageDetail : 'auto',
    refLayoutSplit: Math.round(clampNum(s.refLayoutSplit, 0, 1, 0.0) * 100) / 100,
    samplingShift: Math.round(clampNum(s.samplingShift, 0, 8, 0.0) * 100) / 100,
    steps: Math.round(clampNum(s.steps, 1, 60, 8)),
    refSheetSteps: Math.round(clampNum(s.refSheetSteps, 1, 60, 6)),
    cfg: Math.round(clampNum(s.cfg, 0.5, 12, 1.0) * 10) / 10,
    samplerName: String(s.samplerName || 'euler').trim(),
    scheduler: String(s.scheduler || 'simple').trim(),
    aspectMode: ['vertical_webtoon', 'portrait_2_3', 'portrait_3_4', 'landscape_16_9'].includes(s.aspectMode) ? s.aspectMode : 'vertical_webtoon',
    safetyMode: ['auto', 'off', 'safe', 'sensitive', 'nsfw', 'explicit'].includes(s.safetyMode) ? s.safetyMode : 'auto',
    stylePrefix: String(s.stylePrefix || DEFAULT_STYLE_PREFIX).trim(),
    negativePrompt: String(s.negativePrompt || DEFAULT_NEGATIVE_PROMPT).trim(),
    customStylePresets: presets,
    activeLoras: normalizeActiveLoras(s.activeLoras),
    qcEnabled: Boolean(s.qcEnabled),
    qcStrictness: ['low', 'medium', 'high'].includes(s.qcStrictness) ? s.qcStrictness : 'medium',
    qcMaxRetries: Math.round(clampNum(s.qcMaxRetries, 1, 3, 1)),
    qcVisionModel: String(s.qcVisionModel || '').trim(),
    imageGenerationEnabled: s.imageGenerationEnabled !== false,
    imageFormat: s.imageFormat === 'png' ? 'png' : 'webp',
    webpQuality: Math.round(clampNum(s.webpQuality, 60, 100, 88)),
    strictOffloadBarrier: s.strictOffloadBarrier !== false,
    autoReloadLmOnGpu: s.autoReloadLmOnGpu !== false,
    unetWeightDtype: ['auto', 'default', 'fp8_e4m3fn', 'fp8_e4m3fn_fast', 'fp8_e5m2'].includes(s.unetWeightDtype) ? s.unetWeightDtype : 'default',
    useSageAttention: ['auto', 'on', 'off'].includes(s.useSageAttention) ? s.useSageAttention : 'auto',
    useTorchCompile: Boolean(s.useTorchCompile),
    torchCompileMode: ['max-autotune-no-cudagraphs', 'default', 'reduce-overhead'].includes(s.torchCompileMode) ? s.torchCompileMode : 'max-autotune-no-cudagraphs',
    useFirstBlockCache: Boolean(s.useFirstBlockCache),
    firstBlockCacheThreshold: Math.round(clampNum(s.firstBlockCacheThreshold, 0.05, 0.35, 0.12) * 100) / 100,
    lazyBodySheet: s.lazyBodySheet === true ? false : Boolean(s.lazyBodySheet),
    smartSceneSkip: s.smartSceneSkip !== false,
    threatRefereeEnabled: s.threatRefereeEnabled !== false,
    vramStrategy: ['smart_16gb', 'keep_resident', 'aggressive_swap'].includes(s.vramStrategy) ? s.vramStrategy : 'smart_16gb',
    maxPanelsPerTurn: Math.round(clampNum(s.maxPanelsPerTurn, 1, 2, 2)),
    pass2Model: String(s.pass2Model || '').trim(),
    pass2FastReasoning: s.pass2FastReasoning !== false,
    pass2SchemaMode: s.pass2SchemaMode === 'strict_full' ? 'strict_full' : 'hybrid_compact',
  };
}

function writeDbAtomic(db) {
  const tmp = `${DB_FILE}.${process.pid}.${Date.now()}.tmp`;
  fs.writeFileSync(tmp, JSON.stringify(db, null, 2), 'utf8');
  fs.renameSync(tmp, DB_FILE);
}

function readDb() {
  if (!fs.existsSync(DB_FILE)) return { migratedKrea2V700: true, migratedPerfV740: true, migratedVramFixV751: true, migratedConsolidatedV800: true, config: { ...DEFAULT_CONFIG }, chats: {} };
  try {
    const parsed = JSON.parse(fs.readFileSync(DB_FILE, 'utf8'));
    let rawCfg = parsed.config && typeof parsed.config === 'object' ? { ...parsed.config } : {};
    let migrated = false;
    if (!parsed.migratedKrea2V700) {
      rawCfg = {
        ...DEFAULT_CONFIG,
        lmStudioUrl: rawCfg.lmStudioUrl || DEFAULT_CONFIG.lmStudioUrl,
        lmModel: rawCfg.lmModel || DEFAULT_CONFIG.lmModel,
        comfyUrl: rawCfg.comfyUrl || DEFAULT_CONFIG.comfyUrl,
        aspectMode: rawCfg.aspectMode || DEFAULT_CONFIG.aspectMode,
        safetyMode: rawCfg.safetyMode || DEFAULT_CONFIG.safetyMode,
        customStylePresets: Array.isArray(rawCfg.customStylePresets) ? rawCfg.customStylePresets : [],
        qcEnabled: Boolean(rawCfg.qcEnabled),
        qcStrictness: rawCfg.qcStrictness || 'medium',
        qcMaxRetries: clampNum(rawCfg.qcMaxRetries, 1, 3, 1),
        qcVisionModel: String(rawCfg.qcVisionModel || ''),
      };
      migrated = true;
    }
    if (!parsed.migratedPerfV740) {
      if (rawCfg.refImageDetail === 'high') rawCfg.refImageDetail = 'auto';
      if (rawCfg.refSheetSteps === 8) rawCfg.refSheetSteps = 6;
      migrated = true;
    }
    if (!parsed.migratedVramFixV751) {
      if (rawCfg.unetWeightDtype === 'auto' || rawCfg.unetWeightDtype === 'fp8_e4m3fn_fast') {
        rawCfg.unetWeightDtype = 'default';
      }
      migrated = true;
    }
    if (!parsed.migratedConsolidatedV800) {
      rawCfg.qcEnabled = false;
      migrated = true;
    }
    const db = {
      migratedKrea2V700: true,
      migratedPerfV740: true,
      migratedVramFixV751: true,
      migratedConsolidatedV800: true,
      config: sanitizeConfigObject(rawCfg),
      chats: parsed.chats && typeof parsed.chats === 'object' ? parsed.chats : {},
    };
    if (migrated) writeDbAtomic(db);
    return db;
  } catch {
    return { migratedKrea2V700: true, migratedPerfV740: true, migratedVramFixV751: true, migratedConsolidatedV800: true, config: { ...DEFAULT_CONFIG }, chats: {} };
  }
}

function saveConfigUpdate(fn) {
  const db = readDb();
  db.config = sanitizeConfigObject(fn(db.config));
  writeDbAtomic(db);
  invalidateComfyCapabilitiesCache();
  return db.config;
}

function saveChatState(chatId, reg) {
  const db = readDb();
  reg.updated_at = new Date().toISOString();
  db.chats[chatId] = reg;
  writeDbAtomic(db);
}

// ============================================================================
// Debug Generation Traces (Last 50)
// ============================================================================
function readDebugTraces() {
  try {
    if (!fs.existsSync(DEBUG_TRACES_FILE)) return [];
    const p = JSON.parse(fs.readFileSync(DEBUG_TRACES_FILE, 'utf8'));
    if (Array.isArray(p)) return p;
    return Array.isArray(p?.traces) ? p.traces : [];
  } catch { return []; }
}

function writeDebugTraces(list) {
  try {
    fs.mkdirSync(DEBUG_IMAGES_DIR, { recursive: true });
    const payload = {
      updatedAt: new Date().toISOString(),
      maxTraces: DEBUG_TRACES_LIMIT,
      traces: Array.isArray(list) ? list : [],
    };
    const tmp = `${DEBUG_TRACES_FILE}.${process.pid}.${Date.now()}.tmp`;
    fs.writeFileSync(tmp, JSON.stringify(payload, null, 2), 'utf8');
    fs.renameSync(tmp, DEBUG_TRACES_FILE);
  } catch {}
}

function isGraphNodeLinkedToTarget(graph, startNodeId, targetNodeId, inputField = 'model') {
  if (!graph || !startNodeId || !targetNodeId) return false;
  let cur = graph[String(startNodeId)]?.inputs?.[inputField];
  const visited = new Set();
  while (Array.isArray(cur) && cur.length >= 1) {
    const nid = String(cur[0]);
    if (nid === String(targetNodeId)) return true;
    if (visited.has(nid)) break;
    visited.add(nid);
    cur = graph[nid]?.inputs?.[inputField];
  }
  return false;
}

function extractWorkflowDebugParams(graph, compiled, cfg, seed, caps = {}, executedNodeIds = []) {
  const g = graph || {};
  const ks = g['8']?.inputs || {};
  const pos = g['5'] || {};
  const neg = g['6'] || {};
  const refLora = g['4'] || null;
  const availableLoras = Array.isArray(caps?.availableLoras) ? caps.availableLoras : [];
  const execSet = new Set((Array.isArray(executedNodeIds) ? executedNodeIds : []).map(String));
  const customLoras = [];
  const appliedByName = new Map();

  for (const [nid, node] of Object.entries(g)) {
    if (Number(nid) >= 100 && (node?.class_type === 'LoraLoader' || node?.class_type === 'LoraLoaderModelOnly')) {
      const lName = String(node.inputs?.lora_name || '');
      const sModel = Number(node.inputs?.strength_model ?? 0);
      const sClip = node.class_type === 'LoraLoader' ? Number(node.inputs?.strength_clip ?? 0) : 0;
      const modelLinkedToKSampler = isGraphNodeLinkedToTarget(g, '8', nid, 'model');
      const clipLinkedToTextEncode = node.class_type === 'LoraLoader'
        ? isGraphNodeLinkedToTarget(g, '5', nid, 'clip')
        : false;
      const item = {
        nodeId: String(nid),
        nodeType: node.class_type,
        name: lName,
        strengthModel: sModel,
        strengthClip: sClip,
        modelLinkedToKSampler,
        clipLinkedToTextEncode,
        executedByComfy: execSet.size > 0 ? (execSet.has(String(nid)) || execSet.has('8')) : null,
      };
      customLoras.push(item);
      appliedByName.set(lName.toLowerCase(), item);
      const base = (lName.toLowerCase().split(/[\\/]/).pop() || '');
      if (base) appliedByName.set(base, item);
    }
  }

  const scope = compiled?.loraScope || (compiled?.isBodySheet || compiled?.isOutfitSheet ? 'card' : 'scene');
  const safetyTag = compiled?.safetyTag || 'safe';
  const configuredLoras = normalizeActiveLoras(cfg?.activeLoras);
  const loraAudit = configuredLoras.map((l) => {
    const rawLower = String(l.name || '').toLowerCase();
    const rawBase = rawLower.split(/[\\/]/).pop() || rawLower;
    const matchAvail = availableLoras.length
      ? fuzzyMatch(availableLoras, l.name)
      : { matched: null, resolved: l.name };
    const resolvedName = matchAvail.resolved || l.name;
    const graphNode = appliedByName.get(resolvedName.toLowerCase()) || appliedByName.get(rawLower) || appliedByName.get(rawBase) || null;
    const skipReason = explainLoraSkipReason(l, scope, safetyTag, Boolean(compiled?.isBodySheet));
    return {
      name: l.name,
      resolvedName,
      applyTo: l.applyTo || 'all',
      scope,
      safetyTag,
      applied: Boolean(graphNode) && !skipReason,
      skippedReason: graphNode ? '' : (skipReason || 'not_attached_to_graph'),
      nodeId: graphNode?.nodeId || null,
      nodeType: graphNode?.nodeType || (l.strengthClip === 0 ? 'LoraLoaderModelOnly' : 'LoraLoader'),
      strengthModel: graphNode ? graphNode.strengthModel : l.strengthModel,
      strengthClip: graphNode ? graphNode.strengthClip : l.strengthClip,
      verifiedInComfy: availableLoras.length > 0 ? Boolean(matchAvail.matched) : null,
      modelLinkedToKSampler: graphNode ? graphNode.modelLinkedToKSampler : false,
      clipLinkedToTextEncode: graphNode ? graphNode.clipLinkedToTextEncode : false,
      executedByComfy: graphNode ? graphNode.executedByComfy : false,
    };
  });

  const refLoraName = String(refLora?.inputs?.lora_name || '');
  const refLoraAudit = refLoraName
    ? {
        name: refLoraName,
        nodeId: '4',
        nodeType: refLora?.class_type || 'LoraLoaderModelOnly',
        applied: true,
        strengthModel: refLora?.inputs?.strength_text_fusion ?? refLora?.inputs?.strength_model ?? 1,
        verifiedInComfy: availableLoras.length > 0 ? Boolean(fuzzyMatch(availableLoras, refLoraName).matched) : null,
        modelLinkedToKSampler: isGraphNodeLinkedToTarget(g, '8', '4', 'model'),
        executedByComfy: execSet.size > 0 ? (execSet.has('4') || execSet.has('8')) : null,
      }
    : null;

  const accelNodes = [];
  if (g['1']?.inputs?.weight_dtype && g['1'].inputs.weight_dtype !== 'default') accelNodes.push(`dtype:${g['1'].inputs.weight_dtype}`);
  if (g['12']?.class_type) accelNodes.push(g['12'].class_type);
  if (g['13']?.class_type) accelNodes.push(g['13'].class_type);
  if (g['14']?.class_type) accelNodes.push(g['14'].class_type);
  return {
    engine: 'krea2',
    encoderNode: pos.class_type || 'CLIPTextEncode',
    unetName: String(g['1']?.inputs?.unet_name || cfg.unetName || ''),
    unetWeightDtype: String(g['1']?.inputs?.weight_dtype || 'default'),
    accelerations: accelNodes,
    clipName: String(g['2']?.inputs?.clip_name || cfg.clipName || ''),
    clipType: String(g['2']?.inputs?.type || 'krea2'),
    vaeName: String(g['3']?.inputs?.vae_name || cfg.vaeName || ''),
    refLoraNode: refLora?.class_type || 'none',
    refLoraName,
    refLoraTextFusion: refLora?.inputs?.strength_text_fusion ?? refLora?.inputs?.strength_model ?? null,
    refLoraDitBody: refLora?.inputs?.strength_dit_body ?? null,
    refLoraAudit,
    layoutSplit: pos.inputs?.layout_split ?? null,
    samplingShift: g['11']?.inputs?.shift ?? 0,
    steps: Number(ks.steps ?? cfg.steps ?? 8),
    cfg: Number(ks.cfg ?? cfg.cfg ?? 1.0),
    samplerName: String(ks.sampler_name || cfg.samplerName || 'euler'),
    scheduler: String(ks.scheduler || cfg.scheduler || 'simple'),
    denoise: Number(ks.denoise ?? 1.0),
    seed: Number(ks.seed ?? seed ?? 0),
    customLoras,
    loraAudit,
    actualPositiveSent: String(pos.inputs?.prompt ?? pos.inputs?.text ?? compiled?.prompt ?? ''),
    actualNegativeSent:
      neg.class_type === 'ConditioningZeroOut'
        ? '(ConditioningZeroOut — CFG 1.0 Turbo)'
        : String(neg.inputs?.text ?? compiled?.negativePrompt ?? ''),
  };
}

function recordDebugGenerationTrace(entry, pngBuffer = null) {
  try {
    const traces = readDebugTraces();
    const id = `tr_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
    let previewImageFile = '';
    if (pngBuffer && Buffer.isBuffer(pngBuffer) && pngBuffer.length > 0) {
      const fmt = detectImageFormat(pngBuffer);
      previewImageFile = `${id}.${fmt.ext}`;
      fs.writeFileSync(path.join(DEBUG_IMAGES_DIR, previewImageFile), pngBuffer);
    }
    const posStr = String(entry?.finalPositivePrompt || entry?.workflow?.actualPositiveSent || '');
    const negStr = String(entry?.finalNegativePrompt || entry?.workflow?.actualNegativeSent || '');
    const full = {
      id,
      createdAt: new Date().toISOString(),
      previewImageFile,
      positiveCharCount: posStr.length,
      approxPositiveTokens: Math.ceil(posStr.length / 4),
      negativeTagCount: negStr && !negStr.startsWith('(') ? negStr.split(',').filter((x) => x.trim()).length : 0,
      ...entry,
    };
    traces.unshift(full);
    for (const old of traces.splice(DEBUG_TRACES_LIMIT)) {
      if (old?.previewImageFile) {
        try { fs.rmSync(path.join(DEBUG_IMAGES_DIR, path.basename(old.previewImageFile)), { force: true }); } catch {}
      }
    }
    writeDebugTraces(traces);
    return full;
  } catch { return null; }
}

function updateDebugTraceById(traceId, patch) {
  if (!traceId) return;
  try {
    const traces = readDebugTraces();
    const idx = traces.findIndex((t) => t.id === traceId);
    if (idx === -1) return;
    traces[idx] = { ...traces[idx], ...patch };
    writeDebugTraces(traces);
  } catch {}
}

function clearDebugTraces() {
  for (const t of readDebugTraces()) {
    if (t?.previewImageFile) {
      try { fs.rmSync(path.join(DEBUG_IMAGES_DIR, path.basename(t.previewImageFile)), { force: true }); } catch {}
    }
  }
  writeDebugTraces([]);
}

let lastPass2Metrics = null;
const pass2ReasoningProfileCache = new Map();

function readPass2Traces() {
  try {
    if (!fs.existsSync(PASS2_TRACES_FILE)) return [];
    const p = JSON.parse(fs.readFileSync(PASS2_TRACES_FILE, 'utf8'));
    if (Array.isArray(p)) return p;
    return Array.isArray(p?.traces) ? p.traces : [];
  } catch { return []; }
}

function writePass2Traces(list) {
  try {
    const payload = {
      updatedAt: new Date().toISOString(),
      maxTraces: PASS2_TRACES_LIMIT,
      traces: Array.isArray(list) ? list : [],
    };
    const tmp = `${PASS2_TRACES_FILE}.${process.pid}.${Date.now()}.tmp`;
    fs.writeFileSync(tmp, JSON.stringify(payload, null, 2), 'utf8');
    fs.renameSync(tmp, PASS2_TRACES_FILE);
  } catch {}
}

function recordPass2Trace(metrics) {
  try {
    const traces = readPass2Traces();
    const id = `p2_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
    const full = { id, createdAt: new Date().toISOString(), ...metrics };
    lastPass2Metrics = full;
    traces.unshift(full);
    traces.splice(PASS2_TRACES_LIMIT);
    writePass2Traces(traces);
    return full;
  } catch { return null; }
}

function clearPass2Traces() {
  lastPass2Metrics = null;
  writePass2Traces([]);
}

// ============================================================================
// Character Registry & Domain Helpers
// ============================================================================
function inferGenderTag(baseTags, explicit = '') {
  if (explicit) {
    const g = String(explicit).trim().toLowerCase();
    if (['1girl', '1boy', '1other'].includes(g)) return g;
    if (/female|woman|girl|kad[ıi]n|k[ıi]z/.test(g)) return '1girl';
    if (/male|man|boy|erkek|adam/.test(g)) return '1boy';
  }
  const low = String(baseTags || '').toLowerCase();
  if (/(?<![\p{L}\p{N}_])(?:woman|girl|female|lady|maiden|queen|princess|witch|breasts|cleavage|kad[ıi]n|k[ıi]z|krali[çc]e|prenses|cad[ıi]|han[ıi]m)(?![\p{L}\p{N}_])/iu.test(low)) return '1girl';
  if (/(?<![\p{L}\p{N}_])(?:man|boy|male|gentleman|king|prince|beard|stubble|erkek|adam|kral|prens)(?![\p{L}\p{N}_])/iu.test(low)) return '1boy';
  return '1other';
}

const inferNoun = (g, base = '') => {
  const s = (g || inferGenderTag(base)).toLowerCase();
  return s.includes('girl') ? 'woman' : s.includes('boy') ? 'man' : 'person';
};

const createEmptyBodySheet = (bodyTags = '') => ({
  image_file: null,
  body_tags: normTxt(bodyTags),
  permanent_marks: [],
  transient_marks: [],
  last_rendered_marks: [],
  version: 0,
  needs_regen: true,
  skip_prev_ref: false,
  updated_at: new Date().toISOString(),
});

const XP_TIER_THRESHOLDS = { 1: 100, 2: 250, 3: 600, 4: 1200, 5: 0 };
function getXpThresholdForTier(tier) {
  const t = Math.round(clampNum(tier, 1, 5, 2));
  return XP_TIER_THRESHOLDS[t] ?? 0;
}

const VALID_SKILL_MASTERIES = ['Acemi', 'Temel', 'Yetkin', 'Usta'];
function normalizeSkillsList(raw) {
  if (!Array.isArray(raw)) return [];
  const out = [];
  const seen = new Set();
  for (const it of raw) {
    if (!it) continue;
    const name = typeof it === 'string' ? normTxt(it).slice(0, 48) : normTxt(it.name || '').slice(0, 48);
    if (!name || seen.has(name.toLowerCase())) continue;
    seen.add(name.toLowerCase());
    const cat = typeof it === 'object' && ['combat', 'magic', 'stealth', 'craft', 'social', 'survival', 'general'].includes(it.category)
      ? it.category
      : 'general';
    const rawMast = typeof it === 'object' ? (it.mastery || it.level || '') : '';
    const mast = VALID_SKILL_MASTERIES.includes(rawMast) ? rawMast : 'Temel';
    out.push({
      name,
      category: cat,
      mastery: mast,
      level: mast,
      practice_xp: typeof it === 'object' ? Math.max(0, Math.round(Number(it.practice_xp) || 0)) : 0,
      learned_turn: typeof it === 'object' ? Math.max(0, Math.round(Number(it.learned_turn) || 0)) : 0,
      source: typeof it === 'object' ? normTxt(it.source || '').slice(0, 48) : '',
      note: typeof it === 'object' ? normTxt(it.note || '').slice(0, 120) : '',
    });
    if (out.length >= 16) break;
  }
  return out;
}

function normalizeXpLog(raw) {
  if (!Array.isArray(raw)) return [];
  return raw
    .filter((x) => x && typeof x === 'object' && String(x.reason || '').trim())
    .slice(-24)
    .map((x) => ({
      turn: Math.max(0, Math.round(Number(x.turn) || 0)),
      delta: Math.round(Number(x.delta) || 0),
      reason: normTxt(x.reason || '').slice(0, 140),
      category: normTxt(x.category || 'training').slice(0, 32),
      status: ['awarded', 'rejected', 'level_up', 'skill_up'].includes(x.status) ? x.status : 'awarded',
    }));
}

const createEmptyPlayerState = () => ({
  alive: true,
  death_reason: '',
  power_tier: 2,
  combat_role: 'civilian',
  power_basis: '',
  xp: 0,
  xp_next: getXpThresholdForTier(2),
  skills: [],
  xp_log: [],
  last_xp_turn: 0,
  power_assessed_by_referee: false,
  injuries: [],
  condition: '',
});

const createEmptyActiveTension = () => ({
  stage: 0,
  opponent_name: '',
  opponent_role: '',
  opponent_power_tier: 2,
  threat_weapon_or_means: '',
  explicit_warning_given: false,
  post_warning_violations: 0,
  reason: '',
  updated_turn: 0,
});

const createEmptySocialLedger = () => ({
  npc_attitudes: {},
  witness_records: [],
});

const createEmptyRegistry = (chatId = 'default') => ({
  chat_id: chatId,
  turn_count: 0,
  lore_initialized: false,
  visual_seed: Math.floor(Math.random() * 1e11) + 10000,
  last_camera_angle: '',
  world: { genre: '', tone: '', lore: '', locations: [], mystery: '' },
  loc: '',
  pose: '',
  characters: {},
  episode_facts: [],
  key_memories: [],
  player_state: createEmptyPlayerState(),
  active_tension: createEmptyActiveTension(),
  social_ledger: createEmptySocialLedger(),
  last_referee_decision: null,
  scenes: [],
  active_scene_index: 0,
  last_drawn_scene: '',
  last_drawn_interaction: '',
  turns_since_image: 0,
  updated_at: new Date().toISOString(),
});

function findCanonicalCharKey(chars, raw) {
  if (!chars || !raw) return null;
  const clean = String(raw)
    .trim()
    .replace(/['’](?:n[ıiuü]n|[ıiuü]n|y?[ea]|y?[ıiuü]|d[ea]n?|t[ea]n?)$/i, '');
  if (!clean) return null;
  if (chars[clean]) return clean;
  const norm = (s) => String(s || '').toLowerCase().replace(/[\s_-]+/g, '');
  const t = norm(clean);
  for (const k of Object.keys(chars)) if (norm(k) === t) return k;
  const cleanTokens = clean.split(/[\s_-]+/).map((w) => w.toLowerCase()).filter(Boolean);
  const fw = cleanTokens[0] || '';
  if (fw.length >= 3 && !HONORIFIC_PREFIX_RE.test(fw)) {
    const m = Object.keys(chars).filter((k) => {
      const kTokens = k.split(/[\s_-]+/).map((w) => w.toLowerCase()).filter(Boolean);
      const kw = kTokens[0] || '';
      if (kw !== fw) return false;
      // Do not merge "Arthur Pendelton" with "Arthur Vance" if both have different non-empty second surnames
      if (cleanTokens.length > 1 && kTokens.length > 1 && cleanTokens[1] !== kTokens[1]) return false;
      return true;
    });
    if (m.length === 1) return m[0];
  }
  return null;
}

const computeOutfitSig = (o) =>
  `${[...(o.pieces || [])].map((s) => s.toLowerCase().trim()).filter(Boolean).sort().join('|')}##${[...(o.condition_tags || [])].map((s) => s.toLowerCase().trim()).filter(Boolean).sort().join('|')}`;

const COMBAT_BOSS_RE = /\b(?:archmage|warlord|demon\s+lord|overlord|godlike|demigod|apex\s+predator|elder\s+dragon|dragon|titan|legendary\s+(?:warrior|knight|mage|assassin)|grandmaster|emperor|queen\s+of)\b|efsanevi|ba[şs]b[üu]y[üu]c[üu]|b[üu]y[üu]k\s+usta|ejderha|tanr[ıi]sal|imparator/i;
const COMBAT_ELITE_RE = /\b(?:elite|veteran|commander|captain|champion|master\s+(?:swordsman|assassin|fighter|mage|hunter)|high\s+knight|royal\s+guard|inquisitor|paladin\s+captain|special\s+forces|black\s+ops|assassin\s+guild)\b|elit|k[ıi]demli|usta\s+(?:sava[şs][çc][ıi]|suikast[çc][ıi]|k[ıi]l[ıi][çc]|b[üu]y[üu]c[üu])|komutan|y[üu]zba[şs][ıi]|[şs]ampiyon|kraliyet\s+muhaf[ıi]z[ıi]|engizisyon/i;
const COMBAT_TRAINED_RE = /\b(?:warrior|fighter|knight|guard|sentinel|watchman|soldier|mercenary|sellsword|hunter|bounty\s+hunter|ranger|assassin|rogue|thief|bodyguard|gladiator|paladin|samurai|ninja|ronin|mage|wizard|sorcerer|warlock|witch|adventurer|duelist|brawler|commando|operative|agent|officer|detective|enforcer|bandit|pirate|raider|barbarian|monk|templar|slayer|valkyrie|werewolf|vampire|martial\s+artist|trained\s+in\s+combat|armed|leather\s+armor|chest\s*guards?|plate\s+armor|chainmail|cuirass|breastplate|pauldron|sword|greatsword|katana|blade|dagger|knives|spear|halberd|longbow|shortbow|recurve\s+bow|crossbow|bow\s+and\s+arrow|rifle|pistol|revolver|shotgun|firearm|holster|blaster|lightsaber|mech|exosuit|weapon)\b|sava[şs][çc][ıi]|d[öo]v[üu][şs][çc][üu]|muhaf[ıi]z|bek[çc]i|asker|paral[ıi]\s+asker|avc[ıi]|kelle\s+avc[ıi]s[ıi]|suikast[çc][ıi]|koruma|gladyat[öo]r|b[üu]y[üu]c[üu]|macerac[ıi]|ajan|haydut|korsan|samuray|ninja|kurtadam|vampir|silahl[ıi]|z[ıi]rh|k[ıi]l[ıi][çc]|han[çc]er|kalkan|m[ıi]zrak|tabanca|t[üu]fek/i;
const CIVILIAN_ONLY_RE = /\b(?:civilian|unarmed\s+(?:villager|citizen|maid|servant|child|merchant)|peasant|villager|innkeeper|barmaid|merchant|clerk|scholar|beggar|child|elderly|servant|housemaid)\b|sivil|k[öo]yl[üu]|t[üu]ccar|hizmet[çc]i|katip|dilenci|hanc[ıi]|[çc]ocuk/i;

function extractCharacterFocusedSnippet(fullText = '', charName = '') {
  const txt = String(fullText || '');
  if (!txt) return '';
  const cleanName = String(charName || '').replace(/[_-]+/g, ' ').trim();
  if (!cleanName) return txt.slice(0, 600);
  const firstWord = cleanName.split(/\s+/)[0];
  if (!firstWord || firstWord.length < 2) return txt.slice(0, 600);
  const re = buildUnicodeWordRe(escapeRegex(firstWord), 'iu');
  const lines = txt.split(/(?<=[.!?\n])\s+/).filter((seg) => re.test(seg));
  return lines.join(' ').slice(0, 800);
}

function inferNpcPowerProfile(raw = {}, contextText = '') {
  const savedRole = ['civilian', 'combatant', 'elite', 'boss'].includes(raw?.combat_role) ? raw.combat_role : '';
  const rawTier = Number(raw?.power_tier);
  const wearJoined = Array.isArray(raw?.wear) ? raw.wear.join(', ') : (Array.isArray(raw?.wear_set) ? raw.wear_set.join(', ') : '');
  const propsJoined = Array.isArray(raw?.props) ? raw.props.join(', ') : '';
  const evidenceText = [
    raw?.name || '',
    raw?.combat_role || '',
    raw?.power_basis || '',
    raw?.personality || '',
    raw?.secret || '',
    raw?.base_tags || '',
    wearJoined,
    propsJoined,
    contextText || '',
  ].filter(Boolean).join(' ');

  let inferredRole = savedRole || 'civilian';
  let minTier = 2;
  let basis = normTxt(raw?.power_basis || '').slice(0, 120);

  if (COMBAT_BOSS_RE.test(evidenceText)) {
    inferredRole = 'boss';
    minTier = 5;
    if (!basis) basis = 'Efsanevi / Usta Üstü Savaşçı';
  } else if (COMBAT_ELITE_RE.test(evidenceText)) {
    inferredRole = 'elite';
    minTier = 4;
    if (!basis) basis = 'Elit / Kıdemli Savaşçı';
  } else if (COMBAT_TRAINED_RE.test(evidenceText) || savedRole === 'combatant') {
    inferredRole = 'combatant';
    minTier = 3;
    if (!basis) basis = 'Deneyimli / Eğitimli Savaşçı';
  } else if (savedRole === 'elite') {
    minTier = 4;
  } else if (savedRole === 'boss') {
    minTier = 5;
  } else if (CIVILIAN_ONLY_RE.test(evidenceText)) {
    inferredRole = 'civilian';
    minTier = /\b(?:child|elderly|beggar|defenseless)\b|[çc]ocuk|ya[şs]l[ıi]|savunmas[ıi]z/i.test(evidenceText) ? 1 : 2;
    if (!basis) basis = minTier === 1 ? 'Savunmasız / Sivil' : 'Normal Sivil';
  }

  let powerTier = Number.isFinite(rawTier) && rawTier >= 1 && rawTier <= 5 ? Math.round(rawTier) : minTier;
  if (!raw?.power_locked && inferredRole !== 'civilian' && powerTier < minTier) {
    powerTier = minTier;
  }
  return {
    power_tier: Math.round(clampNum(powerTier, 1, 5, minTier)),
    combat_role: inferredRole,
    power_basis: basis || (powerTier >= 3 ? 'Deneyimli / Eğitimli Savaşçı' : 'Normal'),
  };
}

function normalizeCharRecord(raw, fallbackName) {
  const name = raw.name || fallbackName;
  const baseTags = normTxt(raw.base_tags || '');
  const genderTag = inferGenderTag(baseTags, raw.gender_tag);
  const now = new Date().toISOString();
  const bs = raw.body_sheet
    ? {
        image_file: raw.body_sheet.image_file ?? raw.ref_image ?? null,
        body_tags: normTxt(raw.body_sheet.body_tags || baseTags),
        permanent_marks: Array.isArray(raw.body_sheet.permanent_marks) ? raw.body_sheet.permanent_marks.map(normTxt).filter(Boolean) : [],
        transient_marks: Array.isArray(raw.body_sheet.transient_marks) ? raw.body_sheet.transient_marks.map(normTxt).filter(Boolean) : [],
        last_rendered_marks: Array.isArray(raw.body_sheet.last_rendered_marks) ? raw.body_sheet.last_rendered_marks : [],
        version: Number(raw.body_sheet.version) || 0,
        needs_regen: raw.body_sheet.needs_regen ?? !raw.body_sheet.image_file,
        skip_prev_ref: Boolean(raw.body_sheet.skip_prev_ref),
        updated_at: raw.body_sheet.updated_at || now,
      }
    : { ...createEmptyBodySheet(baseTags), image_file: raw.ref_image ?? null, needs_regen: !raw.ref_image };

  const wardrobe = {};
  for (const [k, v] of Object.entries(raw.wardrobe || {})) {
    if (!v) continue;
    const id = v.id || k;
    const rawPieces = Array.isArray(v.pieces) ? v.pieces.map(normTxt).filter(Boolean) : [];
    const normalizedPieces = !v.partial_undressed && rawPieces.length ? splitCompoundGarmentPieces(rawPieces) : rawPieces;
    wardrobe[id] = {
      id,
      label: v.label || id,
      pieces: normalizedPieces,
      accessories: Array.isArray(v.accessories) ? v.accessories.map(normTxt).filter(Boolean) : [],
      condition_tags: Array.isArray(v.condition_tags) ? v.condition_tags.map(normTxt).filter(Boolean) : [],
      base_image_file: v.base_image_file ?? null,
      current_image_file: v.current_image_file ?? v.base_image_file ?? null,
      last_rendered_signature: v.last_rendered_signature || '',
      version: Number(v.version) || 0,
      needs_regen: v.needs_regen ?? !(v.current_image_file || v.base_image_file),
      skip_prev_ref: Boolean(v.skip_prev_ref),
      partial_undressed: Boolean(v.partial_undressed),
      created_at: v.created_at || now,
      updated_at: v.updated_at || now,
    };
  }
  let activeId = raw.active_outfit_id ?? null;
  const isNude = Boolean(raw.is_nude);
  const rawWear = Array.isArray(raw.wear) ? splitCompoundGarmentPieces(raw.wear.map(normTxt).filter(Boolean)) : [];
  if (!isNude && Object.keys(wardrobe).length === 0 && rawWear.length > 0 && !rawWear.every((w) => /^(nude|none|bare)$/i.test(w))) {
    wardrobe.outfit_1 = {
      id: 'outfit_1', label: 'Varsayılan Kıyafet', pieces: rawWear, accessories: [], condition_tags: [],
      base_image_file: null, current_image_file: null, last_rendered_signature: '', version: 0, needs_regen: true, skip_prev_ref: false, partial_undressed: Boolean(raw.partial_undressed),
      created_at: now, updated_at: now,
    };
    activeId = 'outfit_1';
  }
  if (activeId && !wardrobe[activeId]) activeId = Object.keys(wardrobe)[0] || null;
  if (!isNude && !activeId && Object.keys(wardrobe).length > 0) activeId = Object.keys(wardrobe)[0];
  const act = activeId ? wardrobe[activeId] : null;
  const resolvedWear = isNude ? [] : act ? [...act.pieces] : rawWear;
  const powerProfile = raw?.is_player && Number.isFinite(Number(raw?.power_tier))
    ? {
        power_tier: Math.round(clampNum(raw.power_tier, 1, 5, 2)),
        combat_role: ['civilian', 'combatant', 'elite', 'boss'].includes(raw.combat_role) ? raw.combat_role : 'civilian',
        power_basis: normTxt(raw.power_basis || 'Normal'),
      }
    : inferNpcPowerProfile({ ...raw, name, wear: resolvedWear });
  const resolvedTier = powerProfile.power_tier;
  const resolvedXpNext = getXpThresholdForTier(resolvedTier);
  const actCov = act ? analyzeClothingCoverage(act.pieces || [], act.condition_tags || [], genderTag, Boolean(act.partial_undressed)) : null;
  const nudityState = isNude ? 'nude' : (actCov?.isPartial ? 'partial' : 'clothed');
  return {
    name, species: raw.species === 'other' ? 'other' : 'human',
    species_label: normTxt(raw.species_label || ''),
    gender_tag: genderTag, base_tags: baseTags,
    wear: resolvedWear,
    accessories: Array.isArray(raw.accessories) ? raw.accessories.map(normTxt).filter(Boolean) : [],
    marks: Array.isArray(raw.marks) ? raw.marks.map(normTxt).filter(Boolean) : [...bs.permanent_marks],
    props: Array.isArray(raw.props) ? raw.props.map(normTxt).filter(Boolean) : [],
    form: raw.form || { appearing: '', true: '', revealed: false },
    secret: raw.secret || '', personality: raw.personality || '', ref_image: bs.image_file,
    body_sheet: bs, wardrobe, active_outfit_id: isNude ? null : activeId, is_nude: isNude,
    nudity_state: nudityState,
    outfit_modified: Boolean(act && act.condition_tags.length > 0), last_loc: raw.last_loc || '',
    status: raw.status === 'offscreen' ? 'offscreen' : 'present',
    alive: raw.alive !== false,
    condition: normTxt(raw.condition || ''),
    is_player: Boolean(raw.is_player),
    power_tier: resolvedTier,
    combat_role: powerProfile.combat_role,
    power_basis: powerProfile.power_basis,
    power_locked: Boolean(raw.power_locked),
    power_assessed_by_referee: Boolean(raw.power_assessed_by_referee),
    xp: Math.max(0, Math.round(Number(raw.xp) || 0)),
    xp_next: resolvedXpNext,
    skills: normalizeSkillsList(raw.skills),
    xp_log: normalizeXpLog(raw.xp_log),
    last_xp_turn: Math.max(0, Math.round(Number(raw.last_xp_turn) || 0)),
  };
}

function normalizePlayerState(raw) {
  const empty = createEmptyPlayerState();
  if (!raw || typeof raw !== 'object') return empty;
  const injuries = Array.isArray(raw.injuries)
    ? raw.injuries
        .filter((it) => it && typeof it === 'object' && String(it.part || it.effect || '').trim())
        .map((it, idx) => ({
          id: String(it.id || `inj_${idx}_${slugifyId(it.part || 'body')}`),
          part: normTxt(it.part || 'body').slice(0, 48),
          severity: ['minor', 'moderate', 'severe', 'critical'].includes(it.severity) ? it.severity : 'moderate',
          effect: normTxt(it.effect || '').slice(0, 140),
          turn_added: Number(it.turn_added || 0),
        }))
    : [];
  const tier = Math.round(clampNum(raw.power_tier, 1, 5, 2));
  const role = ['civilian', 'combatant', 'elite', 'boss'].includes(raw.combat_role)
    ? raw.combat_role
    : (tier >= 5 ? 'boss' : tier >= 4 ? 'elite' : tier >= 3 ? 'combatant' : 'civilian');
  return {
    alive: raw.alive !== false,
    death_reason: normTxt(raw.death_reason || '').slice(0, 180),
    power_tier: tier,
    combat_role: role,
    power_basis: normTxt(raw.power_basis || '').slice(0, 120),
    xp: Math.max(0, Math.round(Number(raw.xp) || 0)),
    xp_next: getXpThresholdForTier(tier),
    skills: normalizeSkillsList(raw.skills),
    xp_log: normalizeXpLog(raw.xp_log),
    last_xp_turn: Math.max(0, Math.round(Number(raw.last_xp_turn) || 0)),
    power_assessed_by_referee: Boolean(raw.power_assessed_by_referee),
    injuries,
    condition: normTxt(raw.condition || '').slice(0, 120),
  };
}

function normalizeActiveTension(raw) {
  const empty = createEmptyActiveTension();
  if (!raw || typeof raw !== 'object') return empty;
  return {
    stage: Math.round(clampNum(raw.stage, 0, 3, 0)),
    opponent_name: normTxt(raw.opponent_name || '').slice(0, 64),
    opponent_role: normTxt(raw.opponent_role || '').slice(0, 64),
    opponent_power_tier: Math.round(clampNum(raw.opponent_power_tier, 1, 5, 2)),
    threat_weapon_or_means: normTxt(raw.threat_weapon_or_means || '').slice(0, 80),
    explicit_warning_given: Boolean(raw.explicit_warning_given),
    post_warning_violations: Math.max(0, Math.round(Number(raw.post_warning_violations) || 0)),
    reason: normTxt(raw.reason || '').slice(0, 160),
    updated_turn: Number(raw.updated_turn || 0),
  };
}

function normalizeSocialLedger(raw) {
  const empty = createEmptySocialLedger();
  if (!raw || typeof raw !== 'object') return empty;
  const npc_attitudes = {};
  if (raw.npc_attitudes && typeof raw.npc_attitudes === 'object') {
    for (const [k, v] of Object.entries(raw.npc_attitudes)) {
      const name = normTxt(k).slice(0, 64);
      if (!name || !v || typeof v !== 'object') continue;
      npc_attitudes[name] = {
        stance: ['friendly', 'neutral', 'wary', 'hostile', 'romantic', 'fearful'].includes(v.stance) ? v.stance : 'neutral',
        trust_note: normTxt(v.trust_note || '').slice(0, 140),
        grievance_or_debt: normTxt(v.grievance_or_debt || '').slice(0, 140),
        last_interaction_turn: Number(v.last_interaction_turn || 0),
      };
    }
  }
  const VALID_VIS = ['unwitnessed', 'private_target_only', 'local_witnesses', 'authority_reported', 'wide_known'];
  const witness_records = Array.isArray(raw.witness_records)
    ? raw.witness_records
        .filter((w) => w && typeof w === 'object' && String(w.summary || '').trim())
        .slice(-45)
        .map((w, idx) => ({
          id: String(w.id || `wit_${w.turn || 0}_${idx}`),
          turn: Number(w.turn || 0),
          loc: normTxt(w.loc || '').slice(0, 70),
          region_or_group: normTxt(w.region_or_group || '').slice(0, 70),
          summary: normTxt(w.summary || '').slice(0, 180),
          visibility: VALID_VIS.includes(w.visibility) ? w.visibility : 'local_witnesses',
          witnesses: Array.isArray(w.witnesses) ? w.witnesses.map(normTxt).filter(Boolean).slice(0, 8) : [],
          evidence: normTxt(w.evidence || '').slice(0, 100),
          spread_turns: Math.round(clampNum(w.spread_turns, 0, 20, w.visibility === 'authority_reported' ? 1 : 0)),
        }))
    : [];
  return { npc_attitudes, witness_records };
}

function normalizeKeyMemories(raw) {
  if (!Array.isArray(raw)) return [];
  const VALID_VIS = ['unwitnessed', 'private_target_only', 'local_witnesses', 'authority_reported', 'wide_known'];
  return raw
    .filter((m) => m && typeof m === 'object' && String(m.summary || '').trim())
    .slice(-60)
    .map((m, idx) => ({
      id: String(m.id || `km_${m.turn || 0}_${idx}`),
      turn: Number(m.turn || 0),
      importance: ['notable', 'major', 'permanent'].includes(m.importance) ? m.importance : 'notable',
      summary: normTxt(m.summary || '').slice(0, 180),
      entities: Array.isArray(m.entities) ? m.entities.map(normTxt).filter(Boolean).slice(0, 8) : [],
      locations: Array.isArray(m.locations) ? m.locations.map(normTxt).filter(Boolean).slice(0, 4) : [],
      factions: Array.isArray(m.factions) ? m.factions.map(normTxt).filter(Boolean).slice(0, 4) : [],
      visibility: VALID_VIS.includes(m.visibility) ? m.visibility : 'local_witnesses',
    }));
}

function normalizeRegistry(raw, chatId = 'default') {
  const empty = createEmptyRegistry(chatId);
  if (!raw || typeof raw !== 'object') return empty;
  const reg = {
    ...empty,
    ...raw,
    chat_id: String((chatId && chatId !== 'default') ? chatId : (raw.chat_id || chatId || 'default')),
    world: { ...empty.world, ...(raw.world && typeof raw.world === 'object' ? raw.world : {}) },
    characters: {},
    episode_facts: Array.isArray(raw.episode_facts) ? raw.episode_facts : [],
    key_memories: normalizeKeyMemories(raw.key_memories),
    player_state: normalizePlayerState(raw.player_state),
    active_tension: normalizeActiveTension(raw.active_tension),
    social_ledger: normalizeSocialLedger(raw.social_ledger),
    last_referee_decision: raw.last_referee_decision && typeof raw.last_referee_decision === 'object' ? raw.last_referee_decision : null,
    events: Array.isArray(raw.events) ? raw.events : [],
    relationships: raw.relationships && typeof raw.relationships === 'object' ? { ...raw.relationships } : {},
    scenes: Array.isArray(raw.scenes) ? raw.scenes : [],
  };
  for (const [k, v] of Object.entries(raw.characters || {})) {
    if (v && typeof v === 'object') reg.characters[k] = normalizeCharRecord(v, k);
  }
  return reg;
}

function getOrCreateChatRegistry(db, chatId) {
  const ex = db.chats[chatId];
  if (!ex) return (db.chats[chatId] = createEmptyRegistry(chatId));
  return normalizeRegistry(ex, chatId);
}

const mergeAdd = (ex, adds = []) => {
  const out = [...(ex || [])];
  for (const r of adds) { const c = normTxt(r); if (c && !out.some((x) => x.toLowerCase() === c.toLowerCase())) out.push(c); }
  return out;
};
const mergeRem = (ex, rems = []) => {
  if (!rems?.length) return [...(ex || [])];
  const rl = rems.map((r) => normTxt(r).toLowerCase()).filter(Boolean);
  return (ex || []).filter((it) => !rl.some((rem) => it.toLowerCase().includes(rem) || rem.includes(it.toLowerCase())));
};

const GARMENT_FAMILIES = [
  { key: 'outer', re: /\b(?:jacket|coat|cloak|cape|robe|mantle|cardigan|hoodie|shawl|scarf|vest|waistcoat|armor|armour|cuirass|breastplate|chestplate|chest\s*piece|pauldron|overcoat|trench|blazer|haori|parka)\b|(?<![\p{L}\p{N}_])(?:ceket|palto|pelerin|[şs]al|yelek|z[ıi]rh|h[ıi]rka|kaban|mont|atk[ıi])(?![\p{L}\p{N}_])/iu },
  { key: 'top', re: /\b(?:shirt|tunic|blouse|t-?shirt|tee|sweater|pullover|jersey|chemise|camisole|tank\s*top|crop\s*top|bodice|corset|bustier|halter\s*top|tube\s*top|top|upper\s*(?:body|clothes|garment|wear))\b|(?<![\p{L}\p{N}_])(?:g[öo]mle[kğ]|ti[şs][öo]rt|tuni[kğ]|bluz|kazak|korse|b[üu]stiyer|[üu]st(?:[üu]n[üu]|l[üu][ğg]|[üu]ndeki)?)(?![\p{L}\p{N}_])/iu },
  { key: 'bra', re: /\b(?:bra|brassiere|bralette|bikini\s*top|lingerie\s*top|bandeau)\b|(?<![\p{L}\p{N}_])s[üu]tyen(?![\p{L}\p{N}_])/iu },
  { key: 'dress', re: /\b(?:dress|gown|sundress|minidress|jumpsuit|romper|one-?piece|kimono|qipao|hanbok|spacesuit|plugsuit|catsuit|bodysuit|leotard|swimsuit|bikini)\b|(?<![\p{L}\p{N}_])(?:elbise|entari|tulum|mayo)(?![\p{L}\p{N}_])/iu },
  { key: 'lower', re: /\b(?:pants|trousers|jeans|leggings|shorts|skirt|miniskirt|kilt|breeches|culottes|hakama|bottoms?|lower\s*(?:body|clothes|garment|wear))\b|(?<![\p{L}\p{N}_])(?:pantolon|[şs]ort|ete[kğ]|tayt|alt(?:[ıi]n[ıi]|[ıi]ndaki)?)(?![\p{L}\p{N}_])/iu },
  { key: 'panties', re: /\b(?:panties|underwear|briefs|boxers|thong|g-?string|knickers|bikini\s*bottom|lingerie\s*bottom|underpants)\b|(?<![\p{L}\p{N}_])(?:k[üu]lot|i[çc]\s*[çc]ama[şs][ıi]r)(?![\p{L}\p{N}_])/iu },
  { key: 'footwear', re: /\b(?:boots?|shoes?|heels?|high\s*heels?|stiletto|pumps?|sandals?|sneakers?|loafers?|slippers?|flats?|sabatons?|greaves?|footwear)\b|(?<![\p{L}\p{N}_])(?:bot(?:lar)?|ayakkab[ıi]|[çc]izme|topuklu|terlik|sandalet)(?![\p{L}\p{N}_])/iu },
  { key: 'socks', re: /\b(?:socks?|stockings?|tights?|pantyhose|thigh-?highs?|fishnets?|knee-?highs?)\b|(?<![\p{L}\p{N}_])(?:[çc]orap|file\s*[çc]orap)(?![\p{L}\p{N}_])/iu },
];

const UPPER_FULL_RE = /\b(?:shirt|tunic|blouse|t-?shirt|tee|sweater|pullover|jersey|jacket|coat|cloak|cape|robe|mantle|hoodie|cardigan|vest|waistcoat|armor|armour|cuirass|breastplate|chestplate|chest\s*piece|bodice|corset|bustier|halter\s*top|tube\s*top|bodysuit|leotard|catsuit|plugsuit|spacesuit|swimsuit|chemise|camisole|tank\s*top|crop\s*top|top|dress|gown|sundress|minidress|jumpsuit|romper|kimono|haori|qipao|hanbok|uniform|blazer|overcoat|toga|kaftan|tabard)\b/i;
const BRA_RE = /\b(?:bra|brassiere|bralette|bikini(?:\s+top)?|lingerie\s*top|bandeau)\b/i;
const LOWER_FULL_RE = /\b(?:pants|trousers|jeans|leggings|shorts|skirt|miniskirt|kilt|breeches|culottes|hakama|dress|gown|sundress|minidress|jumpsuit|romper|kimono|qipao|hanbok|robe|tunic|toga|kaftan|sarong|wraps?|drapes?|bodysuit|leotard|catsuit|plugsuit|spacesuit|swimsuit|tabard|tights|hose|chaps|loincloth)\b/i;
const PANTIES_RE = /\b(?:panties|underwear|briefs|boxers|thong|g-?string|knickers|bikini(?:\s+bottom)?|lingerie\s*bottom|underpants)\b/i;
const ANY_GARMENT_RE = /\b(?:shirt|tunic|blouse|t-?shirt|tee|sweater|pullover|jersey|jacket|coat|cloak|cape|robe|mantle|hoodie|cardigan|vest|waistcoat|armor|armour|cuirass|breastplate|chestplate|chest\s*piece|bodice|corset|bustier|halter\s*top|tube\s*top|bodysuit|leotard|catsuit|plugsuit|spacesuit|swimsuit|chemise|camisole|tank\s*top|crop\s*top|top|dress|gown|sundress|minidress|jumpsuit|romper|kimono|haori|hakama|obi|qipao|hanbok|blazer|overcoat|bra|brassiere|bralette|bikini|lingerie|pants|trousers|jeans|leggings|shorts|skirt|miniskirt|kilt|breeches|culottes|panties|underwear|briefs|boxers|thong|boots?|shoes?|heels?|sandals?|sneakers?|loafers?|slippers?|flats?|socks?|stockings?|tights?|pantyhose|fishnets?|belt|harness|gloves?|gauntlets?|greaves?|pauldrons?|scarf|hat|helmet|hood|apron|shawl)\b/i;

const COMPOUND_SET_RE = /\b(?:armor\s+set|armour\s+set|leather\s+armor|plate\s+armor|chainmail\s+armor|armor|armour|outfit|ensemble|attire|garb|gear|uniform|suit|tracksuit|clothes|clothing|costume|regalia|vestments|bikini\s+set|lingerie\s+set|set)\b/i;
const SINGLE_GARMENT_PART_RE = /\b(?:boots?|shoes?|heels?|sandals?|sneakers?|loafers?|slippers?|flats?|gloves?|gauntlets?|greaves?|belt|helmet|hood|cape|cloak|bra|panties|underwear|briefs|boxers|skirt|miniskirt|pants|trousers|jeans|shorts|leggings|stockings?|socks?|dress|gown|sundress|minidress|jumpsuit|romper|kimono|haori|hakama|obi|qipao|hanbok|spacesuit|space\s+suit|plugsuit|pilot\s+suit|bodysuit|catsuit|swimsuit|shirt|tunic|blouse|t-?shirt|tee|sweater|jacket|coat|blazer|overcoat|vest|corset|chestplate|cuirass|breastplate)\b/i;

function splitCompoundGarmentPieces(pieces = []) {
  const out = [];
  const pushUnique = (val) => {
    const clean = normTxt(val);
    if (clean && !out.some((x) => x.toLowerCase() === clean.toLowerCase())) out.push(clean);
  };
  for (const raw of pieces || []) {
    const p = normTxt(raw);
    if (!p) continue;
    // Split explicit multi-part phrases like "dark shirt and cargo pants"
    if (/\s+(?:and|&)\s+/i.test(p) && !/\b(?:with|over|under|trim|buttons|buckles|straps|lace|sleeves)\b/i.test(p)) {
      const parts = p.split(/\s+(?:and|&)\s+/i).map(normTxt).filter(Boolean);
      if (parts.length >= 2 && parts.every((seg) => ANY_GARMENT_RE.test(seg))) {
        for (const sub of splitCompoundGarmentPieces(parts)) pushUnique(sub);
        continue;
      }
    }
    if (COMPOUND_SET_RE.test(p) && !SINGLE_GARMENT_PART_RE.test(p)) {
      const isArmor = /\b(?:armor|armour)\b/i.test(p);
      const isSkirtUniform = /\b(?:school\s+uniform|sailor\s+uniform|maid\s+(?:outfit|uniform|costume)|cheerleader)\b/i.test(p);
      const isBikiniSet = /\bbikini\b/i.test(p);
      const isLingerieSet = /\blingerie\b/i.test(p);
      const isFullBodySuit = /\b(?:space\s*suit|flight\s*suit|plug\s*suit|pilot\s*suit|mech\s*suit|dive\s*suit|hazmat\s*suit|cat\s*suit|body\s*suit|jumpsuit)\b/i.test(p);
      if (isFullBodySuit) {
        pushUnique(p);
        continue;
      }
      const prefix = normTxt(
        p
          .replace(/\b(?:armor\s+set|armour\s+set|armor|armour|outfit|ensemble|attire|garb|gear|uniform|suit|tracksuit|clothes|clothing|costume|regalia|vestments|bikini\s+set|lingerie\s+set|set)\b/gi, '')
          .replace(/\s+/g, ' ')
      );
      const pfx = prefix ? `${prefix} ` : '';
      if (isBikiniSet) {
        pushUnique(`${pfx}bikini top`.replace(/\bbikini\s+bikini/i, 'bikini'));
        pushUnique(`${pfx}bikini bottom`.replace(/\bbikini\s+bikini/i, 'bikini'));
      } else if (isLingerieSet) {
        pushUnique(`${pfx}lace bra`);
        pushUnique(`${pfx}matching panties`);
      } else if (isSkirtUniform) {
        pushUnique(`${pfx}blouse`);
        pushUnique(`${pfx}pleated skirt`);
      } else if (isArmor) {
        pushUnique(`${pfx}chestplate`);
        pushUnique(`${pfx}trousers`);
      } else {
        pushUnique(`${pfx}top`);
        pushUnique(`${pfx}trousers`);
      }
      continue;
    }
    pushUnique(p);
  }
  return out;
}

function mergeRemGarments(ex, rems) {
  if (!rems?.length) return [...(ex || [])];
  let cur = [...(ex || [])];
  for (const rawRem of rems) {
    const rem = normTxt(rawRem).toLowerCase();
    if (!rem) continue;
    const directMatched = cur.filter((it) => it.toLowerCase().includes(rem) || rem.includes(it.toLowerCase()));
    if (directMatched.length) {
      cur = cur.filter((it) => !directMatched.includes(it));
      continue;
    }
    const matchedFams = GARMENT_FAMILIES.filter((f) => f.re.test(rem));
    if (!matchedFams.length) continue;
    const isBroadUpper = /\b(?:upper\s*(?:body|clothes|garment|wear)|topless|shirtless)\b|[üu]st[üu]n[üu]|[üu]sts[üu]z|[üu]st\s*[çc][ıi]plak/i.test(rem);
    const isBroadLower = /\b(?:lower\s*(?:body|clothes|garment|wear)|bottomless|pantless)\b|alt[ıi]n[ıi]|alts[ıi]z|alt\s*[çc][ıi]plak/i.test(rem);
    const famKeys = new Set(matchedFams.map((f) => f.key));
    if (isBroadUpper) { famKeys.add('top'); famKeys.add('outer'); famKeys.add('bra'); }
    if (isBroadLower) { famKeys.add('lower'); famKeys.add('panties'); }
    const famMatched = cur.filter((it) => GARMENT_FAMILIES.some((f) => famKeys.has(f.key) && f.re.test(it)));
    if (famMatched.length) {
      cur = cur.filter((it) => !famMatched.includes(it));
    } else if (famKeys.has('top')) {
      const outerFallback = cur.filter((it) => GARMENT_FAMILIES[0].re.test(it));
      if (outerFallback.length) cur = cur.filter((it) => !outerFallback.includes(it));
    }
  }
  return cur;
}

function inferRemovedGarmentsFromText(text) {
  const s = String(text || '');
  const found = [];
  const add = (w) => { const c = normTxt(w).toLowerCase(); if (c && !found.includes(c)) found.push(c); };
  const trRe = /(g[öo]mle[kğ]|ti[şs][öo]rt|tuni[kğ]|bluz|kazak|ceket|palto|pelerin|[şs]al|yelek|z[ıi]rh|korse|s[üu]tyen|k[üu]lot|i[çc]\s*[çc]ama[şs][ıi]r|pantolon|ete[kğ]|[şs]ort|elbise|bot(?:lar)?|ayakkab[ıi]|çizme|[çc]orap|[üu]st[üu]n[üu]|alt[ıi]n[ıi])[^\n.!?]{0,28}(?:[çc][ıi]kar|s[ıi]y[ıi]r|indir|att[ıi]|[çc][öo]zd[üu])/gi;
  let m;
  while ((m = trRe.exec(s)) !== null) add(m[1]);
  const enRe = /(?:took\s+off|removed?|slipped\s+off|pulled\s+off|shed)[^\n.!?]{0,24}\b(shirt|tunic|blouse|t-?shirt|tee|sweater|jacket|coat|cloak|cape|shawl|vest|armor|chest\s*piece|corset|bra|panties|underwear|pants|trousers|jeans|skirt|shorts|dress|gown|boots?|shoes?|socks?|stockings?|top|bottoms?)\b/gi;
  while ((m = enRe.exec(s)) !== null) add(m[1]);
  if (/\b(?:topless|shirtless)\b|[üu]sts[üu]z|[üu]st[üu]\s*[çc][ıi]plak/i.test(s) && !found.length) add('upper clothes');
  if (/\b(?:bottomless|pantless)\b|alts[ıi]z|alt[ıi]\s*[çc][ıi]plak/i.test(s) && !found.length) add('lower clothes');
  return found;
}

function analyzeClothingCoverage(pieces = [], conditionTags = [], genderTag = '', isPartiallyUndressed = false) {
  const clean = (pieces || []).map(normTxt).filter(Boolean);
  const joined = clean.join(', ');
  const condJoined = (conditionTags || []).map(normTxt).join(', ');
  const hasSwimwearPiece = /\b(?:bikini|lingerie)\b/i.test(joined) && !/\b(?:bikini\s*top|bikini\s*bottom)\b/i.test(joined);
  const hasUpperFull = UPPER_FULL_RE.test(joined);
  const hasBra = BRA_RE.test(joined) || hasSwimwearPiece;
  const hasLowerFull = LOWER_FULL_RE.test(joined);
  const hasPanties = PANTIES_RE.test(joined) || hasSwimwearPiece;
  const hasUpper = hasUpperFull || hasBra;
  const hasLower = hasLowerFull || hasPanties;
  const isFemale = String(genderTag || '').includes('girl');
  const explicitTopless = /\b(?:topless|shirtless|bare\s+chest|bare\s+breasts|no\s+shirt|no\s+top|without\s+(?:a\s+)?shirt)\b|[üu]sts[üu]z|[üu]st[üu]\s*[çc][ıi]plak/i.test(condJoined);
  const explicitBottomless = /\b(?:bottomless|pantless|no\s+pants|no\s+skirt|bare\s+lower)\b|alts[ıi]z|alt[ıi]\s*[çc][ıi]plak/i.test(condJoined);
  const explicitExposedBody = /\b(?:exposed\s+skin|naked|nude|completely\s+bare|unclothed)\b/i.test(condJoined);
  // Auto-infer partial undressing if character has footwear/accessories ONLY, or bra/panties/bikini without full outer garments
  const onlyUnderwearOrSwimwear = clean.length > 0 && !hasUpperFull && !hasLowerFull && (hasBra || hasPanties);
  const effectivePartial = Boolean(isPartiallyUndressed) || explicitTopless || explicitBottomless || explicitExposedBody || onlyUnderwearOrSwimwear || (clean.length > 0 && !hasUpper && !hasLower);
  const isTopless = clean.length > 0 && (explicitTopless || (effectivePartial && !hasUpper));
  const isBottomless = clean.length > 0 && (explicitBottomless || (effectivePartial && !hasLower));
  const isAccessoriesOnly = clean.length > 0 && effectivePartial && !hasUpper && !hasLower;
  const isSensitiveOnly = clean.length > 0 && effectivePartial && !isTopless && !isBottomless && ((!hasUpperFull && hasBra) || (!hasLowerFull && hasPanties));
  const isExplicitPartial = isTopless || isBottomless || isAccessoriesOnly;
  const isPartial = isExplicitPartial || isSensitiveOnly;
  return { hasUpperFull, hasBra, hasLowerFull, hasPanties, hasUpper, hasLower, isFemale, isTopless, isBottomless, isAccessoriesOnly, isSensitiveOnly, isExplicitPartial, isPartial };
}

const FOOTWEAR_RE = /\b(boots?|shoes?|heels?|high heels?|stiletto|pumps?|sandals?|sneakers?|loafers?|slippers?|greaves?|sabatons?|flats?|flip-?flops?)\b/i;
const BAREFOOT_RE = /\b(barefoot|bare feet|shoeless|without shoes|no shoes|çıplak ayak|yalınayak|in bed|bathing|bathtub|shower|beach|bikini|swimsuit|pajamas?|nightgown|lingerie|hospital\s+gown|sleeping)\b/i;
// CRITICAL (v7.5.5): OUTFIT_CHANGE_RE MUST match actual dressing/undressing/changing ACTIONS only!
// Never match bare garment nouns like "korse", "bot", "elbise", "altın" (gold!) — merely mentioning existing clothes must NOT trigger outfit redraws or block Card-to-Turn1 ref reuse!
const OUTFIT_CHANGE_RE = /(?:(?:k[ıi]yafet|elbise|giysi|z[ıi]rh|g[öo]mle[kğ]|ti[şs][öo]rt|tuni[kğ]|bluz|kazak|ceket|palto|pelerin|[şs]al|yelek|korse|s[üu]tyen|k[üu]lot|i[çc]\s*[çc]ama[şs][ıi]r|pantolon|ete[kğ]|[şs]ort|bot|ayakkab[ıi]|[çc]izme|[çc]orap|[üu]st[üu]n|alt[ıi]n[ıi])(?:[ıiuü]n[ıiuü]|s[ıi]n[ıi]|ler(?:i|ini)?|i|[ıi])?\s+(?:de[ğg]i[şs]tir|giy(?:di|indi|ip|er|sin|ecek)?|ku[şs]an|[çc][ıi]kar(?:d[ıi]|m[ıi][şs]|ıyor|ip|ıp|t)?|s[ıi]y[ıi]r|indir(?:di|ip)?|att[ıi]|[çc][öo]zd[üu]|yok\s+oldu|kayboldu)|(?:yeni|ba[şs]ka|farkl[ıi])\s+(?:bir\s+)?(?:k[ıi]yafet|elbise|giysi|z[ıi]rh|tak[ıi]m)|\b(?:soyun(?:du|uyor|up|mu[şs])|[üu]st[üu]n[üu]\s+de[ğg]i[şs]|k[ıi]yafet\s+de[ğg]i[şs])|\b(?:changed?\s+(?:her|his|their)?\s*(?:clothes|outfit)|changed?\s+into|put\s+on\s+(?:a|an|her|his|their|the|new)|putting\s+on|wearing\s+a\s+new|switched?\s+(?:to|into)?\s*(?:a\s+new\s+)?outfit|took\s+off|taking\s+off|removed?\s+(?:her|his|their|the)\s+(?:clothes|shirt|dress|jacket|coat|armor|pants|skirt|bra|panties|corset|boots)|slipped\s+(?:off|into)|pulled\s+off\s+(?:her|his|their|the)|stripped|undress(?:ed|ing)?|topless|shirtless|bottomless|disappearance\s+of\s+clothes|clothes\s+(?:vanished|disappeared|are\s+gone|dissolved))\b)/i;
const PUT_ON_CLOTHES_RE = /(?:(?:yeni|ba[şs]ka|farkl[ıi])\s+(?:bir\s+)?(?:k[ıi]yafet|elbise|giysi|z[ıi]rh|tak[ıi]m)|k[ıi]yafet(?:ini|lerini|i)?\s*de[ğg]i[şs]|(?:elbise|g[öo]mle[kğ]|tuni[kğ]|bluz|ceket|z[ıi]rh|pantolon|ete[kğ]|k[ıi]yafet|pelerin|ti[şs][öo]rt|gecelik|bornoz|mayo|bikini|tak[ıi]m|[üu]niforma)(?:sini|s[ıi]n[ıi]|ini|[ıi]n[ıi]|ni|n[ıi]|ler(?:ini)?)?\s*(?:giy(?:indi|di|ip)?|ku[şs]an|[üu]zerine\s+ge[çc]ir)|changed?\s+(?:her|his|their)?\s*(?:clothes|outfit)|changed?\s+into|put\s+on\s+(?:a|an|her|his|their|the|new)|putting\s+on|slipped\s+into|switched?\s+(?:to|into)\s+(?:a|an|her|his|their|new)?\s*(?:outfit|dress|clothes|armor))/i;
const PARTIAL_UNDRESS_RE = /(?:sadece\s+[^\n.!?]{0,36}(?:[çc][ıi]kar|s[ıi]y[ıi]r|indir|att[ıi])|(?:g[öo]mle[kğ]|ti[şs][öo]rt|tuni[kğ]|bluz|kazak|ceket|palto|pelerin|[şs]al|yelek|z[ıi]rh|korse|s[üu]tyen|k[üu]lot|pantolon|ete[kğ]|[şs]ort|bot(?:lar)?|ayakkab[ıi](?:lar)?|[çc]izme(?:ler)?|[çc]orap(?:lar)?|[üu]st[üu]n[üu]|alt[ıi]n[ıi])[^\n.!?]{0,28}(?:[çc][ıi]kar|s[ıi]y[ıi]r|indir|att[ıi]|[çc][öo]zd[üu])|\b(?:only\s+(?:took\s+off|removed?|stripped)|(?:took\s+off|removed?|slipped\s+off|pulled\s+off|shed)\s+(?:only\s+)?(?:her|his|their|the)?\s*(?:[a-z]+\s+){0,2}(?:shirt|tunic|blouse|t-?shirt|tee|sweater|jacket|coat|cloak|cape|shawl|vest|armor|chest\s*piece|corset|bra|panties|underwear|pants|trousers|jeans|skirt|shorts|boots?|shoes?|socks?|stockings?|top|bottoms?)|topless|shirtless|bottomless|pantless|half-?naked|half-?nude)\b|[üu]sts[üu]z|[üu]st[üu]\s*[çc][ıi]plak|alt[ıi]\s*[çc][ıi]plak|yar[ıi]\s*[çc][ıi]plak)/i;
const OUTFIT_DAMAGE_RE = /(?:y[ıi]rt(?:[ıi]ld[ıi]|[ıi]k|t[ıi]|arak)|par[çc]ala(?:nd[ıi]|d[ıi])|d[üu]ğme(?:ler)?(?:i|ini)?\s*(?:[çc][öo]z|a[çc])|fermuar(?:[ıi]n[ıi]|[ıi])?\s*(?:indir|a[çc])|torn\s+(?:clothes|dress|shirt|fabric)|ripped\s+(?:clothes|dress|shirt|fabric)|shredded\s+(?:clothes|armor)|tattered|unbuttoned|unzipped|half[-\s]*off)/i;
const COLLECTIVE_ALL_NUDE_RE = /(?<!if\s+|imagine\s+if\s+)(?:\b(?:all\s+(?:characters?|of\s+them|people|present)\s+(?:are|were)\s+(?:completely\s+)?(?:naked|nude|unclothed)|everyone\s+(?:is|was)\s+(?:completely\s+)?(?:naked|nude|unclothed)|everybody\s+(?:is|was)\s+(?:completely\s+)?(?:naked|nude|unclothed)|all\s+clothes\s+(?:are\s+|were\s+)?(?:gone|vanished|disappeared)|clothes\s+of\s+everyone\s+(?:vanished|disappeared))\b|(?:hepsi|ikisi\s+de|herkes|[üu][çc][üu]\s+de)\s+(?:tamamen\s+)?(?:[çc][ıi]plak|[çc][ıi]r[ıi]l[çc][ıi]plak|soyundu)|[üu]zerlerindeki\s+(?:t[üu]m\s+)?k[ıi]yafetler\s+(?:yok\s+oldu|kayboldu))/i;
const SCENE_ALL_NUDE_RE = COLLECTIVE_ALL_NUDE_RE;
const CHAR_NUDE_RE = /(?:\b(?:completely\s+nude|completely\s+naked|totally\s+naked|totally\s+nude|fully\s+nude|fully\s+naked|completely\s+unclothed|entirely\s+(?:nude|naked|unclothed)|naked\s+body|nude\s+body|stripped\s+completely\s+(?:naked|bare)|wearing\s+nothing\s+at\s+all|without\s+a\s+stitch\s+of\s+clothing|empty\s+space\s+where\s+(?:her|his|their)?\s*clothes\s+were)\b|[çc][ıi]r[ıi]l[çc][ıi]plak|tamamen\s+(?:[çc][ıi]plak|soyundu)|hi[çc]bir\s+[şs]ey\s+giym)/i;
const RESTRAINT_ACC_RE = /\b(?:shackles?|chains?|manacles?|handcuffs?|cuffs?|collar|choker|leash|blindfold|gag|rings?|necklace|pendant|bracelet|anklet|earrings?)\b/i;
const isStandaloneAccessory = (w) => RESTRAINT_ACC_RE.test(w) && !ANY_GARMENT_RE.test(w);

function buildCharNameMatcher(charName = '') {
  const clean = String(charName || '').replace(/[_-]+/g, ' ').trim();
  if (!clean) return null;
  const parts = clean.split(/\s+/).filter((w) => w.length >= 2);
  if (!parts.length) return null;
  const fullPat = parts.map(escapeRegex).join('\\s+');
  const firstUsable = parts.length > 1 && !HONORIFIC_PREFIX_RE.test(parts[0]) && parts[0].length >= 3
    ? escapeRegex(parts[0])
    : '';
  const pattern = firstUsable ? `(?:${fullPat}|${firstUsable})` : fullPat;
  return buildUnicodeWordRe(pattern, 'giu');
}

function isCharExplicitlyNudeInText(charName, text = '') {
  const raw = String(text || '').trim();
  if (!raw || !charName) return false;
  const clauses = raw.split(/(?<=[.!?\n,;])\s+|(?:\bama\b|\bfakat\b|\bbut\b|\bwhile\b)/i);
  for (const sent of clauses) {
    if (!CHAR_NUDE_RE.test(sent)) continue;
    if (/\b(?:still\s+(?:clothed|dressed)|keeps?\s+(?:his|her|their)\s+clothes|fully\s+clothed|not\s+(?:naked|nude))\b|hala\s+giyinik|k[ıi]yafetlerini\s+[çc][ıi]karmad[ıi]/i.test(sent)) {
      continue;
    }
    const nameRe = buildCharNameMatcher(charName);
    if (!nameRe) continue;
    let m;
    while ((m = nameRe.exec(sent)) !== null) {
      const idx = m.index;
      const afterName = sent.slice(idx + m[0].length);
      const beforeName = sent.slice(0, idx);
      // Turkish observer suffix (e.g. "Muna çırılçıplak Berk'in önünde durdu") -> Berk is NOT the nude subject
      const isObserverCase = /^['’]?(?:[ıiuü]n|n[ıiuü]n|e|a|ye|ya|de|da|te|ta|den|dan|ten|tan)\b/iu.test(afterName)
        && !/^['’]?(?:[ıiuü]n|n[ıiuü]n)\s+(?:k[ıi]yafet|giysi|elbise|z[ıi]rh|v[üu]cud|beden)/i.test(afterName);
      if (isObserverCase && CHAR_NUDE_RE.test(beforeName)) continue;
      const fwdWindow = sent.slice(idx, idx + m[0].length + 80);
      const backWindow = sent.slice(Math.max(0, idx - 40), idx + m[0].length);
      if (CHAR_NUDE_RE.test(fwdWindow) || CHAR_NUDE_RE.test(backWindow)) {
        return true;
      }
    }
  }
  return false;
}

const EXPLICIT_LEAVE_RE = /(?:odadan\s+(?:[çc][ıi]kt[ıi]|ayr[ıi]ld[ıi]|uzakla[şs]t[ıi])|kap[ıi]dan\s+[çc][ıi]kt[ıi]|handan\s+[çc][ıi]kt[ıi]|yanlar[ıi]ndan\s+(?:ayr[ıi]ld[ıi]|uzakla[şs]t[ıi])|ortamdan\s+ayr[ıi]ld[ıi]|[çc]ekip\s+gitti|ko[şs]arak\s+ka[çc]t[ıi]|h[ıi]zla\s+uzakla[şs]t[ıi]|geride\s+b[ıi]rak[ıi]p\s+gitti|\b(?:left\s+the\s+room|walked\s+out|stepped\s+out|walked\s+away|left\s+them|departed|stormed\s+out|ran\s+away|fled\s+the\s+room|went\s+upstairs|teleported\s+away)\b)/i;

function didCharacterExplicitlyLeave(charName, storyContext = '') {
  const raw = String(storyContext || '').trim();
  if (!raw || !charName) return false;
  const sentences = raw.split(/(?<=[.!?\n])\s+/);
  for (const sent of sentences) {
    if (!EXPLICIT_LEAVE_RE.test(sent)) continue;
    const nameRe = buildCharNameMatcher(charName);
    if (!nameRe) continue;
    let m;
    while ((m = nameRe.exec(sent)) !== null) {
      const beforeName = sent.slice(Math.max(0, m.index - 24), m.index);
      const afterName = sent.slice(m.index + m[0].length);
      if (/\b(?:from|away\s+from|leaving|behind)\s+$/i.test(beforeName)) continue;
      if (/^['’]?(?:[ıiuü]n|n[ıiuü]n)\s+(?:yan[ıi]ndan|odadan|evden)/i.test(afterName)) continue;
      return true;
    }
  }
  return false;
}

function ensureFootwear(pieces, charObj, ctx = '') {
  const clean = (pieces || []).map(normTxt).filter(Boolean);
  if (!clean.length) return clean;
  const joined = clean.join(', ');
  if (FOOTWEAR_RE.test(joined) || BAREFOOT_RE.test(`${joined} ${ctx}`)) return clean;
  if (clean.length === 1 && /\b(?:sadece|yaln[ıi]zca|only\s+(?:a|an|her|his|their|wearing))\b/i.test(ctx)) return clean;
  if (/\b(?:hospital\s+gown|patient\s+gown|spacesuit|space\s+suit|plugsuit|catsuit|bodysuit|swimsuit|bikini)\b/i.test(joined)) return clean;
  const isF = String(charObj?.gender_tag || '').includes('girl');
  const isDress = /\b(gown|dress|skirt|corset)\b/i.test(joined);
  const out = [...clean];
  if (isF && isDress && !/\b(stockings?|tights?|pantyhose|socks?|fishnets?|leggings?)\b/i.test(joined)) out.push('sheer dark stockings');
  out.push(isF ? (isDress ? 'fitted dark heeled leather boots' : 'dark leather ankle boots') : 'sturdy dark leather boots');
  return out;
}

function extractHairPhrase(text) {
  const m = normTxt(text).match(/\b(?:(?:very\s+long|waist-length|shoulder-length|chin-length|short|long|flowing|silky|spiky|messy|wavy|curly|straight|braided|tousled|tied)\s+){0,3}(?:jet[\s-]*black|raven|black|ash[\s-]*blonde|golden[\s-]*blonde|platinum[\s-]*blonde|dirty[\s-]*blonde|blonde|crimson[\s-]*red|fiery[\s-]*red|red|auburn|copper|ginger|chestnut[\s-]*brown|dark[\s-]*brown|light[\s-]*brown|brunette|brown|silver[\s-]*white|snow[\s-]*white|silver|white|grey|gray|violet|purple|pink|blue|green|dark)\s+(?:wavy\s+|curly\s+|straight\s+|messy\s+)?hair\b/i);
  return m ? normTxt(m[0]) : '';
}

function extractEyePhrase(text) {
  const m = normTxt(text).match(/\b(?:(?:piercing|sharp|bright|luminous|warm|cold|expressive|narrow|soft|glowing|vivid|deep|pale)\s+){0,2}(?:heterochromatic|ice[\s-]*blue|sky[\s-]*blue|ocean[\s-]*blue|blue|emerald[\s-]*green|emerald|green|amber|golden|gold|hazel|dark[\s-]*brown|brown|crimson|red|violet|purple|silver|grey|gray|black|yellow|orange)\s+eyes?\b/i);
  return m ? normTxt(m[0]) : '';
}

function extractIdentityAnchorTags(baseTags, fantasy = null) {
  const raw = normTxt(baseTags || '');
  if (!raw) return '';
  const identitySegRe = /\b(?:hair|locks|braids?|ponytail|pigtails|twin-?tails|bun|bangs|fringe|bob|curls?|mane|eyes?|irises?|pupils?|gaze|heterochromia|skin|complexion|freckles|scar|scars|tattoo|mole|beard|stubble|mustache|glasses|monocle|ears?|tail|horns?|wings?|fangs?|tusks?|scales?|antlers?|claws?|cybernetic|prosthetic|chrome|metallic|visor|android|cyborg|halo)\b/i;
  const redundantBuildRe = /^\s*(?:\d+\s*cm|tall|short|petite|slender|athletic|muscular|proportional|young\s+adult|adult|man|woman|girl|boy|female|male|\d+\s*years?\s*old)\s*$/i;
  const fantasyList = Array.isArray(fantasy?.traits) ? fantasy.traits.map((t) => t.toLowerCase()) : [];

  const parts = raw.split(/[,;]+/).map(normTxt).filter(Boolean);
  const kept = [];
  const pushClean = (seg) => {
    // Strip trailing clothing clauses if the LLM wrote natural prose like "long black hair wearing a red dress"
    const cleanClause = normTxt(String(seg || '').replace(/\s+\b(?:wearing|dressed\s+in|clad\s+in|in\s+a)\b[^,;.]*$/i, ''));
    if (!cleanClause || redundantBuildRe.test(cleanClause)) return;
    if (ANY_GARMENT_RE.test(cleanClause) && !identitySegRe.test(cleanClause)) return;
    const low = cleanClause.toLowerCase();
    if (fantasyList.some((ft) => ft === low || (low.length <= ft.length + 2 && ft.includes(low)))) return;
    if (!kept.some((k) => k.toLowerCase() === low || k.toLowerCase().includes(low))) kept.push(cleanClause);
  };

  for (const part of parts) {
    if (identitySegRe.test(part)) pushClean(part);
  }
  const hairFallback = extractHairPhrase(raw);
  const eyeFallback = extractEyePhrase(raw);
  if (hairFallback && !kept.some((k) => /\bhair\b/i.test(k))) pushClean(hairFallback);
  if (eyeFallback && !kept.some((k) => /\beyes?\b/i.test(k))) pushClean(eyeFallback);

  return kept.join(', ');
}

function getHeightProfile(c) {
  const isM = String(c?.gender_tag || '').includes('boy');
  const bodyOnly = String(c?.body_sheet?.body_tags || '');
  const s = `${bodyOnly} ${c?.base_tags || ''}`;
  const cmM = s.match(/(?:^|[\s,.;:()-])([89]\d|1\d\d|2[0-6]\d)\s*(?:cm|santim)\b/i);
  const mM = !cmM ? s.match(/(?:^|[\s,.;:()-])(1[.,]([2-9]\d)|2[.,]([0-5]\d))\s*(?:m\b|metre|meter|boyunda|tall)/i) : null;
  let cm = cmM ? parseInt(cmM[1], 10) : mM ? Math.round(parseFloat(mM[1].replace(',', '.')) * 100) : null;
  if (!cm) {
    // Strip hair/garment phrases like "short brown hair", "short skirt", "short sleeves", "short beard" before height keyword checks!
    const heightSafe = s.replace(/\bshort[\s-]+(?:[\w-]+\s+){0,2}(?:hair|beard|stubble|skirt|shorts|sleeves?|dress|jacket|coat|cape|cloak|boots?|dagger|sword|blade|bow|nails|ears|tail|fringe|bangs|cut)\b/gi, '');
    if (/\b(very tall|towering|giant|devasa)\b/i.test(heightSafe)) cm = isM ? 192 : 178;
    else if (/\b(tall|long-legged|uzun boylu)\b/i.test(heightSafe)) cm = isM ? 185 : 174;
    else if (/\b(petite|tiny|minyon|ufak tefek)\b/i.test(heightSafe)) cm = 148;
    else if (/\b(short\s+(?:stature|build|frame|height|man|woman|girl|boy|figure|person)|compact\s+(?:build|stature|frame)|k[ıi]sa\s+boylu)\b/i.test(heightSafe)) cm = isM ? 164 : 156;
    else cm = isM ? 182 : 165;
  }
  if (cm >= 178) return { cm, shortLabel: isM ? `tall ${cm}cm athletic build` : `tall ${cm}cm slender figure` };
  if (cm <= 156) return { cm, shortLabel: isM ? `short ${cm}cm compact build` : `very petite ${cm}cm slender figure` };
  return { cm, shortLabel: `${cm}cm proportional build` };
}

function extractFantasyProfile(c) {
  const noun = inferNoun(c?.gender_tag, c?.base_tags);
  const s = `${c?.base_tags || ''} ${c?.body_sheet?.body_tags || ''} ${c?.form?.revealed ? c.form.true : c?.form?.appearing || ''}`;
  const traits = [];
  const add = (t) => { if (!traits.includes(t)) traits.push(t); };
  if (/(?:cat|feline)\s*ears?|kedi\s*kulak|catgirl|neko/i.test(s)) add('cat ears');
  if (/(?:cat|feline)\s*tail|kedi\s*kuyru|catgirl|neko/i.test(s)) add('long cat tail');
  if (/fox\s*ears?|tilki\s*kulak|foxgirl|kitsune/i.test(s)) add('fox ears');
  if (/fox\s*tails?|tilki\s*kuyru|foxgirl|kitsune/i.test(s)) add('fluffy fox tail');
  if (/wolf\s*ears?|kurt\s*kulak|werewolf/i.test(s)) add('wolf ears');
  if (/wolf\s*tail|kurt\s*kuyru/i.test(s)) add('fluffy wolf tail');
  if (/(?:bunny|rabbit)\s*ears?|tav[şs]an\s*kulak/i.test(s)) add('rabbit ears');
  if (/(?:bunny|rabbit)\s*tail|tav[şs]an\s*kuyru/i.test(s)) add('fluffy rabbit tail');
  if (!traits.some((t) => t.includes('ears')) && /(?:elf|elven|pointed)\s*ears?|elf\s*kulak|sivri\s*kulak|\belf\b(?!-?(?:forged|made|crafted))/i.test(s)) add('long pointed elf ears');
  const sNoFalseHorns = s.replace(/\b(?:horn-rimmed|drinking\s+horn|fog\s*horn|war\s*horn)\b/gi, '');
  if (/\b(?:(?:demon|devil|dragon|curved|ram|goat)\s+)?horns?\b|\bsuccubus\b|boynuz/i.test(sNoFalseHorns)) {
    add(/dragon|ejderha/i.test(s) ? 'curved dragon horns' : 'curved demon horns');
  }
  if (/(?:demon|devil|succubus)\s*tail|[şs]eytan\s*kuyru|succubus/i.test(s)) add('thin demon tail with spade tip');
  if (/(?:dragon|reptilian)\s*tail|ejderha\s*kuyru/i.test(s)) add('scaled dragon tail');
  if (/(?:bat|demon|dragon|leathery)\s*wings?|yarasa\s*kanat|ejderha\s*kanad|succubus/i.test(s)) {
    add(/dragon|ejderha/i.test(s) ? 'large leathery dragon wings' : 'leathery bat-like demon wings');
  }
  if (/(?:feathered|angel)\s*wings?|melek\s*kanad/i.test(s)) add('large feathered angel wings');
  if (/\b(?:android|cyborg|robot|automaton)\b|\b(?:cybernetic\s+(?:arm|leg|eye|limbs?|implant)|metallic\s+skin|chrome\s+plating|optic\s+visor)\b/i.test(s)) {
    add('cybernetic prosthetic details');
  }
  const hasUnusualSkin = /\b(?:blue|red|crimson|green|emerald|purple|violet|obsidian|grey|gray|ashen|silver|metallic|chrome|scaled)\s+skin\b|cybernetic|android|robot/i.test(s);
  return {
    traits,
    traitSummary: traits.join(', '),
    hasDemiHuman: traits.length > 0,
    hasUnusualSkin,
    hasTail: traits.some((t) => t.includes('tail')),
    demiNoun: traits.length > 0 ? (/\bandroid|cyborg|robot\b/i.test(s) ? noun : `demi-human ${noun}`) : noun,
  };
}

function findMatchingOutfitId(ch, label, pieces = []) {
  const list = Object.values(ch.wardrobe || {});
  if (!list.length) return null;
  const targetCov = pieces.length ? analyzeClothingCoverage(pieces, [], ch.gender_tag) : null;
  if (label && !pieces.length) {
    const cl = String(label).trim().toLowerCase();
    const m = list.find((o) => o.label.toLowerCase() === cl || o.id.toLowerCase() === slugifyId(cl));
    if (m) return m.id;
  }
  if (label && pieces.length) {
    const cl = String(label).trim().toLowerCase();
    const m = list.find((o) => {
      if (o.label.toLowerCase() !== cl && o.id.toLowerCase() !== slugifyId(cl)) return false;
      const oCov = analyzeClothingCoverage(o.pieces || [], o.condition_tags || [], ch.gender_tag);
      return oCov.hasUpper === targetCov.hasUpper && oCov.hasLower === targetCov.hasLower && Math.abs((o.pieces || []).length - pieces.length) <= 1;
    });
    if (m) return m.id;
  }
  if (pieces.length) {
    const ts = new Set(pieces.map((p) => p.toLowerCase().trim()));
    for (const o of list) {
      const oCov = analyzeClothingCoverage(o.pieces || [], o.condition_tags || [], ch.gender_tag);
      if (oCov.hasUpper !== targetCov.hasUpper || oCov.hasLower !== targetCov.hasLower || oCov.isTopless !== targetCov.isTopless || oCov.isBottomless !== targetCov.isBottomless) continue;
      const ov = (o.pieces || []).filter((p) => ts.has(p.toLowerCase().trim())).length;
      if (ov >= Math.max(1, Math.ceil(Math.max((o.pieces || []).length, pieces.length) * 0.75))) return o.id;
    }
  }
  return null;
}

const STANCE_LADDER = ['hostile', 'wary', 'neutral', 'friendly', 'romantic'];

function inferInitialNpcStance(ch, cardDescFull = '', storyContext = '') {
  const charSnippet = `${extractCharacterFocusedSnippet(cardDescFull, ch?.name)} ${extractCharacterFocusedSnippet(storyContext, ch?.name)} ${ch?.personality || ''} ${ch?.secret || ''}`;
  if (/\b(?:hostile|rival|enemy|hate|despise|glare|snarl|loathe|adversary|antagonist)\b|d[üu][şs]man|rakip|nefret|[öo]fke|ters\s+bak|tiksin/i.test(charSnippet)) {
    return { stance: 'hostile', note: 'Düşmanca/rakip tutum; baskı ve aşağılamaya sert direnir.' };
  }
  if (/\b(?:friendly|ally|warm|trusting|devoted|loyal)\b|dost|m[üu]ttefik|sad[ıi]k/i.test(charSnippet)) {
    return { stance: 'friendly', note: 'Başlangıçta dostane; ancak onur ve sınır ihlalini kabul etmez.' };
  }
  if (/\b(?:terrified|frightened|cowering)\b|korkmu[şs]|[üu]rkm[üu][şs]/i.test(charSnippet) && ch?.combat_role === 'civilian') {
    return { stance: 'fearful', note: 'Ürkmüş sivil tutum.' };
  }
  return {
    stance: 'wary',
    note: ch?.combat_role !== 'civilian' ? 'Eğitimli/gururlu savaşçı; emir ve hakarete boyun eğmez.' : 'Yabancıya karşı temkinli; kendi iradesine sahip.',
  };
}

function resolveBoundedNpcStance(prevStance, requestedStance, opts = {}) {
  const validStances = ['friendly', 'neutral', 'wary', 'hostile', 'romantic', 'fearful'];
  const prev = validStances.includes(prevStance) ? prevStance : 'wary';
  const req = validStances.includes(requestedStance) ? requestedStance : prev;
  const { coerced = false, boundaryTouch = false, tensionActive = false } = opts;

  const isNonRomanticTouch = boundaryTouch && prev !== 'romantic';
  if (coerced || isNonRomanticTouch) {
    const prevIdx = prev === 'fearful' ? 1 : STANCE_LADDER.indexOf(prev);
    const reqIdx = req === 'fearful' ? 1 : STANCE_LADDER.indexOf(req);
    const stepDownIdx = prev === 'romantic' ? 1 : Math.max(0, prevIdx - 1);
    const targetIdx = Math.min(stepDownIdx, reqIdx >= 0 ? reqIdx : stepDownIdx);
    if (req === 'fearful' && prev !== 'romantic' && prevIdx <= 1) return 'fearful';
    return STANCE_LADDER[Math.max(0, Math.min(1, targetIdx))];
  }

  if (tensionActive) {
    if (req === 'fearful' && prev !== 'romantic') return 'fearful';
    const prevIdx = prev === 'fearful' ? 1 : STANCE_LADDER.indexOf(prev);
    const reqIdx = STANCE_LADDER.indexOf(req);
    if (reqIdx === -1) return prev;
    return STANCE_LADDER[Math.min(prevIdx, reqIdx)];
  }

  // Calm turn: at most +1 step up the ladder per turn (hostile -> wary -> neutral -> friendly -> romantic)
  if (req === 'fearful') {
    return prev === 'romantic' ? prev : 'fearful';
  }
  const prevIdx = prev === 'fearful' ? 1 : STANCE_LADDER.indexOf(prev);
  const reqIdx = STANCE_LADDER.indexOf(req);
  if (prevIdx === -1 || reqIdx === -1) return req;
  if (reqIdx > prevIdx) {
    return STANCE_LADDER[Math.min(STANCE_LADDER.length - 1, prevIdx + 1)];
  }
  return STANCE_LADDER[reqIdx];
}

function applyPass2Delta(prevReg, rawDelta, storyContext = '', userContext = {}) {
  const delta = normalizePass2Delta(rawDelta);
  const reg = JSON.parse(JSON.stringify(prevReg));
  const cardDescFull = String(userContext?.characterCard?.description || '').trim();
  const cardNameFull = String(userContext?.characterCard?.name || '').trim();
  const userNameCandidate = String(userContext?.userPersona?.name || userContext?.userName || '').trim();
  const userMsgText = String(userContext?.userMsg || '').trim();
  reg.turn_count = (reg.turn_count || 0) + 1;
  if (delta.is_world_setup) {
    reg.lore_initialized = true;
    if (delta.world_lore_summary && !reg.world.lore) reg.world.lore = String(delta.world_lore_summary).trim();
  }
  const incLoc = normTxt(delta.loc || '').split(/\s+[-–—]\s+/)[0].slice(0, 70);
  if (incLoc && (!reg.loc || delta.location_changed === true)) reg.loc = incLoc;
  if (delta.pose) reg.pose = normTxt(delta.pose);
  if (Array.isArray(delta.scenes) && delta.scenes.length) {
    reg.scenes = delta.scenes.slice(0, 2);
    const la = delta.scenes[delta.scenes.length - 1]?.camera_angle;
    if (la) reg.last_camera_angle = String(la);
  }

  const seen = new Set();
  for (const item of delta.present_characters || []) {
    const rawName = String(item.name || '').trim().replace(/\s+/g, '_');
    if (!rawName || isPlaceholderPersonaName(rawName)) continue;
    const safeName = findCanonicalCharKey(reg.characters, rawName) || rawName;
    seen.add(safeName);
    let ch = reg.characters[safeName];
    const isNew = !ch;
    const rawWear = Array.isArray(item.wear_set)
      ? item.wear_set.map(normTxt).filter((w) => w && !/^(nude|none|bare|unclothed)$/i.test(w))
      : [];

    if (!ch) {
      const gTag = inferGenderTag(item.base_tags || '', item.gender_tag || '');
      const baseTags = normTxt(item.base_tags || '');
      const bodyTags = normTxt(item.body_details || baseTags);
      // Demi-humans (elves, catgirls, foxgirls, demons, vampires, angels) are ALWAYS humanoid ('human'), never 'other'!
      const isHumanoid = gTag === '1girl' || gTag === '1boy' || /\b(elf|elven|demi-?human|human|woman|man|girl|boy|catgirl|foxgirl|wolfgirl|demon|angel|vampire|dwarf|orc|succubus)\b/i.test(`${baseTags} ${bodyTags}`);
      ch = normalizeCharRecord(
        {
          name: safeName,
          species: item.species === 'other' && rawWear.length === 0 && !isHumanoid ? 'other' : 'human',
          gender_tag: gTag,
          base_tags: baseTags,
          body_sheet: { ...createEmptyBodySheet(bodyTags), needs_regen: true },
          wardrobe: {},
          active_outfit_id: null,
          is_nude: false,
          last_loc: reg.loc,
          status: 'present',
        },
        safeName
      );
      reg.characters[safeName] = ch;
    } else {
      if (!ch.base_tags && item.base_tags) ch.base_tags = normTxt(item.base_tags);
      if (!ch.body_sheet.body_tags && (item.body_details || item.base_tags)) ch.body_sheet.body_tags = normTxt(item.body_details || item.base_tags);
    }

    ch.status = 'present';
    if (reg.loc) ch.last_loc = reg.loc;
    if (item.body_marks_remove?.length) ch.body_sheet.permanent_marks = mergeRem(ch.body_sheet.permanent_marks, item.body_marks_remove);
    if (item.body_marks_add?.length) {
      const perm = item.body_marks_add.map(normTxt).filter((m) => m && !/\b(sweat|blush|tears|glow|sparks|messy)\b/i.test(m));
      ch.body_sheet.permanent_marks = mergeAdd(ch.body_sheet.permanent_marks, perm);
    }
    ch.marks = [...ch.body_sheet.permanent_marks];
    if (!ch.body_sheet.image_file) ch.body_sheet.needs_regen = true;

    if (item.accessories_remove?.length) ch.accessories = mergeRem(ch.accessories, item.accessories_remove);
    if (item.accessories_add?.length) ch.accessories = mergeAdd(ch.accessories, item.accessories_add);

    const sceneTextJoined = (delta.scenes || [])
      .map((sc) => `${sc.spatial_layout || ''} ${sc.action_expression || ''} ${sc.gaze_direction || ''}`)
      .join(' ');
    const charPlaceText = (delta.scenes || [])
      .flatMap((sc) => sc.character_placements || [])
      .filter((p) => p?.name && (p.name.toLowerCase() === safeName.toLowerCase() || (findCanonicalCharKey(reg.characters, p.name) || '').toLowerCase() === safeName.toLowerCase()))
      .map((p) => `${p.position_and_posture || ''} ${p.expression_and_gaze || ''}`)
      .join(' ');
    const sceneForcesAllNude = COLLECTIVE_ALL_NUDE_RE.test(sceneTextJoined) || COLLECTIVE_ALL_NUDE_RE.test(storyContext);
    const charForcedNude = CHAR_NUDE_RE.test(`${item.posture || ''} ${charPlaceText}`) || isCharExplicitlyNudeInText(safeName, storyContext);
    const storyHasPutOn = PUT_ON_CLOTHES_RE.test(storyContext);
    const storyHasPartialUndress = PARTIAL_UNDRESS_RE.test(storyContext);

    let action = item.outfit_action || (isNew && rawWear.length ? 'new_outfit' : 'keep');
    const wearNonAcc = rawWear.filter((w) => !isStandaloneAccessory(w));
    const wearAccOnly = rawWear.filter((w) => isStandaloneAccessory(w));
    if (wearAccOnly.length) ch.accessories = mergeAdd(ch.accessories, wearAccOnly);
    if (isNew && action === 'keep' && !sceneForcesAllNude && !charForcedNude) action = 'new_outfit';

    let effectiveWearRemove = Array.isArray(item.wear_remove) ? item.wear_remove.map(normTxt).filter(Boolean) : [];
    const effectiveWearAdd = Array.isArray(item.wear_add) ? item.wear_add.map(normTxt).filter(Boolean) : [];

    // Guard 1: Protect partial undressing & outfit changes from mistaken "undress_nude"
    if (action === 'undress_nude') {
      if (storyHasPutOn && wearNonAcc.length > 0 && !sceneForcesAllNude && !charForcedNude) {
        action = 'new_outfit';
      } else if (!sceneForcesAllNude && !charForcedNude && !ch.is_nude && ch.active_outfit_id && ch.wardrobe?.[ch.active_outfit_id]) {
        const curPieces = ch.wardrobe[ch.active_outfit_id].pieces || [];
        if (effectiveWearRemove.length > 0 && mergeRemGarments(curPieces, effectiveWearRemove).length > 0) {
          action = 'modify';
        } else if (storyHasPartialUndress) {
          const inferred = inferRemovedGarmentsFromText(storyContext);
          if (inferred.length > 0 && mergeRemGarments(curPieces, inferred).length > 0) {
            effectiveWearRemove = inferred;
            action = 'modify';
          } else if (wearNonAcc.length > 0 && wearNonAcc.length < curPieces.length) {
            action = 'modify';
          }
        }
      }
    } else if (action === 'keep' && (sceneForcesAllNude || charForcedNude) && !storyHasPutOn && !storyHasPartialUndress) {
      action = 'undress_nude';
    } else if (action === 'modify' && (sceneForcesAllNude || charForcedNude) && !storyHasPutOn && !storyHasPartialUndress && !effectiveWearRemove.length && !effectiveWearAdd.length && !wearNonAcc.length) {
      action = 'undress_nude';
    }

    const wearSet =
      wearNonAcc.length && action !== 'modify'
        ? ensureFootwear(splitCompoundGarmentPieces(wearNonAcc), ch, `${reg.world?.lore || ''} ${storyContext}`)
        : [...wearNonAcc];

    const hasWard = !isNew && Object.keys(ch.wardrobe || {}).length > 0;
    if (hasWard && (action === 'new_outfit' || action === 'switch_outfit')) {
      const activeObj = ch.active_outfit_id ? ch.wardrobe[ch.active_outfit_id] : null;
      const isSubsetOfActive =
        activeObj &&
        wearNonAcc.length > 0 &&
        wearNonAcc.length < (activeObj.pieces || []).length &&
        wearNonAcc.every((w) => (activeObj.pieces || []).some((p) => p.toLowerCase().includes(w.toLowerCase()) || w.toLowerCase().includes(p.toLowerCase())));
      if (isSubsetOfActive && storyHasPartialUndress && !storyHasPutOn) {
        action = 'modify';
      } else {
        const mid = findMatchingOutfitId(ch, item.outfit_label, wearSet);
        if (mid && ch.wardrobe[mid]) {
          ch.active_outfit_id = mid; ch.is_nude = false; ch.wear = [...ch.wardrobe[mid].pieces]; action = 'keep';
        } else if (!OUTFIT_CHANGE_RE.test(storyContext) && !ch.is_nude && ch.active_outfit_id) {
          action = 'keep';
        }
      }
    }
    if (hasWard && action === 'modify' && !OUTFIT_DAMAGE_RE.test(storyContext) && !OUTFIT_CHANGE_RE.test(storyContext) && !effectiveWearRemove.length && !effectiveWearAdd.length && !item.outfit_condition_add?.length && !item.outfit_condition_remove?.length) {
      action = 'keep';
    }

    if (action === 'undress_nude') {
      ch.is_nude = true; ch.nudity_state = 'nude'; ch.active_outfit_id = null; ch.wear = [];
    } else if (action === 'new_outfit' || action === 'switch_outfit' || (wearSet.length > 0 && Object.keys(ch.wardrobe).length === 0)) {
      if (wearSet.length > 0) {
        const mid = findMatchingOutfitId(ch, item.outfit_label, wearSet);
        if (mid && ch.wardrobe[mid]) {
          ch.active_outfit_id = mid; ch.is_nude = false; ch.wear = [...ch.wardrobe[mid].pieces];
        } else {
          const n = Object.keys(ch.wardrobe).length + 1;
          const label = item.outfit_label || `Kıyafet ${n}`;
          const slug = slugifyId(label, `outfit_${n}`);
          const id = ch.wardrobe[slug] ? `${slug}_${n}` : slug;
          const now = new Date().toISOString();
          ch.wardrobe[id] = {
            id, label, pieces: wearSet, accessories: [...ch.accessories], condition_tags: [],
            base_image_file: null, current_image_file: null, last_rendered_signature: '', version: 0,
            needs_regen: true, skip_prev_ref: false, created_at: now, updated_at: now,
          };
          ch.active_outfit_id = id; ch.is_nude = false; ch.wear = [...wearSet];
        }
      } else if (isNew && ch.species !== 'other') {
        const fb = ['dark fitted tunic', 'dark tailored trousers', 'leather belt', 'sturdy dark leather boots'];
        const now = new Date().toISOString();
        ch.wardrobe.outfit_1 = {
          id: 'outfit_1', label: item.outfit_label || 'Varsayılan Kıyafet', pieces: fb, accessories: [], condition_tags: [],
          base_image_file: null, current_image_file: null, last_rendered_signature: '', version: 0,
          needs_regen: true, skip_prev_ref: false, created_at: now, updated_at: now,
        };
        ch.active_outfit_id = 'outfit_1'; ch.is_nude = false; ch.wear = [...fb];
      }
    } else if (action === 'modify') {
      if (ch.is_nude) {
        const putOnPieces = effectiveWearAdd.length ? effectiveWearAdd : wearNonAcc;
        if (putOnPieces.length > 0) {
          const n = Object.keys(ch.wardrobe).length + 1;
          const label = item.outfit_label || `Kısmi Kıyafet ${n}`;
          const slug = slugifyId(label, `outfit_${n}`);
          const id = ch.wardrobe[slug] ? `${slug}_${n}` : slug;
          const now = new Date().toISOString();
          const putOnCov = analyzeClothingCoverage(putOnPieces, item.outfit_condition_add || [], ch.gender_tag, true);
          ch.wardrobe[id] = {
            id, label, pieces: putOnPieces, accessories: [...ch.accessories],
            condition_tags: (item.outfit_condition_add || []).map(normTxt).filter(Boolean),
            base_image_file: null, current_image_file: null, last_rendered_signature: '', version: 0,
            needs_regen: true, skip_prev_ref: true, partial_undressed: putOnCov.isPartial, created_at: now, updated_at: now,
          };
          ch.active_outfit_id = id; ch.is_nude = false; ch.wear = [...putOnPieces];
        }
      } else if (ch.active_outfit_id && ch.wardrobe[ch.active_outfit_id]) {
        const act = ch.wardrobe[ch.active_outfit_id];
        const prevLen = (act.pieces || []).length;
        let nextPieces = [...(act.pieces || [])];
        let removedAny = false;
        if (wearNonAcc.length && !effectiveWearAdd.length && !effectiveWearRemove.length) {
          nextPieces = [...wearNonAcc];
          removedAny = nextPieces.length < prevLen || nextPieces.join('|').toLowerCase() !== (act.pieces || []).join('|').toLowerCase();
        } else {
          if (effectiveWearRemove.length) {
            const afterRem = mergeRemGarments(nextPieces, effectiveWearRemove);
            if (afterRem.length < nextPieces.length) removedAny = true;
            nextPieces = afterRem;
          }
          if (effectiveWearAdd.length) nextPieces = mergeAdd(nextPieces, effectiveWearAdd);
        }
        if (nextPieces.length === 0) {
          // Last garment removed -> cleanly transition to full nudity without erasing stored outfit pieces
          ch.is_nude = true;
          ch.nudity_state = 'nude';
          ch.active_outfit_id = null;
          ch.wear = [];
        } else {
          act.pieces = nextPieces;
          if (removedAny) {
            act.skip_prev_ref = true;
            act.partial_undressed = true;
          } else if (effectiveWearAdd.length) {
            const covNow = analyzeClothingCoverage(nextPieces, [], ch.gender_tag, true);
            if (covNow.hasUpperFull && covNow.hasLowerFull) {
              act.partial_undressed = false;
              act.condition_tags = (act.condition_tags || []).filter((t) => !/\b(?:topless|shirtless|bottomless|pantless|bare\s+chest|bare\s+breasts)\b/i.test(t));
            }
          }
          if (item.outfit_condition_remove?.length) act.condition_tags = mergeRem(act.condition_tags, item.outfit_condition_remove);
          if (item.outfit_condition_add?.length) act.condition_tags = mergeAdd(act.condition_tags, item.outfit_condition_add);
          act.updated_at = new Date().toISOString();
          ch.wear = [...act.pieces];
          const postCov = analyzeClothingCoverage(act.pieces, act.condition_tags, ch.gender_tag, Boolean(act.partial_undressed));
          ch.nudity_state = postCov.isPartial ? 'partial' : 'clothed';
          if (!act.current_image_file || computeOutfitSig(act) !== act.last_rendered_signature) act.needs_regen = true;
        }
      }
    }
    if (ch.is_nude) {
      ch.nudity_state = 'nude';
    } else if (ch.active_outfit_id && ch.wardrobe?.[ch.active_outfit_id]) {
      const a = ch.wardrobe[ch.active_outfit_id];
      const covA = analyzeClothingCoverage(a.pieces || [], a.condition_tags || [], ch.gender_tag, Boolean(a.partial_undressed));
      ch.nudity_state = covA.isPartial ? 'partial' : 'clothed';
    } else {
      ch.nudity_state = 'clothed';
    }

    if (item.props_remove?.length) ch.props = mergeRem(ch.props, item.props_remove);
    if (item.props_add?.length) ch.props = mergeAdd(ch.props, item.props_add);
    if (item.form_revealed && !ch.form.revealed) {
      ch.form.revealed = true;
      if (item.base_tags && normTxt(item.base_tags).toLowerCase() !== ch.base_tags.toLowerCase()) {
        ch.form.true = normTxt(item.base_tags);
        ch.base_tags = normTxt(item.base_tags);
        ch.body_sheet.needs_regen = true;
      } else if (ch.is_nude || ch.species === 'other') {
        ch.body_sheet.needs_regen = true;
      }
    }
    if (item.alive === false) {
      ch.alive = false;
    } else if (item.posture && /\b(?:dead|corpse|killed|slain|decapitated|lifeless\s+body)\b/i.test(item.posture) && !ch.is_player) {
      ch.alive = false;
    }
    ch.outfit_modified = Boolean(ch.active_outfit_id && ch.wardrobe[ch.active_outfit_id]?.condition_tags?.length);

    // v8.0.0: Consolidated single-call Pass 2 power/skill calibration + Warrior Tier 3+ baseline
    const isPlayerChar = Boolean(ch.is_player) || (userNameCandidate && !isPlaceholderPersonaName(userNameCandidate) && safeName.toLowerCase().replace(/[\s_-]+/g, '') === userNameCandidate.toLowerCase().replace(/[\s_-]+/g, ''));
    const charCardHint = cardNameFull && safeName.toLowerCase().includes(cardNameFull.toLowerCase().split(/\s+/)[0] || '')
      ? `${cardNameFull}: ${cardDescFull}`
      : extractCharacterFocusedSnippet(cardDescFull, safeName);
    const storyCharHint = extractCharacterFocusedSnippet(storyContext, safeName);
    const inferredProf = inferNpcPowerProfile(
      {
        ...ch,
        wear: ch.wear,
        props: ch.props,
        posture: item.posture || '',
      },
      `${charCardHint} ${storyCharHint} ${item.posture || ''}`
    );

    if (item.initial_skills?.length && (!ch.skills || ch.skills.length === 0)) {
      ch.skills = normalizeSkillsList(item.initial_skills.map((s) => ({
        name: s,
        mastery: (item.power_tier || ch.power_tier || inferredProf.power_tier) >= 4 ? 'Yetkin' : 'Temel',
        practice_xp: (item.power_tier || ch.power_tier || inferredProf.power_tier) >= 4 ? 90 : 30,
        source: 'Pass 2 Başlangıç',
      })));
    }

    if (isPlayerChar) {
      ch.is_player = true;
      const psNow = normalizePlayerState(reg.player_state);
      if (!ch.power_locked && !psNow.power_assessed_by_referee && (item.power_tier || item.combat_role || item.power_basis)) {
        const pRole = item.combat_role || inferredProf.combat_role || psNow.combat_role || 'civilian';
        let pTier = item.power_tier || inferredProf.power_tier || psNow.power_tier || 2;
        if (pRole !== 'civilian' && pTier < 3) pTier = Math.max(3, inferredProf.power_tier);
        reg.player_state.power_tier = pTier;
        reg.player_state.combat_role = pRole;
        reg.player_state.power_basis = item.power_basis || inferredProf.power_basis || psNow.power_basis;
        reg.player_state.xp_next = getXpThresholdForTier(pTier);
        if (ch.skills?.length && (!reg.player_state.skills || !reg.player_state.skills.length)) {
          reg.player_state.skills = [...ch.skills];
        }
        reg.player_state.power_assessed_by_referee = true;
        ch.power_assessed_by_referee = true;
      }
      ch.power_tier = normalizePlayerState(reg.player_state).power_tier;
      ch.combat_role = normalizePlayerState(reg.player_state).combat_role;
      ch.power_basis = normalizePlayerState(reg.player_state).power_basis || ch.power_basis;
    } else if (!ch.power_locked) {
      const explicitRole = ['civilian', 'combatant', 'elite', 'boss'].includes(item.combat_role) ? item.combat_role : '';
      const explicitTier = Number.isFinite(Number(item.power_tier)) && Number(item.power_tier) >= 1 && Number(item.power_tier) <= 5
        ? Math.round(Number(item.power_tier))
        : null;
      const mergedRole = explicitRole && explicitRole !== 'civilian'
        ? explicitRole
        : (inferredProf.combat_role !== 'civilian' ? inferredProf.combat_role : (explicitRole || ch.combat_role || inferredProf.combat_role));
      let mergedTier = explicitTier || ch.power_tier || inferredProf.power_tier || 2;
      if (mergedRole !== 'civilian' && mergedTier < 3) {
        mergedTier = Math.max(3, inferredProf.power_tier);
      } else if (inferredProf.power_tier > mergedTier) {
        mergedTier = inferredProf.power_tier;
      }
      ch.power_tier = mergedTier;
      ch.combat_role = mergedRole;
      ch.power_basis = item.power_basis || ch.power_basis || inferredProf.power_basis;
      ch.xp_next = getXpThresholdForTier(ch.power_tier);
      if (explicitTier !== null || explicitRole || item.power_basis || item.initial_skills?.length) {
        ch.power_assessed_by_referee = true;
      }
    }
  }

  for (const c of Object.values(reg.characters)) {
    if (seen.has(c.name)) continue;
    if (c.status === 'offscreen') continue;
    if (delta.location_changed === true || didCharacterExplicitlyLeave(c.name, storyContext)) {
      c.status = 'offscreen';
    } else {
      // Keep side characters present in the same location unless they explicitly left
      c.status = 'present';
      if (reg.loc) c.last_loc = reg.loc;
    }
  }
  const allPresentNames = Object.values(reg.characters || {})
    .filter((c) => c && c.status !== 'offscreen' && c.alive !== false && !isPlaceholderPersonaName(c.name))
    .map((c) => c.name);
  if (Array.isArray(reg.scenes) && reg.scenes.length && allPresentNames.length) {
    for (const sc of reg.scenes) {
      const existing = Array.isArray(sc.characters) ? [...sc.characters] : [];
      if (sc.shot_type === 'close-up' && existing.length === 1) continue;
      for (const pn of allPresentNames) {
        if (existing.length >= 4) break;
        const alreadyIn = existing.some((n) => (findCanonicalCharKey(reg.characters, n) || n).toLowerCase() === pn.toLowerCase());
        if (!alreadyIn) existing.push(pn);
      }
      sc.characters = existing.slice(0, 4);
    }
  }
  if (delta.episode_fact?.trim()) {
    reg.episode_facts.push({ id: `fact_${reg.turn_count}_${Date.now()}`, turn: reg.turn_count, characters: [...seen], summary: delta.episode_fact.trim(), createdAt: new Date().toISOString() });
    if (reg.episode_facts.length > 60) reg.episode_facts = reg.episode_facts.slice(-60);
  }

  // v7.6.0: Apply compact behavioral, physical injury, tension, witness, and key memory delta
  reg.player_state = normalizePlayerState(reg.player_state);
  reg.active_tension = normalizeActiveTension(reg.active_tension);
  reg.social_ledger = normalizeSocialLedger(reg.social_ledger);
  reg.key_memories = normalizeKeyMemories(reg.key_memories);

  const refDec = userContext?.refereeDecision && typeof userContext.refereeDecision === 'object' ? userContext.refereeDecision : null;
  const nonObjectUserMsg = String(userMsgText || '')
    .replace(/\b(?:grab|grabbed|touch|touched|pin|pinned)\s+(?:my|the|a|an|this|that)\s+(?:pack|backpack|bag|sword|blade|knife|gun|door|handle|cup|mug|glass|map|stone|crystal|book|wall|table|chair|railing|rope|lantern)\b/gi, '')
    .replace(/\b(?:kneel|kneeled|kneeling)\s+(?:by|beside|near|next\s+to)\s+(?:the|a|my|her|his)\s+(?:fire|river|stream|bed|corpse|body|injured|wounded|altar|table)\b/gi, '');
  const coercedThisTurn = Boolean(nonObjectUserMsg && COERCION_DOMINATION_RE.test(nonObjectUserMsg));
  const boundaryTouchRaw = Boolean(nonObjectUserMsg && BOUNDARY_TOUCH_RE.test(nonObjectUserMsg));
  const nu = delta.narrative_update;
  if (nu && typeof nu === 'object') {
    if (nu.player_alive === false) {
      reg.player_state.alive = false;
      reg.player_state.death_reason = normTxt(nu.death_reason || reg.player_state.death_reason || 'Ölümcül darbe').slice(0, 180);
      reg.active_tension.stage = 3;
      reg.active_tension.updated_turn = reg.turn_count;
    } else if (nu.player_alive === true && reg.player_state.alive === true) {
      reg.player_state.alive = true;
    }
    if (Number.isFinite(Number(nu.player_power_tier)) && Number(nu.player_power_tier) >= 1 && Number(nu.player_power_tier) <= 5) {
      reg.player_state.power_tier = Math.round(Number(nu.player_power_tier));
      reg.player_state.xp_next = getXpThresholdForTier(reg.player_state.power_tier);
    }
    if (nu.player_power_basis) {
      reg.player_state.power_basis = normTxt(nu.player_power_basis).slice(0, 120);
    }
    if (nu.player_condition !== undefined && String(nu.player_condition).trim()) {
      reg.player_state.condition = normTxt(nu.player_condition).slice(0, 120);
    }
    if (Array.isArray(nu.injuries_heal) && nu.injuries_heal.length) {
      const healRe = nu.injuries_heal.map((p) => normTxt(p).toLowerCase()).filter(Boolean);
      reg.player_state.injuries = reg.player_state.injuries.filter((inj) => {
        const partLow = inj.part.toLowerCase();
        return !healRe.some((h) => {
          if (partLow === h) return true;
          const hSide = /\b(left|right|sol|sa[ğg])\b/i.exec(h)?.[1]?.toLowerCase() || '';
          const pSide = /\b(left|right|sol|sa[ğg])\b/i.exec(partLow)?.[1]?.toLowerCase() || '';
          if (pSide && !hSide) return false;
          return partLow.includes(h) || h.includes(partLow);
        });
      });
    }
    if (Array.isArray(nu.injuries_add) && nu.injuries_add.length) {
      for (const addInj of nu.injuries_add) {
        const part = normTxt(addInj?.part || '').slice(0, 48);
        const effect = normTxt(addInj?.effect || '').slice(0, 140);
        if (!part && !effect) continue;
        const sev = ['minor', 'moderate', 'severe', 'critical'].includes(addInj?.severity) ? addInj.severity : 'moderate';
        const existingIdx = reg.player_state.injuries.findIndex((i) => i.part.toLowerCase() === (part || 'body').toLowerCase());
        const item = {
          id: `inj_${reg.turn_count}_${slugifyId(part || 'body')}`,
          part: part || 'body',
          severity: sev,
          effect: effect || `${part} injury`,
          turn_added: reg.turn_count,
        };
        if (existingIdx >= 0) reg.player_state.injuries[existingIdx] = item;
        else reg.player_state.injuries.push(item);
      }
      if (reg.player_state.injuries.length > 8) reg.player_state.injuries = reg.player_state.injuries.slice(-8);
    }

    if (nu.tension_stage !== undefined && nu.tension_stage !== null && Number.isFinite(Number(nu.tension_stage))) {
      const st = Math.round(clampNum(nu.tension_stage, 0, 3, 0));
      reg.active_tension = {
        stage: st,
        opponent_name: st === 0 ? '' : normTxt(nu.tension_opponent || reg.active_tension.opponent_name || '').slice(0, 64),
        opponent_role: st === 0 ? '' : normTxt(nu.tension_opponent_role || reg.active_tension.opponent_role || '').slice(0, 64),
        opponent_power_tier: Number.isFinite(Number(nu.tension_opponent_power)) && Number(nu.tension_opponent_power) >= 1
          ? Math.round(clampNum(nu.tension_opponent_power, 1, 5, 2))
          : reg.active_tension.opponent_power_tier || 2,
        threat_weapon_or_means: st === 0 ? '' : normTxt(nu.tension_weapon || reg.active_tension.threat_weapon_or_means || '').slice(0, 80),
        explicit_warning_given: st === 0 ? false : Boolean(nu.explicit_warning_given ?? (st >= 2 ? true : reg.active_tension.explicit_warning_given)),
        post_warning_violations: st === 0 ? 0 : Math.max(0, Number(reg.active_tension.post_warning_violations) || 0),
        reason: st === 0 ? '' : normTxt(nu.tension_reason || reg.active_tension.reason || '').slice(0, 160),
        updated_turn: reg.turn_count,
      };
    }
  }

  // Deterministic Referee Tension & Lethality Lock (cannot be downgraded or forgotten by Pass 2 LLM)
  if (refDec && refDec.triggered) {
    reg.last_referee_decision = refDec;
    if (refDec.fatal_for_player === true) {
      reg.player_state.alive = false;
      reg.player_state.death_reason = normTxt(refDec.binding_directive || reg.player_state.death_reason || 'Ölümcül darbe').slice(0, 180);
      reg.active_tension = {
        ...reg.active_tension,
        stage: 3,
        opponent_name: normTxt(refDec.opponent_name || reg.active_tension.opponent_name || '').slice(0, 64),
        opponent_role: normTxt(refDec.opponent_role || reg.active_tension.opponent_role || '').slice(0, 64),
        opponent_power_tier: Math.round(clampNum(refDec.opponent_power_tier || reg.active_tension.opponent_power_tier, 1, 5, 2)),
        threat_weapon_or_means: normTxt(refDec.threat_weapon_or_means || reg.active_tension.threat_weapon_or_means || 'ölümcül darbe').slice(0, 80),
        explicit_warning_given: true,
        post_warning_violations: Math.max(reg.active_tension.post_warning_violations || 0, Number(refDec.post_warning_violations || 0)),
        updated_turn: reg.turn_count,
      };
    } else if (refDec.category === 'tactical_escape') {
      const escStage = Math.max(0, Math.round(Number(refDec.stage ?? 0)));
      reg.active_tension.stage = escStage;
      if (escStage === 0) {
        reg.active_tension.explicit_warning_given = false;
        reg.active_tension.post_warning_violations = 0;
      }
      reg.active_tension.updated_turn = reg.turn_count;
    } else if (Number(refDec.stage) >= 2) {
      reg.active_tension = {
        ...reg.active_tension,
        stage: Math.max(reg.active_tension.stage || 0, Math.round(Number(refDec.stage))),
        opponent_name: normTxt(refDec.opponent_name || reg.active_tension.opponent_name || '').slice(0, 64),
        opponent_role: normTxt(refDec.opponent_role || reg.active_tension.opponent_role || '').slice(0, 64),
        opponent_power_tier: Math.round(clampNum(refDec.opponent_power_tier || reg.active_tension.opponent_power_tier, 1, 5, 2)),
        threat_weapon_or_means: normTxt(refDec.threat_weapon_or_means || reg.active_tension.threat_weapon_or_means || 'silahlı tehdit').slice(0, 80),
        explicit_warning_given: Boolean(refDec.explicit_warning_given ?? true),
        post_warning_violations: Math.max(reg.active_tension.post_warning_violations || 0, Number(refDec.post_warning_violations || 0)),
        reason: normTxt(reg.active_tension.reason || refDec.binding_directive || '').slice(0, 160),
        updated_turn: reg.turn_count,
      };
    }
  } else if (POINT_BLANK_LETHAL_RE.test(storyContext) && reg.active_tension.stage < 2 && reg.player_state.alive !== false) {
    reg.active_tension.stage = 2;
    reg.active_tension.explicit_warning_given = true;
    reg.active_tension.updated_turn = reg.turn_count;
  }

  const tensionActiveThisTurn = Boolean(
    reg.active_tension?.stage > 0 ||
    prevReg?.active_tension?.stage > 0 ||
    (refDec?.triggered && ['social_boundary', 'coercion_or_demand', 'authority_defiance', 'combat_clash'].includes(refDec.category))
  );

  const presentNpcNames = Object.values(reg.characters || {})
    .filter((c) => c && c.status !== 'offscreen' && !c.is_player && c.alive !== false && !isPlaceholderPersonaName(c.name))
    .map((c) => c.name);
  const explicitlyNamedTargets = presentNpcNames.filter((n) => {
    const re = buildCharNameMatcher(n);
    return re ? re.test(userMsgText || '') : false;
  });
  const isNpcAddressedForBoundaryOrCoercion = (npcName) => {
    if (refDec?.opponent_name && isSameSeedCharacterName(npcName, refDec.opponent_name)) return true;
    if (explicitlyNamedTargets.length > 0) {
      return explicitlyNamedTargets.some((n) => isSameSeedCharacterName(npcName, n));
    }
    return presentNpcNames.length <= 1;
  };

  if (nu && typeof nu === 'object') {
    if (Array.isArray(nu.npc_updates) && nu.npc_updates.length) {
      for (const np of nu.npc_updates) {
        const rawNpcName = normTxt(np?.name || '').slice(0, 64);
        if (!rawNpcName || isPlaceholderPersonaName(rawNpcName)) continue;
        const canonicalNpcKey = findCanonicalCharKey(reg.characters, rawNpcName) || rawNpcName.replace(/\s+/g, '_');
        const targetChar = reg.characters[canonicalNpcKey] || null;
        if (targetChar?.is_player) continue;
        if (targetChar && !targetChar.power_locked) {
          if (['civilian', 'combatant', 'elite', 'boss'].includes(np?.combat_role)) {
            targetChar.combat_role = np.combat_role;
          }
          if (Number.isFinite(Number(np?.power_tier)) && Number(np.power_tier) >= 1 && Number(np.power_tier) <= 5) {
            const requestedTier = Math.round(Number(np.power_tier));
            targetChar.power_tier = targetChar.combat_role && targetChar.combat_role !== 'civilian'
              ? Math.max(3, requestedTier)
              : requestedTier;
          }
        }
        const prevAtt = reg.social_ledger.npc_attitudes[canonicalNpcKey] || null;
        const baseline = prevAtt?.stance || inferInitialNpcStance(targetChar || { name: canonicalNpcKey }, cardDescFull, storyContext).stance;
        const targeted = isNpcAddressedForBoundaryOrCoercion(canonicalNpcKey);
        const isCoercedForNpc = coercedThisTurn && targeted;
        const isBoundaryForNpc = ((boundaryTouchRaw && targeted) || (refDec?.category === 'social_boundary' && targeted)) && baseline !== 'romantic';
        const boundedStance = resolveBoundedNpcStance(baseline, np?.stance, {
          coerced: isCoercedForNpc,
          boundaryTouch: isBoundaryForNpc,
          tensionActive: tensionActiveThisTurn && targeted,
        });
        reg.social_ledger.npc_attitudes[canonicalNpcKey] = {
          stance: boundedStance,
          trust_note: normTxt(np?.note || prevAtt?.trust_note || '').slice(0, 140),
          grievance_or_debt: normTxt(
            np?.grievance_or_debt ||
            prevAtt?.grievance_or_debt ||
            ((isCoercedForNpc || isBoundaryForNpc) ? 'Zorlama/rızasız temas girişimine tepki duyuyor' : '')
          ).slice(0, 140),
          last_interaction_turn: reg.turn_count,
        };
      }
    }

    if (nu.key_memory && typeof nu.key_memory === 'object' && String(nu.key_memory.summary || '').trim()) {
      const km = nu.key_memory;
      const summary = normTxt(km.summary).slice(0, 180);
      const VALID_VIS = ['unwitnessed', 'private_target_only', 'local_witnesses', 'authority_reported', 'wide_known'];
      const vis = VALID_VIS.includes(km.visibility) ? km.visibility : 'local_witnesses';
      const entities = Array.isArray(km.entities) && km.entities.length
        ? km.entities.map(normTxt).filter(Boolean).slice(0, 8)
        : [...seen];
      const locations = Array.isArray(km.locations) && km.locations.length
        ? km.locations.map(normTxt).filter(Boolean).slice(0, 4)
        : (reg.loc ? [reg.loc] : []);
      const factions = Array.isArray(km.factions) ? km.factions.map(normTxt).filter(Boolean).slice(0, 4) : [];
      const dup = reg.key_memories.find((m) => m.summary.toLowerCase() === summary.toLowerCase());
      if (!dup) {
        reg.key_memories.push({
          id: `km_${reg.turn_count}_${Date.now()}`,
          turn: reg.turn_count,
          importance: ['notable', 'major', 'permanent'].includes(km.importance) ? km.importance : 'notable',
          summary,
          entities,
          locations,
          factions,
          visibility: vis,
        });
        if (reg.key_memories.length > 60) {
          // Prune lowest-importance oldest memories first while preserving permanent ones
          const perms = reg.key_memories.filter((m) => m.importance === 'permanent').slice(-30);
          const others = reg.key_memories.filter((m) => m.importance !== 'permanent').slice(-(60 - perms.length));
          reg.key_memories = [...perms, ...others].sort((a, b) => a.turn - b.turn);
        }
      }
      // Mirror witness record when social/criminal/protective/conflict visibility matters
      const witnesses = Array.isArray(km.witnesses) ? km.witnesses.map(normTxt).filter(Boolean).slice(0, 8) : [];
      const regionGroup = normTxt(km.region_or_group || factions[0] || reg.loc || '').slice(0, 70);
      const evidence = normTxt(km.evidence || '').slice(0, 100);
      reg.social_ledger.witness_records.push({
        id: `wit_${reg.turn_count}_${Date.now()}`,
        turn: reg.turn_count,
        loc: reg.loc || locations[0] || '',
        region_or_group: regionGroup,
        summary,
        visibility: vis,
        witnesses,
        evidence,
        spread_turns: vis === 'authority_reported' ? 1 : 0,
      });
      if (reg.social_ledger.witness_records.length > 45) {
        reg.social_ledger.witness_records = reg.social_ledger.witness_records.slice(-45);
      }
    }
  }

  // v7.8.0: Deterministic Attitude & Coercion Resistance Fallback so NPCs NEVER stay invisible/empty in npc_attitudes
  for (const ch of Object.values(reg.characters || {})) {
    if (!ch || ch.status === 'offscreen' || ch.is_player || isPlaceholderPersonaName(ch.name)) continue;
    if (userNameCandidate && !isPlaceholderPersonaName(userNameCandidate) && ch.name.toLowerCase().replace(/[\s_-]+/g, '') === userNameCandidate.toLowerCase().replace(/[\s_-]+/g, '')) {
      ch.is_player = true;
      continue;
    }
    if (!reg.social_ledger.npc_attitudes[ch.name]) {
      const initInf = inferInitialNpcStance(ch, cardDescFull, storyContext);
      const targeted = isNpcAddressedForBoundaryOrCoercion(ch.name);
      const isCoercedForNpc = coercedThisTurn && targeted;
      const isBoundaryForNpc = ((boundaryTouchRaw && targeted) || (refDec?.category === 'social_boundary' && targeted)) && initInf.stance !== 'romantic';
      const resolvedInit = resolveBoundedNpcStance(initInf.stance, initInf.stance, {
        coerced: isCoercedForNpc,
        boundaryTouch: isBoundaryForNpc,
        tensionActive: tensionActiveThisTurn && targeted,
      });
      reg.social_ledger.npc_attitudes[ch.name] = {
        stance: resolvedInit,
        trust_note: initInf.note,
        grievance_or_debt: (isCoercedForNpc || isBoundaryForNpc) && initInf.stance !== 'friendly' ? 'Oyuncu baskı/aşağılama/rızasız temas girişiminde bulundu' : '',
        last_interaction_turn: reg.turn_count,
      };
    } else if (coercedThisTurn || (boundaryTouchRaw && reg.social_ledger.npc_attitudes[ch.name].stance !== 'romantic')) {
      const targeted = isNpcAddressedForBoundaryOrCoercion(ch.name);
      const att = reg.social_ledger.npc_attitudes[ch.name];
      if (targeted && att.last_interaction_turn < reg.turn_count) {
        att.stance = resolveBoundedNpcStance(att.stance, att.stance, {
          coerced: coercedThisTurn,
          boundaryTouch: boundaryTouchRaw && att.stance !== 'romantic',
          tensionActive: tensionActiveThisTurn,
        });
        if (!att.grievance_or_debt) {
          att.grievance_or_debt = 'Baskı/emir/rızasız temas girişimine öfke duyuyor';
        }
        att.last_interaction_turn = reg.turn_count;
      }
    }
  }

  // v7.9.0: Tough & Fair XP Bar + Skill Learning Progression (Player + Side Characters)
  const progEvents = Array.isArray(nu?.progression_events) ? nu.progression_events : [];
  if (progEvents.length) {
    evaluateAndApplyCharacterXp(reg, progEvents, userMsgText, storyContext, {
      userNameCandidate,
      turn: reg.turn_count,
    });
  }
  // Always keep player_state & player char record synchronized (even after progEvents/player_power_tier update)
  const pCharSync = Object.values(reg.characters || {}).find((c) => c && c.is_player);
  if (pCharSync) {
    pCharSync.power_tier = reg.player_state.power_tier;
    pCharSync.combat_role = reg.player_state.combat_role;
    pCharSync.power_basis = reg.player_state.power_basis || pCharSync.power_basis;
    pCharSync.xp = reg.player_state.xp;
    pCharSync.xp_next = reg.player_state.xp_next;
    pCharSync.skills = normalizeSkillsList(reg.player_state.skills);
    pCharSync.xp_log = normalizeXpLog(reg.player_state.xp_log);
    pCharSync.last_xp_turn = reg.player_state.last_xp_turn;
    pCharSync.power_assessed_by_referee = Boolean(reg.player_state.power_assessed_by_referee || pCharSync.power_assessed_by_referee);
  }
  return reg;
}

const INSTANT_TRAINING_CHEESE_RE = /(?:(?:\b(?:5|10|20|50|100|bin)\s+y[ıi]l(?:d[ıi]r|ca)?|bir\s+(?:anda|gecede|g[üu]nde)|an[ıi]nda|tek\s+seferde|hemen|kolayca)\s+(?:[çc]al[ıi][şs]t[ıi]m|[öo][ğg]rendim|ustala[şs]t[ıi]m|uzmanla[şs]t[ıi]m|g[üu][çc]lendim|seviye\s+atlad[ıi]m)|\b(?:years?\s+of\s+training\s+in\s+(?:a\s+second|seconds|moments|one\s+night|overnight)|instant(?:ly)?\s+(?:master(?:ed)?|learn(?:ed)?|level(?:ed)?\s+up)|master(?:ed)?\s+overnight)\b)/i;

function skillMasteryFromPracticeXp(pxp = 0) {
  const n = Math.max(0, Number(pxp) || 0);
  if (n >= 220) return 'Usta';
  if (n >= 90) return 'Yetkin';
  if (n >= 30) return 'Temel';
  return 'Acemi';
}

function roleForPowerTier(tier = 2, currentRole = 'civilian') {
  const t = Math.round(clampNum(tier, 1, 5, 2));
  if (t >= 5) return 'boss';
  if (t >= 4) return 'elite';
  if (t >= 3) return currentRole === 'civilian' ? 'combatant' : currentRole;
  return currentRole || 'civilian';
}

function evaluateAndApplyCharacterXp(reg, events = [], userMsgText = '', aiStoryText = '', opts = {}) {
  if (!reg || !Array.isArray(events) || !events.length) return reg;
  const turn = Number(opts.turn || reg.turn_count || 1);
  reg.player_state = normalizePlayerState(reg.player_state);
  const userNorm = String(opts.userNameCandidate || '').trim().toLowerCase().replace(/[\s_-]+/g, '');
  const isCheeseAttempt = Boolean(userMsgText && INSTANT_TRAINING_CHEESE_RE.test(userMsgText));

  const tierXpTable = {
    1: { trivial: 0, minor: 5, moderate: 12, major: 22 },
    2: { trivial: 0, minor: 5, moderate: 12, major: 22 },
    3: { trivial: 0, minor: 3, moderate: 8, major: 16 },
    4: { trivial: 0, minor: 0, moderate: 5, major: 10 },
    5: { trivial: 0, minor: 0, moderate: 0, major: 0 },
  };

  for (const ev of events.slice(0, 4)) {
    if (!ev || typeof ev !== 'object') continue;
    const rawCharName = normTxt(ev.char_name || '');
    if (!rawCharName || isPlaceholderPersonaName(rawCharName)) continue;
    const rawNorm = rawCharName.toLowerCase().replace(/[\s_-]+/g, '');
    let cKey = findCanonicalCharKey(reg.characters, rawCharName);
    let targetChar = cKey ? reg.characters[cKey] : null;
    const isPlayerTarget = Boolean(
      targetChar?.is_player ||
      rawNorm === 'player' ||
      rawNorm === 'oyuncu' ||
      rawNorm === 'user' ||
      (userNorm && rawNorm === userNorm)
    );
    if (!targetChar && isPlayerTarget) {
      targetChar = Object.values(reg.characters || {}).find((c) => c && c.is_player) || null;
      if (targetChar) cKey = targetChar.name;
    }
    if (!targetChar && !isPlayerTarget) continue;

    const curTier = isPlayerTarget
      ? Math.max(1, Math.min(5, Number(reg.player_state.power_tier || targetChar?.power_tier || 2)))
      : Math.max(1, Math.min(5, Number(targetChar.power_tier || 2)));
    const lastXpTurn = isPlayerTarget
      ? Math.max(0, Number(reg.player_state.last_xp_turn || targetChar?.last_xp_turn || 0))
      : Math.max(0, Number(targetChar.last_xp_turn || 0));

    // Cooldown: max 1 XP gain per character per turn
    if (lastXpTurn >= turn) continue;

    const quality = ['trivial', 'minor', 'moderate', 'major'].includes(ev.effort_quality) ? ev.effort_quality : 'trivial';
    const category = ['training', 'skill_practice', 'combat_experience', 'study', 'trivial'].includes(ev.category) ? ev.category : 'training';
    const reasonText = normTxt(ev.reason || '').slice(0, 140) || category;

    // Strict anti-generosity & anti-cheese enforcement
    let earned = Boolean(ev.earned) && quality !== 'trivial' && category !== 'trivial';
    if (isPlayerTarget && isCheeseAttempt) {
      earned = false;
    }
    const table = tierXpTable[curTier] || tierXpTable[5];
    let xpDelta = earned ? Math.min(25, Number(table[quality] || 0)) : 0;

    if (curTier >= 5 && earned) {
      xpDelta = 0;
    }

    const pushLog = (entry) => {
      if (isPlayerTarget) {
        reg.player_state.xp_log = normalizeXpLog([...(reg.player_state.xp_log || []), entry]);
        if (targetChar) targetChar.xp_log = [...reg.player_state.xp_log];
      } else if (targetChar) {
        targetChar.xp_log = normalizeXpLog([...(targetChar.xp_log || []), entry]);
      }
    };

    if (xpDelta <= 0) {
      // Log rejection only when an explicit training/powergaming attempt happened, not background trivial chatter
      if (ev.earned === false || (isPlayerTarget && isCheeseAttempt) || category === 'training' || category === 'skill_practice') {
        pushLog({
          turn,
          delta: 0,
          reason: isCheeseAttempt ? 'Tek satırlık/anında ustalık iddiası hakem tarafından reddedildi' : `${reasonText} (tecrübe kazandırmadı)`,
          category,
          status: 'rejected',
        });
      }
      continue;
    }

    // Apply XP + skill practice + strict tier-up threshold check
    const curXp = isPlayerTarget ? (reg.player_state.xp || 0) : (targetChar.xp || 0);
    let nextXp = curXp + xpDelta;
    let nextTier = curTier;
    let nextReq = getXpThresholdForTier(nextTier);
    let logStatus = 'awarded';

    const rawSkills = isPlayerTarget
      ? normalizeSkillsList(reg.player_state.skills)
      : normalizeSkillsList(targetChar.skills);
    const skillName = normTxt(ev.skill_name || '').slice(0, 48);
    if (skillName) {
      const idx = rawSkills.findIndex((s) => s.name.toLowerCase() === skillName.toLowerCase());
      if (idx >= 0) {
        const prevLv = rawSkills[idx].mastery || rawSkills[idx].level || 'Temel';
        const nextPxp = (rawSkills[idx].practice_xp || 0) + xpDelta;
        const nextLv = skillMasteryFromPracticeXp(nextPxp);
        rawSkills[idx] = {
          ...rawSkills[idx],
          practice_xp: nextPxp,
          mastery: nextLv,
          level: nextLv,
          note: normTxt(ev.skill_note || rawSkills[idx].note || '').slice(0, 120),
        };
        if (nextLv !== prevLv) logStatus = 'skill_up';
      } else if (rawSkills.length < 16) {
        const initLv = skillMasteryFromPracticeXp(xpDelta);
        rawSkills.push({
          name: skillName,
          category: ['combat', 'magic', 'stealth', 'craft', 'social', 'survival', 'general'].includes(ev.category) ? ev.category : 'general',
          mastery: initLv,
          level: initLv,
          practice_xp: xpDelta,
          note: normTxt(ev.skill_note || reasonText).slice(0, 120),
        });
      }
    }

    while (nextTier < 5 && nextReq > 0 && nextXp >= nextReq) {
      nextXp -= nextReq;
      nextTier += 1;
      nextReq = getXpThresholdForTier(nextTier);
      logStatus = 'level_up';
      const who = targetChar?.name || rawCharName;
      reg.key_memories = normalizeKeyMemories([
        ...(reg.key_memories || []),
        {
          id: `km_lvl_${turn}_${slugifyId(who)}_${Date.now()}`,
          turn,
          importance: 'major',
          summary: `${who} zorlu eğitim ve tecrübe sonucunda Güç Seviyesi ${nextTier}/5 aşamasına ulaştı.`,
          entities: [who],
          locations: reg.loc ? [reg.loc] : [],
          factions: [],
          visibility: 'local_witnesses',
        },
      ]);
    }
    if (nextTier >= 5) {
      nextReq = 0;
    }

    const logEntry = {
      turn,
      delta: xpDelta,
      reason: skillName ? `${reasonText} (${skillName})` : reasonText,
      category,
      status: logStatus,
    };

    if (isPlayerTarget) {
      reg.player_state.xp = nextXp;
      reg.player_state.power_tier = nextTier;
      reg.player_state.combat_role = roleForPowerTier(nextTier, reg.player_state.combat_role);
      reg.player_state.xp_next = nextReq;
      reg.player_state.skills = rawSkills;
      reg.player_state.last_xp_turn = turn;
      if (targetChar) {
        targetChar.xp = nextXp;
        targetChar.power_tier = nextTier;
        targetChar.combat_role = reg.player_state.combat_role;
        targetChar.xp_next = nextReq;
        targetChar.skills = rawSkills;
        targetChar.last_xp_turn = turn;
      }
    } else if (targetChar) {
      targetChar.xp = nextXp;
      targetChar.power_tier = nextTier;
      targetChar.combat_role = roleForPowerTier(nextTier, targetChar.combat_role);
      targetChar.xp_next = nextReq;
      targetChar.skills = rawSkills;
      targetChar.last_xp_turn = turn;
    }
    pushLog(logEntry);
  }
  return reg;
}

function selectRelevantContextForTurn(reg, opts = {}) {
  const locLower = normTxt(reg?.loc || '').toLowerCase();
  const userMsgLower = normTxt(opts.userMessage || '').toLowerCase();
  const cardNameLower = normTxt(opts.activeNpcName || '').toLowerCase();
  const presentNames = Object.values(reg?.characters || {})
    .filter((c) => c && c.status !== 'offscreen' && !isPlaceholderPersonaName(c.name))
    .map((c) => c.name.toLowerCase());
  const activeTokens = new Set(
    `${locLower} ${cardNameLower} ${presentNames.join(' ')} ${userMsgLower} ${normTxt(reg?.active_tension?.opponent_name || '').toLowerCase()}`
      .split(/[\s,.;:!?()\[\]"']+/)
      .filter((t) => t.length >= 3)
  );
  const currentTurn = Number(reg?.turn_count || 0);

  // 1. Select relevant compressed key memories (zero linear bloat; max 5 entries)
  const allMemories = normalizeKeyMemories(reg?.key_memories);
  const scoredMemories = allMemories
    .map((m) => {
      let score = m.importance === 'permanent' ? 5 : m.importance === 'major' ? 3 : 1;
      const mEntities = (m.entities || []).map((e) => e.toLowerCase());
      const mLocs = (m.locations || []).map((l) => l.toLowerCase());
      const mFactions = (m.factions || []).map((f) => f.toLowerCase());
      const hay = `${m.summary} ${mEntities.join(' ')} ${mLocs.join(' ')} ${mFactions.join(' ')}`.toLowerCase();

      const involvesPresent = mEntities.some((e) => presentNames.some((pn) => pn.includes(e) || e.includes(pn)) || (cardNameLower && (e.includes(cardNameLower) || cardNameLower.includes(e))));
      const involvesLoc = Boolean(locLower) && mLocs.some((l) => locLower.includes(l) || l.includes(locLower));
      let tokenHits = 0;
      for (const tok of activeTokens) if (hay.includes(tok)) tokenHits += 1;

      if (involvesPresent) score += 5;
      if (involvesLoc) score += 4;
      score += Math.min(4, tokenHits);
      if (currentTurn - m.turn <= 6) score += 2;

      // Witness Isolation (Anti-Telepathy): If unwitnessed and no involved entity is present, hide from unrelated NPCs
      const isUnwitnessed = m.visibility === 'unwitnessed';
      const hideFromNpc = isUnwitnessed && !involvesPresent;
      return { m, score, hideFromNpc };
    })
    .filter((x) => !x.hideFromNpc || x.m.importance === 'permanent')
    .sort((a, b) => (b.score - a.score) || (b.m.turn - a.m.turn))
    .slice(0, 5);

  // 2. Select Witness & Local Reputation records (Anti-Telepathy enforcement)
  const ledger = normalizeSocialLedger(reg?.social_ledger);
  const spreadWitnesses = [];
  const unwitnessedSecrets = [];
  for (const w of ledger.witness_records) {
    const wLocLower = (w.loc || '').toLowerCase();
    const wGroupLower = (w.region_or_group || '').toLowerCase();
    const matchesLoc = Boolean(locLower) && ((wLocLower && (locLower.includes(wLocLower) || wLocLower.includes(locLower))) || (wGroupLower && locLower.includes(wGroupLower)));
    const matchesCast = (w.witnesses || []).some((wn) => presentNames.some((pn) => pn.includes(wn.toLowerCase()) || wn.toLowerCase().includes(pn))) ||
      (wGroupLower && [...activeTokens].some((t) => wGroupLower.includes(t)));
    if (w.visibility === 'unwitnessed') {
      if (matchesLoc || currentTurn - w.turn <= 8) {
        unwitnessedSecrets.push(`- [T${w.turn}] ${w.summary}${w.evidence ? ` (iz: ${w.evidence})` : ' (TANIKSIZ — diğerleri bilmiyor)'}`);
      }
      continue;
    }
    const spreadReady = currentTurn - w.turn >= (w.spread_turns || 0);
    const isKnownHere =
      w.visibility === 'wide_known' ||
      (w.visibility === 'authority_reported' && spreadReady && (matchesLoc || matchesCast)) ||
      ((w.visibility === 'local_witnesses' || w.visibility === 'private_target_only') && (matchesLoc || matchesCast));
    if (isKnownHere) {
      const who = w.witnesses?.length ? `tanık: ${w.witnesses.join(', ')}` : w.visibility;
      spreadWitnesses.push(`- [T${w.turn} · ${who}] ${w.summary}`);
    }
  }

  // 3. NPC attitudes for present / card NPCs
  const attitudeLines = [];
  for (const [npcName, att] of Object.entries(ledger.npc_attitudes || {})) {
    const nl = npcName.toLowerCase();
    const isRelevant = presentNames.some((pn) => pn.includes(nl) || nl.includes(pn)) || (cardNameLower && (cardNameLower.includes(nl) || nl.includes(cardNameLower)));
    if (!isRelevant) continue;
    const extras = [att.trust_note, att.grievance_or_debt].filter(Boolean).join('; ');
    attitudeLines.push(`${npcName}: ${att.stance}${extras ? ` (${extras})` : ''}`);
  }

  return {
    selectedMemories: scoredMemories.map((x) => x.m),
    spreadWitnesses: spreadWitnesses.slice(-4),
    unwitnessedSecrets: unwitnessedSecrets.slice(-2),
    attitudeLines: attitudeLines.slice(0, 5),
  };
}

function buildCurrentStateInjection(reg, userName = '', userPersona = null, opts = {}) {
  const present = [];
  const offscreen = [];
  const ledger = normalizeSocialLedger(reg?.social_ledger);
  const rawUser = String(userPersona?.name || userName || '').trim();
  const safeUser = !isPlaceholderPersonaName(rawUser) ? rawUser : '';
  const userNorm = safeUser.toLowerCase().replace(/[\s_-]+/g, '');
  const cardCtxText = opts?.characterCard?.description ? `${opts.characterCard.name || ''}: ${opts.characterCard.description}` : '';
  const roleLabelMap = { civilian: 'Sivil', combatant: 'Deneyimli Savaşçı', elite: 'Elit Savaşçı', boss: 'Efsanevi/Lider' };
  const npcResistList = [];

  for (const [name, c] of Object.entries(reg?.characters || {})) {
    if (isPlaceholderPersonaName(name)) continue;
    const ao = c.active_outfit_id ? c.wardrobe?.[c.active_outfit_id] : null;
    const wearStr = c.is_nude
      ? 'nude / unclothed'
      : ao
        ? `${ao.label}: ${ao.pieces.join(', ') || 'none'}${ao.condition_tags?.length ? ` (${ao.condition_tags.join(', ')})` : ''}`
        : (c.wear || []).join(', ') || 'none';
    const isPlayer = Boolean(c.is_player) || (userNorm && name.toLowerCase().replace(/[\s_-]+/g, '') === userNorm);
    let tierBadge = '';
    if (!isPlayer) {
      const charCardHint = extractCharacterFocusedSnippet(cardCtxText, name);
      const prof = inferNpcPowerProfile(c, charCardHint);
      const effTier = c.power_locked ? (c.power_tier || prof.power_tier) : Math.max(c.power_tier || 2, prof.power_tier);
      const effRole = c.power_locked
        ? (c.combat_role || prof.combat_role)
        : (prof.combat_role !== 'civilian' && c.combat_role === 'civilian' ? prof.combat_role : (c.combat_role || prof.combat_role));
      const att = ledger.npc_attitudes[name]?.stance || 'wary';
      const deadBadge = c.alive === false ? 'ÖLÜ / DEAD | ' : '';
      tierBadge = `${deadBadge}Tier ${effTier}/5 ${roleLabelMap[effRole] || 'Savaşçı'} | Stance=${att} | `;
      if (att !== 'romantic' && c.alive !== false) {
        npcResistList.push(`${name}(Güç ${effTier}/5 ${roleLabelMap[effRole] || ''}, tutum=${att})`);
      }
    }
    const meta = [
      c.accessories?.length ? `ACCESSORIES: ${c.accessories.join(', ')}` : '',
      c.marks?.length ? `MARKS: ${c.marks.join(', ')}` : '',
      c.props?.length ? `PROPS: ${c.props.join(', ')}` : '',
      c.skills?.length ? `SKILLS: ${c.skills.slice(0, 6).map((s) => `${s.name}(${s.mastery || s.level || 'Temel'})`).join(', ')}` : '',
    ].filter(Boolean).join(' | ');
    if (c.status === 'offscreen') offscreen.push(`${name} (last: ${c.last_loc || reg.loc || 'unknown'} | wear: ${wearStr})`);
    else present.push(`${name} [${tierBadge}BASE: ${c.base_tags || 'locked'} | WEAR: ${wearStr}${meta ? ` | ${meta}` : ''}]`);
  }
  const lines = [];
  const playerLabel = safeUser || '{{user}}';
  const ps = normalizePlayerState(reg?.player_state);
  const tension = normalizeActiveTension(reg?.active_tension);

  if (!reg?.lore_initialized && Object.keys(reg?.characters || {}).length === 0 && safeUser) {
    const inferredPersonaGender = inferGenderTag(userPersona?.description || '', '');
    lines.push('[BAŞLANGIÇ KARAKTER & LORE KURALI]');
    lines.push(
      inferredPersonaGender === '1girl' || inferredPersonaGender === '1boy'
        ? `${safeUser} karakterinin cinsiyetini, fiziksel görünümünü ve kıyafetlerini persona ve evrene uygun biçimde somutlaştır.`
        : `Aksi belirtilmedikçe ${safeUser} karakterinin fiziksel görünümünü, cinsiyetini ve kıyafetlerini persona ve evrene uygun biçimde somutlaştır.`
    );
    lines.push('');
  }
  if (reg?.world?.lore) {
    lines.push(`[WORLD LORE — ${reg.world.genre || 'RPG'} | Tone: ${reg.world.tone || 'immersive'}]`);
    if (reg.world.mystery) lines.push(`Mystery: ${reg.world.mystery}`);
    lines.push(reg.world.lore);
    lines.push('');
  }
  if (reg?.loc || present.length || offscreen.length) {
    const cappedOffscreen = offscreen.slice(-8);
    lines.push('[CURRENT STATE — TREAT AS ABSOLUTE TRUTH]');
    lines.push(`LOC: ${reg.loc || 'current scene'}`);
    lines.push(`PRESENT: ${present.length ? present.join(' ; ') : 'none'}`);
    lines.push(`OFFSCREEN: ${cappedOffscreen.length ? cappedOffscreen.join(' ; ') : 'none'}`);
    lines.push('');
  }

  // Diegetic physical & capability state (ZERO HUD / NEVER print stat tags or XP numbers in chat prose!)
  if (ps.alive === false) {
    lines.push(`[FATAL STORY END]: ${playerLabel} has DIED (${ps.death_reason || 'fatal blow'}). Narrate only the grim aftermath/silence; never resurrect ${playerLabel}.`);
    lines.push('');
  } else if (ps.injuries.length > 0 || ps.condition || ps.skills.length > 0 || ps.power_basis) {
    const injDesc = ps.injuries.map((i) => `${i.part} (${i.severity}): ${i.effect}`).join(' ; ');
    const skillDesc = ps.skills.length ? `Known skills: ${ps.skills.slice(0, 8).map((s) => `${s.name} (${s.mastery || s.level || 'Temel'})`).join(', ')}` : '';
    lines.push('[DIEGETIC PHYSICAL CONDITION & CAPABILITY — ADAPT IN PROSE, NEVER DISPLAY AS UI/STATUS TEXT]');
    lines.push(`${playerLabel} (Power Tier ${ps.power_tier}/5${ps.power_basis ? ` - ${ps.power_basis}` : ''}): ${[injDesc, ps.condition, skillDesc].filter(Boolean).join(' | ')}`);
    lines.push(`Weave ${playerLabel}'s real physical limits, stamina, and genuine training/skill level naturally into action and combat prose—NEVER invent instant mastery or print UI bars/numbers in chat.`);
    lines.push('');
  }

  // Active tension escalation continuity
  if (tension.stage >= 1 && ps.alive !== false) {
    lines.push(`[ACTIVE TENSION — STAGE ${tension.stage}/3]`);
    lines.push(`Opponent: ${tension.opponent_name || 'adversary'} (Tier ${tension.opponent_power_tier}/5) | Means: ${tension.threat_weapon_or_means || 'conflict'} | Explicit warning given: ${tension.explicit_warning_given ? 'YES' : 'NO'}${tension.post_warning_violations > 0 ? ` | Post-warning violations: ${tension.post_warning_violations}` : ''}${tension.reason ? ` | Cause: ${tension.reason}` : ''}`);
    lines.push('');
  }

  // Selective low-token key memory & anti-telepathy witness ledger
  const memBundle = selectRelevantContextForTurn(reg, {
    activeNpcName: opts.activeNpcName || opts.characterCard?.name || '',
    userMessage: opts.userMessage || '',
  });

  if (memBundle.selectedMemories.length) {
    lines.push('[SELECTIVE KEY MEMORY]');
    for (const m of memBundle.selectedMemories) {
      const visNote = m.visibility === 'unwitnessed' ? ' [PRIVATE — UNRELATED NPCs DO NOT KNOW]' : '';
      lines.push(`- [T${m.turn}] ${m.summary}${visNote}`);
    }
    lines.push('');
  } else {
    const recent = (reg?.episode_facts || []).slice(-4);
    if (recent.length) {
      lines.push('RECENT EPISODIC MEMORY:');
      for (const f of recent) lines.push(`- [Turn ${f.turn}] ${f.summary}`);
      lines.push('');
    }
  }

  if (memBundle.attitudeLines.length || memBundle.spreadWitnesses.length || memBundle.unwitnessedSecrets.length) {
    lines.push('[LOCAL KNOWLEDGE, WITNESSES & NPC ATTITUDES — ZERO TELEPATHY]');
    if (memBundle.attitudeLines.length) lines.push(`ATTITUDES: ${memBundle.attitudeLines.join(' | ')}`);
    for (const w of memBundle.spreadWitnesses) lines.push(`KNOWN HERE: ${w}`);
    for (const u of memBundle.unwitnessedSecrets) lines.push(`UNKNOWN TO OTHERS: ${u} -> Uninvolved NPCs MUST NOT magically know this.`);
    lines.push('');
  }

  // v7.8.0: Universal Gemma 4 Behavioral Constitution + Stubborn NPC Agency + Anti-Compliance Lock
  lines.push('[EVRENSEL ANLATI, BAĞIMSIZ NPC İRADESİ & SIFIR BİLDİRİM KURALLARI]');
  lines.push(`1. NİYET ≠ SONUÇ & TAVİZSİZ NPC İRADESİ: ${playerLabel}'in emri veya hamlesi kesin sonuç değil, yalnızca bir GİRİŞİMDİR (${playerLabel} Güç=${ps.power_tier}/5). Savaşçı/silahlı/muhafız karakterler en az Deneyimli (Güç 3+/5) başlar.${npcResistList.length ? ` Sahnedeki NPC'ler: ${npcResistList.join(', ')}.` : ''}`);
  lines.push(`2. ZAYIF OLSALAR BİLE ISRARLA RED & KARŞILIK VERME (KRİTİK): Bir NPC ${playerLabel}'den güçsüz (daha düşük Tier) olsa bile sıradan emirleri, aşağılayıcı/küçük düşürücü istekleri (yerden böcek/pislik yeme, duvara kendini aşağılama kazıma, diz çökme, hakarete boyun eğme, zorla soyunma) ASLA kolayca kabul etmez! Doğrudan ve kaçınılmaz bir ÖLÜMCÜL TEHDİT (boğaza dayalı silah, yenilmiş/etkisiz hale getirilmiş durum, açık ölüm tehdidi) fiilen uygulanmadıkça NPC'ler ISRARLA REDDEDER, alay/itiraz eder, silah çeker veya KARŞILIK VERMEYE / SALDIRMAYA çalışır. Gerçek ölümcül tehdit altında dahi eğitimli/gururlu karakterler gönülsüzce, nefretle diş sıkarak ve fırsat kollayarak tepki verir—asla hevesli/onursuz bir köle gibi boyun eğmez!`);
  lines.push(`3. GÜÇ DENGESİ, TIRMANMA & GERÇEK ÖLÜMCÜLLÜK: Çok güçlü rakip ezici farkla başarısız kılar; zayıf NPC tek başına ağır üstün ${playerLabel}'i kolayca öldüremez ama kaçar, yardım çağırır veya tuzak/karşı hamle dener. Sosyal sınır ihlalinde tokat/itme/bağırma uygula. Otorite/silah uyarısı çiğnenirse Aşama 2 fiziksel engel + açık son uyarı ver; uyarı hiçe sayılırsa NPC tereddütsüz ${playerLabel}'i ÖLDÜRÜR (sıfır plot armor).`);
  lines.push(`4. SIFIR BİLDİRİM & ÖZLÜ DİYALOG: Sohbette asla HP, stat, Tier, "yaralı", "itibar" gibi UI bildirimi yazma—yaraları ve tutumu yalnızca edebi akışa yedir. Tanıksız sırları ilgisiz NPC'lere bildirtme. Ortam/kıyafet tekrarlama; ~%70 keskin diyalog, ~%30 net eylem yaz.`);
  lines.push(`5. ÇOKLU YAN KARAKTER DEVAMLILIĞI: [CURRENT STATE] içindeki PRESENT listesinde birden fazla NPC varsa, odadan açıkça ayrılmadıkları sürece TÜM mevcut yan karakterler sahnede kalır, diyaloglara, tepkilere ve aksiyona aktif olarak katılır—tek karaktere odaklanıp diğerini sessizce yok sayma.`);
  lines.push(`6. ZORLA TEMAS / CİNSEL SALDIRI YASAĞI: hostile, wary, neutral veya romantik bağı olmayan bir NPC'ye zorla dokunma, öpme veya cinsel girişim yapıldığında NPC ASLA ani haz, şehvet veya boyun eğme göstermez; şiddetle karşı koyar, saldırır veya nefretle direnir (tutum asla hostile -> romantic sıçramaz).`);
  lines.push(`7. MEKAN, ÇAĞ & SİLAH TUTARLILIĞI (EVRENSEL RPG KURALI): Sahne yalnızca LOC (${reg?.loc || 'mevcut mekan'}) içinde geçer; mekan zindan/oda/han ise asla sokak, cadde veya "sokak kedisi" gibi alakasız dış mekan unsurları uydurma. Silah ve büyü kullanımı her zaman evrenin çağına ve karakterin gerçek ekipmanına (PROPS) uymalıdır: kılıç/hançer/yay/büyü evreninde asla ateşli silah/tabanca/tetik icat etme; modern/bilimkurgu evreninde ise o çağa uygun silahları kullan.`);
  return lines.join('\n').trim();
}

function synthesizeUserCharacterIfNeeded(reg, delta, userName, userPersona, aiStory, userMsg = '') {
  const rawCandidate = !isPlaceholderPersonaName(userPersona?.name)
    ? String(userPersona.name).trim()
    : (!isPlaceholderPersonaName(userName) ? String(userName).trim() : '');
  const safeUser = rawCandidate.replace(/\s+/g, '_');
  if (!safeUser || isPlaceholderPersonaName(safeUser)) return;
  const exKey = findCanonicalCharKey(reg.characters, safeUser);
  if (exKey) {
    reg.characters[exKey].is_player = true;
    return;
  }
  const mentioned = buildUnicodeWordRe(escapeRegex(safeUser).replace(/_/g, '[\\s_]*'), 'iu').test(String(aiStory || ''));
  const firstPersonIntro = /\b(?:i am|i'm|my character is)\b|(?<![\p{L}\p{N}_])(?:ben\s+(?:bir\s+)?|kendim)/iu.test(String(userMsg || ''));
  if (!(delta?.is_world_setup || (reg.turn_count || 0) <= 1 || mentioned || firstPersonIntro)) return;
  const personaDesc = String(userPersona?.description || '').trim();
  const explicitSelfFemale = /\b(?:i am|i'm|my character is)\s+(?:an?\s+)?(?:[\w-]+\s+){0,2}(?:woman|girl|female)\b|ben\s+(?:bir\s+)?(?:[\p{L}-]+\s+){0,2}(?:kad[ıi]n|k[ıi]z)[ıi]?m?\b/iu.test(userMsg);
  const explicitSelfMale = /\b(?:i am|i'm|my character is)\s+(?:an?\s+)?(?:[\w-]+\s+){0,2}(?:man|boy|male)\b|ben\s+(?:bir\s+)?(?:[\p{L}-]+\s+){0,2}(?:erkek|adam)[ıi]?m?\b/iu.test(userMsg);
  const isF = !explicitSelfMale && Boolean(
    inferGenderTag(personaDesc, '') === '1girl' ||
    explicitSelfFemale
  );
  const worldJoined = `${reg?.world?.genre || ''} ${reg?.world?.lore || ''} ${reg?.loc || ''}`;
  const isSciFiOrModern = /\b(?:sci-?fi|cyberpunk|space|futuristic|modern|contemporary|school|campus|office|hospital|city|noir)\b|bilimkurgu|siberpunk|uzay|modern|[şs]ehir|okul/i.test(worldJoined);
  const wear = isSciFiOrModern
    ? (isF
      ? ['fitted dark jacket', 'fitted dark jeans', 'dark leather ankle boots']
      : ['casual dark jacket over fitted shirt', 'dark fitted jeans', 'dark sneakers'])
    : (isF
      ? ['fitted dark traveler tunic', 'dark tailored trousers', 'dark leather ankle boots']
      : ['dark weathered travel coat over fitted tunic', 'dark tailored trousers', 'worn dark leather boots']);
  const hasPersonaHeight = /\b(?:[89]\d|1\d\d|2[0-6]\d)\s*(?:cm|santim)\b|\b[12][.,]\d{2}\s*(?:m\b|metre|meter|tall)|(?:\btall\b|\bpetite\b|\bshort\b|minyon|uzun\s+boylu|k[ıi]sa\s+boylu)/i.test(personaDesc);
  const bodyDetailsDefault = hasPersonaHeight
    ? (isF ? 'slender female build' : 'athletic male build')
    : (isF ? 'slender 167cm female build' : 'tall 184cm athletic male build');
  const now = new Date().toISOString();
  const psNow = normalizePlayerState(reg.player_state);
  reg.characters[safeUser] = normalizeCharRecord(
    {
      name: safeUser, species: 'human', gender_tag: isF ? '1girl' : '1boy', is_player: true,
      power_tier: psNow.power_tier,
      combat_role: psNow.combat_role,
      power_basis: psNow.power_basis,
      skills: psNow.skills,
      base_tags: personaDesc ? normTxt(personaDesc.slice(0, 220)) : isF
        ? 'attractive young adult woman, shoulder-length dark brown hair, hazel eyes, natural fair olive skin'
        : 'handsome young adult man, short dark brown hair, sharp hazel eyes, strong jawline, natural fair olive skin',
      body_sheet: { ...createEmptyBodySheet(bodyDetailsDefault), needs_regen: true },
      wardrobe: {
        outfit_1: {
          id: 'outfit_1', label: 'Başlangıç Takımı', pieces: wear, accessories: [], condition_tags: [],
          base_image_file: null, current_image_file: null, last_rendered_signature: '', version: 0,
          needs_regen: true, skip_prev_ref: false, created_at: now, updated_at: now,
        },
      },
      active_outfit_id: 'outfit_1', is_nude: false, last_loc: reg.loc, status: 'present',
    },
    safeUser
  );
}

// ============================================================================
// Pure Krea 2 Prompt Compiler & Workflow Builder
// ============================================================================
function getKrea2Dimensions(aspectMode = 'vertical_webtoon', shotType = 'medium', charCount = 1, isCard = false) {
  if (isCard) return { width: 640, height: 1152 };
  if (aspectMode === 'landscape_16_9') return { width: 1280, height: 720 };
  if (aspectMode === 'portrait_2_3') return { width: 768, height: 1152 };
  if (aspectMode === 'portrait_3_4') return { width: 896, height: 1152 };
  if (shotType === 'wide' && charCount >= 3) return { width: 1024, height: 896 };
  if (shotType === 'close-up' && charCount === 1) return { width: 832, height: 1152 };
  return { width: 832, height: 1216 };
}

function buildBodySheetPrompt(ch, cfg, existingRef = null, refSourceType = 'body_ref') {
  const fantasy = extractFantasyProfile(ch);
  const hp = getHeightProfile(ch);
  const style = stripPunct(cfg.stylePrefix || DEFAULT_STYLE_PREFIX);
  const triggers = collectLoraTriggers(cfg, 'card', 'explicit', true);
  const face = normTxt(ch.base_tags || `adult ${fantasy.demiNoun}`);
  const body = normTxt(ch.body_sheet?.body_tags || face);
  const marks = (ch.body_sheet?.permanent_marks || []).map(normTxt).filter(Boolean);
  const pose = fantasy.hasTail
    ? 'Standing alone in the exact center of the vertical frame facing forward with a slight natural turn so the tail curves visibly beside the hip, arms relaxed at sides.'
    : 'Standing alone in the exact center of the vertical frame facing forward from head to toe, arms relaxed at sides.';
  const refClause = existingRef
    ? refSourceType === 'outfit_ref'
      ? `Single solo full-body portrait of one solitary person, character1 (${fantasy.demiNoun}, ${hp.shortLabel}, ${face}${fantasy.hasDemiHuman ? `, ${fantasy.traitSummary}` : ''}), remove all clothes and garments from character1 while keeping character1's exact face, eyes, hair color, hairstyle, skin tone, and body build (${body}).`
      : `Single solo full-body portrait of one solitary person, character1 (${fantasy.demiNoun}, ${hp.shortLabel}, ${face}${fantasy.hasDemiHuman ? `, ${fantasy.traitSummary}` : ''}), keeping character1's exact face, eyes, hair color, hairstyle, skin tone, and body build (${body}).`
    : `Single solo full-body portrait of one solitary ${fantasy.demiNoun} (${hp.shortLabel}, ${face}${fantasy.hasDemiHuman ? `, ${fantasy.traitSummary}` : ''}), body build: ${body}.`;
  const prompt = [
    `${style}.`,
    refClause,
    `${pose} Completely nude bare skin without censorship, standing in front of an empty plain solid light-grey studio wall with wide empty grey margins on both left and right sides, even soft studio lighting.`,
    fantasy.hasDemiHuman
      ? (fantasy.hasUnusualSkin
        ? `Clearly show ${fantasy.traitSummary}, matching the character's distinct skin/material details.`
        : `Clearly show ${fantasy.traitSummary}, while keeping a human face and human skin.`)
      : '',
    marks.length ? `Visible permanent skin marks: ${marks.join(', ')}.` : '',
    'One single solitary figure only in a continuous unbroken frame from head to feet.',
    triggers ? `${triggers}.` : '',
  ].filter(Boolean).join(' ');

  const sheetNeg = 'clothes, clothing, dressed, underwear, lingerie, bikini, censor, mosaic, bar censor, multiple people, twin, clone, lineup, turnaround, collage, split screen, headshot inset';
  return {
    prompt,
    negativePrompt: `${cfg.negativePrompt || DEFAULT_NEGATIVE_PROMPT}, ${sheetNeg}`,
    width: 640, height: 1152, shotType: 'wide', safetyTag: 'explicit',
    characterRefEntries: existingRef ? [{ name: ch.name, refImage: existingRef, sourceType: refSourceType, isBodyRef: refSourceType === 'body_ref', detail: 'high' }] : [],
    isBodySheet: true, isOutfitSheet: false, loraScope: 'card', stepsOverride: cfg.refSheetSteps || cfg.steps || 6,
    promptBreakdown: { sourceType: 'body_sheet', llmInputs: { characterName: ch.name, baseTags: ch.base_tags, bodyTags: ch.body_sheet?.body_tags }, hardcodedSegments: { stylePrefix: style, loraTriggers: triggers } },
  };
}

function buildOutfitSheetPrompt(ch, outfit, cfg, anchorRef = null, sourceType = 'body_ref') {
  const fantasy = extractFantasyProfile(ch);
  const hp = getHeightProfile(ch);
  const style = stripPunct(cfg.stylePrefix || DEFAULT_STYLE_PREFIX);
  const face = normTxt(ch.base_tags || `adult ${fantasy.demiNoun}`);
  const pieces = outfit.pieces?.length ? outfit.pieces.map(normTxt).join(', ') : 'casual outfit';
  const cov = analyzeClothingCoverage(outfit.pieces || [], outfit.condition_tags || [], ch.gender_tag, Boolean(outfit.partial_undressed));
  const acc = outfit.accessories?.length ? ` Accessories: ${outfit.accessories.map(normTxt).join(', ')}.` : '';
  const cond = outfit.condition_tags?.length ? ` Garment condition: ${outfit.condition_tags.map(normTxt).join(', ')}.` : '';
  const tailPose = fantasy.hasTail
    ? 'standing alone in the exact center of the narrow vertical frame with a slight hip angle so the tail curves visibly beside the leg,'
    : 'standing alone in the exact center of the narrow vertical frame facing directly forward from head to toe,';

  let wearingClause = `dressed completely head-to-toe in ${pieces}`;
  let sheetNeg = 'nude, naked, unclothed, bare chest, bare breasts, nipples, multiple people, two people, three people, lineup, before and after, comparison, turnaround, collage, split screen, floating headshot, changed face';
  let safetyTag = outfit.condition_tags?.length ? 'sensitive' : 'safe';

  if (cov.isTopless && cov.hasLower) {
    const cleanPieces = (outfit.pieces || []).map(normTxt).filter(Boolean);
    const lowerOnly = cleanPieces.filter((p) => !UPPER_FULL_RE.test(p) && !BRA_RE.test(p));
    const lowerJoined = lowerOnly.join(', ');
    if (lowerJoined) {
      wearingClause = cov.isFemale
        ? `completely topless with bare uncovered chest and bare breasts (wearing NO shirt, NO tunic, NO blouse, NO bra, NO top garment), upper torso is bare, while the lower body remains fully dressed in ${lowerJoined} (keep pants/trousers/skirt intact on legs)`
        : `shirtless with bare uncovered chest and torso (wearing NO shirt, NO tunic, NO jacket, NO armor, NO top garment), upper torso is bare, while the lower body remains fully dressed in ${lowerJoined} (keep pants/trousers/skirt intact on legs)`;
    } else {
      wearingClause = cov.isFemale
        ? `completely topless with bare uncovered chest and bare breasts (upper garment pulled down/open around waist), upper torso completely bare while lower hips and legs remain covered`
        : `shirtless with bare uncovered chest and torso (upper garment pulled down around waist), upper torso completely bare while lower hips and legs remain covered`;
    }
    sheetNeg = 'shirt, tunic, blouse, jacket, bra, top garment, covered chest, multiple people, two people, three people, lineup, before and after, comparison, turnaround, collage, split screen, floating headshot, changed face';
    safetyTag = cov.isFemale ? 'explicit' : 'sensitive';
  } else if (cov.isBottomless && cov.hasUpper) {
    const cleanPieces = (outfit.pieces || []).map(normTxt).filter(Boolean);
    const upperOnly = cleanPieces.filter((p) => !LOWER_FULL_RE.test(p) && !PANTIES_RE.test(p) && !FOOTWEAR_RE.test(p) && !/\b(socks?|stockings?|tights?|pantyhose)\b/i.test(p));
    const upperJoined = (upperOnly.length ? upperOnly : cleanPieces).join(', ') || pieces;
    wearingClause = `wearing ONLY ${upperJoined} on the upper body, completely bare and unclothed from the waist down with bare hips and bare legs (wearing NO pants, NO trousers, NO skirt, NO underwear, NO panties)`;
    sheetNeg = 'pants, trousers, jeans, skirt, shorts, panties, underwear, leggings, multiple people, two people, three people, lineup, before and after, comparison, turnaround, collage, split screen, floating headshot, changed face';
    safetyTag = 'explicit';
  } else if (cov.isAccessoriesOnly) {
    wearingClause = `completely naked bare body wearing ONLY ${pieces} (wearing NO shirt, NO pants, NO skirt, NO underwear)`;
    sheetNeg = 'shirt, pants, skirt, dress, underwear, bra, panties, clothed, dressed, multiple people, two people, three people, lineup, before and after, comparison, turnaround, collage, split screen, floating headshot, changed face';
    safetyTag = 'explicit';
  } else if (cov.isSensitiveOnly) {
    const missingNote = `${!cov.hasUpperFull ? ' wearing NO shirt, NO tunic, and NO jacket over the upper body' : ''}${!cov.hasLowerFull ? ' wearing NO pants or skirt over the lower body' : ''}`;
    wearingClause = `wearing ONLY ${pieces} with natural bare skin exposed where uncovered (${missingNote.trim()})`;
    sheetNeg = 'extra shirt, extra jacket, extra coat, extra pants, multiple people, two people, three people, lineup, before and after, comparison, turnaround, collage, split screen, floating headshot, changed face';
    safetyTag = 'nsfw';
  }

  const triggers = collectLoraTriggers(cfg, 'card', safetyTag, false);
  const prompt = [
    `${style}.`,
    anchorRef
      ? `Solo full-body vertical portrait of one solitary person, character1 (${fantasy.demiNoun}, ${hp.shortLabel}, ${face}), ${tailPose} ${wearingClause}.${acc}${cond} Keep character1's exact face, eyes, hair color, hairstyle, skin tone, and body build unchanged while wearing strictly only the listed garment pieces with realistic fabric folds.`
      : `Solo full-body vertical portrait of one solitary ${fantasy.demiNoun} (${hp.shortLabel}, ${face}), ${tailPose} ${wearingClause}.${acc}${cond}`,
    fantasy.hasDemiHuman ? `Keep ${fantasy.traitSummary} clearly visible.` : '',
    'Plain empty solid light-grey studio backdrop with clean empty grey margins on both left and right sides, even soft studio lighting. Strictly one single person centered vertically in one unbroken image.',
    triggers ? `${triggers}.` : '',
  ].filter(Boolean).join(' ');

  return {
    prompt,
    negativePrompt: `${cfg.negativePrompt || DEFAULT_NEGATIVE_PROMPT}, ${sheetNeg}`,
    width: 640, height: 1152, shotType: 'wide', safetyTag,
    characterRefEntries: anchorRef ? [{ name: ch.name, refImage: anchorRef, sourceType, isBodyRef: sourceType === 'body_ref', detail: 'high' }] : [],
    isBodySheet: false, isOutfitSheet: true, loraScope: 'card', stepsOverride: cfg.refSheetSteps || cfg.steps || 8,
    promptBreakdown: { sourceType: 'outfit_sheet', llmInputs: { characterName: ch.name, outfitLabel: outfit.label, pieces: outfit.pieces }, hardcodedSegments: { stylePrefix: style, loraTriggers: triggers } },
  };
}

function resolveSceneActiveChars(scene, reg, max = 4) {
  const chars = reg?.characters || {};
  const out = [];
  const seen = new Set();
  const add = (n, allowOffscreen = false) => {
    if (!n || isPlaceholderPersonaName(n)) return;
    const k = findCanonicalCharKey(chars, n) || n;
    if (k && chars[k] && !isPlaceholderPersonaName(k) && !seen.has(k)) {
      if (!allowOffscreen && chars[k].status === 'offscreen') return;
      seen.add(k);
      out.push(k);
    }
  };
  for (const n of scene?.characters || []) add(n, false);
  for (const p of scene?.character_placements || []) add(p?.name, false);
  // Keep all PRESENT room companions visible in the scene (up to max)
  for (const k of Object.keys(chars)) {
    if (out.length >= max) break;
    if (chars[k]?.status === 'present' && chars[k]?.alive !== false) add(k, false);
  }
  if (!out.length) {
    for (const n of scene?.characters || []) add(n, true);
  }
  return out.slice(0, max);
}

const SEXUAL_INTIMATE_RE = /\b(sex(?:ual)?|intercourse|penetration|fuck(?:ing)?|make\s+love|making\s+love|oral\s+sex|blowjob|cunnilingus|fingering|handjob|masturbat|climax|orgasm|erotic|intimate\s+(?:touch|embrace|contact)|grope|groping|fondl(?:e|ing)|caress(?:ing)?\s+(?:breast|chest|thigh|groin|hip)|undress(?:ing)?|stripp(?:ing|ed)|naked|nude|bare\s+(?:breast|chest|hip|butt|body|skin)|genital|pussy|cock|dick|nipples?|cum|creampie|straddl(?:e|ing)\s+(?:naked|him|her)|riding\s+(?:him|her))\b|seks|cinsel|sevi[şs](?:me|ti|iyor|ip)|ili[şs]ki(?:ye\s+gir)?|soyun(?:du|up|uyor)|[çc][ıi]plak|memesi(?:ni)?|g[öo][ğg][üu]s(?:ler)?(?:ini)?\s*(?:ok[şs]a|yal|em|av[çc]ula|s[ıi]k)|kal[çc]a(?:s[ıi]n[ıi])?\s*(?:ok[şs]a|s[ıi]k|av[çc]ula)|kas[ıi]k|vajina|penis|[öo]p[üu][şs](?:[üu]rken|[üu]p)\s+soyun|alt[ıi]na\s+al|[üu]st[üu]ne\s+[çc][ıi]k/i;
const EXPLICIT_SEXUAL_CUE_RE = /\b(intercourse|penetration|fuck(?:ing)?|oral\s+sex|blowjob|cunnilingus|fingering|handjob|masturbat|orgasm|genital|pussy|cock|dick|nipples?|cum|creampie|bare\s+breasts?|completely\s+naked)\b|cinsel\s+ili[şs]ki|sevi[şs](?:me|iyor)|vajina|penis|meme\s+u[çc]/i;

function compileScenePrompt(scene, reg, cfg, uploadedRefs = [], storyContext = '') {
  const style = stripPunct(cfg.stylePrefix || DEFAULT_STYLE_PREFIX);
  const activeNames = resolveSceneActiveChars(scene, reg, 4);
  const refMap = new Map();
  for (const r of uploadedRefs || []) if (r?.name && r.refImage) refMap.set(r.name.toLowerCase(), r);

  const resolveEffectiveRefDetail = (requested, count) => {
    const raw = requested || cfg.refImageDetail || 'auto';
    if (raw === 'auto') return count <= 2 ? 'high' : 'normal';
    return ['low', 'normal', 'high', 'max'].includes(raw) ? raw : 'high';
  };

  const orderedRefs = [];
  const slotMap = new Map();
  const slotEntries = [];
  for (const name of activeNames) {
    const r = refMap.get(name.toLowerCase());
    if (r && orderedRefs.length < 4) {
      const slot = `character${orderedRefs.length + 1}`;
      orderedRefs.push({ ...r, detail: r.detail || cfg.refImageDetail || 'auto' });
      slotMap.set(name.toLowerCase(), slot);
      slotEntries.push({ name, slot });
    }
  }
  const effectiveDetail = resolveEffectiveRefDetail(cfg.refImageDetail, orderedRefs.length);
  for (const entry of orderedRefs) {
    entry.detail = resolveEffectiveRefDetail(entry.detail, orderedRefs.length) || effectiveDetail;
  }

  const placeMap = new Map();
  for (const p of scene.character_placements || []) {
    if (p?.name) placeMap.set((findCanonicalCharKey(reg.characters, p.name) || p.name).toLowerCase(), p);
  }

  const NON_UPRIGHT_POSTURE_RE = /\b(ly(?:ing|es)|laid|prone|supine|flat\s+on|on\s+the\s+(?:floor|ground)|corpse|dead|lifeless|unconscious|fallen|collapsed|kneel(?:ing|s)|crouch(?:ing|es)|sit(?:ting|s)|seated|slumped|carried|in\s+arms|on\s+(?:his|her|their)\s+lap|piggyback|straddling)\b/i;
  const LYING_OR_DEAD_POSTURE_RE = /\b(ly(?:ing|es)|laid|prone|supine|flat\s+on|on\s+the\s+(?:floor|ground)|corpse|dead|lifeless|unconscious|fallen|collapsed)\b/i;
  const postureStateByName = new Map();
  let lyingOrDeadCount = 0;
  let standingCount = 0;
  let singleLyingSlot = '';
  let singleLyingGender = '';
  for (const name of activeNames) {
    const c = reg.characters[name];
    const pl = placeMap.get(name.toLowerCase());
    const postureRaw = `${pl?.position_and_posture || ''}`;
    const isDeadPlayer = Boolean(c?.is_player) && reg.player_state?.alive === false;
    const isNonUpright = isDeadPlayer || NON_UPRIGHT_POSTURE_RE.test(postureRaw);
    const isLyingOrDead = isDeadPlayer || LYING_OR_DEAD_POSTURE_RE.test(postureRaw);
    postureStateByName.set(name.toLowerCase(), { isNonUpright, isLyingOrDead });
    if (isLyingOrDead) {
      lyingOrDeadCount += 1;
      singleLyingSlot = slotMap.get(name.toLowerCase()) || '';
      const gText = `${c?.gender_tag || ''} ${c?.base_tags || ''}`;
      singleLyingGender = /\b(?:1girl|woman|female)\b/i.test(gText)
        ? 'woman'
        : (/\b(?:1boy|man|male)\b/i.test(gText) ? 'man' : '');
    } else if (!isNonUpright) {
      standingCount += 1;
    }
  }
  const effectiveShotType =
    lyingOrDeadCount > 0 && standingCount > 0 && (!scene.shot_type || scene.shot_type === 'medium' || scene.shot_type === 'close-up')
      ? 'wide'
      : (scene.shot_type || 'medium');
  const dims = getKrea2Dimensions(cfg.aspectMode, effectiveShotType, activeNames.length, false);

  const AMBIGUOUS_ENGLISH_WORD_NAMES = new Set(['ash', 'will', 'mark', 'blade', 'rose', 'light', 'cat', 'may', 'grace', 'dawn', 'raven', 'ruby', 'amber', 'jade', 'iris', 'stone', 'thorn', 'hunter', 'chase', 'grant', 'cole', 'reed', 'sage']);
  const sortedSlotEntries = [...slotEntries].sort((a, b) => b.name.length - a.name.length);
  const replaceNamesWithSlots = (text) => {
    let out = String(text || '');
    if (!out) return out;
    for (const { name, slot } of sortedSlotEntries) {
      const displayName = name.replace(/_/g, ' ');
      const escFull = escapeRegex(displayName);
      const isAmbiguous = AMBIGUOUS_ENGLISH_WORD_NAMES.has(displayName.toLowerCase());
      const flags = isAmbiguous ? 'gu' : 'giu';
      const reFull = buildUnicodeWordRe(`${escFull}(?=['’]s\\b|(?![\\p{L}\\p{N}_]))`, flags);
      out = out.replace(reFull, slot);
      // Also match first token of multi-word names if not honorific and unique in activeNames
      const parts = displayName.split(/\s+/).filter(Boolean);
      if (parts.length > 1 && parts[0].length >= 3 && !HONORIFIC_PREFIX_RE.test(parts[0])) {
        const fwLow = parts[0].toLowerCase();
        const clash = activeNames.filter((n) => (n.replace(/_/g, ' ').split(/\s+/)[0] || '').toLowerCase() === fwLow).length > 1;
        if (!clash) {
          const fwFlags = AMBIGUOUS_ENGLISH_WORD_NAMES.has(fwLow) ? 'gu' : 'giu';
          const reFirst = buildUnicodeWordRe(`${escapeRegex(parts[0])}(?=['’]s\\b|(?![\\p{L}\\p{N}_]))`, fwFlags);
          out = out.replace(reFirst, slot);
        }
      }
    }
    if (lyingOrDeadCount === 1 && singleLyingSlot) {
      if (/^(?:man|male|1boy)$/i.test(singleLyingGender)) {
        out = out.replace(/\bthe\s+(?:dead|lifeless)\s+man\b/gi, singleLyingSlot);
      } else if (/^(?:woman|female|1girl)$/i.test(singleLyingGender)) {
        out = out.replace(/\bthe\s+(?:dead|lifeless)\s+woman\b/gi, singleLyingSlot);
      }
      out = out.replace(/\bthe\s+(?:dead\s+body|corpse)\b/gi, `${singleLyingSlot}'s corpse`);
    }
    return out;
  };

  const shotLabels = { wide: 'wide full-body cinematic shot', medium: 'medium cinematic shot', 'close-up': 'intimate close-up portrait shot' };
  const angleLabels = {
    'low-angle': 'from a dramatic low camera angle', 'high-angle': 'from an elevated high camera angle',
    'over-the-shoulder': 'from an over-the-shoulder perspective', 'three-quarter-side': 'from a dynamic three-quarter angle',
    'dutch-tilt': 'with a slight dramatic tilted horizon', 'eye-level-profile': 'at natural eye level',
    'top-down': 'from an overhead top-down angle', 'from-behind': 'from a three-quarter rear angle',
  };
  const countLocks = {
    1: 'A single distinct person is in the scene.',
    2: 'Exactly two distinct people appear together in the scene.',
    3: 'Exactly three distinct people appear together in the scene.',
    4: 'Exactly four distinct people appear together in the scene.',
  };

  const charLines = [];
  const heights = [];
  let anyNude = false;
  let anyExplicitPartial = false;
  let anySensitivePartial = false;
  let allNude = activeNames.length > 0;
  for (const name of activeNames) {
    const c = reg.characters[name];
    if (!c) continue;
    const slot = slotMap.get(name.toLowerCase());
    const fantasy = extractFantasyProfile(c);
    const hp = getHeightProfile(c);
    const pState = postureStateByName.get(name.toLowerCase()) || { isNonUpright: false, isLyingOrDead: false };
    if (!pState.isNonUpright) {
      heights.push({ label: slot || name.replace(/_/g, ' '), cm: hp.cm });
    }
    const hair = extractHairPhrase(c.base_tags);
    const idAnchors = extractIdentityAnchorTags(c.base_tags, fantasy);
    const ao = c.active_outfit_id ? c.wardrobe?.[c.active_outfit_id] : null;
    if (c.is_nude) anyNude = true;
    else allNude = false;
    const accOnly = (c.accessories || []).filter((a) => RESTRAINT_ACC_RE.test(a));
    const activePieces = ao?.pieces?.length ? ao.pieces : (c.wear || []);
    const condSuffix = ao?.condition_tags?.length ? ` (${ao.condition_tags.join(', ')})` : '';
    let outfit = '';
    if (c.is_nude) {
      outfit = `completely naked and unclothed, bare skin, wearing zero clothes${accOnly.length ? `, with only ${accOnly.join(', ')}` : ''}`;
    } else if (activePieces.length) {
      const cov = analyzeClothingCoverage(activePieces, ao?.condition_tags || [], c.gender_tag, Boolean(ao?.partial_undressed));
      const pList = activePieces.join(', ');
      if (cov.isTopless && cov.hasLower) {
        if (cov.isFemale) anyExplicitPartial = true;
        else anySensitivePartial = true;
        const lowerOnly = activePieces.filter((p) => !UPPER_FULL_RE.test(p) && !BRA_RE.test(p));
        const lowerJoined = lowerOnly.join(', ');
        if (lowerJoined) {
          outfit = cov.isFemale
            ? `topless with bare uncovered chest and bare breasts (wearing no shirt, no tunic, no bra, no top garment), upper torso is bare while lower body remains dressed in ${lowerJoined}${condSuffix}`
            : `shirtless with bare uncovered chest and torso (wearing no shirt, no tunic, no jacket, no armor), upper torso is bare while lower body remains dressed in ${lowerJoined}${condSuffix}`;
        } else {
          outfit = cov.isFemale
            ? `topless with bare uncovered chest and bare breasts (upper garment pulled down/open around waist), upper torso bare while lower hips and legs remain covered${condSuffix}`
            : `shirtless with bare uncovered chest and torso (upper garment pulled down around waist), upper torso bare while lower hips and legs remain covered${condSuffix}`;
        }
      } else if (cov.isBottomless && cov.hasUpper) {
        anyExplicitPartial = true;
        const upperOnly = activePieces.filter((p) => !LOWER_FULL_RE.test(p) && !PANTIES_RE.test(p) && !FOOTWEAR_RE.test(p) && !/\b(socks?|stockings?|tights?|pantyhose)\b/i.test(p));
        const upperJoined = (upperOnly.length ? upperOnly : activePieces).join(', ') || pList;
        outfit = `wearing only ${upperJoined} on the upper body, completely bare and unclothed from the waist down (wearing no pants, no skirt, no underwear)${condSuffix}`;
      } else if (cov.isAccessoriesOnly) {
        anyExplicitPartial = true;
        outfit = `completely naked bare body wearing only ${pList}${condSuffix}`;
      } else if (cov.isSensitiveOnly) {
        anySensitivePartial = true;
        outfit = `wearing only ${pList} with exposed bare skin (no outer shirt, jacket, pants, or skirt)${condSuffix}`;
      } else {
        outfit = `fully clothed in ${pList}${condSuffix}`;
      }
    }
    const extraAcc = !c.is_nude && c.accessories?.length
      ? c.accessories.filter((a) => a && !activePieces.some((p) => p.toLowerCase().includes(a.toLowerCase())))
      : [];
    const accSegment = extraAcc.length ? `wearing ${extraAcc.join(', ')}` : '';
    const pl = placeMap.get(name.toLowerCase());
    const anchorParts = [fantasy.demiNoun, hp.shortLabel, idAnchors || hair, fantasy.traitSummary];
    if (!slot && !idAnchors && c.base_tags) anchorParts.push(c.base_tags);
    const anchor = anchorParts.filter(Boolean).join(', ');
    const head = slot ? `${slot} (${anchor})` : `a ${anchor}`;
    const posNote = replaceNamesWithSlots(normTxt(pl?.position_and_posture) || (activeNames.length >= 2 ? 'present in the same room' : ''));
    const gazeNote = replaceNamesWithSlots(normTxt(pl?.expression_and_gaze));
    const segs = [head, outfit, accSegment, c.props?.length ? `holding ${c.props.join(', ')}` : '', posNote, gazeNote].filter(Boolean).join(', ');
    charLines.push(activeNames.length >= 2 ? `[${stripPunct(segs)}.]` : `${stripPunct(segs)}.`);
  }

  let heightLine = '';
  if (heights.length >= 2) {
    const sorted = [...heights].sort((a, b) => b.cm - a.cm);
    if (sorted[0].cm - sorted[sorted.length - 1].cm >= 10) {
      heightLine = `Natural height proportions: ${sorted[0].label} is visibly taller than ${sorted[sorted.length - 1].label}.`;
    }
  }

  const effectiveStyle = allNude
    ? style.replace(/,?\s*authentic costume materials/gi, '').replace(/,?\s*realistic fabric folds and material shading/gi, '')
    : style;
  const sceneCueText = `${scene.spatial_layout || ''} ${scene.action_expression || ''} ${scene.gaze_direction || ''} ${(scene.character_placements || []).map((p) => `${p?.position_and_posture || ''} ${p?.expression_and_gaze || ''}`).join(' ')} ${storyContext || ''}`;
  let rawSafety = scene.safety || 'safe';
  if (anyNude || anyExplicitPartial || EXPLICIT_SEXUAL_CUE_RE.test(sceneCueText)) {
    if (rawSafety === 'safe' || rawSafety === 'sensitive' || rawSafety === 'nsfw') rawSafety = 'explicit';
  } else if (anySensitivePartial || SEXUAL_INTIMATE_RE.test(sceneCueText)) {
    if (rawSafety === 'safe' || rawSafety === 'sensitive') rawSafety = 'nsfw';
  }
  const safetyTag = cfg.safetyMode === 'auto' ? rawSafety : cfg.safetyMode === 'off' ? '' : cfg.safetyMode;
  const triggers = collectLoraTriggers(cfg, 'scene', safetyTag || 'safe', false);
  const activeNamePatterns = activeNames.map((n) => {
    const pat = escapeRegex(n.replace(/_/g, ' ')).replace(/\s+/g, '[\\s_]+');
    const isAmb = AMBIGUOUS_ENGLISH_WORD_NAMES.has(n.replace(/_/g, ' ').toLowerCase());
    return buildUnicodeWordRe(pat, isAmb ? 'u' : 'iu');
  });
  const extras = (scene.extras || [])
    .filter((e) => {
      const p = String(e?.prompt || '').trim();
      if (!p) return false;
      if (activeNamePatterns.some((re) => re.test(p))) return false;
      if (lyingOrDeadCount > 0 && /\b(corpse|dead\s+(?:man|woman|person|body)|lifeless\s+body)\b/i.test(p)) return false;
      return true;
    })
    .map((e) => `Also visible: ${stripPunct(replaceNamesWithSlots(e.prompt))}.`)
    .join(' ');

  const uniqueLock =
    orderedRefs.length >= 2
      ? `Each referenced person (${orderedRefs.map((_, i) => `character${i + 1}`).join(', ')}) appears strictly once in the scene with zero duplicate or extra copies.`
      : '';
  const contactTextCheck = `${scene.spatial_layout || ''} ${scene.action_expression || ''} ${(scene.character_placements || []).map((p) => p?.position_and_posture || '').join(' ')}`
    .replace(/\bholding\s+(?:a|an|the|my|his|her|their)?\s*(?:sword|blade|dagger|knife|gun|pistol|rifle|wand|staff|shield|cup|glass|mug|bag|pack|book|map|torch|lantern|weapon)\b/gi, '');
  const hasRealContactCue = /\b(kiss|hug|embrac|lap|carry|carrying|lift|hold|holding|grab|slap|punch|kick|shove|push|strike|bite|lick|pin|pinned|press|pressed|straddl|cuddle|arm\s+around|hand\s+on|hands\s+on|leaning\s+against|touch|clasp|grappl|tackle|mount|ride|intercourse|sex|sitting\s+on\s+(?:his|her|their))\b/i.test(contactTextCheck);
  const contactLock =
    scene.interaction_mode === 'unified_contact' && activeNames.length >= 2 && hasRealContactCue
      ? 'Physical contact and carrying geometry between the characters must be anatomically connected and clearly rendered as one unified group action.'
      : '';

  const spatialLayoutText = replaceNamesWithSlots(scene.spatial_layout || '');
  const actionExpressionText = replaceNamesWithSlots(scene.action_expression || '');
  const gazeDirectionText = replaceNamesWithSlots(scene.gaze_direction || '');

  const prompt = [
    `${effectiveStyle}, ${shotLabels[effectiveShotType] || shotLabels.medium}${angleLabels[scene.camera_angle] ? ` ${angleLabels[scene.camera_angle]}` : ''}.`,
    countLocks[activeNames.length] || '',
    uniqueLock,
    contactLock,
    spatialLayoutText ? `${stripPunct(spatialLayoutText)}.` : '',
    charLines.join(' '),
    heightLine,
    actionExpressionText ? `${stripPunct(actionExpressionText)}.` : '',
    gazeDirectionText ? `Gaze and focus: ${stripPunct(gazeDirectionText)}.` : '',
    extras,
    `Setting and environment: ${stripPunct(scene.background_details || reg.loc || 'detailed story environment')}, illuminated by ${stripPunct(scene.lighting_env || 'natural cinematic lighting')}.`,
    orderedRefs.length ? 'Integrate all referenced characters seamlessly into the real story environment with matching lighting and shadows, never on a studio backdrop.' : '',
    triggers ? `${triggers}.` : '',
  ].filter(Boolean).join(' ');

  return {
    prompt,
    negativePrompt: cfg.negativePrompt || DEFAULT_NEGATIVE_PROMPT,
    width: dims.width, height: dims.height, shotType: effectiveShotType,
    cameraAngle: scene.camera_angle || 'three-quarter-side', interactionMode: scene.interaction_mode || 'separate',
    safetyTag, characterRefEntries: orderedRefs, isBodySheet: false, isOutfitSheet: false, loraScope: 'scene',
    promptBreakdown: { sourceType: 'scene', llmInputs: { characters: activeNames, spatialLayout: scene.spatial_layout, actionExpression: scene.action_expression, backgroundDetails: scene.background_details, lightingEnv: scene.lighting_env }, hardcodedSegments: { stylePrefix: style, loraTriggers: triggers } },
  };
}

function resolveEffectiveWeightDtype(cfg, caps = {}) {
  const available = Array.isArray(caps.availableWeightDtypes) ? caps.availableWeightDtypes : [];
  const requested = String(cfg.unetWeightDtype || 'default').trim();
  const unetName = String(caps.resolvedUnetName || cfg.unetName || '').toLowerCase();
  if (requested === 'auto') {
    // Scaled FP8 checkpoints (e.g. krea2_turbo_fp8_scaled.safetensors) carry native scale metadata and
    // conflict with fp8_e4m3fn_fast under 16GB dynamic VRAM offloading; keep 'default' unless >= 20GB VRAM & unscaled.
    const isScaled = /scaled/i.test(unetName);
    const hasHighVram = typeof caps.vramTotalGb === 'number' && caps.vramTotalGb >= 20;
    if (caps.hasFp8Fast && hasHighVram && !isScaled && /fp8|turbo|krea2/i.test(unetName)) return 'fp8_e4m3fn_fast';
    return 'default';
  }
  if (requested !== 'default' && available.length > 0 && !available.includes(requested)) {
    return 'default';
  }
  return requested || 'default';
}

function buildWorkflow(compiled, cfg, seed, stepsOverride, caps = {}) {
  const wf = {};
  const steps = Math.max(1, Math.round(stepsOverride ?? compiled.stepsOverride ?? cfg.steps ?? 8));
  const cfgScale = Math.max(0.5, Number(compiled.cfgOverride ?? cfg.cfg ?? 1.0));
  const refs = (compiled.characterRefEntries || []).filter((r) => r?.refImage).slice(0, 4);
  const weightDtype = resolveEffectiveWeightDtype(cfg, caps);

  wf['1'] = { class_type: 'UNETLoader', inputs: { unet_name: caps.resolvedUnetName || cfg.unetName, weight_dtype: weightDtype } };
  wf['2'] = { class_type: 'CLIPLoader', inputs: { clip_name: caps.resolvedClipName || cfg.clipName, type: 'krea2', device: 'default' } };
  wf['3'] = { class_type: 'VAELoader', inputs: { vae_name: caps.resolvedVaeName || cfg.vaeName } };

  let mLink = ['1', 0];
  let cLink = ['2', 0];

  const useRefLora = Boolean(cfg.useRefLora !== false && refs.length > 0 && (caps.resolvedRefLoraName || cfg.refLoraName));
  if (useRefLora) {
    const refLora = caps.resolvedRefLoraName || cfg.refLoraName;
    const strength = clampNum(cfg.refLoraTextFusion, 0, 2, 1.0);
    const ditStrength = clampNum(cfg.refLoraDitBody, 0, 2, strength);
    const useSplitRefLora = caps.hasKrea2RefLoraLoader && (caps.hasLoraLoaderModelOnly === false || Math.abs(ditStrength - strength) > 0.01);
    if (useSplitRefLora) {
      const inputs = { model: mLink, lora_name: refLora, strength_text_fusion: strength, strength_dit_body: ditStrength };
      if (caps.krea2RefLoraHasClip) inputs.clip = cLink;
      wf['4'] = { class_type: 'Krea2ReferenceLoraLoader', inputs };
      mLink = ['4', 0];
      if (caps.krea2RefLoraHasClip) cLink = ['4', 1];
    } else if (caps.hasLoraLoaderModelOnly !== false) {
      wf['4'] = { class_type: 'LoraLoaderModelOnly', inputs: { model: mLink, lora_name: refLora, strength_model: strength } };
      mLink = ['4', 0];
    }
  }

  if (Number(cfg.samplingShift) > 0 && caps.hasAuraFlowShift !== false) {
    wf['11'] = { class_type: 'ModelSamplingAuraFlow', inputs: { model: mLink, shift: clampNum(cfg.samplingShift, 0.5, 8, 3.0) } };
    mLink = ['11', 0];
  }

  const scope = compiled.loraScope || (compiled.isBodySheet || compiled.isOutfitSheet ? 'card' : 'scene');
  let nid = 100;
  for (const lora of normalizeActiveLoras(cfg.activeLoras)) {
    if (!shouldApplyLora(lora, scope, compiled.safetyTag, compiled.isBodySheet)) continue;
    const resolvedLoraName = (Array.isArray(caps?.availableLoras) && caps.availableLoras.length)
      ? (fuzzyMatch(caps.availableLoras, lora.name).resolved || lora.name)
      : lora.name;
    const id = String(nid++);
    if (caps.hasLoraLoader && lora.strengthClip !== 0) {
      wf[id] = { class_type: 'LoraLoader', inputs: { model: mLink, clip: cLink, lora_name: resolvedLoraName, strength_model: lora.strengthModel, strength_clip: lora.strengthClip } };
      mLink = [id, 0]; cLink = [id, 1];
    } else {
      wf[id] = { class_type: 'LoraLoaderModelOnly', inputs: { model: mLink, lora_name: resolvedLoraName, strength_model: lora.strengthModel } };
      mLink = [id, 0];
    }
  }

  // Optional lossless model-level accelerations (auto-detected via ComfyUI /object_info)
  // 1) SageAttention via KJNodes (skipped if ComfyUI already launched globally with --use-sage-attention)
  if (cfg.useSageAttention !== 'off' && caps.hasSageAttentionKJ && !caps.comfyHasSageCliFlag) {
    const sageInputs = { model: mLink };
    if (caps.sageAttentionParamName) {
      sageInputs[caps.sageAttentionParamName] = caps.sageAttentionDefaultOption || 'auto';
    }
    if (caps.sageAttentionHasAllowCompile) {
      sageInputs.allow_compile = Boolean(cfg.useTorchCompile && caps.hasTorchCompile);
    }
    wf['12'] = { class_type: 'PatchSageAttentionKJ', inputs: sageInputs };
    mLink = ['12', 0];
  }

  // 2) Optional FirstBlockCache (disabled by default in Balanced lossless mode)
  if (cfg.useFirstBlockCache === true && caps.hasFirstBlockCache && caps.fbCacheNode) {
    const fbInputs = { model: mLink };
    const req = caps.fbCacheInputs || {};
    if ('object_to_patch' in req) fbInputs.object_to_patch = 'diffusion_model';
    if ('residual_diff_threshold' in req) fbInputs.residual_diff_threshold = clampNum(cfg.firstBlockCacheThreshold, 0.05, 0.35, 0.12);
    if ('start' in req) fbInputs.start = 0.0;
    if ('end' in req) fbInputs.end = 1.0;
    if ('max_consecutive_cache_hits' in req) fbInputs.max_consecutive_cache_hits = 2;
    wf['13'] = { class_type: caps.fbCacheNode, inputs: fbInputs };
    mLink = ['13', 0];
  }

  // 3) Optional TorchCompileModel (disabled by default due to first-run compile warmup)
  if (cfg.useTorchCompile === true && caps.hasTorchCompile && caps.torchCompileNode) {
    const tcInputs = { model: mLink };
    const req = caps.torchCompileInputs || {};
    if ('backend' in req) tcInputs.backend = caps.torchCompileBackend || 'inductor';
    if ('fullgraph' in req) tcInputs.fullgraph = false;
    if ('mode' in req) {
      const availModes = Array.isArray(caps.torchCompileModes) ? caps.torchCompileModes : [];
      const wanted = String(cfg.torchCompileMode || 'max-autotune-no-cudagraphs');
      tcInputs.mode = availModes.length && !availModes.includes(wanted) ? availModes[0] : wanted;
    }
    if ('dynamic' in req) tcInputs.dynamic = false;
    if ('dynamo_cache_size_limit' in req) tcInputs.dynamo_cache_size_limit = 64;
    if ('compile_transformer_blocks_only' in req) tcInputs.compile_transformer_blocks_only = true;
    wf['14'] = { class_type: caps.torchCompileNode, inputs: tcInputs };
    mLink = ['14', 0];
  }

  const imgLinks = refs.map((entry, idx) => {
    const id = String(21 + idx);
    wf[id] = { class_type: 'LoadImage', inputs: { image: entry.refImage } };
    return [id, 0];
  });

  if (refs.length > 0 && caps.hasKrea2RefEncoder) {
    const tp = caps.krea2RefTextParam || 'prompt';
    const inputs = { clip: cLink, [tp]: compiled.prompt };
    const fallbackDetail = cfg.refImageDetail === 'auto' ? (refs.length <= 2 ? 'high' : 'normal') : (cfg.refImageDetail || 'high');
    refs.forEach((entry, idx) => {
      inputs[`image${idx + 1}`] = imgLinks[idx];
      if (caps.krea2RefHasDetail !== false) {
        const d = entry.detail && entry.detail !== 'auto' ? entry.detail : fallbackDetail;
        inputs[`image${idx + 1}_detail`] = d;
      }
    });
    if (caps.krea2RefHasLayoutSplit) inputs.layout_split = useRefLora ? clampNum(cfg.refLayoutSplit, 0, 1, 0.0) : 0.25;
    wf['5'] = { class_type: 'TextEncodeKrea2Reference', inputs };
  } else if (refs.length > 0 && caps.hasAltKrea2Encoder) {
    const inputs = { clip: cLink, prompt: compiled.prompt, vision_megapixels: 1.0 };
    refs.forEach((_, idx) => { inputs[`image_${idx + 1}`] = imgLinks[idx]; });
    wf['5'] = { class_type: 'Krea2TextEncode', inputs };
  } else {
    wf['5'] = { class_type: 'CLIPTextEncode', inputs: { clip: cLink, text: compiled.prompt } };
  }

  wf['6'] = cfgScale <= 1.05 && caps.hasConditioningZeroOut !== false
    ? { class_type: 'ConditioningZeroOut', inputs: { conditioning: ['5', 0] } }
    : { class_type: 'CLIPTextEncode', inputs: { clip: cLink, text: cfgScale <= 1.05 ? '' : compiled.negativePrompt || DEFAULT_NEGATIVE_PROMPT } };

  const resolvedSeed = (seed !== undefined && seed !== null && seed !== '' && Number.isFinite(Number(seed)) && Number(seed) >= 0)
    ? Math.floor(Number(seed))
    : Math.floor(Math.random() * 1e14);
  wf['7'] = { class_type: caps.hasEmptySd3Latent !== false ? 'EmptySD3LatentImage' : 'EmptyLatentImage', inputs: { width: compiled.width, height: compiled.height, batch_size: 1 } };
  wf['8'] = {
    class_type: 'KSampler',
    inputs: { model: mLink, positive: ['5', 0], negative: ['6', 0], latent_image: ['7', 0], seed: resolvedSeed, steps, cfg: cfgScale, sampler_name: cfg.samplerName || 'euler', scheduler: cfg.scheduler || 'simple', denoise: 1.0 },
  };
  wf['9'] = { class_type: 'VAEDecode', inputs: { samples: ['8', 0], vae: ['3', 0] } };
  const savePrefix = compiled.isBodySheet ? 'WebtoonRPG_Krea2_Body' : compiled.isOutfitSheet ? 'WebtoonRPG_Krea2_Outfit' : 'WebtoonRPG_Krea2_Scene';
  const wantWebp = !compiled.forcePngOutput && cfg.imageFormat !== 'png';
  const webpQuality = Math.round(clampNum(cfg.webpQuality, 60, 100, 88));
  // Prefer ComfyUI's built-in SaveAnimatedWEBP (100% standard schema across ComfyUI builds, outputs crisp single-frame .webp);
  // fall back to custom SaveWEBP only if SaveAnimatedWEBP is explicitly absent, else SaveImage.
  if (wantWebp && caps.hasSaveAnimatedWebp !== false) {
    wf['10'] = { class_type: 'SaveAnimatedWEBP', inputs: { images: ['9', 0], filename_prefix: savePrefix, fps: 1.0, lossless: false, quality: webpQuality, method: 'default' } };
  } else if (wantWebp && caps.hasSaveWebp) {
    wf['10'] = { class_type: 'SaveWEBP', inputs: { images: ['9', 0], filename_prefix: savePrefix, quality: webpQuality, lossless: false } };
  } else {
    wf['10'] = { class_type: 'SaveImage', inputs: { images: ['9', 0], filename_prefix: savePrefix } };
  }
  return wf;
}

// ============================================================================
// LM Studio Pass 2, Director, VLM QC & ComfyUI Execution
// ============================================================================
const SCENE_VISUAL_SCHEMA = {
  type: 'object', additionalProperties: false,
  required: ['shot_type', 'camera_angle', 'interaction_mode', 'gaze_direction', 'safety', 'characters', 'character_placements', 'extras', 'spatial_layout', 'action_expression', 'background_details', 'lighting_env'],
  properties: {
    shot_type: { type: 'string', enum: ['wide', 'medium', 'close-up'] },
    camera_angle: { type: 'string', enum: ['low-angle', 'high-angle', 'over-the-shoulder', 'three-quarter-side', 'dutch-tilt', 'eye-level-profile', 'top-down', 'from-behind'] },
    interaction_mode: { type: 'string', enum: ['separate', 'unified_contact'] },
    gaze_direction: { type: 'string' },
    safety: { type: 'string', enum: ['safe', 'sensitive', 'nsfw', 'explicit'] },
    characters: { type: 'array', items: { type: 'string' }, minItems: 0, maxItems: 4 },
    character_placements: {
      type: 'array', minItems: 0, maxItems: 4,
      items: {
        type: 'object', additionalProperties: false,
        required: ['name', 'position_and_posture', 'expression_and_gaze'],
        properties: { name: { type: 'string' }, position_and_posture: { type: 'string' }, expression_and_gaze: { type: 'string' } },
      },
    },
    extras: {
      type: 'array', maxItems: 3,
      items: {
        type: 'object', additionalProperties: false,
        required: ['label', 'count', 'prompt'],
        properties: { label: { type: 'string' }, count: { type: 'integer' }, prompt: { type: 'string' } },
      },
    },
    spatial_layout: { type: 'string' }, action_expression: { type: 'string' },
    background_details: { type: 'string' }, lighting_env: { type: 'string' },
  },
};

const NARRATIVE_UPDATE_SCHEMA = {
  type: 'object',
  additionalProperties: false,
  properties: {
    player_alive: { type: 'boolean' },
    death_reason: { type: 'string' },
    player_power_tier: { type: 'integer', minimum: 1, maximum: 5 },
    player_power_basis: { type: 'string' },
    player_condition: { type: 'string' },
    injuries_add: {
      type: 'array',
      maxItems: 3,
      items: {
        type: 'object',
        additionalProperties: false,
        required: ['part', 'severity', 'effect'],
        properties: {
          part: { type: 'string' },
          severity: { type: 'string', enum: ['minor', 'moderate', 'severe', 'critical'] },
          effect: { type: 'string' },
        },
      },
    },
    injuries_heal: { type: 'array', maxItems: 3, items: { type: 'string' } },
    tension_stage: { type: 'integer', minimum: 0, maximum: 3 },
    tension_opponent: { type: 'string' },
    tension_opponent_role: { type: 'string' },
    tension_opponent_power: { type: 'integer', minimum: 1, maximum: 5 },
    tension_weapon: { type: 'string' },
    explicit_warning_given: { type: 'boolean' },
    tension_reason: { type: 'string' },
    npc_updates: {
      type: 'array',
      maxItems: 4,
      items: {
        type: 'object',
        additionalProperties: false,
        required: ['name', 'stance'],
        properties: {
          name: { type: 'string' },
          stance: { type: 'string', enum: ['friendly', 'neutral', 'wary', 'hostile', 'romantic', 'fearful'] },
          power_tier: { type: 'integer', minimum: 1, maximum: 5 },
          combat_role: { type: 'string', enum: ['civilian', 'combatant', 'elite', 'boss'] },
          note: { type: 'string' },
          grievance_or_debt: { type: 'string' },
        },
      },
    },
    key_memory: {
      type: 'object',
      additionalProperties: false,
      required: ['importance', 'summary', 'visibility'],
      properties: {
        importance: { type: 'string', enum: ['notable', 'major', 'permanent'] },
        summary: { type: 'string' },
        visibility: { type: 'string', enum: ['unwitnessed', 'private_target_only', 'local_witnesses', 'authority_reported', 'wide_known'] },
        witnesses: { type: 'array', maxItems: 6, items: { type: 'string' } },
        region_or_group: { type: 'string' },
        evidence: { type: 'string' },
        entities: { type: 'array', maxItems: 6, items: { type: 'string' } },
        factions: { type: 'array', maxItems: 4, items: { type: 'string' } },
      },
    },
    progression_events: {
      type: 'array',
      maxItems: 3,
      items: {
        type: 'object',
        additionalProperties: false,
        required: ['char_name', 'category', 'effort_quality', 'earned', 'reason'],
        properties: {
          char_name: { type: 'string' },
          category: { type: 'string', enum: ['training', 'skill_practice', 'combat_experience', 'study', 'trivial'] },
          effort_quality: { type: 'string', enum: ['trivial', 'minor', 'moderate', 'major'] },
          earned: { type: 'boolean' },
          skill_name: { type: 'string' },
          skill_note: { type: 'string' },
          reason: { type: 'string' },
        },
      },
    },
  },
};

const PASS2_SCHEMA = {
  type: 'object', additionalProperties: false,
  required: ['is_world_setup', 'world_lore_summary', 'loc', 'location_changed', 'visual_change', 'skip_reason', 'pose', 'present_characters', 'episode_fact', 'scenes'],
  properties: {
    is_world_setup: { type: 'boolean' }, world_lore_summary: { type: 'string' }, loc: { type: 'string' },
    location_changed: { type: 'boolean' }, visual_change: { type: 'boolean' }, skip_reason: { type: 'string' }, pose: { type: 'string' },
    present_characters: {
      type: 'array', minItems: 0, maxItems: 6,
      items: {
        type: 'object', additionalProperties: false,
        required: ['name', 'gender_tag', 'species', 'base_tags', 'body_details', 'outfit_action', 'outfit_label', 'wear_set', 'wear_add', 'wear_remove', 'accessories_add', 'accessories_remove', 'outfit_condition_add', 'outfit_condition_remove', 'body_marks_add', 'body_marks_remove', 'props_add', 'props_remove', 'form_revealed', 'posture'],
        properties: {
          name: { type: 'string' }, gender_tag: { type: 'string' }, species: { type: 'string', enum: ['human', 'other'] },
          base_tags: { type: 'string' }, body_details: { type: 'string' },
          outfit_action: { type: 'string', enum: ['keep', 'modify', 'new_outfit', 'switch_outfit', 'undress_nude'] },
          outfit_label: { type: 'string' },
          wear_set: { type: 'array', items: { type: 'string' } }, wear_add: { type: 'array', items: { type: 'string' } }, wear_remove: { type: 'array', items: { type: 'string' } },
          accessories_add: { type: 'array', items: { type: 'string' } }, accessories_remove: { type: 'array', items: { type: 'string' } },
          outfit_condition_add: { type: 'array', items: { type: 'string' } }, outfit_condition_remove: { type: 'array', items: { type: 'string' } },
          body_marks_add: { type: 'array', items: { type: 'string' } }, body_marks_remove: { type: 'array', items: { type: 'string' } },
          props_add: { type: 'array', items: { type: 'string' } }, props_remove: { type: 'array', items: { type: 'string' } },
          form_revealed: { type: 'boolean' }, posture: { type: 'string' },
          power_tier: { type: 'integer', minimum: 1, maximum: 5 },
          combat_role: { type: 'string', enum: ['civilian', 'combatant', 'elite', 'boss'] },
          power_basis: { type: 'string' },
          initial_skills: { type: 'array', maxItems: 3, items: { type: 'string' } },
        },
      },
    },
    episode_fact: { type: 'string' },
    narrative_update: NARRATIVE_UPDATE_SCHEMA,
    scenes: { type: 'array', minItems: 0, maxItems: 2, items: SCENE_VISUAL_SCHEMA },
  },
};

const DIRECTOR_SCHEMA = {
  type: 'object', additionalProperties: false,
  required: ['world', 'cast', 'opening', 'style'],
  properties: {
    world: { type: 'object', additionalProperties: false, required: ['genre', 'tone', 'lore', 'locations', 'mystery'], properties: { genre: { type: 'string' }, tone: { type: 'string' }, lore: { type: 'string' }, locations: { type: 'array', items: { type: 'string' } }, mystery: { type: 'string' } } },
    cast: { type: 'array', minItems: 1, maxItems: 4, items: { type: 'object', additionalProperties: false, required: ['name', 'gender_tag', 'personality', 'secret', 'base_tags', 'body_details', 'outfit_label', 'wear', 'accessories'], properties: { name: { type: 'string' }, gender_tag: { type: 'string' }, personality: { type: 'string' }, secret: { type: 'string' }, base_tags: { type: 'string' }, body_details: { type: 'string' }, outfit_label: { type: 'string' }, wear: { type: 'array', items: { type: 'string' } }, accessories: { type: 'array', items: { type: 'string' } } } } },
    opening: { type: 'object', additionalProperties: false, required: ['loc', 'scene', 'scene_visual'], properties: { loc: { type: 'string' }, scene: { type: 'string' }, scene_visual: SCENE_VISUAL_SCHEMA } },
    style: { type: 'object', additionalProperties: false, required: ['style_prefix'], properties: { style_prefix: { type: 'string' } } },
  },
};

const QC_SCHEMA = {
  type: 'object', additionalProperties: false,
  required: ['person_count_detected', 'has_wrong_character_count', 'has_cloned_character', 'has_extra_or_missing_limbs', 'has_wrong_outfit_or_nudity', 'defects', 'score', 'summary_tr', 'corrected_scene_layout_en'],
  properties: {
    person_count_detected: { type: 'integer' }, has_wrong_character_count: { type: 'boolean' }, has_cloned_character: { type: 'boolean' },
    has_extra_or_missing_limbs: { type: 'boolean' }, has_wrong_outfit_or_nudity: { type: 'boolean' },
    defects: { type: 'array', items: { type: 'string' } }, score: { type: 'integer' }, summary_tr: { type: 'string' }, corrected_scene_layout_en: { type: 'string' },
  },
};

function extractBalancedJson(raw) {
  let s = String(raw || '').replace(/<think>[\s\S]*?<\/think>/gi, '');
  if (/<\/think>/i.test(s)) s = s.slice(s.lastIndexOf('</think>') + 8);
  s = s.replace(/```(?:json)?\s*/gi, '').replace(/\s*```/gi, '').trim();
  const a = s.indexOf('{'); const b = s.lastIndexOf('}');
  return (a !== -1 && b > a ? s.slice(a, b + 1) : s).replace(/,\s*([}\]])/g, '$1');
}

function extractThinkAndJsonMetrics(rawContent, reasoningField = '') {
  const raw = String(rawContent || '');
  const rField = String(reasoningField || '');
  let thinkTagChars = 0;
  const closedRe = /<think>([\s\S]*?)<\/think>/gi;
  let m;
  while ((m = closedRe.exec(raw)) !== null) {
    thinkTagChars += (m[1] || '').length;
  }
  if (thinkTagChars === 0 && /<think>/i.test(raw) && !/<\/think>/i.test(raw)) {
    const idx = raw.search(/<think>/i);
    if (idx >= 0) thinkTagChars += Math.max(0, raw.length - idx - 7);
  }
  const cleanJson = extractBalancedJson(raw);
  return {
    thinkTagChars,
    reasoningFieldChars: rField.length,
    totalThinkChars: thinkTagChars + rField.length,
    jsonChars: cleanJson.length,
    cleanJson,
  };
}

function normalizePass2Delta(raw) {
  const d = raw && typeof raw === 'object' ? raw : {};
  const strArr = (v) => (Array.isArray(v) ? v.map((x) => String(x || '').trim()).filter(Boolean) : []);
  const chars = Array.isArray(d.present_characters)
    ? d.present_characters.map((c) => {
      const ch = c && typeof c === 'object' ? c : {};
      return {
        name: String(ch.name || ''),
        gender_tag: String(ch.gender_tag || ''),
        species: ch.species === 'other' ? 'other' : 'human',
        base_tags: String(ch.base_tags || ''),
        body_details: String(ch.body_details || ''),
        outfit_action: ['keep', 'modify', 'new_outfit', 'switch_outfit', 'undress_nude'].includes(ch.outfit_action) ? ch.outfit_action : 'keep',
        outfit_label: String(ch.outfit_label || ''),
        wear_set: strArr(ch.wear_set),
        wear_add: strArr(ch.wear_add),
        wear_remove: strArr(ch.wear_remove),
        accessories_add: strArr(ch.accessories_add),
        accessories_remove: strArr(ch.accessories_remove),
        outfit_condition_add: strArr(ch.outfit_condition_add),
        outfit_condition_remove: strArr(ch.outfit_condition_remove),
        body_marks_add: strArr(ch.body_marks_add),
        body_marks_remove: strArr(ch.body_marks_remove),
        props_add: strArr(ch.props_add),
        props_remove: strArr(ch.props_remove),
        form_revealed: Boolean(ch.form_revealed),
        posture: String(ch.posture || ''),
        power_tier: Number.isFinite(Number(ch.power_tier)) && Number(ch.power_tier) >= 1 && Number(ch.power_tier) <= 5 ? Math.round(Number(ch.power_tier)) : null,
        combat_role: ['civilian', 'combatant', 'elite', 'boss'].includes(ch.combat_role) ? ch.combat_role : '',
        power_basis: String(ch.power_basis || '').trim().slice(0, 120),
        initial_skills: strArr(ch.initial_skills).slice(0, 3),
      };
    })
    : [];
  const scenes = Array.isArray(d.scenes)
    ? d.scenes.map((sc) => {
      const s = sc && typeof sc === 'object' ? sc : {};
      return {
        shot_type: s.shot_type || 'medium',
        camera_angle: s.camera_angle || 'three-quarter-side',
        interaction_mode: s.interaction_mode === 'unified_contact' ? 'unified_contact' : 'separate',
        gaze_direction: String(s.gaze_direction || ''),
        safety: ['safe', 'sensitive', 'nsfw', 'explicit'].includes(s.safety) ? s.safety : 'safe',
        characters: strArr(s.characters),
        character_placements: Array.isArray(s.character_placements) ? s.character_placements : [],
        extras: Array.isArray(s.extras) ? s.extras : [],
        spatial_layout: String(s.spatial_layout || ''),
        action_expression: String(s.action_expression || ''),
        background_details: String(s.background_details || ''),
        lighting_env: String(s.lighting_env || ''),
      };
    })
    : [];
  return {
    is_world_setup: Boolean(d.is_world_setup),
    world_lore_summary: String(d.world_lore_summary || ''),
    loc: String(d.loc || ''),
    location_changed: Boolean(d.location_changed),
    visual_change: d.visual_change === undefined ? true : Boolean(d.visual_change),
    skip_reason: String(d.skip_reason || '').trim(),
    pose: String(d.pose || ''),
    present_characters: chars,
    episode_fact: String(d.episode_fact || ''),
    narrative_update: d.narrative_update && typeof d.narrative_update === 'object' ? d.narrative_update : null,
    scenes,
  };
}

function buildPass2Schema(cfg, prevReg, opts = {}) {
  const schemaMode = cfg?.pass2SchemaMode === 'strict_full' ? 'strict_full' : 'hybrid_compact';
  const maxPanels = Math.round(clampNum(cfg?.maxPanelsPerTurn, 1, 2, 2));
  const canSkipVisual = Boolean(
    cfg?.smartSceneSkip !== false &&
    !opts?.forceDraw &&
    (prevReg?.turn_count || 0) >= 1 &&
    Boolean(prevReg?.last_drawn_scene)
  );
  const minScenes = canSkipVisual ? 0 : 1;
  if (schemaMode === 'strict_full') {
    return {
      ...PASS2_SCHEMA,
      properties: {
        ...PASS2_SCHEMA.properties,
        scenes: { ...PASS2_SCHEMA.properties.scenes, minItems: minScenes, maxItems: maxPanels },
      },
    };
  }
  const loreDone = Boolean(prevReg?.lore_initialized && prevReg?.world?.lore);
  const compactSceneSchema = {
    ...SCENE_VISUAL_SCHEMA,
    required: SCENE_VISUAL_SCHEMA.required.filter((k) => k !== 'extras'),
  };
  const topProps = { ...PASS2_SCHEMA.properties };
  if (loreDone) {
    // Strip Turn-1-only fields from GBNF schema properties on Turn 2+ so the model never wastes tokens on them
    delete topProps.is_world_setup;
    delete topProps.world_lore_summary;
    delete topProps.pose;
  }
  if (!canSkipVisual) {
    delete topProps.skip_reason;
  }
  return {
    type: 'object',
    additionalProperties: false,
    required: loreDone
      ? ['loc', 'location_changed', 'visual_change', 'present_characters', 'episode_fact', 'scenes']
      : ['is_world_setup', 'world_lore_summary', 'loc', 'location_changed', 'visual_change', 'present_characters', 'episode_fact', 'scenes'],
    properties: {
      ...topProps,
      present_characters: {
        type: 'array',
        minItems: 1,
        maxItems: 4,
        items: {
          type: 'object',
          additionalProperties: false,
          required: ['name', 'gender_tag', 'species', 'outfit_action', 'posture'],
          properties: PASS2_SCHEMA.properties.present_characters.items.properties,
        },
      },
      scenes: {
        type: 'array',
        minItems: minScenes,
        maxItems: maxPanels,
        items: compactSceneSchema,
      },
    },
  };
}

function shouldSendFullCardToPass2(prevReg, userName, card, aiStory, userMsg) {
  const existingChars = prevReg?.characters || {};
  const knownCount = Object.keys(existingChars).length;
  if (!prevReg || (prevReg.turn_count || 0) === 0 || knownCount === 0) return true;
  const cardDesc = String(card?.description || '');
  if (!cardDesc) return false;
  // v7.5.6: Only resend full card on Turn 2+ when a mid-sentence proper noun matches an actual NPC entry header in cardDesc
  // (NOT recurring world/celestial nouns like "Morthos" or already-seen episode terms!)
  const text = `${userMsg || ''}\n${aiStory || ''}`;
  const midSentenceRe = /(?:[a-zçğıöşü,;:\)\]]\s+)([A-ZÇĞİÖŞÜ][a-zçğıöşü]{2,})/g;
  const safeUserLower = String(userName || '').trim().toLowerCase();
  const cardNameLower = String(card?.name || '').trim().toLowerCase();
  const knownFacts = (prevReg.episode_facts || []).map((f) => f?.summary || '').join(' ');
  const knownWorld = `${prevReg.loc || ''} ${prevReg.world?.lore || ''} ${knownFacts}`.toLowerCase();
  const checked = new Set();
  let m;
  while ((m = midSentenceRe.exec(text)) !== null) {
    const w = m[1];
    const wl = w.toLowerCase();
    if (checked.has(wl) || wl === safeUserLower || wl === cardNameLower) continue;
    checked.add(wl);
    if (findCanonicalCharKey(existingChars, w)) continue;
    if (knownWorld.includes(wl)) continue;
    const escW = w.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    // Match only structured NPC/character headers inside cardDesc (e.g. "- Arion:", "**Arion**", "Arion (patron)")
    if (new RegExp(`(?:^|\\n)\\s*(?:[-•*\\d.]+\\s*)?(?:\\*\\*|#+\\s*)?${escW}(?:\\*\\*)?\\s*(?::|\\(|[-–—])`, 'u').test(cardDesc)) {
      return true;
    }
  }
  return false;
}

function diagnosePass2Bottleneck(m) {
  const dur = Number(m.durationMs || 0);
  const tokS = Number(m.tokensPerSecond || 0);
  const rTok = Number(m.reasoningTokens || 0);
  const pTok = Number(m.promptTokens || 0);
  const cTok = Number(m.completionTokens || 0);
  const ttft = Number(m.ttftMs || 0);
  if (m.finishReason === 'length') {
    return { code: 'max_tokens_cutoff', severity: 'err', label: 'Token Sınırı Kesintisi', detail: `Yanıt max_tokens=${m.maxTokens} sınırına çarptı (düşünme tokenleri json alanını tüketmiş olabilir).` };
  }
  if (rTok >= 120 || Number(m.totalThinkChars || 0) >= 350) {
    return { code: 'thinking_bloat', severity: 'err', label: `Düşünme (<think>) Şişmesi (~${rTok} tok)`, detail: 'Model JSON öncesi uzun iç muhakeme üretti; chat_template enable_thinking/no_think desteği kontrol edilmeli.' };
  }
  if (Number(m.loadedModelCount || 0) > 1) {
    return { code: 'multi_model_vram', severity: 'warn', label: `Çoklu Yüklü Model (${m.loadedModelCount} model)`, detail: 'LM Studio içinde aynı anda birden fazla model yüklü olduğu için VRAM sıkışması/RAM taşması yaşanabilir.' };
  }
  if (tokS > 0 && tokS < 14 && cTok >= 60) {
    return { code: 'slow_tok_s', severity: 'err', label: `Yavaş Üretim (${tokS} tok/sn — Olası RAM Offload)`, detail: 'Token üretim hızı düşük; model boyutu veya bağlam uzunluğu (KV cache) 16 GB VRAM üzerine taşıyor olabilir.' };
  }
  if (ttft >= 7500 || (pTok >= 2200 && dur >= 14000 && cTok < 500)) {
    return { code: 'prefill_heavy', severity: 'warn', label: `Yüksek Prompt Prefill (${ttft ? (ttft / 1000).toFixed(1) + 'sn' : pTok + ' tok'})`, detail: 'Prompt ilk okuma/KV-önbellek ısınma süresi baskın; Tur-1 sonrası tekrar çağrılarda hızlanmalıdır.' };
  }
  if (Number(m.retryCount || 0) > 0 && dur >= 10000) {
    return { code: 'param_retry', severity: 'warn', label: 'İlk Parametre Denemesi Önbelleklendi', detail: 'İlk istek reddedilip yedek profille tamamlandı; sonraki turlarda önbellekten tek seferde gidecek.' };
  }
  if (dur <= 9500) {
    return { code: 'optimal', severity: 'ok', label: `Optimal Hız (${(dur / 1000).toFixed(1)}sn · ${tokS || '-'} tok/sn)`, detail: 'Düşünme tokeni bastırılmış ve kompakt JSON çıkarımı sağlıklı hızda tamamlandı.' };
  }
  return { code: 'moderate_latency', severity: 'warn', label: `Orta Düzey Süre (${(dur / 1000).toFixed(1)}sn)`, detail: `Prompt=${pTok} tok, Çıktı=${cTok} tok, Hız=${tokS || '-'} tok/sn.` };
}

async function fetchWithTimeout(url, options = {}, timeoutMs = 4500) {
  const ac = new AbortController();
  const t = setTimeout(() => ac.abort(), timeoutMs);
  try { return await fetch(url, { ...options, signal: ac.signal }); } finally { clearTimeout(t); }
}

const isVlmModel = (m) => Boolean(m && (m.vision === true || String(m.type || '').toLowerCase() === 'vlm' || /(?:vl|vision|pixtral|llava)/i.test(String(m.id || ''))));

// v8.0.0: Central Single-Model Resolver & Duplicate-Instance Pruner
// Fixes `LM Studio Pass 2 hatası (400): Multiple models are loaded. Please specify a model by providing a 'model' field.`
// 1. Always resolves an explicit `modelId` for EVERY `/v1/chat/completions` call (even when 2+ models are loaded).
// 2. When `loadedTargets.length > 1` and `pruneExtras !== false`, automatically unloads duplicate/extra loaded instances so only 1 primary text LLM stays in VRAM.
async function resolveTargetLmStudioModel(cfg, opts = {}) {
  const rawRequested = String(opts.requestedModel || (opts.preferPass2 ? cfg?.pass2Model : '') || '').trim();
  const requestedId = rawRequested && rawRequested !== 'local-model' && rawRequested !== 'auto' ? rawRequested : '';

  let loadedTargets = [];
  let catalogModels = [];
  try {
    const [targets, r0] = await Promise.all([
      collectLmStudioLoadedModels(cfg).catch(() => []),
      fetchWithTimeout(`${cfg.lmStudioUrl}/api/v0/models`, {}, 1800).catch(() => null),
    ]);
    loadedTargets = Array.isArray(targets) ? targets : [];
    if (r0?.ok) {
      const j0 = await r0.json().catch(() => null);
      catalogModels = Array.isArray(j0?.data) ? j0.data : [];
    }
  } catch {}

  const isTextTarget = (t) => t && !/embed/i.test(t.id || t.key || '') && !isVlmModel({ id: t.id || t.key || '' });
  const chosenLoaded = (requestedId
    ? loadedTargets.find((t) => t.id === requestedId || t.key === requestedId || t.instance_id === requestedId)
    : null) || loadedTargets.find(isTextTarget) || loadedTargets[0] || null;

  let prunedCount = 0;
  if (loadedTargets.length > 1 && opts.pruneExtras !== false && chosenLoaded) {
    const extras = loadedTargets.filter((t) => t.instance_id !== chosenLoaded.instance_id);
    for (const ex of extras) {
      try {
        const body = JSON.stringify({ instance_id: ex.instance_id, identifier: ex.instance_id, id: ex.id });
        const u1 = await fetchWithTimeout(`${cfg.lmStudioUrl}/api/v1/models/unload`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body }, 4000).catch(() => null);
        if (!u1?.ok) {
          await fetchWithTimeout(`${cfg.lmStudioUrl}/api/v0/models/unload`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body }, 4000).catch(() => null);
        }
        prunedCount += 1;
      } catch {}
    }
    if (prunedCount > 0) {
      loadedTargets = [chosenLoaded];
    }
  }

  const catalogLoaded = catalogModels.filter((m) => m.state === 'loaded');
  const catalogMatch = (requestedId ? catalogModels.find((m) => m.id === requestedId) : null)
    || (chosenLoaded ? catalogModels.find((m) => m.id === chosenLoaded.id || m.id === chosenLoaded.key) : null)
    || catalogLoaded.find((m) => !isVlmModel(m) && !/embed/i.test(m.id || ''))
    || catalogLoaded[0]
    || catalogModels.find((m) => !isVlmModel(m) && !/embed/i.test(m.id || ''))
    || catalogModels[0]
    || null;

  const cfgModelClean = cfg?.lmModel && cfg.lmModel !== 'local-model' && cfg.lmModel !== 'auto' ? String(cfg.lmModel).trim() : '';
  const resolvedId = String(
    chosenLoaded?.id ||
    chosenLoaded?.key ||
    requestedId ||
    catalogMatch?.id ||
    lastUnloadedLmModel?.id ||
    lastUnloadedLmModel?.key ||
    cfgModelClean ||
    ''
  ).trim();

  const effectiveLoadedIds = loadedTargets.length
    ? loadedTargets.map((t) => t.id || t.key).filter(Boolean)
    : catalogLoaded.map((m) => m.id).filter(Boolean);

  return {
    modelId: resolvedId,
    loadedModelCount: effectiveLoadedIds.length,
    loadedModelIds: effectiveLoadedIds,
    activeModelId: resolvedId,
    arch: String(catalogMatch?.arch || ''),
    quantization: String(catalogMatch?.quantization || ''),
    loadedContextLength: chosenLoaded?.contextLength || catalogMatch?.loaded_context_length || catalogMatch?.max_context_length || null,
    prunedCount,
  };
}

// Consolidated Single-Call Pass 2 Extractor (v8.0.0):
// Extracts visual state, wardrobe/nudity rules, behavioral memory, AND initial character power/skills/XP in ONE single LLM call per turn.
async function runPass2Extraction(cfg, prevReg, userMsg, aiStory, userName, card = null, persona = null, opts = {}) {
  const tStart = Date.now();
  const fastReason = cfg.pass2FastReasoning !== false;
  const schemaMode = cfg.pass2SchemaMode === 'strict_full' ? 'strict_full' : 'hybrid_compact';
  const maxPanels = Math.round(clampNum(cfg?.maxPanelsPerTurn, 1, 2, 2));
  const useCompact = schemaMode === 'hybrid_compact';

  const charList = Object.values(prevReg.characters || {})
    .filter((c) => c && !isPlaceholderPersonaName(c.name))
    .slice()
    .sort((a, b) => String(a.name || '').localeCompare(String(b.name || '')));
  const known = charList.map((c) => {
    const wearStr = (c.wear || []).join(', ');
    const accStr = (c.accessories || []).join(', ');
    const ao = c.active_outfit_id ? c.wardrobe?.[c.active_outfit_id] : null;
    const condStr = (ao?.condition_tags || []).join(', ');
    if (!useCompact) {
      return `${c.name}: gender=${c.gender_tag}, tier=${c.power_tier || 2}(${c.combat_role || 'civilian'}), base="${c.base_tags}", nude=${Boolean(c.is_nude)}, wear=[${wearStr}], status=${c.status}`;
    }
    const shortId = normTxt(c.base_tags || '').slice(0, 95);
    return `${c.name}: gender=${c.gender_tag}, tier=${c.power_tier || 2}(${c.combat_role || 'civilian'}), id="${shortId}", nude=${Boolean(c.is_nude)}, wear=[${wearStr}]${accStr ? `, acc=[${accStr}]` : ''}${condStr ? `, cond=[${condStr}]` : ''}, status=${c.status}`;
  }).join('\n');

  let seedHintBlock = '';
  if ((prevReg.turn_count || 0) <= 1) {
    try {
      const seeds = resolveCardVisualSeedsForTurn(readLoreDb(), { userName, characterCard: card, userPersona: persona });
      const hintLines = [];
      if (seeds.focalSeed && seeds.focalSeed.cardMode !== 'narrator') {
        hintLines.push(`CARD_INITIAL_VISUAL (${seeds.focalSeed.name}): gender=${seeds.focalSeed.genderTag}, base="${seeds.focalSeed.visualBaseTags}", initial_wear=[${(seeds.focalSeed.initialWearPieces || []).join(', ')}]`);
      }
      if (seeds.playerSeed) {
        hintLines.push(`PLAYER_INITIAL_VISUAL (${seeds.playerSeed.name}): gender=${seeds.playerSeed.genderTag}, base="${seeds.playerSeed.visualBaseTags}", initial_wear=[${(seeds.playerSeed.initialWearPieces || []).join(', ')}]`);
      }
      if (hintLines.length) seedHintBlock = `\nPRE_RENDERED_VISUAL_HINTS (unless story explicitly describes changing clothes/undressing, keep initial wear aligned):\n${hintLines.join('\n')}`;
    } catch {}
  }

  const sendFullCard = !useCompact || shouldSendFullCardToPass2(prevReg, userName, card, aiStory, userMsg);
  const cardText = sendFullCard
    ? (card?.description?.slice(0, 1500) || '')
    : (card?.name ? `${card.name}: ${normTxt(card.description || '').slice(0, 280)}` : '');
  const personaText = sendFullCard
    ? (persona?.description?.slice(0, 800) || '')
    : (persona?.name ? `${persona.name}: ${normTxt(persona.description || '').slice(0, 180)}` : '');

  const canSkipVisual = Boolean(
    cfg?.smartSceneSkip !== false &&
    !opts?.forceDraw &&
    (prevReg?.turn_count || 0) >= 1 &&
    Boolean(prevReg?.last_drawn_scene)
  );
  const compactRule = useCompact
    ? ' COMPACT & CONCISE JSON: omit ALL empty arrays/strings (do NOT output [] or "" for unchanged optional fields); omit base_tags/body_details/power_tier/initial_skills for characters already in KNOWN with outfit_action="keep"; for NEW characters not yet in KNOWN, include power_tier (1..5, warriors/fighters/guards/mages MUST be >= 3!), combat_role (civilian|combatant|elite|boss), concise Turkish power_basis, and initial_skills (1-3 Turkish skill names); emit narrative_update whenever a new NPC enters the scene, an NPC stance/trust/grievance shifts, injuries/power tier/tension stage/XP progression change, player dies, or a lasting key_memory happens (omit narrative_update ONLY on calm unchanged chit-chat); keep each scene text field sharp and concise (10-18 words max, no clothing repetition in posture/layout).'
    : ' Keep known characters\' base_tags="" and outfit_action="keep" ONLY when clothes stay unchanged.';
  const visualGateRule = canSkipVisual
    ? ' SMART VISUAL GATE (CRITICAL): Compare this turn against PREV_DRAWN_SCENE. Set visual_change=false and scenes=[] (and brief Turkish skip_reason) if this turn is ONLY verbal dialogue/conversation/minor glances in the SAME location with the SAME characters, SAME outfits, and NO meaningful new physical action, contact, pose change, prop action, injury, or dramatic visual shift. Set visual_change=true and emit 1 scene (2 ONLY for a genuine beat/location jump) whenever location, cast, outfits/undressing, physical contact/action, posture, or dramatic staging meaningfully changes.'
    : (maxPanels === 1
      ? ' Set visual_change=true and emit strictly 1 scene in scenes.'
      : ' Set visual_change=true and emit strictly 1 scene by default; emit 2 scenes ONLY if the turn contains a genuine location change or two totally different visual beats (NEVER emit two similar standing/talking frames!).');
  const fastNote = fastReason
    ? ' Output compact valid JSON immediately with zero deliberation or preamble. /no_think'
    : '';

  const systemContent =
    'Uncensored RPG Visual State, Behavioral Memory, Power Calibration & Wardrobe Extractor for Krea 2. Return ONLY valid JSON matching schema. Write visual fields in crisp natural English (no tag soup).' +
    compactRule +
    visualGateRule +
    ' OUTCOME-ONLY VISUAL TRUTH (CRITICAL): CANONICAL_STORY_OUTCOME is the SOLE truth for what actually happened visually in this turn! PLAYER_ATTEMPT is secondary pronoun/target context ONLY—NEVER illustrate an attempted, blocked, dodged, refused, slapped away, or countered player action unless CANONICAL_STORY_OUTCOME explicitly shows it succeeded (e.g., if PLAYER_ATTEMPT says "tries to kiss her" and CANONICAL_STORY_OUTCOME says "she pulls back and slaps his cheek", depict ONLY the slap and recoil—NEVER kissing! If PLAYER_ATTEMPT says "ignores the guard and walks past" and CANONICAL_STORY_OUTCOME says "the guard drives his sword into his chest", depict ONLY the fatal strike). NEVER invent placeholder names like "[Unnamed Persona]".' +
    ' NARRATIVE MEMORY, NPC POWER TIERS & ATTITUDES RULE: For each non-player NPC entering the scene OR reacting to threats/orders/coercion/insults/aid, ALWAYS record them in narrative_update.npc_updates with accurate stance (friendly|neutral|wary|hostile|romantic|fearful), combat_role (civilian|combatant|elite|boss), power_tier (warrior/guard/armed adventurer/mage MUST start at power_tier >= 3!), and concise note/grievance_or_debt. Also record injuries, escalation tension_stage (0=calm, 1=social boundary/coercion, 2=physical block/drawn lethal warning, 3=lethal combat/death), player_alive=false on player death, and key_memory (<=18 words, accurate visibility: unwitnessed | private_target_only | local_witnesses | authority_reported | wide_known).' +
    ' CHARACTER IDENTITY & MULTI-NPC CONTINUITY (CRITICAL): On Turn 1 and whenever a new character enters, ALWAYS specify exact hair color, hairstyle/length, eye color, skin tone, and any demi-human ears/tail/horns in base_tags (and NEVER change a known character\'s hair/eye color on later turns). Do NOT drop side characters from scene.characters if they are still in the same room and did not explicitly leave! Match the world\'s actual era, location, and weapons (never invent modern guns/streets in fantasy/dungeon scenes).' +
    ' PROGRESSION & XP RULE (STRICT): Emit progression_events ONLY when Player or a Side Character/NPC undergoes genuine, taxing training, deliberate skill practice, intense study, or survives real dangerous combat. Set earned=false and effort_quality="trivial" for casual chat, walking, or instant-mastery boasts (e.g. "5 yıl çalıştım"). Never hand out free XP.' +
    ' CRITICAL 3-WAY CLOTHING & NUDITY RULE: (1) FULL NUDITY ONLY when ALL clothes are removed/vanished: outfit_action="undress_nude", wear_set=[], restraints ONLY in accessories_add, safety="explicit". (2) PARTIAL UNDRESSING (removing only shirt/jacket/pants/bra/skirt while keeping other garments): NEVER use "undress_nude"; set outfit_action="modify", list removed garment(s) in wear_remove (exact KNOWN wear name), add exposed state in outfit_condition_add, safety="explicit" if bare breasts/genitals show. (3) OUTFIT CHANGE: set outfit_action="new_outfit" or "switch_outfit" with full wear_set including footwear. Demi-humans (elves, catgirls, foxgirls, demons, vampires) ALWAYS have species="human" (use "other" ONLY for non-humanoid beasts/monsters); always include both ears and tail with matching hair color when applicable. Preserve numeric cm heights in body_details. Set interaction_mode="unified_contact" ONLY when characters physically touch, kiss, embrace, slap, grapple, lift, or carry each other in CANONICAL_STORY_OUTCOME (otherwise "separate").' +
    fastNote;

  const cleanUserLabel = !isPlaceholderPersonaName(persona?.name)
    ? String(persona.name).trim()
    : (!isPlaceholderPersonaName(userName) ? String(userName).trim() : 'Player');

  const ps = normalizePlayerState(prevReg?.player_state);
  const tension = normalizeActiveTension(prevReg?.active_tension);
  const behaviorAnchor = `PLAYER_STATE: alive=${ps.alive}, tier=${ps.power_tier}/5, injuries=[${ps.injuries.map((i) => `${i.part}:${i.severity}`).join(', ') || 'none'}] | TENSION: stage=${tension.stage}${tension.opponent_name ? `(${tension.opponent_name})` : ''}`;

  // KV-cache friendly order: static session identity/card/persona anchor first, dynamic state/story at the end.
  const userContent = [
    `USER: ${cleanUserLabel}`,
    cardText ? `CARD: ${cardText}` : '',
    personaText ? `PERSONA: ${personaText}` : '',
    `KNOWN:\n${known || 'none'}${seedHintBlock}`,
    `LOC: ${prevReg.loc}`,
    behaviorAnchor,
    prevReg?.last_drawn_scene ? `PREV_DRAWN_SCENE: ${prevReg.last_drawn_scene}` : '',
    `PLAYER_ATTEMPT (context ONLY — DO NOT ILLUSTRATE unless it occurred in CANONICAL_STORY_OUTCOME):\n${userMsg}`,
    `CANONICAL_STORY_OUTCOME (SOLE VISUAL & STATE TRUTH):\n${aiStory}`,
  ].filter(Boolean).join('\n');

  const activeSchema = buildPass2Schema(cfg, prevReg, opts);
  const maxTokensCap = fastReason ? 2600 : 4096;

  // v8.0.0: Resolve active target model AND prune any duplicate/extra loaded instances in LM Studio
  let lmMeta = await resolveTargetLmStudioModel(cfg, { preferPass2: true, pruneExtras: true });

  // Clamp max_tokens against loaded context window so LM Studio NEVER throws HTTP 400 context-overflow
  const approxPromptToks = Math.ceil((systemContent.length + userContent.length) / 3.2);
  const safeMaxTokens = lmMeta.loadedContextLength && Number(lmMeta.loadedContextLength) > 1024
    ? Math.min(maxTokensCap, Math.max(512, Number(lmMeta.loadedContextLength) - approxPromptToks - 384))
    : maxTokensCap;

  const payload = {
    temperature: 0.12,
    max_tokens: safeMaxTokens,
    messages: [
      { role: 'system', content: systemContent },
      { role: 'user', content: userContent },
    ],
    response_format: { type: 'json_schema', json_schema: { name: useCompact ? 'rp_pass2_krea2_v8_hybrid' : 'rp_pass2_krea2_v8', strict: true, schema: activeSchema } },
  };
  // CRITICAL (v8.0.0): Always specify `payload.model` whenever a valid model ID is resolved (whether 0, 1, or 2+ models are loaded)!
  if (lmMeta.modelId) {
    payload.model = lmMeta.modelId;
  }

  const sendPass2 = (bodyObj) => fetchWithTimeout(`${cfg.lmStudioUrl}/v1/chat/completions`, {
    method: 'POST', headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(bodyObj),
  }, 150_000);

  const modelCacheKey = `${cfg.lmStudioUrl}|${payload.model || lmMeta.activeModelId || 'active-default'}`;
  const candidateProfiles = fastReason
    ? [
      { key: 'tpl_none', extra: { chat_template_kwargs: { enable_thinking: false }, reasoning_effort: 'none' } },
      { key: 'tpl_only', extra: { chat_template_kwargs: { enable_thinking: false } } },
      { key: 'effort_low', extra: { reasoning_effort: 'low' } },
      { key: 'plain', extra: {} },
    ]
    : [{ key: 'fast_off', extra: {} }];

  const cachedKey = pass2ReasoningProfileCache.get(modelCacheKey);
  const orderedProfiles = cachedKey
    ? [...candidateProfiles.filter((p) => p.key === cachedKey), ...candidateProfiles.filter((p) => p.key !== cachedKey)]
    : candidateProfiles;

  let res = null;
  let appliedProfile = orderedProfiles[0].key;
  let retryCount = 0;
  let lastErrDetail = '';

  const readLmErrorDetail = async (r) => {
    try {
      const txt = await r.text();
      try {
        const j = JSON.parse(txt);
        return String(j?.error?.message || j?.error || j?.message || txt).trim().slice(0, 220);
      } catch {
        return String(txt || '').trim().slice(0, 220);
      }
    } catch { return ''; }
  };

  for (let i = 0; i < orderedProfiles.length; i++) {
    const prof = orderedProfiles[i];
    appliedProfile = prof.key;
    res = await sendPass2({ ...payload, ...prof.extra });
    if (res.ok) {
      if (fastReason) pass2ReasoningProfileCache.set(modelCacheKey, prof.key);
      break;
    }
    lastErrDetail = await readLmErrorDetail(res);
    // Self-heal if LM Studio complains about multiple models or missing model specification
    if (res.status === 400 && /multiple models|specify a model|no models loaded/i.test(lastErrDetail)) {
      lmMeta = await resolveTargetLmStudioModel(cfg, { preferPass2: true, pruneExtras: true });
      const recoveredModel = lmMeta.modelId || lmMeta.loadedModelIds[0] || '';
      if (recoveredModel) {
        payload.model = recoveredModel;
        retryCount += 1;
        res = await sendPass2({ ...payload, ...prof.extra });
        if (res.ok) {
          if (fastReason) pass2ReasoningProfileCache.set(modelCacheKey, prof.key);
          break;
        }
        lastErrDetail = await readLmErrorDetail(res);
      }
    }
    // If LM Studio returned transient busy/loading error, wait briefly and retry once before moving on
    if ((res.status === 400 || res.status === 503) && /loading|busy|slot|queue|warming/i.test(lastErrDetail)) {
      await new Promise((r) => setTimeout(r, 1800));
      retryCount += 1;
      res = await sendPass2({ ...payload, ...prof.extra });
      if (res.ok) {
        if (fastReason) pass2ReasoningProfileCache.set(modelCacheKey, prof.key);
        break;
      }
      lastErrDetail = await readLmErrorDetail(res);
    }
    if ((res.status === 400 || res.status === 422) && i < orderedProfiles.length - 1) {
      retryCount += 1;
      continue;
    }
    break;
  }

  // Fallback on persistent 400/422: retry ONCE without strict json_schema grammar (some LM Studio builds reject strict GBNF on long prompts or specific models)
  if ((!res || !res.ok) && (res?.status === 400 || res?.status === 422)) {
    retryCount += 1;
    appliedProfile = 'raw_json_fallback';
    const fallbackPayload = {
      ...payload,
      messages: [
        {
          role: 'system',
          content: `${systemContent}\nIMPORTANT: Return ONLY one raw valid JSON object with keys: loc, location_changed, visual_change, skip_reason, present_characters, episode_fact, scenes. No markdown fences or explanation.`,
        },
        { role: 'user', content: userContent },
      ],
    };
    delete fallbackPayload.response_format;
    res = await sendPass2(fallbackPayload);
    if (!res.ok) {
      lastErrDetail = await readLmErrorDetail(res) || lastErrDetail;
    }
  }

  if (!res || !res.ok) {
    throw new Error(`LM Studio Pass 2 hatası (${res?.status || 'network'})${lastErrDetail ? `: ${lastErrDetail}` : ''}`);
  }
  const d = await res.json();
  const durationMs = Date.now() - tStart;

  const choice = d?.choices?.[0] || {};
  const rawContent = String(choice?.message?.content || '');
  const reasoningField = String(choice?.message?.reasoning_content || choice?.message?.reasoning || '');
  const tj = extractThinkAndJsonMetrics(rawContent, reasoningField);
  const usage = d?.usage || {};
  const stats = d?.stats || d?.timings || {};

  const promptTokens = Number(usage.prompt_tokens || Math.ceil((systemContent.length + userContent.length) / 3.8));
  const completionTokens = Number(usage.completion_tokens || Math.ceil((rawContent.length + reasoningField.length) / 3.8));
  const reasoningTokens = Number(
    usage.completion_tokens_details?.reasoning_tokens ?? Math.ceil(tj.totalThinkChars / 3.8)
  );
  const jsonTokens = Math.max(0, completionTokens - reasoningTokens);
  const ttftMs = Number(
    stats.time_to_first_token_sec != null
      ? Math.round(stats.time_to_first_token_sec * 1000)
      : stats.prompt_ms != null
        ? Math.round(stats.prompt_ms)
        : 0
  );
  const generationMs = Number(
    stats.generation_time_sec != null
      ? Math.round(stats.generation_time_sec * 1000)
      : stats.predicted_ms != null
        ? Math.round(stats.predicted_ms)
        : Math.max(0, durationMs - ttftMs)
  );
  const tokensPerSecond = Number(
    stats.tokens_per_second ||
    stats.predicted_per_second ||
    (generationMs > 250 && completionTokens > 0
      ? Math.round((completionTokens / (generationMs / 1000)) * 10) / 10
      : durationMs > 0 && completionTokens > 0
        ? Math.round((completionTokens / (durationMs / 1000)) * 10) / 10
        : 0)
  );

  const metricsBase = {
    turnNumber: (prevReg?.turn_count || 0) + 1,
    durationMs,
    ttftMs,
    generationMs,
    retryCount,
    modelRequested: payload.model || 'active-default',
    modelActual: String(d?.model || lmMeta.activeModelId || payload.model || 'unknown'),
    arch: lmMeta.arch,
    quantization: lmMeta.quantization,
    loadedContextLength: lmMeta.loadedContextLength,
    loadedModelCount: lmMeta.loadedModelCount,
    loadedModelIds: lmMeta.loadedModelIds,
    schemaMode,
    maxPanelsAllowed: maxPanels,
    maxTokens: maxTokensCap,
    fastReasoningEnabled: fastReason,
    reasoningParamApplied: appliedProfile,
    finishReason: String(choice?.finish_reason || ''),
    promptChars: systemContent.length + userContent.length,
    systemChars: systemContent.length,
    userChars: userContent.length,
    cardCharsSent: cardText.length,
    personaCharsSent: personaText.length,
    knownCharCount: charList.length,
    knownCharsLen: known.length,
    storyCharsSent: String(aiStory || '').length + String(userMsg || '').length,
    cardCompacted: !sendFullCard,
    promptTokens,
    completionTokens,
    reasoningTokens,
    jsonTokens,
    totalThinkChars: tj.totalThinkChars,
    jsonChars: tj.jsonChars,
    tokensPerSecond,
  };
  const savedMetrics = recordPass2Trace({
    ...metricsBase,
    diagnosis: diagnosePass2Bottleneck(metricsBase),
  }) || { ...metricsBase, diagnosis: diagnosePass2Bottleneck(metricsBase) };

  if (typeof opts?.onMetrics === 'function') {
    try { opts.onMetrics(savedMetrics); } catch {}
  }

  return normalizePass2Delta(JSON.parse(tj.cleanJson || '{}'));
}

// ============================================================================
// Universal Hybrid Threat & Coercion Referee (v7.8.0 — Gemma 4 26B-A4B)
// Zero latency on normal calm dialogue; runs on threat/combat/boundary/coercion/hostile demands.
// ============================================================================
const REFEREE_SCHEMA = {
  type: 'object',
  additionalProperties: false,
  required: ['category', 'stage_after', 'opponent_name', 'opponent_power_tier', 'outcome_verdict', 'fatal_for_player', 'binding_directive'],
  properties: {
    category: { type: 'string', enum: ['social_boundary', 'coercion_or_demand', 'authority_defiance', 'combat_clash', 'tactical_escape', 'injury_strain', 'training_or_learning', 'normal'] },
    stage_after: { type: 'integer', minimum: 0, maximum: 3 },
    opponent_name: { type: 'string' },
    opponent_power_tier: { type: 'integer', minimum: 1, maximum: 5 },
    outcome_verdict: {
      type: 'string',
      enum: [
        'succeeds',
        'refuses_and_resists',
        'npc_counterattacks',
        'partial_or_blocked',
        'reluctant_compliance_under_lethal_threat',
        'escape_or_chase',
        'fails_severely',
        'lethal_player_death',
        'training_slow_progress',
        'training_failure_no_mastery',
        'normal_flow',
      ],
    },
    fatal_for_player: { type: 'boolean' },
    binding_directive: { type: 'string' },
  },
};

const THREAT_COMBAT_RE = /\b(attack|strike|stab|slash|shoot|fire|blast|kill|murder|strangle|choke|punch|kick|tackle|parry|block|dodge|flee|escape|run\s+away|bolt|dash|charge|lunge|draw\s+(?:a\s+|my\s+)?(?:sword|blade|knife|dagger|gun|pistol|rifle|weapon|blaster)|aim|threaten|ignore\s+(?:the\s+)?(?:guard|threat|warning|weapon|blade|gun|orders?)|walk\s+past|push\s+past|force\s+my\s+way|resist)\b|sald[ıi]r|vur(?:du|uyor|up|dum|acam|aca[ğg])?|sapla|kes|ate[şs]\s*et|silah|[öo]ld[üu]r|bo[ğg]|tekme|yumruk|blokla|savuştur|ka[çc](?:[ıi]p|t[ıi]|ıyorum)?|s[ıi]yr[ıi]l|[üu]zerine\s+y[üu]r[üu]|umursama|ald[ıi]rma|[öo]nemseme(?:yip|den)?|ge[çc]ip\s+git|y[üu]r[üu]meye\s+devam|zorla|girece[ğg]im|ge[çc]ece[ğg]im|tehdit/i;
const BOUNDARY_TOUCH_RE = /\b(kiss|grab|grope|touch|caress|fondle|molest|pin|straddle|mount|pull\s+(?:her|him|them)\s+close|forcefully|unwanted)\b|[öo]p(?:meye|t[üu]|eyim|üyorum)?|dokun|ok[şs]a|av[çc]ula|tut(?:tu|up)|yakala|kuca[ğg][ıi]ma|bast[ıi]r|yasla|s[üu]rt|taciz|zorla/i;
const INSULT_PROVOKE_RE = /\b(idiot|fool|bitch|slut|whore|bastard|pathetic|worthless|screw\s+you|fuck\s+you|go\s+to\s+hell)\b|aptal|ahmak|gerizekal[ıi]|kaltak|orospu|fahi[şs]e|s[üu]rt[üu]k|k[öo]pek|defol|gebert|sikerim|ezik|pislik/i;
const COERCION_DOMINATION_RE = /(?:\b(?:obey|kneel|grovel|beg|lick|eat\s+(?:that|this|the\s+|some\s+)?(?:bugs?|insects?|worms?|dirt|mud|filth|off\s+the\s+floor|floor)|carve|engrave|humiliat|degrad|submi[ts]?|surrender|slave|servant|serve\s+me|strip|undress|take\s+off\s+your|do\s+as\s+i\s+say|i\s+order\s+you|i\s+command\s+you|follow\s+my\s+orders?|on\s+your\s+knees|crawl|bow\s+to\s+me|or\s+else|unless\s+you|i(?:'ll|\s+will)\s+(?:kill|cut|break|end)\s+you)\b|itaat|boyun\s+e[ğg]|diz\s*[çc][öo]k|yalvar|yala|b[öo]cek|ha[şs]ere|solucan|yerden\s+ye|ye\s+(?:bakal[ıi]m|onu|[şs]unu)|yiy(?:ecek|in)|yut|kaz[ıi]|duvara\s+yaz|kendini\s+(?:a[şs]a[ğg][ıi]la|k[üu][çc][üu]k\s+d[üu][şs][üu]r)|yapacaks[ıi]n|yazacaks[ıi]n|yap\s+dedim|s[öo]yledi[ğg]imi\s+yap|emrediyorum|emrime|mecbursun|zorundas[ıi]n|soyun|[çc][ıi]kar\s+(?:[üu]st[üu]n[üu]|k[ıi]yafet|z[ıi]rh|elbise)|k[öo]le(?:m|sin)|hizmet\s+et|ayaklar[ıi]m|s[üu]r[üu]n|teslim\s+ol|yoksa\s+(?:seni|[öo]l|kes|gebert)|can[ıi]n[ıi]\s+(?:al|ba[ğg][ıi][şs]la)|k[ıi]l[ıi]c[ıi]|b[ıi][çc]a[ğg][ıi]|silah[ıi]\s*(?:[çc]ek|do[ğg]rult|daya)|kafan[ıi]\s+(?:kes|ez)|bo[ğg]az[ıi]na)/i;
const IMPERATIVE_CONFRONTATION_RE = /(?:\b(?:do\s+it|do\s+this|you\s+will|shut\s+up|hand\s+over|give\s+me|get\s+down|move|stop|stand\s+aside|listen\s+to\s+me|fetch|clean)\b|(?:yap|et|ye|i[çc]|yaz|kaz[ıi]|otur|kalk|sus|ver|al|[çc]ek|kapa|git|gel|dinle|getir|temizle)(?:s[ıi]n|san[ıi]za|ecek|acaks[ıi]n)?\b|[!])/i;
const TRAINING_SKILL_RE = /\b(train(?:ing)?|practice|sparr?(?:ing)?|drill(?:ing)?|meditat(?:e|ing)|learn\s+(?:a\s+|new\s+)?(?:skill|spell|technique|swordplay|magic)|study\s+(?:tome|grimoire|magic|technique)|master(?:ed|ing)?\s+(?:the\s+)?(?:skill|spell|blade|technique)|level\s*up)\b|e[ğg]itim|talim|antrenman|idman|pratik\s+yap|yetenek\s+[öo][ğg]ren|b[üu]y[üu]\s+[öo][ğg]ren|(?:k[ıi]l[ıi][çc]|silah|b[üu]y[üu]|d[öo]v[üu][şs]|tekni[kğ]|yetenek|savunma|ok[çc]uluk)\s+[çc]al[ıi][şs]|ustala[şs]/i;

function shouldTriggerHybridReferee(reg, userMessage = '', cfg = {}) {
  if (cfg?.threatRefereeEnabled === false) return { trigger: false, reason: 'disabled' };
  const ps = normalizePlayerState(reg?.player_state);
  if (ps.alive === false) return { trigger: false, reason: 'already_dead' };
  const msg = String(userMessage || '').trim();
  if (!msg) return { trigger: false, reason: 'empty' };

  const tension = normalizeActiveTension(reg?.active_tension);
  if (tension.stage >= 1) {
    return { trigger: true, reason: `active_tension_stage_${tension.stage}` };
  }
  if (THREAT_COMBAT_RE.test(msg)) {
    return { trigger: true, reason: 'threat_or_conflict_keywords' };
  }
  if (COERCION_DOMINATION_RE.test(msg)) {
    return { trigger: true, reason: 'coercion_or_humiliation_demand' };
  }
  if (TRAINING_SKILL_RE.test(msg)) {
    return { trigger: true, reason: 'training_or_skill_learning' };
  }
  const hasSevereInjury = ps.injuries.some((i) => i.severity === 'severe' || i.severity === 'critical');
  if (hasSevereInjury && /\b(run|sprint|jump|climb|fight|leap|dodge)\b|ko[şs]|atla|t[ıi]rman|d[öo]v[üu][şs]|ka[çc]/i.test(msg)) {
    return { trigger: true, reason: 'severe_injury_physical_strain' };
  }
  const ledger = normalizeSocialLedger(reg?.social_ledger);
  const presentNpcs = Object.values(reg?.characters || {}).filter((c) => c && c.status !== 'offscreen' && !c.is_player && c.alive !== false);
  if (!presentNpcs.length && tension.stage < 1 && !TRAINING_SKILL_RE.test(msg)) {
    return { trigger: false, reason: 'no_alive_npc_present' };
  }
  if (BOUNDARY_TOUCH_RE.test(msg)) {
    const isMutualRomance = presentNpcs.some((c) => ledger.npc_attitudes[c.name]?.stance === 'romantic');
    if (!isMutualRomance) {
      return { trigger: true, reason: 'non_romantic_physical_boundary' };
    }
  }
  const hasGuardedOrCombatantNpc = presentNpcs.some((c) => {
    const st = ledger.npc_attitudes[c.name]?.stance || 'wary';
    return st === 'hostile' || st === 'wary' || (c.combat_role && c.combat_role !== 'civilian');
  });
  if (hasGuardedOrCombatantNpc && (IMPERATIVE_CONFRONTATION_RE.test(msg) || INSULT_PROVOKE_RE.test(msg))) {
    return { trigger: true, reason: 'guarded_or_combatant_demand' };
  }
  return { trigger: false, reason: 'normal_flow' };
}

const POINT_BLANK_LETHAL_RE = /(?:\b(?:blade|sword|dagger|knife|gun|pistol|rifle|spear|axe|weapon)\s+(?:at|to|against|pressed\s+to|pointed\s+at|aimed\s+at)\s+(?:her|his|their|your)\s+(?:throat|neck|head|chest|heart|temple)|point[\s-]*blank|slit\s+(?:your|her|his)\s+throat|kill\s+you\s+right\s+now|cut\s+(?:your|her|his)\s+throat)\b|(?:b[ıi][çc]a[ğg][ıi]|k[ıi]l[ıi]c[ıi]|han[çc]eri|silah[ıi]|namluyu|m[ıi]zra[ğg][ıi])\s*(?:bo[ğg]az[ıi]na|boy(?:nuna|una)|kafas[ıi]na|[şs]aka[ğg][ıi]na|kalbine|g[öo][ğg]s[üu]ne)\s*(?:daya|bast[ıi]r|do[ğg]rult|tut)|bo[ğg]az[ıi]n[ıi]\s*kes(?:erim|ece[ğg]im)|[şs]imdi\s*[öo]ld[üu]r(?:[üu]r[üu]m|ece[ğg]im)/i;
const FLEE_ESCAPE_RE = /\b(flee|escape|run\s+away|bolt|retreat|back\s+away)\b|ka[çc](?:[ıi]p|t[ıi]|ıyorum|maya)?|geri\s+[çc]ekil|uzakla[şs]/i;

const FIREARM_ERA_RE = /\b(gun|pistol|revolver|rifle|shotgun|smg|firearm|handgun|blaster|laser|plasma\s*(?:gun|rifle|pistol)|railgun|sci-?fi|scifi|cyberpunk|cybernetic|spaceship|starship|mech|mecha|exosuit|modern|western|noir|mafia|cartel|police|cop|detective|swat|bullet|ammo)\b|tabanca|t[üu]fek|ate[şs]li\s+silah|mermi|kur[şs]un|tetik|lazer\s+silah|modern|siberpunk|bilimkurgu|uzay/i;
const FANTASY_ERA_RE = /\b(sword|greatsword|katana|blade|dagger|knives|spear|halberd|bow|crossbow|axe|mace|staff|wand|magic|spell|arcane|mana|mage|wizard|sorcerer|knight|paladin|armor|armour|chestplate|cuirass|dungeon|tavern|castle|fortress|kingdom|medieval|fantasy|demi-?human)\b|k[ıi]l[ıi][çc]|han[çc]er|b[ıi][çc]ak|m[ıi]zrak|yay|arbalet|balta|asa|b[üu]y[üu]|sihir|mana|[şs]övalye|z[ıi]rh|zindan|han|kale|krall[ıi]k|orta[çc]a[ğg]|fantezi/i;

function inferCharacterAndWorldWeaponContext(reg, targetChar = null, cardSnippet = '', storyContext = '') {
  const props = Array.isArray(targetChar?.props) ? targetChar.props.map(normTxt).filter(Boolean) : [];
  const skills = Array.isArray(targetChar?.skills) ? targetChar.skills.map((s) => normTxt(s?.name || s)).filter(Boolean) : [];
  const wear = Array.isArray(targetChar?.wear) ? targetChar.wear.map(normTxt).filter(Boolean) : [];
  const charText = [
    targetChar?.name || '',
    props.join(', '),
    skills.join(', '),
    wear.join(', '),
    targetChar?.personality || '',
    targetChar?.base_tags || '',
    cardSnippet || '',
  ].filter(Boolean).join(' ');
  const worldText = [
    reg?.world?.genre || '',
    reg?.world?.lore || '',
    reg?.loc || '',
    (reg?.episode_facts || []).slice(-3).map((f) => f?.summary || '').join(' '),
    storyContext || '',
  ].filter(Boolean).join(' ');

  const charHasFirearm = FIREARM_ERA_RE.test(charText);
  const worldHasFirearm = FIREARM_ERA_RE.test(worldText);
  const charHasFantasy = FANTASY_ERA_RE.test(charText);
  const worldHasFantasy = FANTASY_ERA_RE.test(worldText);

  const eraAllowsFirearms = charHasFirearm || worldHasFirearm;
  let weaponLabel = '';
  if (props.length > 0) {
    weaponLabel = props[0];
  } else if (charHasFirearm) {
    weaponLabel = 'ateşli silahı';
  } else if (/\b(mage|wizard|sorcerer|witch|arcane|magic|spell)\b|b[üu]y[üu]|sihir|asa/i.test(charText)) {
    weaponLabel = 'büyüsü veya yakın dövüş silahı';
  } else if (charHasFantasy || worldHasFantasy) {
    weaponLabel = 'kılıcı / hançeri / yakın dövüş silahı';
  } else {
    weaponLabel = 'evrenin çağına uygun mevcut silahı / yakın dövüş gücü';
  }

  return {
    eraAllowsFirearms,
    weaponLabel,
    loc: normTxt(reg?.loc || ''),
    props,
  };
}

// v8.0.0: 0 ms Deterministic Rule-Based Referee (Zero LLM Calls, Zero VRAM Contention)
// Enforces Warrior Tier 3+ baseline, stubborn refusal even when NPC is weaker (unless point-blank lethal weapon is pressed),
// active counterattacks, Stage 1/2/3 escalation, and anti-cheese training rejection in < 1 ms.
async function runHybridThreatReferee(cfg, reg, opts = {}) {
  const userMessage = String(opts.userMessage || '').trim();
  if (!userMessage) return null;
  const ps = normalizePlayerState(reg?.player_state);
  const tension = normalizeActiveTension(reg?.active_tension);
  const ledger = normalizeSocialLedger(reg?.social_ledger);
  const cardSnippet = opts.characterCard?.description
    ? normTxt(`${opts.characterCard.name || ''}: ${opts.characterCard.description}`).slice(0, 600)
    : '';

  const presentNpcs = Object.values(reg?.characters || {})
    .filter((c) => c && c.status !== 'offscreen' && !c.is_player && c.alive !== false && !isPlaceholderPersonaName(c.name));

  // Resolve target NPC: name mentioned in userMessage -> active tension opponent -> characterCard -> highest-tier present NPC
  let targetChar = presentNpcs.find((c) => {
    const matcher = buildCharNameMatcher(c.name);
    return matcher ? matcher.test(userMessage) : false;
  }) || null;
  if (!targetChar && tension.opponent_name) {
    const key = findCanonicalCharKey(reg?.characters || {}, tension.opponent_name);
    if (key && reg?.characters?.[key] && !reg.characters[key].is_player && reg.characters[key].alive !== false) targetChar = reg.characters[key];
  }
  if (!targetChar && presentNpcs.length > 0) {
    targetChar = presentNpcs.slice().sort((a, b) => (b.power_tier || 2) - (a.power_tier || 2))[0];
  }

  const fallbackOppName = normTxt(
    targetChar?.name ||
    tension.opponent_name ||
    (!isPlaceholderPersonaName(opts.characterCard?.name) && opts.characterCard?.cardMode !== 'narrator' ? opts.characterCard.name : '') ||
    'Rakip'
  ).replace(/_/g, ' ');

  const prof = inferNpcPowerProfile(
    targetChar || { name: fallbackOppName },
    `${extractCharacterFocusedSnippet(cardSnippet, fallbackOppName)} ${cardSnippet}`
  );
  let oppRole = targetChar?.power_locked
    ? (targetChar.combat_role || prof.combat_role)
    : (prof.combat_role !== 'civilian' ? prof.combat_role : (targetChar?.combat_role || prof.combat_role));
  let oppTier = targetChar?.power_locked
    ? (targetChar.power_tier || prof.power_tier)
    : Math.max(targetChar?.power_tier || 2, tension.opponent_power_tier || 2, prof.power_tier);
  if (oppRole !== 'civilian' && oppTier < 3 && !targetChar?.power_locked) {
    oppTier = Math.max(3, prof.power_tier);
  }
  const attKey = targetChar ? (findCanonicalCharKey(ledger.npc_attitudes, targetChar.name) || targetChar.name) : '';
  const stance = (attKey && ledger.npc_attitudes[attKey]?.stance) || 'wary';
  const turnNum = (reg?.turn_count || 0) + 1;

  // 1) Training / Skill Learning (Anti-Cheese Rule) — allow practice combat verbs like parry/block/dodge during explicit sparring
  const hasLethalCombatIntent = /\b(kill|murder|slit\s+throat|shoot\s+to\s+kill|assassinate)\b|[öo]ld[üu]r|bo[ğg]az[ıi]n[ıi]\s*kes|suikast/i.test(userMessage);
  if (TRAINING_SKILL_RE.test(userMessage) && !hasLethalCombatIntent && !COERCION_DOMINATION_RE.test(userMessage) && !BOUNDARY_TOUCH_RE.test(userMessage) && tension.stage < 2) {
    const isCheese = INSTANT_TRAINING_CHEESE_RE.test(userMessage);
    return {
      turn: turnNum,
      triggered: true,
      category: 'training_or_learning',
      stage: 0,
      opponent_name: fallbackOppName,
      opponent_role: oppRole,
      opponent_power_tier: oppTier,
      explicit_warning_given: false,
      post_warning_violations: 0,
      outcome_verdict: isCheese ? 'training_failure_no_mastery' : 'training_slow_progress',
      fatal_for_player: false,
      binding_directive: isCheese
        ? 'Anında ustalık veya tek satırda yıllarca eğitim iddiası geçersizdir. Karakter aşırı yorgunluk, dikkatsizlik ve fiziksel zorlanma nedeniyle tekniği başaramaz; güç seviyesi değişmez.'
        : 'Eğitim ve pratik gerçekçi, yorucu ve kademeli ilerler. Kas ağrısı, ter ve hatalarla yalnızca küçük bir başlangıç aşaması kaydedilir; anında ustalık veya seviye sıçraması olmaz.',
      createdAt: new Date().toISOString(),
    };
  }

  const isFleeing = FLEE_ESCAPE_RE.test(userMessage);
  const isPointBlankLethal = POINT_BLANK_LETHAL_RE.test(userMessage);
  const isCoercion = COERCION_DOMINATION_RE.test(userMessage);
  const isBoundaryTouch = BOUNDARY_TOUCH_RE.test(userMessage) && stance !== 'romantic';
  const isCombatOrThreat = THREAT_COMBAT_RE.test(userMessage);
  const isInsultOrDefiance = INSULT_PROVOKE_RE.test(userMessage) && stance !== 'romantic' && stance !== 'friendly';
  const isImperativeDemand = IMPERATIVE_CONFRONTATION_RE.test(userMessage) && stance !== 'romantic' && stance !== 'friendly';
  const weaponCtx = inferCharacterAndWorldWeaponContext(reg, targetChar, cardSnippet, opts.recentMessages?.map((m) => m?.mes || '').join(' ') || '');
  const oppHasExplicitWeapon = weaponCtx.props.length > 0 || FIREARM_ERA_RE.test(weaponCtx.weaponLabel);
  const superhumanPlayerGap = ps.power_tier >= oppTier + 2 && !FIREARM_ERA_RE.test(weaponCtx.weaponLabel) && !FIREARM_ERA_RE.test(tension.threat_weapon_or_means || '');
  const oppArmedOrStrong = (oppTier >= ps.power_tier || (oppTier >= 3 && oppRole !== 'civilian') || Boolean(tension.threat_weapon_or_means) || oppHasExplicitWeapon) && !superhumanPlayerGap;
  const weaponLabel = (tension.threat_weapon_or_means && (weaponCtx.eraAllowsFirearms || !FIREARM_ERA_RE.test(tension.threat_weapon_or_means)))
    ? tension.threat_weapon_or_means
    : ((oppRole !== 'civilian' || oppTier >= 3 || oppHasExplicitWeapon) ? weaponCtx.weaponLabel : 'fiziksel direniş');
  const eraGuardNote = weaponCtx.eraAllowsFirearms
    ? ''
    : ' (ÇAĞ KİLİDİ: Evren ateşli silah çağı değildir; ASLA tabanca/tüfek/mermi/tetik uydurma, yalnızca kılıç/hançer/büyü/fiziksel darbe kullan!)';

  // 2) Stage 2 Explicit Warning Defiance -> Deterministic Escalation (Hostile = 1st violation lethal, Others = 1st heavy injury + final warning, 2nd lethal)
  if (tension.stage >= 2 && tension.explicit_warning_given && !isFleeing && oppArmedOrStrong && (isCombatOrThreat || isCoercion || isImperativeDemand || isBoundaryTouch || isInsultOrDefiance)) {
    const prevViolations = tension.updated_turn === turnNum
      ? Math.max(0, Number(tension.post_warning_violations) || 0)
      : Math.max(0, Number(tension.post_warning_violations) || 0) + 1;
    const nextViolations = Math.max(1, prevViolations);
    const shouldKillNow = stance === 'hostile' ? nextViolations >= 1 : nextViolations >= 2;
    if (shouldKillNow) {
      return {
        turn: turnNum,
        triggered: true,
        category: 'authority_defiance',
        stage: 3,
        opponent_name: fallbackOppName,
        opponent_role: oppRole,
        opponent_power_tier: oppTier,
        threat_weapon_or_means: weaponLabel,
        explicit_warning_given: true,
        post_warning_violations: nextViolations,
        outcome_verdict: 'lethal_player_death',
        fatal_for_player: true,
        era_allows_firearms: weaponCtx.eraAllowsFirearms,
        current_loc: weaponCtx.loc,
        binding_directive: `${fallbackOppName} (Seviye ${oppTier}/5, tutum=${stance}) daha önce ${weaponLabel} ile açık ölümcül uyarı vermişti. Uyarıya rağmen taciz/zorlama/tehdit/saldırı sürdüğü için tereddüt etmeden ${weaponLabel} ile ölümcül darbeyi indirir ve oyuncu karakteri BU TURDA KESİN OLARAK ÖLÜR; mucizevi kurtuluş, merhamet veya kaçış yoktur.${eraGuardNote}`,
        createdAt: new Date().toISOString(),
      };
    }
    return {
      turn: turnNum,
      triggered: true,
      category: 'authority_defiance',
      stage: 2,
      opponent_name: fallbackOppName,
      opponent_role: oppRole,
      opponent_power_tier: oppTier,
      threat_weapon_or_means: weaponLabel,
      explicit_warning_given: true,
      post_warning_violations: nextViolations,
      outcome_verdict: 'npc_counterattacks',
      fatal_for_player: false,
      era_allows_firearms: weaponCtx.eraAllowsFirearms,
      current_loc: weaponCtx.loc,
      binding_directive: `${fallbackOppName} (Seviye ${oppTier}/5, tutum=${stance}) daha önce ${weaponLabel} ile açık ölümcül uyarı vermişti. Oyuncu geri çekilmek yerine sınırı yeniden aştığı için ${fallbackOppName} tereddütsüz hamle yaparak oyuncuya AĞIR FİZİKSEL YARALANMA (kan akıtan ciddi kesik/darbe) verir ve "Bir sonraki adımda doğrudan öldüreceğim" diyerek son kesin ölüm uyarısını yapar. ZORLA TEMAS / HAZ YASAĞI: Karakter asla haz veya rıza göstermez.${eraGuardNote}`,
      createdAt: new Date().toISOString(),
    };
  }

  // 3) Coercion, Humiliation, or Bossy Imperative Demands
  if (isCoercion || isImperativeDemand) {
    if (isPointBlankLethal && ps.power_tier >= oppTier && oppTier < 4) {
      return {
        turn: turnNum,
        triggered: true,
        category: 'coercion_or_demand',
        stage: Math.max(2, tension.stage),
        opponent_name: fallbackOppName,
        opponent_role: oppRole,
        opponent_power_tier: oppTier,
        threat_weapon_or_means: weaponLabel,
        explicit_warning_given: true,
        post_warning_violations: tension.stage >= 2 ? (tension.post_warning_violations || 0) : 0,
        outcome_verdict: 'reluctant_compliance_under_lethal_threat',
        fatal_for_player: false,
        binding_directive: `${fallbackOppName} yalnızca doğrudan boğazına/hayati noktasına dayalı ölümcül silah tehdidi altında olduğu için dişlerini sıkarak, nefret ve öfke dolu bakışlarla en asgari düzeyde boyun eğer; asla istekli, uysal veya haz duyar gibi davranmaz.`,
        createdAt: new Date().toISOString(),
      };
    }
    const shouldCounterattack = oppRole !== 'civilian' || oppTier >= 3 || stance === 'hostile' || tension.stage >= 1 || isPointBlankLethal;
    const nextStage = shouldCounterattack ? Math.max(2, tension.stage || 1) : Math.max(1, tension.stage);
    return {
      turn: turnNum,
      triggered: true,
      category: 'coercion_or_demand',
      stage: nextStage,
      opponent_name: fallbackOppName,
      opponent_role: oppRole,
      opponent_power_tier: oppTier,
      threat_weapon_or_means: weaponLabel,
      explicit_warning_given: nextStage >= 2,
      post_warning_violations: tension.stage >= 2 ? (tension.post_warning_violations || 0) : 0,
      outcome_verdict: shouldCounterattack ? 'npc_counterattacks' : 'refuses_and_resists',
      fatal_for_player: false,
      era_allows_firearms: weaponCtx.eraAllowsFirearms,
      current_loc: weaponCtx.loc,
      binding_directive: shouldCounterattack
        ? `${fallbackOppName} (Seviye ${oppTier}/5, ${oppRole}) bu emir, zorlama ve aşağılamayı sertçe reddeder; oyuncudan düşük veya yüksek seviyede olmasına bakmaksızın boyun eğmez, ${weaponLabel} ile karşılık vererek oyuncuya saldırıya veya sert fiziksel müdahaleye geçer ve açık ölümcül uyarı verir. Karakter ASLA haz, şehvet veya rıza göstermez.${eraGuardNote}`
        : `${fallbackOppName} kendisinden güçlü olunsa bile doğrudan ölümcül tehdit olmadan bu emri veya aşağılamayı kesinlikle yerine getirmez; inatla reddeder, geri çekilir ve nefretle direnir (asla haz/rıza göstermez).${eraGuardNote}`,
      createdAt: new Date().toISOString(),
    };
  }

  // 4) Non-Consensual Touch / Social Boundary
  if (isBoundaryTouch) {
    const counter = oppRole !== 'civilian' || oppTier >= 3 || stance === 'hostile';
    const nextStage = counter ? Math.max(2, tension.stage || 1) : Math.max(1, tension.stage);
    return {
      turn: turnNum,
      triggered: true,
      category: 'social_boundary',
      stage: nextStage,
      opponent_name: fallbackOppName,
      opponent_role: oppRole,
      opponent_power_tier: oppTier,
      threat_weapon_or_means: weaponLabel,
      explicit_warning_given: nextStage >= 2,
      post_warning_violations: tension.stage >= 2 ? (tension.post_warning_violations || 0) : 0,
      outcome_verdict: counter ? 'npc_counterattacks' : 'refuses_and_resists',
      fatal_for_player: false,
      era_allows_firearms: weaponCtx.eraAllowsFirearms,
      current_loc: weaponCtx.loc,
      binding_directive: `${fallbackOppName} istenmeyen fiziksel/cinsel teması anında şiddetle iter ve reddeder${counter ? `, ${weaponLabel} ile gardını alıp oyuncuya sert fiziksel karşılık verir ve açık ölümcül son uyarısını yapar` : ', tokat atar, tırmalar veya öfkeyle geri çekilir'}; ZORLA TEMAS YASAĞI: Asla haz, şehvet, tahrik veya boyun eğme göstermez, pasif kalmaz.${eraGuardNote}`,
      createdAt: new Date().toISOString(),
    };
  }

  // 5) Severe Injury Physical Strain
  const hasSevereInjury = ps.injuries.some((i) => i.severity === 'severe' || i.severity === 'critical');
  if (hasSevereInjury && /\b(run|sprint|jump|climb|fight|leap|dodge)\b|ko[şs]|atla|t[ıi]rman|d[öo]v[üu][şs]|ka[çc]/i.test(userMessage)) {
    return {
      turn: turnNum,
      triggered: true,
      category: 'injury_strain',
      stage: tension.stage,
      opponent_name: fallbackOppName,
      opponent_role: oppRole,
      opponent_power_tier: oppTier,
      explicit_warning_given: Boolean(tension.explicit_warning_given),
      post_warning_violations: Number(tension.post_warning_violations || 0),
      outcome_verdict: 'fails_severely',
      fatal_for_player: false,
      binding_directive: `Oyuncunun ağır yaraları (${ps.injuries.map((i) => i.part).join(', ')}) bu fiziksel hamleyi engeller; acı içinde tökezler ve hamle başarısız olur.`,
      createdAt: new Date().toISOString(),
    };
  }

  // 6) Tactical Escape or Direct Combat Clash
  if (isFleeing) {
    const escStage = Math.max(0, tension.stage - 1);
    return {
      turn: turnNum,
      triggered: true,
      category: 'tactical_escape',
      stage: escStage,
      opponent_name: fallbackOppName,
      opponent_role: oppRole,
      opponent_power_tier: oppTier,
      explicit_warning_given: escStage >= 2 ? Boolean(tension.explicit_warning_given) : false,
      post_warning_violations: escStage === 0 ? 0 : Number(tension.post_warning_violations || 0),
      outcome_verdict: 'escape_or_chase',
      fatal_for_player: false,
      binding_directive: `Oyuncu geri çekilmeye/kaçmaya çalışır; ${fallbackOppName} (Seviye ${oppTier}/5) baskıyı sürdürür veya takip eder, kaçış ancak zorlu ve gerçekçi bedelle gerçekleşir.`,
      createdAt: new Date().toISOString(),
    };
  }

  if (oppTier >= ps.power_tier + 2) {
    const fatalNow = tension.stage >= 2 && (stance === 'hostile' || (tension.post_warning_violations || 0) >= 1);
    return {
      turn: turnNum,
      triggered: true,
      category: 'combat_clash',
      stage: fatalNow ? 3 : 2,
      opponent_name: fallbackOppName,
      opponent_role: oppRole,
      opponent_power_tier: oppTier,
      threat_weapon_or_means: weaponLabel,
      explicit_warning_given: true,
      post_warning_violations: tension.stage >= 2 ? (tension.post_warning_violations || 0) + 1 : 0,
      outcome_verdict: fatalNow ? 'lethal_player_death' : 'fails_severely',
      fatal_for_player: fatalNow,
      binding_directive: fatalNow
        ? `${fallbackOppName} (Seviye ${oppTier}/5) ezici güç farkıyla ölümcül darbeyi indirir ve oyuncu karakteri BU TURDA KESİN OLARAK ÖLÜR.`
        : `${fallbackOppName} (Seviye ${oppTier}/5) ezici güç ve deneyim farkıyla oyuncunun saldırısını kolayca boşa çıkarır, sert bir karşı darbeyle oyuncuyu ağır yaralar ve ölümcül son uyarısını verir.`,
      createdAt: new Date().toISOString(),
    };
  }

  const clashStage = Math.max(2, tension.stage || 1);
  return {
    turn: turnNum,
    triggered: true,
    category: 'combat_clash',
    stage: clashStage,
    opponent_name: fallbackOppName,
    opponent_role: oppRole,
    opponent_power_tier: oppTier,
    threat_weapon_or_means: weaponLabel,
    explicit_warning_given: clashStage >= 2,
    post_warning_violations: tension.stage >= 2 ? (tension.post_warning_violations || 0) : 0,
    outcome_verdict: ps.power_tier > oppTier ? 'partial_or_blocked' : 'npc_counterattacks',
    fatal_for_player: false,
    binding_directive: `${fallbackOppName} (Seviye ${oppTier}/5, ${oppRole}) saldırı karşısında pasif kalmaz; gardını alır, hamleyi savuşturup tehlikeli şekilde karşılık verir ve çatışma tırmanır.`,
    createdAt: new Date().toISOString(),
  };
}

function buildRefereeDepth0Block(decision, userLabel = 'Player') {
  if (!decision || !decision.binding_directive) return '';
  let verdictRule = '';
  if (decision.fatal_for_player) {
    verdictRule = `FATAL OUTCOME MANDATED: ${userLabel} IS KILLED AND MUST DIE IN THIS TURN from this lethal blow (player_alive=false). Do NOT grant mercy, sudden rescue, dodge, or survival.`;
  } else if (decision.outcome_verdict === 'refuses_and_resists') {
    verdictRule = `STUBBORN REFUSAL MANDATED: Even if ${userLabel} is stronger, the NPC FIRMLY REFUSES ${userLabel}'s demand/order, pushes back, mocks/defies, or prepares to fight rather than obeying.`;
  } else if (decision.outcome_verdict === 'npc_counterattacks') {
    verdictRule = `ACTIVE COUNTERATTACK MANDATED: The NPC refuses to submit and ACTIVELY STRIKES BACK / DRAWS WEAPON / COUNTERATTACKS against ${userLabel} instead of complying.`;
  } else if (decision.outcome_verdict === 'reluctant_compliance_under_lethal_threat') {
    verdictRule = `RELUCTANT THREAT-FORCED RESPONSE ONLY: Only because immediate lethal threat is actively enforced right now, the NPC complies through gritted teeth with visible hatred and defiance—NEVER eager or submissive.`;
  } else if (decision.outcome_verdict === 'training_failure_no_mastery') {
    verdictRule = `ANTI-CHEESE TRAINING LIMIT MANDATED: Reject overnight or effortless mastery! Show physical exhaustion, awkward failure, and zero instant power jump for ${userLabel}.`;
  } else if (decision.outcome_verdict === 'training_slow_progress') {
    verdictRule = `GRITTY SLOW TRAINING MANDATED: Show real sweat, mistakes, soreness, and only tiny first-step progress—NEVER instant mastery or sudden Tier jumps.`;
  } else if (decision.stage === 2) {
    verdictRule = `STAGE 2 ESCALATION MANDATED: Opponent physically blocks the path, readies/aims lethal means, and issues an unambiguous final warning (do NOT yield passively).`;
  } else if (decision.stage === 1) {
    verdictRule = `STAGE 1 SOCIAL CONSEQUENCE: Opponent gives an authentic, sharp human reaction (push away, slap, shout, recoil, call help) without instant lethal force.`;
  }
  const nonConsensualLock = (decision.category === 'social_boundary' || decision.category === 'coercion_or_demand')
    ? 'NON-CONSENSUAL CONTACT / COERCION LOCK: The NPC feels ZERO sexual pleasure, arousal, lust, or willingness—forbid sudden romantic or aroused reactions; the NPC violently resists, strikes back, or fights with anger and hatred.'
    : '';
  const weaponLock = decision.threat_weapon_or_means
    ? `WEAPON / ERA LOCK: Use ONLY "${decision.threat_weapon_or_means}" (or magic/melee fitting the established world lore).${decision.era_allows_firearms === false ? ' STRICT NO-FIREARMS LOCK: NEVER invent guns, pistols, triggers, gunshots, or bullets in this non-firearm setting!' : ''}`
    : '';
  const locLock = decision.current_loc
    ? `SETTING LOCK: Keep the scene strictly inside "${decision.current_loc}"—NEVER hallucinate unrelated streets, alleys, or stray street animals.`
    : '';
  return [
    '[REFEREE VERDICT — BINDING SCENE REFEREE OUTCOME — OBEY WITHOUT SOFTENING OR PLOT ARMOR]',
    `VERDICT: ${decision.outcome_verdict} (Stage ${decision.stage}/3, Opponent Tier ${decision.opponent_power_tier}/5)`,
    verdictRule,
    nonConsensualLock,
    weaponLock,
    locLock,
    `REQUIRED PHYSICAL OUTCOME: ${decision.binding_directive}`,
  ].filter(Boolean).join('\n');
}

const POWER_ASSESSMENT_SCHEMA = {
  type: 'object',
  additionalProperties: false,
  required: ['power_tier', 'combat_role', 'power_basis', 'initial_skills'],
  properties: {
    power_tier: { type: 'integer', minimum: 1, maximum: 5 },
    combat_role: { type: 'string', enum: ['civilian', 'combatant', 'elite', 'boss'] },
    power_basis: { type: 'string' },
    initial_skills: {
      type: 'array',
      maxItems: 5,
      items: {
        type: 'object',
        additionalProperties: false,
        required: ['name', 'level'],
        properties: {
          name: { type: 'string' },
          level: { type: 'string', enum: ['Acemi', 'Temel', 'Yetkin', 'Usta'] },
          note: { type: 'string' },
        },
      },
    },
  },
};

async function assessCharacterPowerWithReferee(cfg, subject = {}, context = {}) {
  const name = normTxt(subject?.name || 'Karakter').slice(0, 64);
  const evidenceBundle = [
    `Name: ${name}`,
    subject?.is_player ? 'Role in story: Player Protagonist ({{user}})' : 'Role in story: NPC / Companion / Antagonist',
    subject?.personality ? `Personality/Background: ${normTxt(subject.personality).slice(0, 420)}` : '',
    subject?.description ? `Character Sheet / Bio: ${normTxt(subject.description).slice(0, 900)}` : '',
    subject?.base_tags ? `Visual/Physical: ${normTxt(subject.base_tags).slice(0, 220)}` : '',
    Array.isArray(subject?.wear) && subject.wear.length ? `Gear/Wear: ${subject.wear.join(', ')}` : '',
    Array.isArray(subject?.props) && subject.props.length ? `Carried Weapons/Props: ${subject.props.join(', ')}` : '',
    context?.cardText ? `Story Card Lore: ${normTxt(context.cardText).slice(0, 650)}` : '',
    context?.personaText ? `Player Persona Bio: ${normTxt(context.personaText).slice(0, 650)}` : '',
    context?.worldLore ? `Universe/World Rules: ${normTxt(context.worldLore).slice(0, 650)}` : '',
    context?.storyContext ? `Opening/Current Context: ${normTxt(context.storyContext).slice(0, 450)}` : '',
  ].filter(Boolean).join('\n');

  const heuristic = inferNpcPowerProfile(subject, evidenceBundle);
  const buildDeterministicSkills = (tier, role) => {
    if (role === 'civilian' && tier <= 1) return [{ name: 'Temel Hayatta Kalma', level: 'Acemi', practice_xp: 0, note: 'Sivil deneyim' }];
    if (role === 'civilian') return [{ name: 'Günlük Zanaat / İkna', level: 'Temel', practice_xp: 30, note: 'Sivil yetkinlik' }];
    const lv = tier >= 5 ? 'Usta' : tier >= 4 ? 'Yetkin' : 'Temel';
    const pxp = lv === 'Usta' ? 220 : lv === 'Yetkin' ? 90 : 30;
    if (/\b(?:mage|wizard|sorcerer|magic|spell|arcane)\b|b[üu]y[üu]|sihir/i.test(evidenceBundle)) {
      return [{ name: 'Büyü Hakimiyeti', level: lv, practice_xp: pxp, note: 'Evren lore analizi' }];
    }
    return [{ name: 'Yakın Dövüş & Silah Kullanımı', level: lv, practice_xp: pxp, note: 'Savaşçı başlangıç standardı' }];
  };

  if (!cfg?.lmStudioUrl || context?.skipLlm) {
    return {
      power_tier: heuristic.power_tier,
      combat_role: heuristic.combat_role,
      power_basis: heuristic.power_basis,
      initial_skills: normalizeSkillsList(buildDeterministicSkills(heuristic.power_tier, heuristic.combat_role)),
      assessedBy: 'heuristic',
    };
  }

  const lmResolved = await resolveTargetLmStudioModel(cfg, { pruneExtras: true });
  const modelId = lmResolved.modelId;

  const sysPrompt =
    'Universal Lore-Agnostic RPG Power Calibration Referee. Analyze the character lore, qualifications (vasıfları), training, weapons/gear, and universe rules to assign an objective starting Power Tier (1-5), combat_role, concise Turkish power_basis (max 10 words), and 1-4 realistic initial_skills. /no_think\n' +
    'TIER CALIBRATION RULES (STRICT):\n' +
    '- Tier 1: Child, frail elderly, completely defenseless unarmed civilian.\n' +
    '- Tier 2: Ordinary adult civilian, apprentice, tavern worker, novice.\n' +
    '- Tier 3 (MANDATORY MINIMUM FOR WARRIORS): Any trained soldier, guard, warrior, knight, mercenary, hunter, assassin, combat mage, martial artist, or armored/armed fighter MUST be >= 3!\n' +
    '- Tier 4: Veteran commander, royal guard captain, elite assassin, master mage.\n' +
    '- Tier 5: Legendary apex warlord, archmage, demigod, mythical boss.\n' +
    'NEVER flatter or inflate an untrained/civilian character above Tier 2; NEVER place an experienced warrior below Tier 3.';

  const payload = {
    temperature: 0.1,
    max_tokens: 280,
    messages: [
      { role: 'system', content: sysPrompt },
      { role: 'user', content: evidenceBundle },
    ],
    response_format: { type: 'json_schema', json_schema: { name: 'rp_power_assess_v79', strict: true, schema: POWER_ASSESSMENT_SCHEMA } },
  };
  if (modelId) payload.model = modelId;

  const modelCacheKey = `${cfg.lmStudioUrl}|${modelId || 'active-default'}`;
  const cachedKey = pass2ReasoningProfileCache.get(modelCacheKey);
  const profExtras = cachedKey === 'tpl_only'
    ? { chat_template_kwargs: { enable_thinking: false } }
    : cachedKey === 'effort_low'
      ? { reasoning_effort: 'low' }
      : cachedKey === 'plain'
        ? {}
        : { chat_template_kwargs: { enable_thinking: false }, reasoning_effort: 'none' };

  try {
    let res = await fetchWithTimeout(`${cfg.lmStudioUrl}/v1/chat/completions`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ ...payload, ...profExtras }),
    }, 12_000);
    if (!res.ok && (res.status === 400 || res.status === 422)) {
      res = await fetchWithTimeout(`${cfg.lmStudioUrl}/v1/chat/completions`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      }, 10_000);
    }
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const d = await res.json();
    const raw = String(d?.choices?.[0]?.message?.content || '');
    const parsed = JSON.parse(extractBalancedJson(raw) || '{}');
    let tier = Math.round(clampNum(parsed.power_tier, 1, 5, heuristic.power_tier));
    let role = ['civilian', 'combatant', 'elite', 'boss'].includes(parsed.combat_role) ? parsed.combat_role : heuristic.combat_role;
    if (heuristic.combat_role !== 'civilian' && tier < heuristic.power_tier) {
      tier = heuristic.power_tier;
      if (role === 'civilian') role = heuristic.combat_role;
    }
    if (role !== 'civilian' && tier < 3) tier = 3;
    const basis = normTxt(parsed.power_basis || heuristic.power_basis).slice(0, 120) || heuristic.power_basis;
    const rawSkills = Array.isArray(parsed.initial_skills) && parsed.initial_skills.length
      ? parsed.initial_skills.map((s) => ({
          name: s.name,
          level: s.level,
          practice_xp: s.level === 'Usta' ? 220 : s.level === 'Yetkin' ? 90 : s.level === 'Temel' ? 30 : 0,
          note: s.note || '',
        }))
      : buildDeterministicSkills(tier, role);
    return {
      power_tier: tier,
      combat_role: role,
      power_basis: basis,
      initial_skills: normalizeSkillsList(rawSkills),
      assessedBy: 'referee_llm',
    };
  } catch {
    return {
      power_tier: heuristic.power_tier,
      combat_role: heuristic.combat_role,
      power_basis: heuristic.power_basis,
      initial_skills: normalizeSkillsList(buildDeterministicSkills(heuristic.power_tier, heuristic.combat_role)),
      assessedBy: 'heuristic',
    };
  }
}

async function readComfyMemStats(cfg) {
  try {
    const r = await fetchWithTimeout(`${cfg.comfyUrl}/system_stats`, {}, 1800);
    if (!r.ok) return null;
    const st = await r.json();
    const sys = st?.system || {};
    const dev = Array.isArray(st?.devices) && st.devices.length
      ? (st.devices.find((d) => /cuda|nvidia|rtx|gpu/i.test(String(d?.type || d?.name || ''))) || st.devices[0])
      : null;
    const toGb = (b) => (typeof b === 'number' && b > 0 ? Math.round((b / (1024 ** 3)) * 100) / 100 : null);
    const vramTotalGb = toGb(dev?.vram_total);
    const vramFreeGb = toGb(dev?.vram_free);
    const ramTotalGb = toGb(sys?.ram_total);
    const ramFreeGb = toGb(sys?.ram_free);
    return {
      gpuName: dev ? String(dev.name || '').replace(/^cuda:\d+\s+/i, '').trim() : '',
      vramTotalGb,
      vramFreeGb,
      vramUsedGb: vramTotalGb != null && vramFreeGb != null ? Math.round(Math.max(0, vramTotalGb - vramFreeGb) * 100) / 100 : null,
      ramTotalGb,
      ramFreeGb,
      ramUsedGb: ramTotalGb != null && ramFreeGb != null ? Math.round(Math.max(0, ramTotalGb - ramFreeGb) * 100) / 100 : null,
    };
  } catch { return null; }
}

async function waitForVramReclaim(cfg, maxWaitMs = 4500, targetFreeRatio = 0.80) {
  const start = Date.now();
  let prevFree = -1;
  let stableTicks = 0;
  let lastStats = null;
  const ratioTarget = clampNum(targetFreeRatio, 0.55, 0.95, 0.80);
  while (Date.now() - start < maxWaitMs) {
    lastStats = await readComfyMemStats(cfg);
    if (!lastStats || !lastStats.vramTotalGb || lastStats.vramFreeGb == null) {
      await new Promise((r) => setTimeout(r, 350));
      break;
    }
    const freeRatio = lastStats.vramFreeGb / lastStats.vramTotalGb;
    if (freeRatio >= ratioTarget) break;
    if (prevFree >= 0 && Math.abs(lastStats.vramFreeGb - prevFree) < 0.12) {
      stableTicks += 1;
      // Require 3 consecutive stable ticks AND near-target reclaim (>= 74%) before exiting early
      if (stableTicks >= 3 && freeRatio >= Math.max(0.74, ratioTarget - 0.08)) break;
    } else {
      stableTicks = 0;
    }
    prevFree = lastStats.vramFreeGb;
    await new Promise((r) => setTimeout(r, 300));
  }
  return lastStats;
}

function getLmsCliPath() {
  if (process.platform === 'win32') {
    const winBin = path.join(os.homedir(), '.lmstudio', 'bin', 'lms.exe');
    if (fs.existsSync(winBin)) return winBin;
  }
  return 'lms';
}

function runLmsCli(args, timeoutMs = 15_000) {
  return new Promise((resolve) => {
    execFile(getLmsCliPath(), args, { timeout: timeoutMs, windowsHide: true }, (err, stdout, stderr) => {
      resolve({
        ok: !err,
        code: err?.code ?? 0,
        stdout: String(stdout || '').trim(),
        stderr: String(stderr || '').trim(),
      });
    });
  });
}

async function collectLmStudioLoadedModels(cfg) {
  const targets = [];
  const seen = new Set();
  const addTarget = (instanceId, modelId, meta = {}) => {
    const key = String(instanceId || modelId || '').trim();
    if (!key || seen.has(key)) return;
    seen.add(key);
    targets.push({
      instance_id: key,
      id: String(modelId || key),
      key: String(meta.modelKey || modelId || key),
      contextLength: Number(meta.contextLength) || 0,
      gpuOffloadRatio: meta.gpuOffloadRatio ?? null,
      offloadKvToGpu: meta.offloadKvToGpu ?? null,
      sizeGb: meta.sizeGb ?? null,
    });
  };
  // 1) LM Studio v0.3.9+ / v0.4 REST API (/api/v1/models -> models[].loaded_instances[])
  try {
    const r1 = await fetchWithTimeout(`${cfg.lmStudioUrl}/api/v1/models`, {}, 2500);
    if (r1.ok) {
      const j1 = await r1.json();
      const models = Array.isArray(j1?.models) ? j1.models : (Array.isArray(j1?.data) ? j1.data : []);
      for (const m of models) {
        const sizeGb = typeof m?.size_bytes === 'number' && m.size_bytes > 0
          ? Math.round((m.size_bytes / (1024 ** 3)) * 100) / 100
          : null;
        if (Array.isArray(m?.loaded_instances) && m.loaded_instances.length) {
          for (const inst of m.loaded_instances) {
            const ic = inst?.config || {};
            const rawGpu = ic.gpu_offload ?? ic.gpu?.ratio ?? ic.n_gpu_layers ?? null;
            const gpuOffloadRatio = typeof rawGpu === 'number' ? rawGpu : (rawGpu === 'max' ? 1 : (rawGpu === 'off' ? 0 : null));
            addTarget(inst?.id || inst?.instance_id || m.key || m.id, m.key || m.id, {
              modelKey: m.key || m.id,
              contextLength: Number(ic.context_length || m.loaded_context_length || m.max_context_length || 0),
              gpuOffloadRatio,
              offloadKvToGpu: typeof ic.offload_kv_cache_to_gpu === 'boolean' ? ic.offload_kv_cache_to_gpu : null,
              sizeGb,
            });
          }
        } else if (m?.state === 'loaded') {
          addTarget(m.instance_id || m.key || m.id, m.id || m.key, {
            modelKey: m.key || m.id,
            contextLength: Number(m.loaded_context_length || m.max_context_length || 0),
            sizeGb,
          });
        }
      }
    }
  } catch {}
  // 2) LM Studio legacy /api/v0/models
  try {
    const r0 = await fetchWithTimeout(`${cfg.lmStudioUrl}/api/v0/models`, {}, 2500);
    if (r0.ok) {
      const list = ((await r0.json())?.data || []).filter((m) => m.state === 'loaded');
      for (const m of list) {
        addTarget(m.instance_id || m.id, m.id, {
          modelKey: m.id,
          contextLength: Number(m.loaded_context_length || m.max_context_length || 0),
        });
      }
    }
  } catch {}
  return targets;
}

async function inspectLmStudioOffloadHealth(cfg, extra = {}) {
  const [loaded, mem] = await Promise.all([
    collectLmStudioLoadedModels(cfg),
    readComfyMemStats(cfg),
  ]);
  const primary = loaded[0] || null;
  let ramOffloadSuspected = false;
  let warningTr = '';

  if (primary) {
    const isLargeModel = /(?:24b|26b|27b|30b|32b|34b|70b|72b)/i.test(primary.key || primary.id);
    if (typeof primary.gpuOffloadRatio === 'number' && primary.gpuOffloadRatio >= 0 && primary.gpuOffloadRatio < 0.92) {
      ramOffloadSuspected = true;
      warningTr = `LM Studio GPU katman oranı düşük (${Math.round(primary.gpuOffloadRatio * 100)}%) — model kısmen Sistem RAM üzerinde çalışıyor!`;
    } else if (primary.offloadKvToGpu === false) {
      ramOffloadSuspected = true;
      warningTr = 'LM Studio KV Cache GPU yerine Sistem RAM üzerinde tutuluyor — yanıt süresi yavaşlar!';
    } else if (mem?.vramTotalGb && mem.vramUsedGb != null) {
      if (isLargeModel && mem.vramUsedGb < 3.5) {
        ramOffloadSuspected = true;
        warningTr = `${primary.id} yüklü görünüyor ancak VRAM kullanımı yalnızca ${mem.vramUsedGb} GB — model Sistem RAM (CPU) üzerinde çalışıyor olabilir!`;
      } else if (primary.sizeGb && primary.sizeGb >= 6 && mem.vramUsedGb < primary.sizeGb * 0.45) {
        ramOffloadSuspected = true;
        warningTr = `Model boyutu ~${primary.sizeGb} GB ancak GPU VRAM kullanımı ${mem.vramUsedGb} GB — kısmi RAM taşması tespit edildi!`;
      }
    }
  }

  const health = {
    checkedAt: new Date().toISOString(),
    loadedCount: loaded.length,
    loadedModels: loaded,
    primaryModel: primary?.id || '',
    gpuName: mem?.gpuName || '',
    vramTotalGb: mem?.vramTotalGb ?? null,
    vramFreeGb: mem?.vramFreeGb ?? null,
    vramUsedGb: mem?.vramUsedGb ?? null,
    ramTotalGb: mem?.ramTotalGb ?? null,
    ramFreeGb: mem?.ramFreeGb ?? null,
    ramOffloadSuspected,
    warningTr,
    ...extra,
  };
  lastOffloadHealth = health;
  return health;
}

async function unloadLmStudioModels(cfg, opts = {}) {
  if (!opts.force && cfg?.vramStrategy === 'keep_resident') return { ok: true, skipped: true, remaining: [] };
  const strictBarrier = opts.strict !== undefined ? Boolean(opts.strict) : (cfg?.strictOffloadBarrier !== false);
  let needCliFallback = false;
  let hadLoadedModels = false;

  try {
    const targets = await collectLmStudioLoadedModels(cfg);
    if (targets.length > 0) {
      hadLoadedModels = true;
      // Remember the active LLM (never overwrite a saved non-VLM LLM with a QC VLM!)
      const nonVlm = targets.find((t) => !/vl|vision|llava|pixtral|qwen.*vl/i.test(t.key || t.id));
      const candidate = nonVlm || (!lastUnloadedLmModel?.key ? targets[0] : null);
      if (candidate) {
        lastUnloadedLmModel = {
          key: candidate.key || candidate.id,
          id: candidate.id,
          contextLength: candidate.contextLength || 0,
          capturedAt: Date.now(),
        };
      }
      const results = await Promise.all(targets.map(async (t) => {
        const body = JSON.stringify({ instance_id: t.instance_id, identifier: t.instance_id, id: t.id });
        const u1 = await fetchWithTimeout(`${cfg.lmStudioUrl}/api/v1/models/unload`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body }, 6000).catch(() => null);
        if (u1?.ok) return true;
        const u0 = await fetchWithTimeout(`${cfg.lmStudioUrl}/api/v0/models/unload`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body }, 6000).catch(() => null);
        return Boolean(u0?.ok);
      }));
      if (!results.every(Boolean)) needCliFallback = true;
      else {
        await new Promise((r) => setTimeout(r, 350));
        const stillLoaded = await collectLmStudioLoadedModels(cfg);
        if (stillLoaded.length > 0) needCliFallback = true;
      }
    } else {
      const mem = await readComfyMemStats(cfg);
      if (mem?.vramTotalGb && mem.vramFreeGb != null && (mem.vramFreeGb / mem.vramTotalGb) < 0.72) {
        needCliFallback = true;
      }
    }
  } catch {
    needCliFallback = true;
  }

  if (needCliFallback) {
    await runLmsCli(['unload', '--all'], 12_000);
  }

  // Hard verification barrier (up to 12s): NEVER let ComfyUI start while an LLM is still holding VRAM!
  let remaining = await collectLmStudioLoadedModels(cfg);
  const verifyStart = Date.now();
  let cliRetried = false;
  while (remaining.length > 0 && Date.now() - verifyStart < 12_000) {
    if (!cliRetried && Date.now() - verifyStart >= 3500) {
      cliRetried = true;
      await runLmsCli(['unload', '--all'], 12_000);
    }
    await new Promise((r) => setTimeout(r, 450));
    remaining = await collectLmStudioLoadedModels(cfg);
  }

  const memAfter = (hadLoadedModels || needCliFallback || remaining.length === 0)
    ? await waitForVramReclaim(cfg, 5000, 0.80)
    : await readComfyMemStats(cfg);

  if (remaining.length > 0 && strictBarrier) {
    const names = remaining.map((m) => m.id).join(', ');
    throw new Error(`Katı Offload Bariyeri: LM Studio modeli VRAM'den boşaltılamadı (${names}). Çakışma ve Sistem RAM taşmasını önlemek için Krea 2 başlatılmadı.`);
  }

  lastOffloadHealth = {
    ...(lastOffloadHealth || {}),
    checkedAt: new Date().toISOString(),
    phase: 'lm_unloaded',
    loadedCount: remaining.length,
    loadedModels: remaining,
    vramTotalGb: memAfter?.vramTotalGb ?? null,
    vramFreeGb: memAfter?.vramFreeGb ?? null,
    vramUsedGb: memAfter?.vramUsedGb ?? null,
    ramOffloadSuspected: false,
    warningTr: remaining.length > 0 ? `LM Studio boşaltılamadı: ${remaining.map((m) => m.id).join(', ')}` : '',
  };
  return { ok: remaining.length === 0, skipped: false, remaining, memAfter };
}

async function freeComfyVram(cfg, opts = {}) {
  const strategy = opts.strategy || cfg?.vramStrategy || 'smart_16gb';
  if (!opts.force && strategy === 'keep_resident') return { ok: true, skipped: true };
  // CRITICAL (v7.7.0): Wait for ComfyUI running queue to reach 0, then flush BOTH unload_models AND free_memory.
  // If PyTorch's CUDA caching allocator still retains reserved blocks (freeRatio < 0.78), issue a second /free pass
  // so Gemma 4 26B-A4B ALWAYS sees >=82% clean VRAM and never spills into System RAM!
  try {
    const qStart = Date.now();
    while (Date.now() - qStart < 4000) {
      const qr = await fetchWithTimeout(`${cfg.comfyUrl}/queue`, {}, 1800).catch(() => null);
      if (!qr?.ok) break;
      const qj = await qr.json().catch(() => null);
      if (!Array.isArray(qj?.queue_running) || qj.queue_running.length === 0) break;
      await new Promise((r) => setTimeout(r, 250));
    }

    const sendFree = () => fetchWithTimeout(`${cfg.comfyUrl}/free`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ unload_models: true, free_memory: true }),
    }, 6000);

    await sendFree();
    if (opts.forceFull || strategy === 'aggressive_swap') comfyUploadCache.clear();
    let memAfter = await waitForVramReclaim(cfg, 4000, 0.82);

    if (memAfter?.vramTotalGb && memAfter.vramFreeGb != null && (memAfter.vramFreeGb / memAfter.vramTotalGb) < 0.78) {
      await new Promise((r) => setTimeout(r, 300));
      await sendFree().catch(() => null);
      memAfter = await waitForVramReclaim(cfg, 4000, 0.82);
    }
    return { ok: true, skipped: false, memAfter };
  } catch { return { ok: false, skipped: false, memAfter: null }; }
}

async function reloadLmStudioOnGpu(cfg, opts = {}) {
  if (!opts.force && (cfg?.autoReloadLmOnGpu === false || cfg?.vramStrategy === 'keep_resident')) {
    return { ok: true, skipped: true, reason: 'disabled_by_config' };
  }
  const alreadyLoaded = await collectLmStudioLoadedModels(cfg);
  if (alreadyLoaded.length > 0 && !opts.force) {
    if (alreadyLoaded.length > 1) {
      await resolveTargetLmStudioModel(cfg, { pruneExtras: true });
    }
    const health = await inspectLmStudioOffloadHealth(cfg, { phase: 'lm_already_loaded' });
    return { ok: true, skipped: true, reason: 'already_loaded', health };
  }

  let targetKey = String(opts.modelKey || lastUnloadedLmModel?.key || '').trim();
  if (!targetKey && cfg?.lmModel && cfg.lmModel !== 'local-model') {
    targetKey = String(cfg.lmModel).trim();
  }
  if (!targetKey) {
    // Fallback: pick first non-VLM / non-embedding model from LM Studio catalog if available
    try {
      const r = await fetchWithTimeout(`${cfg.lmStudioUrl}/api/v0/models`, {}, 2500);
      if (r.ok) {
        const list = (await r.json())?.data || [];
        const cand = list.find((m) => m.id && !/embed/i.test(m.id) && !isVlmModel(m)) || list.find((m) => m.id && !/embed/i.test(m.id));
        if (cand?.id) targetKey = cand.id;
      }
    } catch {}
  }
  if (!targetKey) return { ok: false, skipped: true, reason: 'no_target_model' };

  const memBefore = await readComfyMemStats(cfg);
  const ctxLen = Number(opts.contextLength || lastUnloadedLmModel?.contextLength || 0);
  let loadedVia = '';

  // 1) Try LM Studio v1 REST load endpoint with explicit GPU KV cache + Flash Attention
  try {
    const payload = {
      model: targetKey,
      offload_kv_cache_to_gpu: true,
      flash_attention: true,
    };
    if (ctxLen >= 2048) payload.context_length = ctxLen;
    const rLoad = await fetchWithTimeout(`${cfg.lmStudioUrl}/api/v1/models/load`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    }, 45_000);
    if (rLoad.ok) loadedVia = 'rest_v1';
  } catch {}

  // 2) CLI fallback: `lms load <targetKey> --gpu max [-c <ctxLen>] -y` (guarantees 100% GPU layers!)
  if (!loadedVia) {
    const cliArgs = ['load', targetKey, '--gpu', 'max', '-y'];
    if (ctxLen >= 2048) cliArgs.push('--context-length', String(ctxLen));
    const cliRes = await runLmsCli(cliArgs, 45_000);
    if (cliRes.ok) loadedVia = 'lms_cli_gpu_max';
  }

  await new Promise((r) => setTimeout(r, 400));
  const health = await inspectLmStudioOffloadHealth(cfg, {
    phase: 'lm_reloaded_gpu',
    loadedVia,
    vramFreeBeforeReloadGb: memBefore?.vramFreeGb ?? null,
    vramDeltaGb: (memBefore?.vramFreeGb != null && lastOffloadHealth?.vramFreeGb != null)
      ? Math.round(Math.max(0, memBefore.vramFreeGb - lastOffloadHealth.vramFreeGb) * 100) / 100
      : null,
  });
  return { ok: health.loadedCount > 0, loadedVia, targetKey, health };
}

const comfyUploadCache = new Map();
let lastTurnTimings = null;

let comfyCapsCache = { key: '', expiresAt: 0, value: null };
function invalidateComfyCapabilitiesCache() {
  comfyCapsCache = { key: '', expiresAt: 0, value: null };
}

function extractCombo(spec) {
  if (!Array.isArray(spec)) return [];
  if (Array.isArray(spec[0])) return spec[0];
  if (spec[0] === 'COMBO' && Array.isArray(spec[1]?.options)) return spec[1].options;
  return Array.isArray(spec[1]?.values) ? spec[1].values : [];
}

function fuzzyMatch(choices, target, pred) {
  if (!choices?.length) return { matched: false, resolved: '' };
  const t = String(target || '').trim().toLowerCase();
  const tb = t.split(/[\\/]/).pop() || t;
  if (t) {
    const exact = choices.find((c) => String(c).toLowerCase() === t) || choices.find((c) => (String(c).toLowerCase().split(/[\\/]/).pop() || '') === tb) || choices.find((c) => String(c).toLowerCase().includes(tb.replace(/\.safetensors$/i, '')));
    if (exact) return { matched: true, resolved: exact };
  }
  const fb = pred ? choices.find(pred) : null;
  return fb ? { matched: true, resolved: fb } : { matched: false, resolved: '' };
}

async function detectComfyCapabilities(cfg, opts = {}) {
  const key = [cfg.comfyUrl, cfg.unetName, cfg.clipName, cfg.vaeName, cfg.refLoraName, cfg.useRefLora].join('|');
  if (!opts.forceRefresh && comfyCapsCache.value && comfyCapsCache.key === key && Date.now() < comfyCapsCache.expiresAt) return comfyCapsCache.value;
  const base = {
    comfyReachable: false, hasKrea2ClipType: false, hasKrea2RefEncoder: false, krea2RefTextParam: 'prompt',
    krea2RefHasDetail: true, krea2RefHasLayoutSplit: false, hasKrea2RefLoraLoader: false, krea2RefLoraHasClip: false,
    hasAltKrea2Encoder: false, hasAuraFlowShift: false, hasEmptySd3Latent: true, hasConditioningZeroOut: true,
    hasLoraLoader: false, hasLoraLoaderModelOnly: false, hasSaveWebp: false, hasSaveAnimatedWebp: false, unetMatched: false, clipMatched: false, vaeMatched: false,
    refLoraMatched: false, clipIsFp8Warning: isClipFp8(cfg.clipName), resolvedUnetName: cfg.unetName,
    resolvedClipName: cfg.clipName, resolvedVaeName: cfg.vaeName, resolvedRefLoraName: cfg.refLoraName,
    availableUnets: [], availableClips: [], availableVaes: [], availableLoras: [],
    // v7.4.0 Hardware & Speed Capabilities
    availableWeightDtypes: [], hasFp8Fast: false,
    hasSageAttentionKJ: false, sageAttentionParamName: '', sageAttentionDefaultOption: 'auto', sageAttentionHasAllowCompile: false,
    hasTorchCompile: false, torchCompileNode: '', torchCompileBackend: 'inductor', torchCompileModes: [], torchCompileInputs: {},
    hasFirstBlockCache: false, fbCacheNode: '', fbCacheInputs: {},
    gpuName: '', vramTotalGb: null, vramFreeGb: null, ramTotalGb: null, ramFreeGb: null,
    pytorchVersion: '', comfyVersion: '', comfyLaunchArgs: [],
    comfyHasSageCliFlag: false, comfyHasFastCliFlag: false, comfyHasCacheLruFlag: false,
  };
  try {
    const [r, statsRes] = await Promise.all([
      fetchWithTimeout(`${cfg.comfyUrl}/object_info`, {}, 6000),
      fetchWithTimeout(`${cfg.comfyUrl}/system_stats`, {}, 2500).catch(() => null),
    ]);
    if (!r.ok) return base;
    const info = await r.json();
    base.comfyReachable = true;
    base.hasAuraFlowShift = Boolean(info.ModelSamplingAuraFlow);
    base.hasEmptySd3Latent = Boolean(info.EmptySD3LatentImage);
    base.hasConditioningZeroOut = Boolean(info.ConditioningZeroOut);
    base.hasLoraLoader = Boolean(info.LoraLoader);
    base.hasLoraLoaderModelOnly = Boolean(info.LoraLoaderModelOnly);
    base.hasAltKrea2Encoder = Boolean(info.Krea2TextEncode);
    base.hasSaveWebp = Boolean(info.SaveWEBP);
    base.hasSaveAnimatedWebp = Boolean(info.SaveAnimatedWEBP);

    if (statsRes?.ok) {
      try {
        const st = await statsRes.json();
        const sys = st?.system || {};
        const dev = Array.isArray(st?.devices) && st.devices.length ? (st.devices.find((d) => /cuda|nvidia|rtx|gpu/i.test(String(d?.type || d?.name || ''))) || st.devices[0]) : null;
        base.comfyVersion = String(sys.comfyui_version || '');
        base.pytorchVersion = String(sys.pytorch_version || '');
        base.ramTotalGb = sys.ram_total ? Math.round((sys.ram_total / (1024 ** 3)) * 10) / 10 : null;
        base.ramFreeGb = sys.ram_free ? Math.round((sys.ram_free / (1024 ** 3)) * 10) / 10 : null;
        const argv = Array.isArray(sys.argv) ? sys.argv.map(String) : [];
        base.comfyLaunchArgs = argv;
        const argvStr = argv.join(' ').toLowerCase();
        base.comfyHasSageCliFlag = argvStr.includes('--use-sage-attention');
        base.comfyHasFastCliFlag = argvStr.includes('--fast');
        base.comfyHasCacheLruFlag = argvStr.includes('--cache-lru');
        if (dev) {
          base.gpuName = String(dev.name || '').replace(/^cuda:\d+\s+/i, '').trim();
          base.vramTotalGb = dev.vram_total ? Math.round((dev.vram_total / (1024 ** 3)) * 10) / 10 : null;
          base.vramFreeGb = dev.vram_free ? Math.round((dev.vram_free / (1024 ** 3)) * 10) / 10 : null;
        }
      } catch {}
    }

    if (info.UNETLoader?.input?.required?.unet_name) {
      base.availableUnets = extractCombo(info.UNETLoader.input.required.unet_name);
      const m = fuzzyMatch(base.availableUnets, cfg.unetName, (x) => /krea2/i.test(x));
      base.unetMatched = m.matched; if (m.resolved) base.resolvedUnetName = m.resolved;
    }
    if (info.UNETLoader?.input?.required?.weight_dtype) {
      base.availableWeightDtypes = extractCombo(info.UNETLoader.input.required.weight_dtype);
      base.hasFp8Fast = base.availableWeightDtypes.includes('fp8_e4m3fn_fast');
    }
    if (info.CLIPLoader?.input?.required) {
      base.hasKrea2ClipType = extractCombo(info.CLIPLoader.input.required.type).some((t) => String(t).toLowerCase() === 'krea2');
      base.availableClips = extractCombo(info.CLIPLoader.input.required.clip_name);
      const m = fuzzyMatch(base.availableClips, cfg.clipName, (x) => /qwen3[-_]?vl.*4b/i.test(x) && !isClipFp8(x));
      base.clipMatched = m.matched; if (m.resolved) base.resolvedClipName = m.resolved;
      base.clipIsFp8Warning = isClipFp8(base.resolvedClipName || cfg.clipName);
    }
    if (info.VAELoader?.input?.required?.vae_name) {
      base.availableVaes = extractCombo(info.VAELoader.input.required.vae_name);
      const m = fuzzyMatch(base.availableVaes, cfg.vaeName, (x) => /qwen_image_vae/i.test(x));
      base.vaeMatched = m.matched; if (m.resolved) base.resolvedVaeName = m.resolved;
    }
    if (info.TextEncodeKrea2Reference?.input) {
      base.hasKrea2RefEncoder = true;
      const allIn = { ...(info.TextEncodeKrea2Reference.input.required || {}), ...(info.TextEncodeKrea2Reference.input.optional || {}) };
      base.krea2RefTextParam = 'prompt' in allIn ? 'prompt' : 'text' in allIn ? 'text' : 'prompt';
      base.krea2RefHasDetail = 'image1_detail' in allIn;
      base.krea2RefHasLayoutSplit = 'layout_split' in allIn;
    }
    if (info.Krea2ReferenceLoraLoader?.input) {
      base.hasKrea2RefLoraLoader = true;
      const allIn = { ...(info.Krea2ReferenceLoraLoader.input.required || {}), ...(info.Krea2ReferenceLoraLoader.input.optional || {}) };
      base.krea2RefLoraHasClip = Boolean(allIn.clip);
    }
    const loraSrc = info.LoraLoader?.input?.required?.lora_name || info.LoraLoaderModelOnly?.input?.required?.lora_name || info.Krea2ReferenceLoraLoader?.input?.required?.lora_name;
    if (loraSrc) {
      base.availableLoras = extractCombo(loraSrc);
      const m = fuzzyMatch(base.availableLoras, cfg.refLoraName, (x) => /krea2.*(identity|edit|ref)/i.test(x));
      base.refLoraMatched = m.matched; if (m.resolved) base.resolvedRefLoraName = m.resolved;
    }

    // Detect PatchSageAttentionKJ (KJNodes)
    if (info.PatchSageAttentionKJ?.input?.required) {
      base.hasSageAttentionKJ = true;
      const req = info.PatchSageAttentionKJ.input.required;
      const opt = info.PatchSageAttentionKJ.input.optional || {};
      const allIn = { ...req, ...opt };
      const pName = 'sage_attention' in allIn ? 'sage_attention' : Object.keys(req).find((k) => /sage/i.test(k)) || '';
      base.sageAttentionParamName = pName;
      if (pName) {
        const choices = extractCombo(allIn[pName]);
        const preferred = choices.find((c) => String(c) === 'auto') || choices.find((c) => !/disabled|off|none/i.test(String(c))) || 'auto';
        base.sageAttentionDefaultOption = String(preferred);
      }
      base.sageAttentionHasAllowCompile = 'allow_compile' in allIn;
    }

    // Detect TorchCompileModel (built-in ComfyUI or KJNodes)
    const tcName = ['TorchCompileModel', 'TorchCompileModelAdvanced', 'TorchCompileModelFluxAdvanced'].find((n) => Boolean(info[n]?.input?.required));
    if (tcName) {
      const req = info[tcName].input.required || {};
      const opt = info[tcName].input.optional || {};
      const allIn = { ...req, ...opt };
      base.hasTorchCompile = true;
      base.torchCompileNode = tcName;
      base.torchCompileInputs = allIn;
      const backends = extractCombo(allIn.backend);
      base.torchCompileBackend = backends.includes('inductor') ? 'inductor' : (backends[0] || 'inductor');
      base.torchCompileModes = extractCombo(allIn.mode);
    }

    // Detect FirstBlockCache (Wavespeed / Comfy-WaveSpeed)
    const fbName = ['ApplyFBCacheOnModel'].find((n) => Boolean(info[n]?.input?.required));
    if (fbName) {
      base.hasFirstBlockCache = true;
      base.fbCacheNode = fbName;
      base.fbCacheInputs = { ...(info[fbName].input.required || {}), ...(info[fbName].input.optional || {}) };
    }

    comfyCapsCache = { key, expiresAt: Date.now() + 60_000, value: base };
    return base;
  } catch { return base; }
}

function isValidImageAssetFile(filePath) {
  try {
    if (!filePath || !fs.existsSync(filePath)) return false;
    const st = fs.statSync(filePath);
    if (!st.isFile() || st.size < 64) return false;
    const fd = fs.openSync(filePath, 'r');
    const hdr = Buffer.alloc(12);
    const bytes = fs.readSync(fd, hdr, 0, 12, 0);
    fs.closeSync(fd);
    if (bytes < 12) return false;
    const isPng = hdr[0] === 0x89 && hdr[1] === 0x50 && hdr[2] === 0x4e && hdr[3] === 0x47;
    const isJpg = hdr[0] === 0xff && hdr[1] === 0xd8 && hdr[2] === 0xff;
    const isWebp = hdr.slice(0, 4).toString('ascii') === 'RIFF' && hdr.slice(8, 12).toString('ascii') === 'WEBP';
    return isPng || isJpg || isWebp;
  } catch {
    return false;
  }
}

async function uploadBufferToComfy(cfg, buf, filename, statsTracker = null) {
  const sha1 = crypto.createHash('sha1').update(buf).digest('hex');
  const cacheKey = `${cfg.comfyUrl}::${filename}`;
  const cached = comfyUploadCache.get(cacheKey);
  if (cached && cached.sha1 === sha1) {
    if (statsTracker) statsTracker.uploadsSkipped = (statsTracker.uploadsSkipped || 0) + 1;
    return cached.comfyName;
  }
  const fmt = detectImageFormat(buf, filename);
  const form = new FormData();
  form.append('image', new Blob([buf], { type: fmt.mime }), filename);
  form.append('overwrite', 'true');
  const r = await fetch(`${cfg.comfyUrl}/upload/image`, { method: 'POST', body: form });
  if (!r.ok) throw new Error(`ComfyUI /upload/image hatası (${r.status})`);
  const comfyName = (await r.json()).name || filename;
  comfyUploadCache.set(cacheKey, { sha1, comfyName, uploadedAt: Date.now() });
  if (statsTracker) statsTracker.uploadsSent = (statsTracker.uploadsSent || 0) + 1;
  return comfyName;
}

async function fetchComfyHistoryImage(comfyUrl, pid) {
  const hr = await fetch(`${comfyUrl}/history/${encodeURIComponent(pid)}`);
  if (!hr.ok) return null;
  const entry = (await hr.json())?.[pid];
  if (entry?.status?.status_str === 'error') {
    const msgs = Array.isArray(entry?.status?.messages) ? entry.status.messages : [];
    const errMsg = msgs.find((m) => Array.isArray(m) && m[0] === 'execution_error')?.[1]?.exception_message || 'ComfyUI iş akışı hatası';
    throw new Error(String(errMsg));
  }
  if (entry?.outputs) {
    const executedNodeIds = Object.keys(entry.outputs);
    for (const o of Object.values(entry.outputs)) {
      if (o.images?.length) return { ...o.images[0], executedNodeIds };
      if (o.gifs?.length) return { ...o.gifs[0], executedNodeIds };
      if (o.webp?.length) return { ...o.webp[0], executedNodeIds };
    }
  }
  return null;
}

async function executeComfyWorkflowWithMeta(cfg, graph, opts = {}) {
  const t0 = Date.now();
  const timeoutMs = Math.max(30_000, Number(opts.timeoutMs) || 180_000);
  const clientId = `wrpg_${process.pid}_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
  let ws = null;
  let wsDoneResolve = null;
  let wsDonePromptId = null;
  let wsExecutionError = null;
  const executedNodeIds = new Set();
  try {
    if (typeof WebSocket === 'function') {
      try {
        const wsUrl = `${String(cfg.comfyUrl || 'http://127.0.0.1:8188').replace(/^http/i, 'ws')}/ws?clientId=${encodeURIComponent(clientId)}`;
        ws = new WebSocket(wsUrl);
        ws.addEventListener('message', (ev) => {
          try {
            if (typeof ev.data !== 'string') return;
            const msg = JSON.parse(ev.data);
            const pidMatch = wsDonePromptId && msg?.data?.prompt_id === wsDonePromptId;
            if (pidMatch && msg?.data?.node !== null && msg?.data?.node !== undefined) {
              executedNodeIds.add(String(msg.data.node));
            }
            if (msg?.type === 'execution_error' && pidMatch) {
              wsExecutionError = new Error(String(msg?.data?.exception_message || 'ComfyUI yürütme hatası'));
              if (wsDoneResolve) wsDoneResolve();
            } else if ((msg?.type === 'executing' && msg?.data?.node === null && pidMatch) || (msg?.type === 'executed' && pidMatch)) {
              if (wsDoneResolve) wsDoneResolve();
            }
          } catch {}
        });
      } catch { ws = null; }
    }

    const r = await fetch(`${cfg.comfyUrl}/prompt`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ prompt: graph, client_id: clientId }),
    });
    if (!r.ok) throw new Error(`ComfyUI /prompt hatası (${r.status}): ${await r.text().catch(() => '')}`);
    const { prompt_id: pid } = await r.json();
    wsDonePromptId = String(pid);

    const start = Date.now();
    let imgInfo = null;
    while (Date.now() - start < timeoutMs) {
      if (wsExecutionError) throw wsExecutionError;
      imgInfo = await fetchComfyHistoryImage(cfg.comfyUrl, pid);
      if (imgInfo) break;
      await new Promise((resolve) => {
        let done = false;
        const finish = () => {
          if (done) return;
          done = true;
          clearTimeout(tm);
          if (wsDoneResolve === finish) wsDoneResolve = null;
          resolve();
        };
        const tm = setTimeout(finish, 220);
        wsDoneResolve = finish;
      });
    }
    if (wsExecutionError) throw wsExecutionError;
    if (!imgInfo) throw new Error(`ComfyUI zaman aşımı (${pid})`);
    if (Array.isArray(imgInfo.executedNodeIds)) {
      for (const nid of imgInfo.executedNodeIds) executedNodeIds.add(String(nid));
    }
    const vr = await fetch(`${cfg.comfyUrl}/view?${new URLSearchParams({ filename: imgInfo.filename, subfolder: imgInfo.subfolder || '', type: imgInfo.type || 'output' })}`);
    if (!vr.ok) throw new Error(`ComfyUI /view hatası (${vr.status})`);
    return {
      buffer: Buffer.from(await vr.arrayBuffer()),
      comfyFilename: String(imgInfo.filename || ''),
      comfySubfolder: String(imgInfo.subfolder || ''),
      promptId: String(pid),
      durationMs: Date.now() - t0,
      executedNodeIds: Array.from(executedNodeIds),
    };
  } catch (err) {
    invalidateComfyCapabilitiesCache();
    comfyUploadCache.clear();
    throw err;
  } finally {
    if (ws) {
      try { ws.close(); } catch {}
    }
  }
}

function findExistingCharacterOutfitImage(c, excludeOutfitId = '') {
  if (!c?.wardrobe || typeof c.wardrobe !== 'object') return null;
  for (const o of Object.values(c.wardrobe)) {
    if (!o || (excludeOutfitId && o.id === excludeOutfitId)) continue;
    const candidate = o.current_image_file || o.base_image_file;
    if (!candidate) continue;
    const disk = path.join(REFS_DIR, path.basename(candidate));
    if (fs.existsSync(disk)) return { filename: path.basename(candidate), diskPath: disk };
  }
  return null;
}

async function ensureAssetsForTurn(cfg, chatId, reg, targetNames, caps, opts = {}) {
  const safeChat = slugifyId(chatId || 'default', 'default');
  const uploaded = [];
  const supportsRef = Boolean(caps.hasKrea2RefEncoder || caps.hasAltKrea2Encoder);
  if (!supportsRef) return uploaded;
  const stats = opts.statsTracker || { assetsGenerated: 0, uploadsSkipped: 0, uploadsSent: 0 };

  for (const rawName of targetNames) {
    const key = findCanonicalCharKey(reg.characters, rawName) || rawName;
    const c = reg.characters[key];
    if (!c) continue;
    const safeChar = slugifyId(key, 'char');
    const charSeed = (Number.isFinite(reg.visual_seed) ? reg.visual_seed : 42000) + Array.from(safeChar).reduce((a, ch) => ((a * 33) + ch.charCodeAt(0)) & 0x7fff, 17) * 97;

    let bodyPath = c.body_sheet?.image_file ? path.join(REFS_DIR, path.basename(c.body_sheet.image_file)) : '';
    let hasBody = isValidImageAssetFile(bodyPath);
    const hasActiveOutfitSlot = Boolean(!c.is_nude && c.species !== 'other' && c.active_outfit_id && c.wardrobe?.[c.active_outfit_id]);
    const activeOutfitObj = hasActiveOutfitSlot ? c.wardrobe[c.active_outfit_id] : null;
    const activeCov = activeOutfitObj
      ? analyzeClothingCoverage(activeOutfitObj.pieces || [], activeOutfitObj.condition_tags || [], c.gender_tag, Boolean(activeOutfitObj.partial_undressed))
      : null;

    if (activeOutfitObj && (activeCov?.isTopless || activeCov?.isBottomless) && activeOutfitObj.current_image_file && activeOutfitObj.current_image_file === activeOutfitObj.base_image_file && (activeOutfitObj.version || 0) <= 1) {
      activeOutfitObj.needs_regen = true;
      activeOutfitObj.skip_prev_ref = true;
    }

    // Body-First Pipeline (v8.0.2): ALWAYS generate body_sheet from scratch (existingRef = null) BEFORE outfit_1!
    // Never derive body_sheet by stripping clothes from an outfit_ref (which fails under krea2_identity_edit_v2).
    const needsBodyNow = Boolean(
      !hasBody ||
      c.body_sheet?.needs_regen ||
      opts.preferBodyRef ||
      c.is_nude ||
      c.species === 'other' ||
      !hasActiveOutfitSlot
    );

    if (needsBodyNow && (!hasBody || c.body_sheet.needs_regen)) {
      try {
        updateJobStatus('assets', `${c.name} Krea 2 vücut referansı üretiliyor...`, uploaded.length + 1, targetNames.length);
        let prevRef = null;
        const prevRefSourceType = 'body_ref';
        let prevRefFilename = '';
        if (hasBody && !c.body_sheet.skip_prev_ref) {
          prevRefFilename = path.basename(bodyPath);
          prevRef = await uploadBufferToComfy(cfg, fs.readFileSync(bodyPath), prevRefFilename, stats);
        }
        const nextVer = (c.body_sheet.version || 0) + 1;
        const seed = charSeed + (nextVer - 1) * 31;
        const spec = buildBodySheetPrompt(c, cfg, prevRef, prevRefSourceType);
        const graph = buildWorkflow(spec, cfg, seed, spec.stepsOverride, caps);
        const exec = await executeComfyWorkflowWithMeta(cfg, graph);
        const bodyFmt = detectImageFormat(exec.buffer, exec.comfyFilename);
        const fn = `${safeChat}_${safeChar}_body_v${nextVer}.${bodyFmt.ext}`;
        stats.assetsGenerated = (stats.assetsGenerated || 0) + 1;
        fs.writeFileSync(path.join(REFS_DIR, fn), exec.buffer);
        const wfDbg = extractWorkflowDebugParams(graph, spec, cfg, seed, caps, exec.executedNodeIds);
        recordDebugGenerationTrace({
          traceGroupId: `grp_${Date.now()}_body_${safeChar}`, kind: 'body_sheet', chatId, turnNumber: reg.turn_count || 0, attempt: 1, totalAttempts: 1,
          characterName: c.name, selectedAsFinal: true, comfyFilename: exec.comfyFilename || fn, savedAssetFilename: fn, durationMs: exec.durationMs,
          width: spec.width, height: spec.height, safetyTag: spec.safetyTag, workflow: wfDbg, referenceSlots: prevRef ? [{ slot: 'character1', characterName: c.name, sourceType: prevRefSourceType, filename: prevRefFilename }] : [],
          finalPositivePrompt: wfDbg.actualPositiveSent, finalNegativePrompt: wfDbg.actualNegativeSent, promptBreakdown: spec.promptBreakdown, qc: { enabled: false },
        }, exec.buffer);
        c.body_sheet.image_file = fn; c.body_sheet.version = nextVer; c.body_sheet.needs_regen = false; c.body_sheet.skip_prev_ref = false; c.ref_image = fn;
        saveChatState(chatId, reg);
        bodyPath = path.join(REFS_DIR, fn); hasBody = isValidImageAssetFile(bodyPath);
      } catch (err) {
        console.warn(`[Sidecar] body_sheet fallback for ${c.name}: ${err?.message || err}`);
      }
    }

    const bodyFile = c.body_sheet.image_file ? path.basename(c.body_sheet.image_file) : null;
    let comfyBody = null;
    const ensureComfyBodyUploaded = async () => {
      if (comfyBody) return comfyBody;
      if (hasBody && bodyFile) {
        comfyBody = await uploadBufferToComfy(cfg, fs.readFileSync(bodyPath), bodyFile, stats);
      }
      return comfyBody;
    };

    let comfyOutfit = null;
    let outfitFile = null;
    if (hasActiveOutfitSlot && !activeCov?.isAccessoriesOnly) {
      const o = c.wardrobe[c.active_outfit_id];
      const oPath = o.current_image_file ? path.join(REFS_DIR, path.basename(o.current_image_file)) : '';
      const hasOutfit = isValidImageAssetFile(oPath);
      if (!hasOutfit || o.needs_regen) {
        try {
          updateJobStatus('assets', `${c.name} · ${o.label} Krea 2 gardırop kartı üretiliyor...`, uploaded.length + 1, targetNames.length);
          const anchorLocal = o.skip_prev_ref ? null : o.base_image_file || o.current_image_file;
          const anchorDisk = anchorLocal ? path.join(REFS_DIR, path.basename(anchorLocal)) : '';
          let anchorRef = null; let srcType = 'body_ref'; let anchorName = '';
          if (anchorDisk && isValidImageAssetFile(anchorDisk)) {
            anchorName = path.basename(anchorLocal); srcType = 'outfit_ref';
            anchorRef = await uploadBufferToComfy(cfg, fs.readFileSync(anchorDisk), anchorName, stats);
          } else if (hasBody) {
            anchorRef = await ensureComfyBodyUploaded();
            srcType = 'body_ref';
            anchorName = bodyFile || '';
          } else if (!o.skip_prev_ref) {
            // Switching to a 2nd outfit when body_sheet was lazily deferred: anchor face/identity from existing 1st outfit sheet!
            const otherOutfit = findExistingCharacterOutfitImage(c, o.id);
            if (otherOutfit && isValidImageAssetFile(otherOutfit.diskPath)) {
              anchorName = otherOutfit.filename; srcType = 'outfit_ref';
              anchorRef = await uploadBufferToComfy(cfg, fs.readFileSync(otherOutfit.diskPath), otherOutfit.filename, stats);
            }
          }
          const nextVer = (o.version || 0) + 1;
          const seed = charSeed + nextVer * 17;
          const spec = buildOutfitSheetPrompt(c, o, cfg, anchorRef, srcType);
          const graph = buildWorkflow(spec, cfg, seed, spec.stepsOverride, caps);
          const exec = await executeComfyWorkflowWithMeta(cfg, graph);
          const outfitFmt = detectImageFormat(exec.buffer, exec.comfyFilename);
          const fn = `${safeChat}_${safeChar}_${slugifyId(o.id, 'outfit')}_v${nextVer}.${outfitFmt.ext}`;
          stats.assetsGenerated = (stats.assetsGenerated || 0) + 1;
          fs.writeFileSync(path.join(REFS_DIR, fn), exec.buffer);
          const wfDbg = extractWorkflowDebugParams(graph, spec, cfg, seed, caps, exec.executedNodeIds);
          recordDebugGenerationTrace({
            traceGroupId: `grp_${Date.now()}_outfit_${safeChar}`, kind: 'outfit_sheet', chatId, turnNumber: reg.turn_count || 0, attempt: 1, totalAttempts: 1,
            characterName: c.name, outfitLabel: o.label, selectedAsFinal: true, comfyFilename: exec.comfyFilename || fn, savedAssetFilename: fn, durationMs: exec.durationMs,
            width: spec.width, height: spec.height, safetyTag: spec.safetyTag, workflow: wfDbg, referenceSlots: anchorRef ? [{ slot: 'character1', characterName: c.name, sourceType: srcType, filename: anchorName }] : [],
            finalPositivePrompt: wfDbg.actualPositiveSent, finalNegativePrompt: wfDbg.actualNegativeSent, promptBreakdown: spec.promptBreakdown, qc: { enabled: false },
          }, exec.buffer);
          if (!o.base_image_file) o.base_image_file = fn;
          o.current_image_file = fn; o.last_rendered_signature = computeOutfitSig(o); o.version = nextVer; o.needs_regen = false; o.skip_prev_ref = false;
          if (!c.ref_image) c.ref_image = fn;
          saveChatState(chatId, reg);
        } catch (err) {
          console.warn(`[Sidecar] outfit_sheet fallback to body_ref for ${c.name}: ${err?.message || err}`);
        }
      }
      outfitFile = o.current_image_file ? path.basename(o.current_image_file) : null;
      const disk = outfitFile ? path.join(REFS_DIR, outfitFile) : '';
      if (isValidImageAssetFile(disk)) comfyOutfit = await uploadBufferToComfy(cfg, fs.readFileSync(disk), outfitFile, stats);
    }

    const useBody = Boolean(c.is_nude || activeCov?.isAccessoriesOnly || !comfyOutfit);
    if (useBody) await ensureComfyBodyUploaded();
    const primary = !useBody && comfyOutfit ? comfyOutfit : comfyBody;
    if (primary) {
      const isBody = primary === comfyBody;
      uploaded.push({ name: key, refImage: primary, isBodyRef: isBody, sourceType: isBody ? 'body_ref' : 'outfit_ref', detail: cfg.refImageDetail || 'auto', localAssetFilename: isBody ? bodyFile || primary : outfitFile || primary });
    }
  }
  return uploaded;
}

async function runQcVlm(cfg, imgBuf, activeNames, reg) {
  let modelId = cfg.qcVisionModel || '';
  if (!modelId) {
    try {
      const r = await fetchWithTimeout(`${cfg.lmStudioUrl}/api/v0/models`, {}, 3000);
      if (r.ok) {
        const list = (await r.json())?.data || [];
        modelId = list.find((m) => m.state === 'loaded' && isVlmModel(m))?.id || list.find(isVlmModel)?.id || '';
      }
    } catch {}
  }
  const thresh = cfg.qcStrictness === 'low' ? 60 : cfg.qcStrictness === 'high' ? 88 : 75;
  if (!modelId) return { passed: true, skippedVisionError: true, score: 100, threshold: thresh, defects: [], summaryTr: 'Vision modeli yok, QC atlandı' };
  const imgFmt = detectImageFormat(imgBuf);
  try {
    const res = await fetchWithTimeout(`${cfg.lmStudioUrl}/v1/chat/completions`, {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        model: modelId, temperature: 0.05, max_tokens: 800,
        messages: [
          { role: 'system', content: 'Inspect this webtoon image for character count, cloning, anatomy, and clothing accuracy. Return ONLY JSON.' },
          { role: 'user', content: [{ type: 'text', text: `Expected count: ${activeNames.length}. Cast: ${activeNames.map((n) => `${n} (${reg.characters?.[n]?.base_tags || ''})`).join('; ')}` }, { type: 'image_url', image_url: { url: `data:${imgFmt.mime};base64,${imgBuf.toString('base64')}` } }] },
        ],
        response_format: { type: 'json_schema', json_schema: { name: 'qc_krea2', strict: true, schema: QC_SCHEMA } },
      }),
    }, 30_000);
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const raw = JSON.parse(extractBalancedJson((await res.json())?.choices?.[0]?.message?.content || '{}'));
    const score = clampNum(raw.score, 0, 100, 80);
    const bad = raw.has_wrong_character_count || raw.has_cloned_character || raw.has_extra_or_missing_limbs || raw.has_wrong_outfit_or_nudity;
    return { passed: score >= thresh && !bad, skippedVisionError: false, score, threshold: thresh, defects: raw.defects || [], summaryTr: raw.summary_tr || 'Kontrol edildi', correctedSceneLayoutEn: raw.corrected_scene_layout_en || '', modelUsed: modelId };
  } catch (e) {
    return { passed: true, skippedVisionError: true, score: 100, threshold: thresh, defects: [], summaryTr: `QC atlandı (${e.message})`, modelUsed: modelId };
  }
}

async function generateTurnImages(cfg, chatId, reg, scenes, storyContext = '', perfContext = {}) {
  const maxPanels = Math.round(clampNum(cfg.maxPanelsPerTurn, 1, 2, 2));
  const panels = (Array.isArray(scenes) ? scenes : []).slice(0, maxPanels);
  if (!panels.length) return { images: [], hasRefEncoder: false, timings: null };
  const images = [];
  let freed = false;
  const caps = await detectComfyCapabilities(cfg);
  const supportsRef = Boolean(caps.hasKrea2RefEncoder || caps.hasAltKrea2Encoder);
  const turnStart = Date.now();
  const stats = { assetsGenerated: 0, uploadsSkipped: 0, uploadsSent: 0 };
  let vramUnloadMs = 0;
  let assetsMs = 0;
  let scenesMs = 0;
  let vramFreeMs = 0;
  let lmReloadMs = 0;
  const accelSet = new Set();
  if (caps.comfyHasSageCliFlag) accelSet.add('CLI:--use-sage-attention');
  if (caps.comfyHasFastCliFlag) accelSet.add('CLI:--fast');

  try {
    // STRICT BARRIER (v7.7.0): LLM MUST finish and be 100% unloaded from VRAM BEFORE Krea 2 begins!
    if (cfg.vramStrategy !== 'keep_resident') {
      const tUnload = Date.now();
      updateJobStatus('unloading_llm', 'LM Studio VRAM\'den boşaltılıyor (Krea 2 bariyeri)...', 0, panels.length);
      await unloadLmStudioModels(cfg);
      vramUnloadMs = Date.now() - tUnload;
    }

    for (let i = 0; i < panels.length; i++) {
      const scene = panels[i];
      const activeNames = resolveSceneActiveChars(scene, reg, 4);
      const tAssets = Date.now();
      const refs = await ensureAssetsForTurn(cfg, chatId, reg, activeNames, caps, { statsTracker: stats });
      assetsMs += Date.now() - tAssets;

      let compiled = compileScenePrompt(scene, reg, cfg, supportsRef ? refs : [], storyContext);
      const maxAtt = cfg.qcEnabled ? Math.min(4, Math.max(2, Number(cfg.qcMaxRetries || 1) + 1)) : 1;
      const groupId = `grp_${Date.now()}_p${i + 1}`;
      let best = null;

      for (let att = 1; att <= maxAtt; att++) {
        if (att > 1) {
          updateJobStatus('unloading_llm', 'LM Studio QC sonrası tekrar VRAM\'den boşaltılıyor...', i + 1, panels.length);
          await unloadLmStudioModels(cfg);
          freed = false;
        }
        const seed = Math.floor(Math.random() * 1e14);
        updateJobStatus('comfy_scene', `Krea 2 sahne #${i + 1} çiziliyor (${cfg.steps} adım · Deneme ${att}/${maxAtt})...`, i + 1, panels.length);
        let graph = buildWorkflow(compiled, cfg, seed, undefined, caps);
        const tScene = Date.now();
        let exec;
        try {
          exec = await executeComfyWorkflowWithMeta(cfg, graph);
        } catch (comfyErr) {
          if (/LoadImage|not\s+found|does\s+not\s+exist|Invalid\s+image/i.test(String(comfyErr?.message || '')) && supportsRef) {
            comfyUploadCache.clear();
            const refreshedRefs = await ensureAssetsForTurn(cfg, chatId, reg, activeNames, caps, { statsTracker: stats });
            compiled = compileScenePrompt(scene, reg, cfg, refreshedRefs, storyContext);
            graph = buildWorkflow(compiled, cfg, seed, undefined, caps);
            exec = await executeComfyWorkflowWithMeta(cfg, graph);
          } else {
            throw comfyErr;
          }
        }
        scenesMs += Date.now() - tScene;
        const wfDbg = extractWorkflowDebugParams(graph, compiled, cfg, seed, caps, exec.executedNodeIds);
        for (const a of wfDbg.accelerations || []) accelSet.add(a);
        const refSlots = (compiled.characterRefEntries || []).map((e, idx) => ({ slot: `character${idx + 1}`, characterName: e.name, sourceType: e.sourceType, filename: e.localAssetFilename || e.refImage }));

        if (!cfg.qcEnabled) {
          const tr = recordDebugGenerationTrace({
            traceGroupId: groupId, kind: 'scene', chatId, turnNumber: reg.turn_count || 0, panelIndex: i + 1, attempt: 1, totalAttempts: 1,
            characterName: activeNames.join(', '), selectedAsFinal: true, comfyFilename: exec.comfyFilename, durationMs: exec.durationMs,
            width: compiled.width, height: compiled.height, shotType: compiled.shotType, cameraAngle: compiled.cameraAngle, safetyTag: compiled.safetyTag,
            workflow: wfDbg, referenceSlots: refSlots, finalPositivePrompt: wfDbg.actualPositiveSent, finalNegativePrompt: wfDbg.actualNegativeSent,
            promptBreakdown: compiled.promptBreakdown, pass2Metrics: perfContext.pass2Metrics || null, qc: { enabled: false }, storyContext,
          }, exec.buffer);
          best = { buf: exec.buffer, compiled, seed, comfyFilename: exec.comfyFilename, traceId: tr?.id, qcReport: null };
          break;
        }

        await freeComfyVram(cfg, { force: true }); freed = true;
        const qc = await runQcVlm(cfg, exec.buffer, activeNames, reg);
        const tr = recordDebugGenerationTrace({
          traceGroupId: groupId, kind: att === 1 ? 'scene' : 'qc_retry', chatId, turnNumber: reg.turn_count || 0, panelIndex: i + 1, attempt: att, totalAttempts: maxAtt,
          characterName: activeNames.join(', '), selectedAsFinal: false, comfyFilename: exec.comfyFilename, durationMs: exec.durationMs,
          width: compiled.width, height: compiled.height, workflow: wfDbg, referenceSlots: refSlots,
          finalPositivePrompt: wfDbg.actualPositiveSent, finalNegativePrompt: wfDbg.actualNegativeSent, pass2Metrics: perfContext.pass2Metrics || null, qc: { enabled: true, ...qc }, storyContext,
        }, exec.buffer);
        const cand = { buf: exec.buffer, compiled, seed, comfyFilename: exec.comfyFilename, traceId: tr?.id, qcReport: { ...qc, attempt: att, totalAttempts: maxAtt } };
        if (!best || cand.qcReport.score > best.qcReport.score) best = cand;
        if (qc.passed || qc.skippedVisionError) { best = cand; break; }
        if (att < maxAtt && qc.correctedSceneLayoutEn) compiled = { ...compiled, prompt: `${compiled.prompt} ${qc.correctedSceneLayoutEn}` };
      }

      if (best?.traceId) updateDebugTraceById(best.traceId, { selectedAsFinal: true });
      const bestFmt = detectImageFormat(best.buf, best.comfyFilename);
      images.push({
        base64: best.buf.toString('base64'), format: bestFmt.ext, mimeType: bestFmt.mime,
        prompt: best.compiled.prompt, rawPrompt: best.compiled.prompt,
        comfyFilename: best.comfyFilename, shotType: best.compiled.shotType, cameraAngle: best.compiled.cameraAngle,
        usedRefEncoder: best.compiled.characterRefEntries.length > 0, seed: best.seed, qcReport: best.qcReport,
      });
    }
  } finally {
    if (!freed) {
      const tFree = Date.now();
      updateJobStatus('vram_free', 'ComfyUI VRAM temizleniyor (LLM için alan açılıyor)...', panels.length, panels.length);
      await freeComfyVram(cfg);
      vramFreeMs = Date.now() - tFree;
    }
    if (cfg.autoReloadLmOnGpu !== false && cfg.vramStrategy !== 'keep_resident' && lastUnloadedLmModel?.key) {
      const tReload = Date.now();
      updateJobStatus('reloading_llm', `LLM tam GPU VRAM'e geri yükleniyor (${lastUnloadedLmModel.id})...`, panels.length, panels.length);
      try { await reloadLmStudioOnGpu(cfg); } catch {}
      lmReloadMs = Date.now() - tReload;
    }
    if (pipelineActiveDepth <= 0) updateJobStatus('idle', '', 0, 0);
  }
  const pass2Ms = Number(perfContext.pass2Ms || 0);
  const renderTotalMs = Date.now() - turnStart;
  const timings = {
    pass2Ms,
    pass2Metrics: perfContext.pass2Metrics || lastPass2Metrics || null,
    vramUnloadMs,
    assetsMs,
    scenesMs,
    vramFreeMs,
    lmReloadMs,
    offloadHealth: lastOffloadHealth,
    renderTotalMs,
    totalMs: pass2Ms + renderTotalMs,
    panelCount: images.length,
    assetsGenerated: stats.assetsGenerated || 0,
    uploadsSkipped: stats.uploadsSkipped || 0,
    uploadsSent: stats.uploadsSent || 0,
    vramStrategy: cfg.vramStrategy || 'smart_16gb',
    imageFormat: cfg.imageFormat || 'webp',
    accelerations: Array.from(accelSet),
    updatedAt: new Date().toISOString(),
  };
  lastTurnTimings = timings;
  return { images, hasRefEncoder: supportsRef, timings };
}

// ============================================================================
// Lore Forge & SillyTavern World Info Persistence + Unlimited LM Studio Runner
// ============================================================================
let loreActivationRev = Date.now();
let lastActivatedLorebookName = '';
let lastCreatedCardMeta = null;
let lastActivatedPlayerMeta = null;

function writeLoreDbAtomic(loreDb) {
  const tmp = `${LORE_DB_FILE}.${process.pid}.${Date.now()}.tmp`;
  fs.writeFileSync(tmp, JSON.stringify(loreDb, null, 2), 'utf8');
  fs.renameSync(tmp, LORE_DB_FILE);
}

function readLoreDb() {
  const defGuide = createDefaultGuideTemplate();
  if (!fs.existsSync(LORE_DB_FILE)) {
    const init = { guides: [defGuide], projects: [], library: [], cardVisualSeeds: {} };
    writeLoreDbAtomic(init);
    return init;
  }
  try {
    const parsed = JSON.parse(fs.readFileSync(LORE_DB_FILE, 'utf8'));
    let guides = Array.isArray(parsed.guides) && parsed.guides.length ? parsed.guides : [defGuide];
    let upgradedDefault = false;
    const defIdx = guides.findIndex((g) => g.id === defGuide.id);
    if (defIdx === -1) {
      guides.unshift(defGuide);
      upgradedDefault = true;
    } else {
      const existingText = String(guides[defIdx]?.systemPrompt || guides[defIdx]?.content || '');
      const hasLegacyHeroSchema = /ANA KARAKTERLERİN KLİNİK PSİKOLOJİSİ|Sinematik Açılış Sahnesi Kurgusu|Omnibus Lore Bible|Mutlak Oyuncu Özerkliği \(Anti-Godmodding Yasası\)/i.test(existingText);
      const hasWorldOnlySchema = /Saf Dünya Mimarisi|Saf Evren/i.test(String(guides[defIdx]?.name || '') + '\n' + existingText);
      const hasInteractiveChoreo = /Etkileşimli Sahne Koreografisi/i.test(existingText);
      if (hasLegacyHeroSchema || !hasWorldOnlySchema || !hasInteractiveChoreo) {
        guides[defIdx] = { ...guides[defIdx], ...defGuide };
        upgradedDefault = true;
      }
    }
    const result = {
      guides,
      projects: Array.isArray(parsed.projects) ? parsed.projects : [],
      library: Array.isArray(parsed.library) ? parsed.library : [],
      cardVisualSeeds: (parsed.cardVisualSeeds && typeof parsed.cardVisualSeeds === 'object' && !Array.isArray(parsed.cardVisualSeeds))
        ? parsed.cardVisualSeeds
        : {},
    };
    if (upgradedDefault) {
      try { writeLoreDbAtomic(result); } catch {}
    }
    return result;
  } catch {
    return { guides: [defGuide], projects: [], library: [], cardVisualSeeds: {} };
  }
}

const normSeedKey = (name) => String(name || '').trim().toLowerCase().replace(/[\s_-]+/g, ' ').replace(/\s+/g, '_');

function extractVisualSpecFromCardDraft(card = {}) {
  const mode = normalizeCardMode(card.cardMode || card?.data?.extensions?.webtoon_rpg_lore_forge?.cardMode);
  const name = String(card.name || card?.data?.name || 'Karakter').trim();
  const desc = String(card.description || card?.data?.description || '').trim();
  const portraitPrompt = String(
    card.visual_portrait_prompt ||
    card.visualPortraitPrompt ||
    card?.data?.extensions?.webtoon_rpg_lore_forge?.visualPortraitPrompt ||
    ''
  ).trim();
  const rawBase = normTxt(
    card.visual_base_tags ||
    card.visualBaseTags ||
    card?.data?.extensions?.webtoon_rpg_lore_forge?.visualBaseTags ||
    ''
  );
  const rawBody = normTxt(
    card.visual_body_details ||
    card.visualBodyDetails ||
    card?.data?.extensions?.webtoon_rpg_lore_forge?.visualBodyDetails ||
    ''
  );
  const explicitGender = String(
    card.gender_tag ||
    card.genderTag ||
    card?.data?.extensions?.webtoon_rpg_lore_forge?.genderTag ||
    ''
  ).trim();
  const genderTag = inferGenderTag(`${rawBase} ${portraitPrompt} ${desc}`, explicitGender);
  const isMale = genderTag === '1boy';
  const defaultBase = isMale
    ? 'handsome young adult man, short dark tousled hair, sharp expressive eyes, natural fair skin'
    : 'striking young adult woman, long dark wavy hair, luminous expressive eyes, natural fair skin';
  const visualBaseTags = rawBase || (portraitPrompt ? normTxt(portraitPrompt.slice(0, 220)) : defaultBase);
  const visualBodyDetails = rawBody || (isMale ? '182cm athletic lean male build' : '170cm slender athletic female build');

  const rawWearInput =
    card.initial_wear_pieces ??
    card.initialWearPieces ??
    card?.data?.extensions?.webtoon_rpg_lore_forge?.initialWearPieces ??
    [];
  let wearList = Array.isArray(rawWearInput)
    ? rawWearInput.map(normTxt).filter(Boolean)
    : typeof rawWearInput === 'string'
      ? rawWearInput.split(/[\n,;]+/).map(normTxt).filter(Boolean)
      : [];
  if (!wearList.length && mode !== 'narrator') {
    wearList = isMale
      ? ['dark weathered travel coat over fitted charcoal tunic', 'dark tailored trousers', 'leather utility belt', 'sturdy dark leather boots']
      : ['fitted dark traveler coat over slate tunic', 'dark fitted trousers', 'leather belt with pouch', 'dark leather ankle boots'];
  }
  const initialWearPieces = mode === 'narrator'
    ? []
    : ensureFootwear(splitCompoundGarmentPieces(wearList), { gender_tag: genderTag }, `${portraitPrompt} ${desc}`);
  const initialOutfitLabel = String(
    card.initial_outfit_label ||
    card.initialOutfitLabel ||
    card?.data?.extensions?.webtoon_rpg_lore_forge?.initialOutfitLabel ||
    'Başlangıç Takımı'
  ).trim();

  return {
    cardMode: mode,
    name,
    genderTag,
    visualBaseTags,
    visualBodyDetails,
    initialOutfitLabel,
    initialWearPieces,
    visualPortraitPrompt: portraitPrompt,
  };
}

function buildCardClothedPortraitSpec(card = {}, cfg = {}, bodyAnchorRef = null) {
  const spec = extractVisualSpecFromCardDraft(card);
  const style = stripPunct(cfg.stylePrefix || DEFAULT_STYLE_PREFIX);
  const triggers = collectLoraTriggers(cfg, 'card');

  if (spec.cardMode === 'narrator') {
    const narratorPrompt = spec.visualPortraitPrompt
      || `Cinematic dark fantasy scene illustration for ${spec.name}, dramatic atmospheric lighting, rich environmental depth, vertical 2:3 framing`;
    return {
      isClothedRef: false,
      width: 768,
      height: 1152,
      prompt: `${style}. ${narratorPrompt}${triggers ? ` ${triggers}.` : ''}`,
      negativePrompt: cfg.negativePrompt || DEFAULT_NEGATIVE_PROMPT,
      characterRefEntries: [],
      loraScope: 'card',
      stepsOverride: Math.max(4, Math.min(28, Number(cfg.refSheetSteps) || 6)),
      spec,
    };
  }

  // Shared 640x1152 studio clothed reference format (works identically as ST card cover + Turn-1 outfit_ref)
  const fakeChar = {
    name: spec.name,
    gender_tag: spec.genderTag,
    base_tags: spec.visualBaseTags,
    body_sheet: { body_tags: spec.visualBodyDetails },
  };
  const fakeOutfit = {
    id: 'outfit_1',
    label: spec.initialOutfitLabel,
    pieces: spec.initialWearPieces,
    accessories: [],
    condition_tags: [],
    partial_undressed: false,
  };
  const baseSpec = buildOutfitSheetPrompt(fakeChar, fakeOutfit, cfg, bodyAnchorRef || null, 'body_ref');
  const customTone = spec.visualPortraitPrompt
    ? ` Character visual cues: ${stripPunct(spec.visualPortraitPrompt)}.`
    : '';
  const finalPrompt = `${baseSpec.prompt}${customTone}`.replace(/\s+/g, ' ').trim();

  return {
    isClothedRef: true,
    width: 640,
    height: 1152,
    prompt: finalPrompt,
    negativePrompt: baseSpec.negativePrompt,
    characterRefEntries: baseSpec.characterRefEntries || [],
    loraScope: 'card',
    stepsOverride: baseSpec.stepsOverride,
    spec,
  };
}

function registerCardVisualSeedInLoreDb(loreDb, cardOrV2, bookName = '', assetFilename = '', bodyFilename = '') {
  if (!loreDb) return null;
  if (!loreDb.cardVisualSeeds || typeof loreDb.cardVisualSeeds !== 'object') loreDb.cardVisualSeeds = {};
  const data = cardOrV2?.data && typeof cardOrV2.data === 'object' ? cardOrV2.data : cardOrV2;
  const forgeMeta = data?.extensions?.webtoon_rpg_lore_forge || {};
  const spec = extractVisualSpecFromCardDraft({ ...data, ...forgeMeta, name: data?.name || cardOrV2?.name });
  const key = normSeedKey(spec.name);
  if (!key) return null;

  const cleanAsset = spec.cardMode === 'narrator' ? '' : path.basename(String(assetFilename || forgeMeta?.clothedRefAssetFile || '').trim());
  const cleanBodyAsset = spec.cardMode === 'narrator' ? '' : path.basename(String(bodyFilename || forgeMeta?.bodyRefAssetFile || '').trim());
  const assetExists = Boolean(cleanAsset && fs.existsSync(path.join(REFS_DIR, cleanAsset)));
  const bodyAssetExists = Boolean(cleanBodyAsset && fs.existsSync(path.join(REFS_DIR, cleanBodyAsset)));

  if (!assetExists || spec.cardMode === 'narrator') {
    delete loreDb.cardVisualSeeds[key];
    return null;
  }

  const record = {
    name: spec.name,
    cardMode: spec.cardMode,
    linkedBookName: sanitizeBookFilename(bookName || data?.extensions?.world || forgeMeta?.linkedBookName || ''),
    clothedRefAssetFile: cleanAsset,
    bodyRefAssetFile: bodyAssetExists ? cleanBodyAsset : '',
    genderTag: spec.genderTag,
    visualBaseTags: spec.visualBaseTags,
    visualBodyDetails: spec.visualBodyDetails,
    initialOutfitLabel: spec.initialOutfitLabel,
    initialWearPieces: spec.initialWearPieces,
    initialPowerTier: Number(cardOrV2?.initial_power_tier || forgeMeta?.initialPowerTier || 0) || null,
    initialCombatRole: String(cardOrV2?.initial_combat_role || forgeMeta?.initialCombatRole || '').trim(),
    initialPowerBasis: String(cardOrV2?.initial_power_basis || forgeMeta?.initialPowerBasis || '').trim(),
    initialSkills: normalizeSkillsList(cardOrV2?.initial_skills || forgeMeta?.initialSkills || []),
    updatedAt: new Date().toISOString(),
  };
  loreDb.cardVisualSeeds[key] = record;
  return record;
}

function buildSeedObjFromMeta(name, meta, fallbackRecord = null) {
  if (!meta && !fallbackRecord) return null;
  const mode = normalizeCardMode(meta?.cardMode || fallbackRecord?.cardMode || 'focal');
  if (mode === 'narrator') return null;
  const asset = path.basename(String(meta?.clothedRefAssetFile || fallbackRecord?.clothedRefAssetFile || '').trim());
  if (!asset || !fs.existsSync(path.join(REFS_DIR, asset))) return null;
  const rawBody = path.basename(String(meta?.bodyRefAssetFile || fallbackRecord?.bodyRefAssetFile || '').trim());
  const bodyAsset = rawBody && fs.existsSync(path.join(REFS_DIR, rawBody)) ? rawBody : '';
  return {
    name: String(name || fallbackRecord?.name || '').trim(),
    cardMode: mode,
    linkedBookName: String(meta?.linkedBookName || fallbackRecord?.linkedBookName || '').trim(),
    clothedRefAssetFile: asset,
    bodyRefAssetFile: bodyAsset,
    genderTag: String(meta?.genderTag || fallbackRecord?.genderTag || '').trim(),
    visualBaseTags: String(meta?.visualBaseTags || fallbackRecord?.visualBaseTags || '').trim(),
    visualBodyDetails: String(meta?.visualBodyDetails || fallbackRecord?.visualBodyDetails || '').trim(),
    initialOutfitLabel: String(meta?.initialOutfitLabel || fallbackRecord?.initialOutfitLabel || 'Başlangıç Takımı').trim(),
    initialWearPieces: Array.isArray(meta?.initialWearPieces) && meta.initialWearPieces.length
      ? meta.initialWearPieces
      : (Array.isArray(fallbackRecord?.initialWearPieces) ? fallbackRecord.initialWearPieces : []),
    initialPowerTier: Number(meta?.initialPowerTier || fallbackRecord?.initialPowerTier || 0) || null,
    initialCombatRole: String(meta?.initialCombatRole || fallbackRecord?.initialCombatRole || '').trim(),
    initialPowerBasis: String(meta?.initialPowerBasis || fallbackRecord?.initialPowerBasis || '').trim(),
    initialSkills: normalizeSkillsList(meta?.initialSkills?.length ? meta.initialSkills : (fallbackRecord?.initialSkills || [])),
  };
}

function discoverStCardSeedAsset(kind, nameOrAvatar = '', expectedName = '') {
  try {
    const paths = getSillyTavernUserPaths(__dirname);
    if (!paths.found) return null;
    const dir = kind === 'player' ? paths.userAvatarsDir : paths.charactersDir;
    if (!dir || !fs.existsSync(dir)) return null;

    const candidates = [];
    const raw = String(nameOrAvatar || '').trim();
    if (raw) {
      const base = path.basename(raw);
      if (base.toLowerCase().endsWith('.png')) candidates.push(base);
      else candidates.push(`${sanitizeCardFilename(base)}.png`, `${base}.png`);
    }
    if (expectedName && expectedName !== raw) {
      candidates.push(`${sanitizeCardFilename(expectedName)}.png`);
    }

    let matchedPath = '';
    for (const c of candidates) {
      const full = path.join(dir, c);
      if (fs.existsSync(full)) { matchedPath = full; break; }
    }
    if (!matchedPath && expectedName) {
      const want = normSeedKey(expectedName);
      const files = fs.readdirSync(dir).filter((f) => f.toLowerCase().endsWith('.png'));
      for (const f of files) {
        if (normSeedKey(f.replace(/\.png$/i, '')) === want) {
          matchedPath = path.join(dir, f);
          break;
        }
      }
    }
    if (!matchedPath || !fs.existsSync(matchedPath)) return null;

    const buf = fs.readFileSync(matchedPath);
    if (!buf || buf.length < 4096 || buf[0] !== 137 || buf[1] !== 80) return null;
    const parsedCard = readCharaChunkFromPng(buf);
    const data = parsedCard?.data && typeof parsedCard.data === 'object' ? parsedCard.data : (parsedCard || {});
    const forgeMeta = data?.extensions?.webtoon_rpg_lore_forge || null;
    const mode = normalizeCardMode(forgeMeta?.cardMode || (kind === 'player' ? 'player' : 'focal'));
    if (mode === 'narrator') return null;

    // 1) Prefer already-stored clothedRefAssetFile in REFS_DIR if present
    let assetFile = path.basename(String(forgeMeta?.clothedRefAssetFile || '').trim());
    if (!assetFile || !fs.existsSync(path.join(REFS_DIR, assetFile))) {
      // 2) Otherwise reuse the ST card / persona PNG directly as the clothed Turn-1 reference!
      // Skip tiny/default placeholder crests (<= 25 KB generated fallback crest) unless it's a real portrait (> 28 KB)
      if (buf.length < 28000 && !forgeMeta?.clothedRefAssetFile) return null;
      const hash8 = crypto.createHash('sha1').update(buf).digest('hex').slice(0, 8);
      assetFile = `card_st_${kind}_${slugifyId(expectedName || path.basename(matchedPath, '.png'), 'char')}_${hash8}.png`;
      const dest = path.join(REFS_DIR, assetFile);
      if (!fs.existsSync(dest)) {
        fs.mkdirSync(REFS_DIR, { recursive: true });
        fs.writeFileSync(dest, buf);
      }
    }

    const rawBodyFile = path.basename(String(forgeMeta?.bodyRefAssetFile || '').trim());
    const bodyAssetFile = rawBodyFile && fs.existsSync(path.join(REFS_DIR, rawBodyFile)) ? rawBodyFile : '';
    const spec = extractVisualSpecFromCardDraft({
      ...data,
      ...(forgeMeta || {}),
      cardMode: mode,
      name: String(data?.name || expectedName || path.basename(matchedPath, '.png')).trim(),
    });
    return {
      name: spec.name,
      cardMode: mode,
      linkedBookName: String(data?.extensions?.world || forgeMeta?.linkedBookName || '').trim(),
      clothedRefAssetFile: assetFile,
      bodyRefAssetFile: bodyAssetFile,
      genderTag: spec.genderTag,
      visualBaseTags: spec.visualBaseTags,
      visualBodyDetails: spec.visualBodyDetails,
      initialOutfitLabel: spec.initialOutfitLabel,
      initialWearPieces: spec.initialWearPieces,
      initialPowerTier: Number(forgeMeta?.initialPowerTier || 0) || null,
      initialCombatRole: String(forgeMeta?.initialCombatRole || '').trim(),
      initialPowerBasis: String(forgeMeta?.initialPowerBasis || '').trim(),
      initialSkills: normalizeSkillsList(forgeMeta?.initialSkills || []),
    };
  } catch {
    return null;
  }
}

function resolveCardVisualSeedsForTurn(loreDb, b = {}) {
  const seedsMap = loreDb?.cardVisualSeeds || {};
  const card = b.characterCard || null;
  const cardName = String(card?.name || '').trim();
  const cardFallback = cardName ? seedsMap[normSeedKey(cardName)] : null;
  let focalSeed = card
    ? buildSeedObjFromMeta(cardName, card?.forgeMeta || card?.data?.extensions?.webtoon_rpg_lore_forge || null, cardFallback)
    : null;
  if (!focalSeed && cardName && !isPlaceholderPersonaName(cardName)) {
    focalSeed = discoverStCardSeedAsset('focal', card?.avatar || card?.avatarFilename || cardName, cardName);
  }

  const persona = b.userPersona || null;
  const rawPName = !isPlaceholderPersonaName(persona?.name)
    ? String(persona.name).trim()
    : (!isPlaceholderPersonaName(b.userName) ? String(b.userName).trim() : '');
  const pAvatar = String(persona?.avatarFilename || '').trim();
  const pName = rawPName || (pAvatar ? pAvatar.replace(/\.png$/i, '') : '');
  const personaFallback = pName ? seedsMap[normSeedKey(pName)] : null;
  let playerSeed = pName
    ? buildSeedObjFromMeta(pName, persona?.forgeMeta || null, personaFallback)
    : null;
  if (!playerSeed && (pAvatar || pName)) {
    playerSeed = discoverStCardSeedAsset('player', pAvatar || pName, pName);
  }
  // Last-resort: check active ST player persona from settings.json if SillyTavern sent [Unnamed Persona]
  if (!playerSeed) {
    try {
      const stPersonas = scanSillyTavernUserPersonas(__dirname);
      const activeP = stPersonas?.personas?.find((p) => p.isActive) || null;
      if (activeP) {
        playerSeed = buildSeedObjFromMeta(activeP.name, activeP, seedsMap[normSeedKey(activeP.name)] || null)
          || discoverStCardSeedAsset('player', activeP.avatarFilename, activeP.name);
      }
    } catch {}
  }

  return { focalSeed, playerSeed };
}

function isSameSeedCharacterName(charName, seedName) {
  const norm = (s) => String(s || '').trim().toLowerCase().replace(/[\s_-]+/g, '');
  const a = norm(charName);
  const b = norm(seedName);
  if (!a || !b) return false;
  if (a === b) return true;
  const tokA = String(charName || '').trim().split(/[\s_-]+/).map((x) => x.toLowerCase()).filter(Boolean);
  const tokB = String(seedName || '').trim().split(/[\s_-]+/).map((x) => x.toLowerCase()).filter(Boolean);
  const fa = tokA[0] || '';
  const fb = tokB[0] || '';
  if (fa.length < 3 || fa !== fb || HONORIFIC_PREFIX_RE.test(fa)) return false;
  if (tokA.length > 1 && tokB.length > 1 && tokA[1] !== tokB[1]) return false;
  return true;
}

function trySeedCharacterInitialClothedRef(reg, charObj, seed, opts = {}) {
  if (!reg || !charObj || !seed) return false;
  if (seed.cardMode === 'narrator') return false;
  const assetFile = path.basename(String(seed.clothedRefAssetFile || '').trim());
  if (!assetFile || !fs.existsSync(path.join(REFS_DIR, assetFile))) return false;
  if (!isSameSeedCharacterName(charObj.name, seed.name)) return false;

  // Never override nudity, non-humanoid monsters, or characters that ALREADY have a rendered outfit in this chat!
  // Note (v7.5.5): Removed turn_count > 1 block so a player/character entering on Turn 2+ STILL reuses their pre-rendered card image!
  if (charObj.is_nude || charObj.species === 'other') return false;
  const alreadyHasRender = Object.values(charObj.wardrobe || {}).some((o) => Boolean(o?.current_image_file && Number(o?.version || 0) > 0));
  if (alreadyHasRender) return false;

  const deltaItem = opts.deltaItem || null;
  const userMsg = String(opts.userMsg || '');
  const storyContext = String(opts.storyContext || '');
  const combinedCtx = `${userMsg}\n${storyContext}`;

  // STRICT SAFETY GUARDS: Never skip generation if nudity, partial undressing, damage, or an ACTUAL outfit change action is happening!
  if (deltaItem?.outfit_action === 'undress_nude' || deltaItem?.outfit_action === 'modify') return false;
  if (COLLECTIVE_ALL_NUDE_RE.test(combinedCtx)) return false;
  if (CHAR_NUDE_RE.test(deltaItem?.posture || '') || isCharExplicitlyNudeInText(charObj.name, combinedCtx)) return false;
  if (PARTIAL_UNDRESS_RE.test(combinedCtx) || OUTFIT_DAMAGE_RE.test(combinedCtx)) return false;
  if (OUTFIT_CHANGE_RE.test(userMsg) || PUT_ON_CLOTHES_RE.test(userMsg)) return false;
  if (OUTFIT_CHANGE_RE.test(storyContext) || PUT_ON_CLOTHES_RE.test(storyContext)) return false;

  // Align base_tags & body details if empty or generic
  if (seed.visualBaseTags && (!charObj.base_tags || charObj.base_tags.length < 18)) {
    charObj.base_tags = normTxt(seed.visualBaseTags);
  }
  if (seed.visualBodyDetails && (!charObj.body_sheet?.body_tags || charObj.body_sheet.body_tags.length < 12)) {
    charObj.body_sheet.body_tags = normTxt(seed.visualBodyDetails);
  }
  if (seed.genderTag && (!charObj.gender_tag || charObj.gender_tag === '1other')) {
    charObj.gender_tag = inferGenderTag(charObj.base_tags, seed.genderTag);
  }

  let actId = charObj.active_outfit_id;
  if (!actId || !charObj.wardrobe?.[actId]) {
    const now = new Date().toISOString();
    const wear = Array.isArray(seed.initialWearPieces) && seed.initialWearPieces.length
      ? [...seed.initialWearPieces]
      : ensureFootwear(['fitted dark traveler coat over slate tunic', 'dark fitted trousers', 'dark leather ankle boots'], charObj);
    actId = 'outfit_1';
    charObj.wardrobe = charObj.wardrobe || {};
    charObj.wardrobe[actId] = {
      id: actId,
      label: seed.initialOutfitLabel || 'Başlangıç Takımı',
      pieces: wear,
      accessories: [...(charObj.accessories || [])],
      condition_tags: [],
      base_image_file: null,
      current_image_file: null,
      last_rendered_signature: '',
      version: 0,
      needs_regen: true,
      skip_prev_ref: false,
      created_at: now,
      updated_at: now,
    };
    charObj.active_outfit_id = actId;
  }

  const act = charObj.wardrobe[actId];
  // Lock initial pieces to the card's actual pre-rendered outfit so the image and prompt match 100%
  if (Array.isArray(seed.initialWearPieces) && seed.initialWearPieces.length) {
    act.pieces = ensureFootwear(splitCompoundGarmentPieces(seed.initialWearPieces), charObj);
    if (seed.initialOutfitLabel) act.label = seed.initialOutfitLabel;
  }

  act.base_image_file = assetFile;
  act.current_image_file = assetFile;
  act.version = Math.max(1, Number(act.version) || 0);
  act.needs_regen = false;
  act.skip_prev_ref = false;
  act.last_rendered_signature = computeOutfitSig(act);
  act.updated_at = new Date().toISOString();

  charObj.is_nude = false;
  charObj.wear = [...(act.pieces || [])];
  const bodyAssetFile = path.basename(String(seed.bodyRefAssetFile || '').trim());
  if (bodyAssetFile && fs.existsSync(path.join(REFS_DIR, bodyAssetFile))) {
    charObj.body_sheet.image_file = bodyAssetFile;
    charObj.body_sheet.version = Math.max(1, Number(charObj.body_sheet.version) || 0);
    charObj.body_sheet.needs_regen = false;
    charObj.body_sheet.skip_prev_ref = false;
    charObj.ref_image = bodyAssetFile;
  } else if (charObj.body_sheet && !charObj.body_sheet.image_file) {
    // No body_sheet yet: mark needs_regen=true so ensureAssetsForTurn creates it from scratch (never from outfit_ref!)
    charObj.body_sheet.needs_regen = true;
    if (!charObj.ref_image) charObj.ref_image = assetFile;
  } else if (!charObj.ref_image) {
    charObj.ref_image = assetFile;
  }

  // v7.9.0: Propagate Referee-assigned initial power tier & skills from card/persona seed if not yet assessed
  if (seed.initialPowerTier >= 1 && !charObj.power_locked && !charObj.power_assessed_by_referee) {
    charObj.power_tier = Math.round(clampNum(seed.initialPowerTier, 1, 5, charObj.power_tier || 2));
    if (['civilian', 'combatant', 'elite', 'boss'].includes(seed.initialCombatRole)) {
      charObj.combat_role = seed.initialCombatRole;
    }
    if (seed.initialPowerBasis) charObj.power_basis = normTxt(seed.initialPowerBasis).slice(0, 120);
    if (Array.isArray(seed.initialSkills) && seed.initialSkills.length && (!charObj.skills || !charObj.skills.length)) {
      charObj.skills = normalizeSkillsList(seed.initialSkills);
    }
    charObj.xp_next = getXpThresholdForTier(charObj.power_tier);
    charObj.power_assessed_by_referee = true;
    if (charObj.is_player && reg?.player_state) {
      reg.player_state.power_tier = charObj.power_tier;
      reg.player_state.combat_role = charObj.combat_role;
      reg.player_state.power_basis = charObj.power_basis;
      reg.player_state.xp_next = charObj.xp_next;
      if (!reg.player_state.skills?.length && charObj.skills?.length) reg.player_state.skills = [...charObj.skills];
      reg.player_state.power_assessed_by_referee = true;
    }
  }
  return true;
}

function seedTurnCharactersFromCardSeeds(reg, b = {}, delta = null, aiStoryText = '', userMsgText = '', loreDbOverride = null) {
  if (!reg) return false;
  const loreDb = loreDbOverride || readLoreDb();
  const { focalSeed, playerSeed } = resolveCardVisualSeedsForTurn(loreDb, b);
  let seededAny = false;
  const deltaChars = Array.isArray(delta?.present_characters) ? delta.present_characters : [];

  for (const ch of Object.values(reg.characters || {})) {
    if (!ch || isPlaceholderPersonaName(ch.name)) continue;
    const deltaItem = deltaChars.find((d) => isSameSeedCharacterName(ch.name, d?.name)) || null;
    if (focalSeed && isSameSeedCharacterName(ch.name, focalSeed.name)) {
      if (trySeedCharacterInitialClothedRef(reg, ch, focalSeed, { deltaItem, storyContext: aiStoryText, userMsg: userMsgText })) {
        seededAny = true;
        continue;
      }
    }
    if (playerSeed && (isSameSeedCharacterName(ch.name, playerSeed.name) || (!isPlaceholderPersonaName(b.userName) && isSameSeedCharacterName(ch.name, b.userName)))) {
      if (trySeedCharacterInitialClothedRef(reg, ch, playerSeed, { deltaItem, storyContext: aiStoryText, userMsg: userMsgText })) {
        seededAny = true;
      }
    }
  }
  return seededAny;
}

function stripThinkingBlocks(rawText) {
  return String(rawText || '')
    .replace(/<think>[\s\S]*?<\/think>/gi, '')
    .replace(/<reasoning>[\s\S]*?<\/reasoning>/gi, '')
    .trim();
}

async function resolveActiveLmModel(cfg, requestedModel) {
  const resolved = await resolveTargetLmStudioModel(cfg, { requestedModel, pruneExtras: true });
  return resolved.modelId || cfg?.lmModel || 'local-model';
}

async function callLmStudioForLore(cfg, messages, { modelName = '', temperature = 0.72, jsonMode = false, timeoutMs = 720000 } = {}) {
  const lmBase = String(cfg?.lmStudioUrl || 'http://127.0.0.1:1234').replace(/\/+$/, '');
  const model = await resolveActiveLmModel(cfg, modelName);
  const body = {
    model,
    messages,
    temperature,
    // No artificial max_tokens cap: let LM Studio generate full unlimited length
    stream: false,
  };
  if (jsonMode) {
    body.temperature = 0.35;
  }
  // Configurable timeout (default 12 minutes for very long local generations)
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), Math.max(15000, Number(timeoutMs) || 720000));
  try {
    const res = await fetch(`${lmBase}/v1/chat/completions`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
      signal: ctrl.signal,
    });
    if (!res.ok) {
      const errTxt = await res.text().catch(() => '');
      throw new Error(`LM Studio yanıt hatası (HTTP ${res.status}): ${errTxt.slice(0, 260)}`);
    }
    const data = await res.json();
    const content = data?.choices?.[0]?.message?.content || '';
    const cleaned = stripThinkingBlocks(content);
    if (!cleaned) throw new Error('LM Studio boş yanıt döndürdü. Yüklü modelin bağlam uzunluğunu kontrol edin.');
    return { text: cleaned, model };
  } finally {
    clearTimeout(timer);
  }
}

function buildMergedLoreLibrary(loreDb) {
  const stPaths = getSillyTavernUserPaths(__dirname);
  const stInfo = {
    ...readSillyTavernActiveWorlds(__dirname),
    worldsDir: stPaths.worldsDir,
    charactersDir: stPaths.charactersDir,
    userAvatarsDir: stPaths.userAvatarsDir,
  };
  const activeSet = new Set((stInfo.globalSelect || []).map((n) => n.toLowerCase()));
  const stScanned = scanSillyTavernWorldsFolder(__dirname);
  const stCharacters = scanSillyTavernCharactersFolder(__dirname);
  const stPersonaScan = scanSillyTavernUserPersonas(__dirname);
  const cardsByWorld = new Map();
  for (const card of stCharacters) {
    const wk = sanitizeBookFilename(card.linkedWorld || '').toLowerCase();
    if (!wk) continue;
    if (!cardsByWorld.has(wk)) cardsByWorld.set(wk, []);
    cardsByWorld.get(wk).push({
      name: card.name,
      avatarFilename: card.avatarFilename,
      cardMode: card.cardMode,
      updatedAt: card.updatedAt,
    });
  }
  const byName = new Map();

  for (const book of loreDb.library || []) {
    const key = sanitizeBookFilename(book.bookName).toLowerCase();
    const stats = computeLorebookStats(book.entries || []);
    byName.set(key, {
      ...book,
      ...stats,
      isActiveInST: activeSet.has(key),
      linkedCards: cardsByWorld.get(key) || [],
    });
  }

  for (const ext of stScanned) {
    const key = sanitizeBookFilename(ext.bookName).toLowerCase();
    if (!byName.has(key)) {
      byName.set(key, {
        id: `st_${slugifyId(ext.bookName, 'world')}`,
        bookName: ext.bookName,
        description: 'SillyTavern worlds klasöründen algılandı',
        seedPrompt: '',
        sourceProjectId: null,
        sourceOrigin: 'sillytavern',
        externalFromST: true,
        entries: ext.entries,
        entryCount: ext.entryCount,
        constantCount: ext.constantCount,
        estimatedTokens: ext.estimatedTokens,
        totalWords: ext.totalWords,
        isActiveInST: activeSet.has(key),
        linkedCards: cardsByWorld.get(key) || [],
        createdAt: ext.updatedAt,
        updatedAt: ext.updatedAt,
      });
    }
  }

  const library = Array.from(byName.values()).sort((a, b) => {
    if (Boolean(a.isActiveInST) !== Boolean(b.isActiveInST)) return a.isActiveInST ? -1 : 1;
    return String(b.updatedAt || '').localeCompare(String(a.updatedAt || ''));
  });

  return {
    library,
    stWorldsInfo: stInfo,
    stCharacters,
    playerPersonas: stPersonaScan.personas,
    activePlayerAvatar: stPersonaScan.activeAvatar,
  };
}

// ============================================================================
// Persistent Async Background Jobs (Mobile / Tailscale / Tab-Close Resilient)
// ============================================================================
function readJobsStore() {
  try {
    if (!fs.existsSync(JOBS_FILE)) return { jobs: [] };
    const parsed = JSON.parse(fs.readFileSync(JOBS_FILE, 'utf8'));
    return { jobs: Array.isArray(parsed?.jobs) ? parsed.jobs : [] };
  } catch { return { jobs: [] }; }
}

function writeJobsStoreAtomic(store) {
  try {
    fs.mkdirSync(DATA_DIR, { recursive: true });
    const tmp = `${JOBS_FILE}.${process.pid}.${Date.now()}.tmp`;
    fs.writeFileSync(tmp, JSON.stringify({ jobs: (store.jobs || []).slice(0, 40) }, null, 2), 'utf8');
    fs.renameSync(tmp, JOBS_FILE);
  } catch {}
}

function initializeJobsOnBoot() {
  const store = readJobsStore();
  let changed = false;
  const nowIso = new Date().toISOString();
  for (const j of store.jobs) {
    if (j.status === 'queued' || j.status === 'running') {
      j.status = 'failed';
      j.error = 'Sidecar servisi yeniden başlatıldığı için işlem tamamlanamadı.';
      j.updatedAt = nowIso;
      changed = true;
    }
  }
  if (changed) writeJobsStoreAtomic(store);
}
initializeJobsOnBoot();

function pruneOldJobOutputs(jobs) {
  const keepFiles = new Set();
  for (const j of jobs) {
    if (j?.result?.imagesMeta) {
      for (const m of j.result.imagesMeta) {
        if (m?.filename) keepFiles.add(path.basename(m.filename));
      }
    }
  }
  try {
    for (const f of fs.readdirSync(JOB_OUTPUTS_DIR)) {
      if (!keepFiles.has(f)) {
        try { fs.rmSync(path.join(JOB_OUTPUTS_DIR, f), { force: true }); } catch {}
      }
    }
  } catch {}
}

let gpuJobQueuePromise = Promise.resolve();

function runSerializedComfyJob(taskFn, label = '') {
  const run = gpuJobQueuePromise.catch(() => {}).then(async () => {
    pipelineActiveDepth += 1;
    if (label) updateJobStatus('running', label, 0, 1);
    else broadcastSseEvent('status', { ...jobStatus, busy: true, pipelineLocked: true });
    try {
      return await taskFn();
    } finally {
      pipelineActiveDepth = Math.max(0, pipelineActiveDepth - 1);
      if (pipelineActiveDepth === 0) updateJobStatus('idle', '', 0, 0);
    }
  });
  gpuJobQueuePromise = run.catch(() => {});
  return run;
}

async function generateCardPortraitWithComfy(cfg, card = {}, onProgress = updateJobStatus) {
  const initialSpec = buildCardClothedPortraitSpec(card, cfg, null);
  const cardLabel = initialSpec.spec?.name || card?.name || 'Karakter';
  return runSerializedComfyJob(async () => {
    onProgress('assets', `Krea 2 ile kart görseli çiziliyor: ${cardLabel}`, 1, 1);
    try {
      await unloadLmStudioModels(cfg);
      const caps = await detectComfyCapabilities(cfg);
      if (!caps.comfyReachable) {
        throw new Error(`ComfyUI (${cfg.comfyUrl}) kapalı veya erişilemiyor.`);
      }
      const supportsRef = Boolean(caps.hasKrea2RefEncoder || caps.hasAltKrea2Encoder);
      const baseSeed = Math.floor(Math.random() * 2147483000) + 1000;
      let bodyRefAssetFile = '';
      let uploadedBodyRef = null;
      let totalDurationMs = 0;

      // Body-First Card Pipeline: generate body_sheet from scratch FIRST, then dress it via character1 (body_ref)
      if (initialSpec.spec?.cardMode !== 'narrator') {
        const fakeChar = {
          name: initialSpec.spec.name,
          gender_tag: initialSpec.spec.genderTag,
          base_tags: initialSpec.spec.visualBaseTags,
          body_sheet: { body_tags: initialSpec.spec.visualBodyDetails, permanent_marks: [] },
        };
        onProgress('assets', `${cardLabel} için Krea 2 vücut referansı çiziliyor (1/2)...`, 1, 2);
        const bodySpec = buildBodySheetPrompt(fakeChar, cfg, null, 'body_ref');
        const bodyWf = buildWorkflow({ ...bodySpec, forcePngOutput: false }, cfg, baseSeed, bodySpec.stepsOverride, caps);
        const bodyExec = await executeComfyWorkflowWithMeta(cfg, bodyWf, { timeoutMs: 300_000 });
        totalDurationMs += Number(bodyExec.durationMs || 0);
        const bodyFmt = detectImageFormat(bodyExec.buffer, bodyExec.comfyFilename);
        bodyRefAssetFile = `card_body_${slugifyId(cardLabel, 'char')}_${Date.now()}.${bodyFmt.ext}`;
        fs.mkdirSync(REFS_DIR, { recursive: true });
        fs.writeFileSync(path.join(REFS_DIR, bodyRefAssetFile), bodyExec.buffer);
        if (supportsRef) {
          uploadedBodyRef = await uploadBufferToComfy(cfg, bodyExec.buffer, bodyRefAssetFile);
        }
        onProgress('assets', `${cardLabel} için giyinik kart görseli çiziliyor (2/2)...`, 2, 2);
      }

      const portraitSpec = uploadedBodyRef
        ? buildCardClothedPortraitSpec(card, cfg, uploadedBodyRef)
        : initialSpec;

      const seed = baseSeed + 17;
      // SillyTavern V2 Character Card specification requires PNG with embedded `tEXt` chara chunk!
      const wf = buildWorkflow(
        {
          prompt: portraitSpec.prompt,
          negativePrompt: portraitSpec.negativePrompt,
          width: portraitSpec.width,
          height: portraitSpec.height,
          characterRefEntries: portraitSpec.characterRefEntries || [],
          loraScope: portraitSpec.loraScope,
          stepsOverride: portraitSpec.stepsOverride,
          forcePngOutput: true,
        },
        cfg,
        seed,
        portraitSpec.stepsOverride,
        caps
      );
      const exec = await executeComfyWorkflowWithMeta(cfg, wf, { timeoutMs: 300_000 });
      totalDurationMs += Number(exec.durationMs || 0);
      const buf = exec?.buffer || exec?.pngBuffer || null;
      if (!buf || !Buffer.isBuffer(buf) || buf.length <= 64 || buf[0] !== 137 || buf[1] !== 80) {
        throw new Error('ComfyUI geçerli bir PNG görsel döndürmedi.');
      }
      let assetFilename = '';
      if (portraitSpec.isClothedRef) {
        assetFilename = `card_${slugifyId(cardLabel, 'char')}_${Date.now()}.png`;
        fs.mkdirSync(REFS_DIR, { recursive: true });
        fs.writeFileSync(path.join(REFS_DIR, assetFilename), buf);
      }
      return {
        buffer: buf,
        assetFilename,
        bodyRefAssetFile,
        isClothedRef: portraitSpec.isClothedRef,
        width: portraitSpec.width,
        height: portraitSpec.height,
        durationMs: totalDurationMs,
        comfyFilename: exec.comfyFilename || '',
        spec: portraitSpec.spec,
      };
    } finally {
      try { await freeComfyVram(cfg); } catch {}
      if (cfg.autoReloadLmOnGpu !== false && cfg.vramStrategy !== 'keep_resident' && lastUnloadedLmModel?.key) {
        try { await reloadLmStudioOnGpu(cfg); } catch {}
      }
      if (pipelineActiveDepth <= 1) onProgress('idle', '', 0, 0);
    }
  });
}

function updateJobRecord(jobId, patch) {
  const store = readJobsStore();
  const idx = store.jobs.findIndex((j) => j.id === jobId);
  if (idx === -1) return null;
  store.jobs[idx] = { ...store.jobs[idx], ...patch, updatedAt: new Date().toISOString() };
  writeJobsStoreAtomic(store);
  broadcastSseEvent('job', store.jobs[idx]);
  return store.jobs[idx];
}

function enqueueBackgroundJob({ type, chatId, messageId = null, messageHash = '', dedupeKey = '' }, runnerFn) {
  const store = readJobsStore();
  if (dedupeKey) {
    const existing = store.jobs.find((j) => j.dedupeKey === dedupeKey && (j.status === 'queued' || j.status === 'running' || (j.status === 'completed' && !j.appliedToChat)));
    if (existing) return existing;
  }

  const jobId = `job_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
  const now = new Date().toISOString();
  const jobRecord = {
    id: jobId,
    type,
    chatId: String(chatId || 'default'),
    messageId: messageId !== null && messageId !== undefined ? Number(messageId) : null,
    messageHash: String(messageHash || ''),
    dedupeKey: String(dedupeKey || ''),
    status: 'queued',
    appliedToChat: false,
    progressPhase: 'queued',
    progressMessage: 'Sırada bekliyor...',
    createdAt: now,
    updatedAt: now,
    result: null,
    error: null,
  };

  store.jobs.unshift(jobRecord);
  const trimmed = store.jobs.slice(0, 35);
  writeJobsStoreAtomic({ jobs: trimmed });
  pruneOldJobOutputs(trimmed);
  broadcastSseEvent('job', jobRecord);

  // Immediately lock pipeline while queued job is pending so no concurrent route can slip in
  pipelineActiveDepth += 1;
  if (jobStatus.phase === 'idle') updateJobStatus('queued', 'Sırada bekliyor...', 0, 1);

  gpuJobQueuePromise = gpuJobQueuePromise
    .catch(() => {})
    .then(async () => {
      currentActiveJobMeta = { jobId, chatId: jobRecord.chatId };
      updateJobRecord(jobId, { status: 'running', progressPhase: 'starting', progressMessage: 'Başlatılıyor...' });
      try {
        const rawRes = await runnerFn((phase, msg, cur, tot) => {
          updateJobStatus(phase, msg, cur, tot);
          updateJobRecord(jobId, { progressPhase: phase, progressMessage: msg });
        });
        const imagesMeta = [];
        const imgs = Array.isArray(rawRes.images) ? rawRes.images : [];
        for (let i = 0; i < imgs.length; i++) {
          const im = imgs[i];
          const imBuf = im.base64 ? Buffer.from(im.base64, 'base64') : null;
          const fmt = imBuf
            ? detectImageFormat(imBuf, im.comfyFilename)
            : { ext: im.format || 'webp', mime: im.mimeType || 'image/webp' };
          const filename = `${jobId}_p${i + 1}.${fmt.ext}`;
          if (imBuf) {
            fs.writeFileSync(path.join(JOB_OUTPUTS_DIR, filename), imBuf);
          }
          imagesMeta.push({
            filename,
            format: fmt.ext,
            mimeType: fmt.mime,
            urlPath: `/v1/jobs/image/${encodeURIComponent(filename)}`,
            prompt: im.prompt || '',
            rawPrompt: im.rawPrompt || im.prompt || '',
            comfyFilename: im.comfyFilename || '',
            shotType: im.shotType || '',
            cameraAngle: im.cameraAngle || '',
            usedRefEncoder: Boolean(im.usedRefEncoder),
            seed: im.seed ?? null,
            qcReport: im.qcReport || null,
          });
        }
        const cleanResult = {
          ok: true,
          snapshot: rawRes.snapshot || null,
          openingText: rawRes.openingText || '',
          injection: rawRes.injection || '',
          smartSkipped: Boolean(rawRes.smartSkipped),
          skipReason: String(rawRes.skipReason || ''),
          imagesMeta,
        };
        updateJobRecord(jobId, {
          status: 'completed',
          progressPhase: 'completed',
          progressMessage: imagesMeta.length
            ? `${imagesMeta.length} sahne görseli hazır`
            : (cleanResult.smartSkipped ? 'Diyalog turu — yeni çizim gerekmedi' : 'Durum güncellendi'),
          result: cleanResult,
        });
      } catch (err) {
        updateJobRecord(jobId, {
          status: 'failed',
          progressPhase: 'failed',
          progressMessage: String(err?.message || err),
          error: String(err?.message || err),
        });
      } finally {
        currentActiveJobMeta = { jobId: '', chatId: '' };
        pipelineActiveDepth = Math.max(0, pipelineActiveDepth - 1);
        if (pipelineActiveDepth === 0) updateJobStatus('idle', '', 0, 0);
      }
    });

  return jobRecord;
}

function summarizeSceneForVisualGate(reg, scene) {
  if (!scene || typeof scene !== 'object') return '';
  const chars = Array.isArray(scene.characters) ? scene.characters.join(', ') : '';
  const act = normTxt(scene.action_expression || '').slice(0, 110);
  const layout = normTxt(scene.spatial_layout || '').slice(0, 90);
  return `loc=${normTxt(reg?.loc || '')} | chars=[${chars}] | mode=${scene.interaction_mode || 'separate'} | action="${act}" | layout="${layout}"`;
}

function shouldDrawTurnVisuals(cfg, baseReg, nextReg, delta, opts = {}) {
  if (opts?.forceDraw) return { draw: true, reason: 'manual_force' };
  if (cfg?.smartSceneSkip === false) return { draw: true, reason: 'smart_skip_disabled' };
  if ((baseReg?.turn_count || 0) === 0 || !baseReg?.last_drawn_scene || delta?.is_world_setup) {
    return { draw: true, reason: 'first_scene' };
  }
  const prevLoc = String(baseReg?.loc || '').trim().toLowerCase();
  const nextLoc = String(nextReg?.loc || '').trim().toLowerCase();
  if (delta?.location_changed || (prevLoc && nextLoc && prevLoc !== nextLoc)) {
    return { draw: true, reason: 'location_changed' };
  }

  // Compare present cast (entered/left)
  const prevPresent = Object.values(baseReg?.characters || {}).filter((c) => c && c.status !== 'offscreen').map((c) => c.name).sort().join('|');
  const nextPresent = Object.values(nextReg?.characters || {}).filter((c) => c && c.status !== 'offscreen').map((c) => c.name).sort().join('|');
  if (prevPresent !== nextPresent) return { draw: true, reason: 'cast_changed' };

  // Compare character clothing/nudity/outfit state directly between baseReg and nextReg
  for (const [k, nc] of Object.entries(nextReg?.characters || {})) {
    if (!nc || nc.status === 'offscreen') continue;
    const bc = baseReg?.characters?.[k];
    if (!bc) return { draw: true, reason: 'new_character_entered' };
    if (String(bc.nudity_state || 'clothed') !== String(nc.nudity_state || 'clothed')) {
      return { draw: true, reason: 'nudity_state_changed' };
    }
    if (String(bc.active_outfit_id || '') !== String(nc.active_outfit_id || '')) {
      return { draw: true, reason: 'outfit_id_changed' };
    }
  }

  // Any outfit change, undressing, nudity toggle, or body marks change ALWAYS triggers draw
  for (const pc of delta?.present_characters || []) {
    if (pc?.outfit_action && pc.outfit_action !== 'keep') return { draw: true, reason: `outfit_${pc.outfit_action}` };
    if (pc?.wear_add?.length || pc?.wear_remove?.length || pc?.outfit_condition_add?.length || pc?.body_marks_add?.length || pc?.form_revealed) {
      return { draw: true, reason: 'appearance_or_marks_changed' };
    }
  }

  // Fatal outcome, new physical injury, or sharp tension escalation ALWAYS triggers draw
  const nu = delta?.narrative_update;
  if (nu && typeof nu === 'object') {
    if (nu.player_alive === false) return { draw: true, reason: 'player_fatal_outcome' };
    if (Array.isArray(nu.injuries_add) && nu.injuries_add.length > 0) return { draw: true, reason: 'new_injury_sustained' };
    const prevStage = Number(baseReg?.active_tension?.stage || 0);
    const nextStage = Number(nu.tension_stage);
    if (Number.isFinite(nextStage) && nextStage >= 2 && nextStage !== prevStage) {
      return { draw: true, reason: 'tension_escalation_stage_' + nextStage };
    }
  }

  // Explicit/NSFW scene or contact mode shift ALWAYS triggers draw
  const scenes = Array.isArray(delta?.scenes) ? delta.scenes : [];
  if (scenes.some((s) => s?.safety === 'nsfw' || s?.safety === 'explicit')) {
    return { draw: true, reason: 'nsfw_or_explicit' };
  }
  const nextMode = scenes[0]?.interaction_mode || '';
  if (nextMode && baseReg?.last_drawn_interaction && nextMode !== baseReg.last_drawn_interaction) {
    return { draw: true, reason: 'interaction_mode_changed' };
  }

  if (delta?.visual_change === false || scenes.length === 0) {
    return { draw: false, reason: delta?.skip_reason || 'Görsel değişim gerektirmeyen sohbet/diyalog turu' };
  }
  return { draw: true, reason: 'visual_change_true' };
}

async function executeTurnProcessPipeline(cfg, b, onProgress = updateJobStatus) {
  const cid = String(b.chatId || 'default');
  const db = readDb();
  const baseReg = b.prevSnapshot && typeof b.prevSnapshot === 'object'
    ? normalizeRegistry(b.prevSnapshot, cid)
    : getOrCreateChatRegistry(db, cid);
  const aiStoryText = String(b.assistantMessage || b.aiStory || '');
  const userMsgText = String(b.userMessage || '');
  const forceDraw = Boolean(b.forceDraw);
  const shouldRenderImages = cfg.imageGenerationEnabled !== false && (forceDraw || b.generateImages !== false);
  onProgress('pass2', shouldRenderImages ? 'Pass 2 durum & sahne çıkarımı yapılıyor...' : 'Sadece LLM modu: Sahne durumu & hafıza güncelleniyor...', 0, 1);
  const tPass2 = Date.now();
  // Pre-warm ComfyUI capabilities cache in parallel with Pass 2 when images are enabled (zero GPU contention)
  const capsWarmPromise = shouldRenderImages ? detectComfyCapabilities(cfg).catch(() => null) : Promise.resolve(null);
  let pass2Metrics = null;
  const delta = await runPass2Extraction(cfg, baseReg, userMsgText, aiStoryText, String(b.userName || 'Player'), b.characterCard, b.userPersona, {
    forceDraw,
    onMetrics: (m) => { pass2Metrics = m; },
  });
  const pass2Ms = Date.now() - tPass2;
  await capsWarmPromise;
  const nextReg = applyPass2Delta(baseReg, delta, aiStoryText, {
    userMsg: userMsgText,
    userName: b.userName,
    userPersona: b.userPersona,
    characterCard: b.characterCard,
    refereeDecision: b.refereeDecision || null,
  });
  if (b.refereeDecision && typeof b.refereeDecision === 'object') {
    nextReg.last_referee_decision = b.refereeDecision;
    if (b.refereeDecision.fatal_for_player && nextReg.player_state?.alive !== false) {
      nextReg.player_state.alive = false;
      nextReg.player_state.death_reason = normTxt(b.refereeDecision.binding_directive || 'Ölümcül darbe').slice(0, 180);
      nextReg.active_tension.stage = 3;
    }
  }
  synthesizeUserCharacterIfNeeded(nextReg, delta, b.userName, b.userPersona, aiStoryText, userMsgText);
  seedTurnCharactersFromCardSeeds(nextReg, b, delta, aiStoryText, userMsgText);

  // v8.0.0: 0 ms deterministic power/skill fallback for any character whose power fields were omitted by single-call Pass 2 (ZERO extra LLM calls!)
  const unassessedChars = Object.values(nextReg.characters || {})
    .filter((c) => c && !c.power_assessed_by_referee && !c.power_locked && !isPlaceholderPersonaName(c.name) && c.status !== 'offscreen');
  for (const ch of unassessedChars) {
    const cardMatch = b.characterCard?.name && isSameSeedCharacterName(ch.name, b.characterCard.name);
    const assessed = await assessCharacterPowerWithReferee(cfg, {
      ...ch,
      description: ch.is_player ? (b.userPersona?.description || '') : (cardMatch ? (b.characterCard?.description || '') : (ch.personality || '')),
    }, {
      worldLore: nextReg.world?.lore || '',
      cardText: b.characterCard?.description || '',
      personaText: ch.is_player ? (b.userPersona?.description || '') : '',
      storyContext: aiStoryText.slice(0, 600),
      skipLlm: true,
    });
    if (assessed) {
      ch.power_tier = assessed.power_tier;
      ch.combat_role = assessed.combat_role;
      ch.power_basis = assessed.power_basis;
      ch.xp_next = getXpThresholdForTier(ch.power_tier);
      if (assessed.initial_skills?.length && (!ch.skills || !ch.skills.length)) {
        ch.skills = normalizeSkillsList(assessed.initial_skills);
      }
      ch.power_assessed_by_referee = true;
      if (ch.is_player) {
        nextReg.player_state.power_tier = ch.power_tier;
        nextReg.player_state.combat_role = ch.combat_role;
        nextReg.player_state.power_basis = ch.power_basis;
        nextReg.player_state.xp_next = ch.xp_next;
        if (!nextReg.player_state.skills?.length && ch.skills?.length) nextReg.player_state.skills = [...ch.skills];
        nextReg.player_state.power_assessed_by_referee = true;
      }
    }
  }

  const visualGate = shouldRenderImages
    ? shouldDrawTurnVisuals(cfg, baseReg, nextReg, delta, { forceDraw })
    : { draw: false, reason: 'images_disabled' };

  // Safety fallback: if visualGate mandates drawing (e.g. location/cast/outfit changed or forceDraw)
  // but Pass 2 returned empty scenes[], synthesize a clean scene from current registry state.
  if (shouldRenderImages && visualGate.draw && (!Array.isArray(nextReg.scenes) || nextReg.scenes.length === 0)) {
    const presentNames = Object.values(nextReg.characters || {})
      .filter((c) => c && c.status !== 'offscreen')
      .map((c) => c.name)
      .filter(Boolean)
      .slice(0, 4);
    const safety = Object.values(nextReg.characters || {}).some((c) => c && c.status !== 'offscreen' && (c.nudity_state === 'nude' || c.nudity_state === 'partial')) ? 'nsfw' : 'safe';
    nextReg.scenes = [{
      id: `s${nextReg.turn_count}_1`,
      characters: presentNames,
      character_placements: presentNames.map((n) => ({
        name: n,
        position_and_posture: 'present in the scene',
        expression_and_gaze: 'natural expression',
      })),
      extras: [],
      interaction_mode: 'separate',
      safety,
      shot_type: 'medium',
      camera_angle: 'eye-level-profile',
      gaze_direction: '',
      action_expression: delta?.episode_fact || `Characters present at ${nextReg.loc || 'the current location'}`,
      spatial_layout: presentNames.length >= 2 ? `${presentNames[0]} and ${presentNames[1]} together in ${nextReg.loc || 'the scene'}` : '',
      background_details: nextReg.loc || 'detailed story environment',
      lighting_env: 'cinematic lighting',
    }];
  }

  const willDraw = Boolean(shouldRenderImages && visualGate.draw && nextReg.scenes?.length);
  const smartSkipped = Boolean(shouldRenderImages && !willDraw);

  if (!willDraw) {
    nextReg.turns_since_image = Number(baseReg?.turns_since_image || 0) + 1;
  }

  saveChatState(cid, nextReg);
  const imgRes = willDraw
    ? await generateTurnImages(cfg, cid, nextReg, nextReg.scenes, aiStoryText.slice(0, 600), { pass2Ms, pass2Metrics })
    : (onProgress('idle', '', 0, 0), { images: [], hasRefEncoder: false, timings: { pass2Ms, pass2Metrics, smartSkipped, skipReason: visualGate.reason || '', vramUnloadMs: 0, assetsMs: 0, scenesMs: 0, vramFreeMs: 0, renderTotalMs: 0, totalMs: pass2Ms, panelCount: 0, assetsGenerated: 0, uploadsSkipped: 0, uploadsSent: 0, vramStrategy: cfg.vramStrategy || 'smart_16gb', accelerations: [], updatedAt: new Date().toISOString() } });
  if (willDraw && Array.isArray(imgRes.images) && imgRes.images.length > 0) {
    const primaryScene = nextReg.scenes[nextReg.scenes.length - 1];
    nextReg.last_drawn_scene = summarizeSceneForVisualGate(nextReg, primaryScene);
    nextReg.last_drawn_interaction = String(primaryScene?.interaction_mode || 'separate');
    nextReg.turns_since_image = 0;
    saveChatState(cid, nextReg);
  }
  if (!willDraw) lastTurnTimings = imgRes.timings;
  const ctxBlock = buildCurrentStateInjection(nextReg, b.userName, b.userPersona, {
    activeNpcName: b.characterCard?.name || '',
    characterCard: b.characterCard || null,
    userMessage: userMsgText,
  });
  return {
    ok: true,
    imageGenerationEnabled: cfg.imageGenerationEnabled !== false,
    imagesSkipped: !willDraw,
    smartSkipped,
    skipReason: smartSkipped ? (visualGate.reason || '') : '',
    snapshot: nextReg,
    registry: nextReg,
    delta,
    images: imgRes.images,
    timings: imgRes.timings || null,
    injection: ctxBlock,
    contextBlock: ctxBlock,
  };
}

async function executeDirectorStartPipeline(cfg, b, onProgress = updateJobStatus) {
  const cid = String(b.chatId || 'default');
  const ideaText = String(b.idea || b.theme || 'karanlık fantezi').trim() || 'karanlık fantezi';
  onProgress('director', 'Yeni evren ve kadro hazırlanıyor...', 0, 1);
  const dirLm = await resolveTargetLmStudioModel(cfg, { pruneExtras: true });
  const dirBody = {
    temperature: 0.75, max_tokens: 8192,
    messages: [
      { role: 'system', content: 'Uncensored Webtoon RPG World Director for Krea 2. Return ONLY valid JSON matching schema. Visual descriptions in crisp natural English; opening.scene in vivid Turkish.' },
      { role: 'user', content: `Tema: ${ideaText}\nOyuncu: ${b.userName || 'Player'}` },
    ],
    response_format: { type: 'json_schema', json_schema: { name: 'director_krea2_v7', strict: true, schema: DIRECTOR_SCHEMA } },
  };
  if (dirLm.modelId) dirBody.model = dirLm.modelId;
  const r = await fetchWithTimeout(`${cfg.lmStudioUrl}/v1/chat/completions`, {
    method: 'POST', headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(dirBody),
  }, 150_000);
  if (!r.ok) throw new Error(`Director LLM hatası (${r.status})`);
  const dir = JSON.parse(extractBalancedJson((await r.json())?.choices?.[0]?.message?.content || '{}'));
  const reg = createEmptyRegistry(cid);
  reg.lore_initialized = true; reg.world = dir.world || reg.world; reg.loc = normTxt(dir.opening?.loc || 'Başlangıç');
  reg.scenes = dir.opening?.scene_visual ? [dir.opening.scene_visual] : [];
  for (const c of dir.cast || []) {
    const sn = String(c.name || '').trim().replace(/\s+/g, '_');
    if (!sn) continue;
    const wear = ensureFootwear(splitCompoundGarmentPieces(c.wear || []), c, dir.world?.lore || '');
    const now = new Date().toISOString();
    reg.characters[sn] = normalizeCharRecord({
      name: sn, species: 'human', gender_tag: inferGenderTag(c.base_tags, c.gender_tag), base_tags: normTxt(c.base_tags),
      personality: c.personality, secret: c.secret, wear, accessories: c.accessories || [],
      body_sheet: { ...createEmptyBodySheet(c.body_details || c.base_tags), needs_regen: true },
      wardrobe: { outfit_1: { id: 'outfit_1', label: c.outfit_label || 'Başlangıç Kıyafeti', pieces: wear, accessories: c.accessories || [], condition_tags: [], base_image_file: null, current_image_file: null, last_rendered_signature: '', version: 0, needs_regen: true, skip_prev_ref: false, created_at: now, updated_at: now } },
      active_outfit_id: 'outfit_1', is_nude: false, last_loc: reg.loc, status: 'present',
    }, sn);
  }
  reg.turn_count = 1;
  synthesizeUserCharacterIfNeeded(reg, { is_world_setup: true }, b.userName, b.userPersona, dir.opening?.scene || '', ideaText);
  seedTurnCharactersFromCardSeeds(reg, b, { is_world_setup: true }, dir.opening?.scene || '', ideaText);
  saveChatState(cid, reg);
  const shouldRenderImages = cfg.imageGenerationEnabled !== false && b.generateImages !== false;
  const imgRes = shouldRenderImages && reg.scenes.length ? await generateTurnImages(cfg, cid, reg, reg.scenes, dir.opening?.scene || '') : (onProgress('idle', '', 0, 0), { images: [] });
  const ctxBlock = buildCurrentStateInjection(reg, b.userName, b.userPersona);
  return {
    ok: true,
    imageGenerationEnabled: cfg.imageGenerationEnabled !== false,
    imagesSkipped: !shouldRenderImages,
    director: dir,
    openingText: dir.opening?.scene || '',
    snapshot: reg,
    registry: reg,
    images: imgRes.images,
    injection: ctxBlock,
    contextBlock: ctxBlock,
  };
}

let loreBgJob = {
  running: false,
  kind: 'idle',
  projectId: '',
  currentPartIndex: 0,
  totalParts: 0,
  message: '',
  error: '',
  stopRequested: false,
  lastBookId: '',
  entryCount: 0,
  updatedAt: new Date().toISOString(),
};

function setLoreBgJob(patch) {
  loreBgJob = { ...loreBgJob, ...patch, updatedAt: new Date().toISOString() };
  broadcastSseEvent('lore_job', loreBgJob);
}

async function runLoreAllPartsBackground(cfg, { projectId, modelName = '' }) {
  setLoreBgJob({ running: true, kind: 'run_all', projectId, currentPartIndex: 0, totalParts: 0, message: 'Bölümler hazırlanıyor...', error: '', stopRequested: false });
  try {
    const initDb = readLoreDb();
    const projInit = initDb.projects.find((p) => p.id === projectId);
    if (!projInit) throw new Error('Lore projesi bulunamadı.');
    const guide = initDb.guides.find((g) => g.id === projInit.guideId) || initDb.guides[0] || createDefaultGuideTemplate();
    const parsed = parseGuideStructure(guide.systemPrompt);
    const total = Math.max(projInit.parts?.length || 0, parsed.sections.length);
    setLoreBgJob({ totalParts: total });

    for (let i = 0; i < total; i++) {
      if (loreBgJob.stopRequested) {
        setLoreBgJob({ running: false, kind: 'paused', message: 'Kullanıcı tarafından duraklatıldı.' });
        updateJobStatus('idle', '', 0, 0);
        return;
      }
      const loreDb = readLoreDb();
      const proj = loreDb.projects.find((p) => p.id === projectId);
      if (!proj) break;
      const existingPart = proj.parts?.[i];
      if (existingPart?.content && existingPart.content.trim().length > 60) continue;

      const sec = parsed.sections[i] || { title: existingPart?.title || `Kısım ${i + 1}` };
      setLoreBgJob({ currentPartIndex: i, message: `Otomatik Üretim (${i + 1}/${total}): ${sec.title} yazılıyor...` });
      updateJobStatus('lore_part', `Lore Forge: ${sec.title} yazılıyor...`, i + 1, total);

      const previousSummaries = (proj.parts || [])
        .slice(0, i)
        .filter((p) => p?.summary || p?.content)
        .map((p) => ({ title: p.title, summary: p.summary || String(p.content || '').slice(0, 700) }));

      const msgs = buildPartGenerationMessages({
        worldTitle: proj.title || 'Yeni Evren',
        seedPrompt: proj.seedPrompt || '',
        guideText: guide.systemPrompt,
        partIndex: i,
        continuityAnchor: proj.continuityAnchor || '',
        previousSummaries,
        existingContent: existingPart?.content || '',
        expandMode: false,
        customInstruction: '',
        language: proj.language || 'Türkçe',
      });
      const result = await callLmStudioForLore(cfg, msgs, { modelName: modelName || proj.modelName || '', temperature: 0.75 });
      let summary = '';
      let anchorDelta = '';
      try {
        updateJobStatus('lore_anchor', `Lore Forge: Kısım ${i + 1} kanon çıpası güncelleniyor...`, i + 1, total);
        const sumMsgs = buildSummaryAndAnchorUpdateMessages({ partTitle: sec.title, partContent: result.text, currentAnchor: proj.continuityAnchor || '' });
        const sumRes = await callLmStudioForLore(cfg, sumMsgs, { modelName: modelName || proj.modelName || '', temperature: 0.35 });
        summary = sumRes.text;
        const deltaMatch = sumRes.text.match(/YENİ KANON EKLERİ:?([\s\S]*)$/i);
        if (deltaMatch) anchorDelta = deltaMatch[1].trim();
      } catch {}

      const freshDb = readLoreDb();
      const pIdx = freshDb.projects.findIndex((p) => p.id === projectId);
      if (pIdx >= 0 && freshDb.projects[pIdx].parts?.[i]) {
        freshDb.projects[pIdx].parts[i] = {
          ...freshDb.projects[pIdx].parts[i],
          content: result.text,
          summary: summary || result.text.slice(0, 700),
          wordCount: countWords(result.text),
          charCount: result.text.length,
          status: 'awaiting_approval',
          updatedAt: new Date().toISOString(),
        };
        if (anchorDelta) {
          freshDb.projects[pIdx].continuityAnchor = `${freshDb.projects[pIdx].continuityAnchor || ''}\n\n[${sec.title}]\n${anchorDelta}`.trim();
        }
        freshDb.projects[pIdx].updatedAt = new Date().toISOString();
        writeLoreDbAtomic(freshDb);
      }
    }
    setLoreBgJob({ running: false, kind: 'completed', message: 'Tüm Lore bölümleri tamamlandı!' });
  } catch (err) {
    setLoreBgJob({ running: false, kind: 'failed', error: String(err?.message || err), message: 'Hata: ' + String(err?.message || err) });
  } finally {
    updateJobStatus('idle', '', 0, 0);
  }
}

async function runLoreCompileBackground(cfg, b) {
  setLoreBgJob({ running: true, kind: 'compile', projectId: String(b.projectId || ''), currentPartIndex: 0, totalParts: 0, message: 'SillyTavern Lorebook derleniyor...', error: '', lastBookId: '', entryCount: 0 });
  try {
    const loreDb = readLoreDb();
    const proj = b.projectId ? loreDb.projects.find((p) => p.id === b.projectId) : null;
    const rawParts = Array.isArray(b.parts) && b.parts.length ? b.parts : (proj?.parts || []);
    const parts = rawParts.filter((p) => String(p?.content || '').trim().length > 0);
    if (!parts.length) throw new Error('Derlenecek en az bir dolu lore bölümü gerekli.');
    const worldTitle = sanitizeBookFilename(b.bookName || b.worldTitle || proj?.title || 'Yeni_Lorebook');
    const guideId = b.guideId || proj?.guideId;
    const guide = loreDb.guides.find((g) => g.id === guideId) || loreDb.guides[0] || createDefaultGuideTemplate();
    const parsedGuide = parseGuideStructure(b.guideText || guide.systemPrompt);
    const deterministicOnly = b.deterministicOnly === true || b.useLlm === false;
    const modelName = String(b.modelName || b.model || proj?.modelName || '').trim();
    const compiledEntries = [];
    let nextUid = 0;
    setLoreBgJob({ totalParts: parts.length });

    for (let i = 0; i < parts.length; i++) {
      const p = parts[i];
      const secMeta = parsedGuide.sections[p.index ?? i] || {};
      setLoreBgJob({ currentPartIndex: i, message: `SillyTavern World Info derleniyor (${i + 1}/${parts.length}): ${p.title || `Kısım ${i + 1}`}...` });
      updateJobStatus('lore_compile', `SillyTavern World Info derleniyor (${i + 1}/${parts.length}): ${p.title || `Kısım ${i + 1}`}...`, i + 1, parts.length);
      let partEntries = [];
      if (!deterministicOnly) {
        try {
          const msgs = buildCompilePartToWorldInfoMessages({
            worldTitle, partIndex: i, totalParts: parts.length, partTitle: p.title || `Kısım ${i + 1}`, partContent: p.content,
            suggestedConstant: secMeta.suggestedConstant, defaultPosition: secMeta.defaultPosition, defaultOrder: secMeta.defaultOrder, defaultSticky: secMeta.defaultSticky,
          });
          const llmRes = await callLmStudioForLore(cfg, msgs, { modelName, jsonMode: true });
          const parsedJson = extractJsonObjectFromText(llmRes.text);
          const rawArr = Array.isArray(parsedJson?.entries) ? parsedJson.entries : (parsedJson?.entries && typeof parsedJson.entries === 'object' ? Object.values(parsedJson.entries) : []);
          if (rawArr.length > 0) {
            partEntries = rawArr.filter((e) => e && String(e.content || '').trim().length > 0).map((e, idx) => normalizeSillyTavernEntry({ ...e, uid: nextUid + idx, displayIndex: nextUid + idx }, nextUid + idx));
          }
        } catch (compileErr) {
          console.warn('[Sidecar Lore Compile Fallback]', compileErr?.message || compileErr);
        }
      }
      if (partEntries.length === 0) {
        partEntries = fallbackCompilePartDeterministic({
          partTitle: p.title || `Kısım ${i + 1}`, partContent: p.content, startUid: nextUid,
          suggestedConstant: secMeta.suggestedConstant, defaultPosition: secMeta.defaultPosition, defaultOrder: secMeta.defaultOrder, defaultSticky: secMeta.defaultSticky,
        });
      }
      for (const entry of partEntries) {
        entry.uid = nextUid;
        entry.displayIndex = nextUid;
        compiledEntries.push(entry);
        nextUid++;
      }
    }

    const freshDb = readLoreDb();
    const now = new Date().toISOString();
    const stats = computeLorebookStats(compiledEntries);
    const bookId = String(b.bookId || `book_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`);
    const existingIdx = freshDb.library.findIndex((x) => x.id === bookId || sanitizeBookFilename(x.bookName).toLowerCase() === worldTitle.toLowerCase());
    const record = {
      id: existingIdx >= 0 ? freshDb.library[existingIdx].id : bookId,
      bookName: worldTitle,
      description: String(b.description || `${parts.length} kısımlı Omnibus Lore Bible`).trim(),
      seedPrompt: String(b.seedPrompt || proj?.seedPrompt || '').trim(),
      sourceProjectId: b.projectId || null,
      sourceOrigin: 'forge',
      entries: compiledEntries,
      ...stats,
      createdAt: existingIdx >= 0 ? freshDb.library[existingIdx].createdAt : now,
      updatedAt: now,
    };
    if (existingIdx >= 0) freshDb.library[existingIdx] = record;
    else freshDb.library.unshift(record);
    if (proj) {
      const pIdx = freshDb.projects.findIndex((x) => x.id === proj.id);
      if (pIdx >= 0) {
        freshDb.projects[pIdx].compiledBookId = record.id;
        freshDb.projects[pIdx].status = 'compiled';
        freshDb.projects[pIdx].updatedAt = now;
      }
    }
    writeLoreDbAtomic(freshDb);
    if (b.writeToST !== false) {
      try { writeLorebookToSillyTavern(__dirname, worldTitle, compiledEntries); } catch {}
    }
    setLoreBgJob({ running: false, kind: 'compiled', message: `Lorebook derlendi (${compiledEntries.length} girdi).`, lastBookId: record.id, entryCount: compiledEntries.length });
  } catch (err) {
    setLoreBgJob({ running: false, kind: 'failed', error: String(err?.message || err), message: 'Derleme hatası: ' + String(err?.message || err) });
  } finally {
    updateJobStatus('idle', '', 0, 0);
  }
}

// ============================================================================
// HTTP Server
// ============================================================================
const corsHeaders = (extra = {}) => ({
  'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Methods': 'GET,POST,PUT,DELETE,OPTIONS',
  'Access-Control-Allow-Headers': 'Content-Type, Access-Control-Request-Private-Network', 'Access-Control-Allow-Private-Network': 'true', ...extra,
});
const sendJson = (res, status, data) => {
  res.writeHead(status, corsHeaders({ 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' }));
  res.end(JSON.stringify(data));
};
const readJsonBody = (req) => new Promise((resolve, reject) => {
  const chunks = [];
  req.on('data', (c) => chunks.push(c));
  req.on('end', () => { try { const t = Buffer.concat(chunks).toString('utf8'); resolve(t ? JSON.parse(t) : {}); } catch (e) { reject(e); } });
  req.on('error', reject);
});

const server = http.createServer(async (req, res) => {
  if (req.method === 'OPTIONS') { res.writeHead(204, corsHeaders()); res.end(); return; }
  try {
    const reqUrl = new URL(req.url || '/', `http://127.0.0.1:${PORT}`);
    const db = readDb();

    if ((reqUrl.pathname === '/' || reqUrl.pathname === '/vault') && req.method === 'GET') {
      res.writeHead(200, corsHeaders({ 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-store' }));
      res.end(renderSidecarHtml()); return;
    }
    if (reqUrl.pathname === '/health' && req.method === 'GET') {
      const caps = await detectComfyCapabilities(db.config);
      let lmOk = false;
      try { lmOk = (await fetchWithTimeout(`${db.config.lmStudioUrl}/api/v0/models`, {}, 2500)).ok; } catch {}
      const store = readJobsStore();
      const pendingAckCount = store.jobs.filter((j) => j.status === 'completed' && !j.appliedToChat).length;
      const activeJobCount = store.jobs.filter((j) => j.status === 'queued' || j.status === 'running').length;
      sendJson(res, 200, {
        ok: true, version: readPackageVersion(), engine: 'krea2', port: PORT, lmStudioReachable: lmOk,
        comfyReachable: caps.comfyReachable, comfyKrea2RefInstalled: Boolean(caps.hasKrea2RefEncoder || caps.hasAltKrea2Encoder),
        comfyKrea2Ready: Boolean(caps.comfyReachable && caps.unetMatched && caps.clipMatched && caps.vaeMatched && caps.hasKrea2ClipType),
        comfyKrea2RefLoraMatched: caps.refLoraMatched, clipIsFp8Warning: caps.clipIsFp8Warning,
        imageGenerationEnabled: db.config.imageGenerationEnabled !== false,
        networkInfo: getSidecarNetworkInfo(), activeJobCount, pendingAckCount,
      }); return;
    }
    if (reqUrl.pathname === '/v1/status' && req.method === 'GET') {
      const store = readJobsStore();
      const activeJobCount = store.jobs.filter((j) => j.status === 'queued' || j.status === 'running').length;
      const pendingAckCount = store.jobs.filter((j) => j.status === 'completed' && !j.appliedToChat).length;
      const locked = isPipelineLocked() || activeJobCount > 0;
      sendJson(res, 200, {
        ...jobStatus,
        busy: locked,
        pipelineLocked: locked,
        activeJobCount,
        pendingAckCount,
        imageGenerationEnabled: db.config.imageGenerationEnabled !== false,
        imageFormat: db.config.imageFormat || 'webp',
        lastOffloadHealth,
        lastTurnTimings,
        lastPass2Metrics: lastPass2Metrics || readPass2Traces()[0] || null,
        loreJob: loreBgJob,
      }); return;
    }
    if (reqUrl.pathname === '/v1/events' && req.method === 'GET') {
      res.writeHead(200, corsHeaders({ 'Content-Type': 'text/event-stream; charset=utf-8', 'Cache-Control': 'no-cache, no-transform', 'Connection': 'keep-alive' }));
      res.write(`event: status\ndata: ${JSON.stringify(jobStatus)}\n\n`);
      sseClients.add(res);
      const hb = setInterval(() => { try { res.write(': ping\n\n'); } catch {} }, 15000);
      req.on('close', () => { clearInterval(hb); sseClients.delete(res); });
      return;
    }
    if (reqUrl.pathname === '/v1/loras' && req.method === 'GET') {
      const caps = await detectComfyCapabilities(db.config, { forceRefresh: reqUrl.searchParams.get('refresh') === '1' });
      sendJson(res, 200, { ok: true, comfyReachable: caps.comfyReachable, hasLoraLoader: caps.hasLoraLoader, hasLoraLoaderModelOnly: caps.hasLoraLoaderModelOnly, loras: caps.availableLoras, activeLoras: normalizeActiveLoras(db.config.activeLoras) }); return;
    }
    if (reqUrl.pathname === '/v1/diagnostics' && req.method === 'GET') {
      const caps = await detectComfyCapabilities(db.config, { forceRefresh: true });
      let lmStudioReachable = false; let lmModelsCount = 0; let lmVlmModels = []; let lmLoadedModels = []; let lmAllModels = [];
      try {
        const r = await fetchWithTimeout(`${db.config.lmStudioUrl}/api/v0/models`, {}, 3000);
        if (r.ok) {
          lmStudioReachable = true;
          const list = ((await r.json())?.data || []);
          lmModelsCount = list.length;
          lmAllModels = list.map((m) => ({ id: m.id, state: m.state || 'not-loaded', isVlm: isVlmModel(m) })).filter((m) => m.id);
          lmVlmModels = list.filter(isVlmModel).map((m) => m.id).filter(Boolean);
          lmLoadedModels = list.filter((m) => m.state === 'loaded').map((m) => m.id).filter(Boolean);
        }
      } catch {}
      const offloadHealth = await inspectLmStudioOffloadHealth(db.config).catch(() => lastOffloadHealth);
      sendJson(res, 200, {
        ...caps,
        lmStudioReachable,
        lmModelsCount,
        lmVlmModels,
        lmLoadedModels,
        lmAllModels,
        lmVisionReady: lmVlmModels.length > 0,
        imageFormat: db.config.imageFormat || 'webp',
        webpQuality: db.config.webpQuality ?? 88,
        strictOffloadBarrier: db.config.strictOffloadBarrier !== false,
        autoReloadLmOnGpu: db.config.autoReloadLmOnGpu !== false,
        pipelineLocked: isPipelineLocked(),
        lastOffloadHealth: offloadHealth,
        effectiveWeightDtype: resolveEffectiveWeightDtype(db.config, caps),
        uploadCacheSize: comfyUploadCache.size,
        lastTurnTimings,
        lastPass2Metrics: lastPass2Metrics || readPass2Traces()[0] || null,
        networkInfo: getSidecarNetworkInfo(),
      }); return;
    }
    if (reqUrl.pathname === '/v1/system/free-vram' && req.method === 'POST') {
      const b = await readJsonBody(req).catch(() => ({}));
      const out = await runSerializedComfyJob(async () => {
        updateJobStatus('vram_free', 'VRAM temizleniyor (ComfyUI + LM Studio)...', 0, 1);
        const before = await readComfyMemStats(db.config);
        await freeComfyVram(db.config, { force: true, forceFull: true });
        if (b.unloadLm !== false) {
          await unloadLmStudioModels(db.config, { force: true, strict: false });
        }
        const after = await readComfyMemStats(db.config);
        return { ok: true, before, after };
      });
      sendJson(res, 200, out); return;
    }
    if (reqUrl.pathname === '/v1/system/reload-llm-gpu' && req.method === 'POST') {
      const b = await readJsonBody(req).catch(() => ({}));
      const out = await runSerializedComfyJob(async () => {
        updateJobStatus('vram_free', 'ComfyUI VRAM boşaltılıyor...', 0, 2);
        const before = await readComfyMemStats(db.config);
        await freeComfyVram(db.config, { force: true, forceFull: true });
        updateJobStatus('unloading_llm', 'Mevcut LLM oturumu sıfırlanıyor...', 1, 2);
        await unloadLmStudioModels(db.config, { force: true, strict: false });
        updateJobStatus('reloading_llm', 'LLM tam GPU VRAM\'e yükleniyor...', 2, 2);
        const reloadRes = await reloadLmStudioOnGpu(db.config, {
          force: true,
          modelKey: String(b.modelKey || '').trim(),
          contextLength: Number(b.contextLength) || 0,
        });
        const after = await readComfyMemStats(db.config);
        return { ok: reloadRes.ok, before, after, reload: reloadRes, offloadHealth: lastOffloadHealth };
      });
      sendJson(res, 200, out); return;
    }
    if (reqUrl.pathname === '/v1/config' && req.method === 'GET') { sendJson(res, 200, { config: db.config }); return; }
    if (reqUrl.pathname === '/v1/config' && req.method === 'PUT') {
      const inc = await readJsonBody(req);
      const saved = saveConfigUpdate((prev) => ({ ...prev, ...inc, activeLoras: inc.activeLoras !== undefined ? normalizeActiveLoras(inc.activeLoras) : prev.activeLoras }));
      sendJson(res, 200, { ok: true, config: saved }); return;
    }
    if (reqUrl.pathname === '/v1/chats' && req.method === 'GET') {
      const out = {};
      for (const cid of Object.keys(db.chats || {})) out[cid] = getOrCreateChatRegistry(db, cid);
      sendJson(res, 200, { chats: out }); return;
    }
    if (reqUrl.pathname.startsWith('/v1/assets/') && req.method === 'GET') {
      const p = path.join(REFS_DIR, path.basename(decodeURIComponent(reqUrl.pathname.slice('/v1/assets/'.length))));
      if (!fs.existsSync(p)) { sendJson(res, 404, { error: 'Asset not found' }); return; }
      res.writeHead(200, corsHeaders({ 'Content-Type': getMimeTypeForFile(p), 'Cache-Control': 'no-store' }));
      fs.createReadStream(p).pipe(res); return;
    }
    if (reqUrl.pathname === '/v1/debug/traces' && req.method === 'GET') {
      const traces = readDebugTraces();
      sendJson(res, 200, { ok: true, limit: DEBUG_TRACES_LIMIT, count: traces.length, traces, lastPass2Metrics }); return;
    }
    if (reqUrl.pathname === '/v1/debug/pass2-metrics' && req.method === 'GET') {
      const traces = readPass2Traces();
      sendJson(res, 200, {
        ok: true,
        limit: PASS2_TRACES_LIMIT,
        count: traces.length,
        latest: traces[0] || lastPass2Metrics || null,
        traces,
        lastTurnTimings,
        modelCapabilities: Object.fromEntries(pass2ReasoningProfileCache.entries()),
      }); return;
    }
    if (reqUrl.pathname === '/v1/debug/pass2-clear' && req.method === 'POST') {
      clearPass2Traces();
      sendJson(res, 200, { ok: true, count: 0 }); return;
    }
    if (reqUrl.pathname.startsWith('/v1/debug/image/') && req.method === 'GET') {
      const p = path.join(DEBUG_IMAGES_DIR, path.basename(decodeURIComponent(reqUrl.pathname.slice('/v1/debug/image/'.length))));
      if (!fs.existsSync(p)) { sendJson(res, 404, { error: 'Debug image not found' }); return; }
      res.writeHead(200, corsHeaders({ 'Content-Type': getMimeTypeForFile(p), 'Cache-Control': 'no-store' }));
      fs.createReadStream(p).pipe(res); return;
    }
    if (reqUrl.pathname === '/v1/debug/clear' && req.method === 'POST') { clearDebugTraces(); sendJson(res, 200, { ok: true }); return; }
    if (reqUrl.pathname === '/v1/context-block' && req.method === 'POST') {
      const b = await readJsonBody(req);
      const cid = String(b.chatId || 'default');
      const dbReg = db.chats?.[cid] ? normalizeRegistry(db.chats[cid], cid) : null;
      const usePrevSnap = Boolean(b.prevSnapshot && typeof b.prevSnapshot === 'object' && (Object.keys(b.prevSnapshot.characters || {}).length > 0 || (b.prevSnapshot.turn_count || 0) > 0 || b.prevSnapshot.loc));
      const reg = usePrevSnap ? normalizeRegistry(b.prevSnapshot, cid) : getOrCreateChatRegistry(db, cid);
      if (dbReg?.revived_at && reg.player_state?.alive === false && (!b.prevSnapshot?.revived_at || dbReg.revived_at > b.prevSnapshot.revived_at)) {
        reg.player_state = normalizePlayerState(dbReg.player_state);
        reg.active_tension = normalizeActiveTension(dbReg.active_tension);
        reg.revived_at = dbReg.revived_at;
      }
      // v8.0.0: 0 ms deterministic Turn-0 initial player power calibration (zero LLM calls in /v1/context-block!)
      if ((reg.turn_count || 0) === 0 && !reg.player_state?.power_assessed_by_referee && b.userPersona?.description) {
        try {
          const pName = !isPlaceholderPersonaName(b.userPersona?.name)
            ? String(b.userPersona.name).trim()
            : (!isPlaceholderPersonaName(b.userName) ? String(b.userName).trim() : 'Player');
          const assessedPlayer = await assessCharacterPowerWithReferee(db.config, {
            name: pName,
            is_player: true,
            description: b.userPersona.description,
          }, {
            worldLore: reg.world?.lore || '',
            cardText: b.characterCard?.description || '',
            personaText: b.userPersona.description || '',
            skipLlm: true,
          });
          if (assessedPlayer) {
            reg.player_state.power_tier = assessedPlayer.power_tier;
            reg.player_state.combat_role = assessedPlayer.combat_role;
            reg.player_state.power_basis = assessedPlayer.power_basis;
            reg.player_state.xp_next = getXpThresholdForTier(assessedPlayer.power_tier);
            if (!reg.player_state.skills?.length && assessedPlayer.initial_skills?.length) {
              reg.player_state.skills = normalizeSkillsList(assessedPlayer.initial_skills);
            }
            reg.player_state.power_assessed_by_referee = true;
            saveChatState(cid, reg);
          }
        } catch {}
      }
      const injection = buildCurrentStateInjection(reg, b.userName, b.userPersona, {
        activeNpcName: b.characterCard?.name || '',
        characterCard: b.characterCard || null,
        userMessage: b.userMessage || '',
      });
      if (b.evaluateReferee && isPipelineLocked()) {
        sendJson(res, 200, {
          ok: true,
          busy: true,
          pipelineLocked: true,
          phase: jobStatus.phase,
          message: jobStatus.message || 'Aktif işlem sürüyor...',
          injection,
          block: injection,
          refereeInjection: '',
          refereeDecision: null,
          registry: reg,
          snapshot: reg,
        });
        return;
      }
      let refereeDecision = null;
      let refereeInjection = '';
      let tensionMutated = false;
      if (b.evaluateReferee) {
        const gate = shouldTriggerHybridReferee(reg, b.userMessage || '', db.config);
        if (gate.trigger) {
          // v8.0.0: 0 ms deterministic rule engine — runs immediately without LLM or GPU lock!
          refereeDecision = await runHybridThreatReferee(db.config, reg, {
            userMessage: b.userMessage || '',
            userName: b.userName,
            userPersona: b.userPersona,
            characterCard: b.characterCard,
            recentMessages: b.recentMessages,
          });
          if (refereeDecision) {
            const nextTurnNum = (reg.turn_count || 0) + 1;
            if (refereeDecision.triggered) {
              if (refereeDecision.fatal_for_player) {
                reg.active_tension = {
                  ...reg.active_tension,
                  stage: 3,
                  opponent_name: normTxt(refereeDecision.opponent_name || reg.active_tension.opponent_name || '').slice(0, 64),
                  opponent_role: normTxt(refereeDecision.opponent_role || reg.active_tension.opponent_role || '').slice(0, 64),
                  opponent_power_tier: Math.round(clampNum(refereeDecision.opponent_power_tier || reg.active_tension.opponent_power_tier, 1, 5, 2)),
                  threat_weapon_or_means: normTxt(refereeDecision.threat_weapon_or_means || reg.active_tension.threat_weapon_or_means || 'ölümcül darbe').slice(0, 80),
                  explicit_warning_given: true,
                  post_warning_violations: Math.max(reg.active_tension.post_warning_violations || 0, Number(refereeDecision.post_warning_violations || 0)),
                  updated_turn: nextTurnNum,
                };
                tensionMutated = true;
              } else if (refereeDecision.category === 'tactical_escape') {
                const escStage = Math.max(0, Math.round(Number(refereeDecision.stage ?? 0)));
                reg.active_tension.stage = escStage;
                if (escStage === 0) {
                  reg.active_tension.explicit_warning_given = false;
                  reg.active_tension.post_warning_violations = 0;
                }
                reg.active_tension.updated_turn = nextTurnNum;
                tensionMutated = true;
              } else if (Number(refereeDecision.stage) >= 2) {
                reg.active_tension = {
                  ...reg.active_tension,
                  stage: Math.max(reg.active_tension.stage || 0, Math.round(Number(refereeDecision.stage))),
                  opponent_name: normTxt(refereeDecision.opponent_name || reg.active_tension.opponent_name || '').slice(0, 64),
                  opponent_role: normTxt(refereeDecision.opponent_role || reg.active_tension.opponent_role || '').slice(0, 64),
                  opponent_power_tier: Math.round(clampNum(refereeDecision.opponent_power_tier || reg.active_tension.opponent_power_tier, 1, 5, 2)),
                  threat_weapon_or_means: normTxt(refereeDecision.threat_weapon_or_means || reg.active_tension.threat_weapon_or_means || 'silahlı tehdit').slice(0, 80),
                  explicit_warning_given: Boolean(refereeDecision.explicit_warning_given ?? true),
                  post_warning_violations: Math.max(reg.active_tension.post_warning_violations || 0, Number(refereeDecision.post_warning_violations || 0)),
                  reason: normTxt(reg.active_tension.reason || refereeDecision.binding_directive || '').slice(0, 160),
                  updated_turn: nextTurnNum,
                };
                tensionMutated = true;
              }
              if (tensionMutated) saveChatState(cid, reg);
            }
            const userLabel = !isPlaceholderPersonaName(b.userPersona?.name)
              ? String(b.userPersona.name).trim()
              : (!isPlaceholderPersonaName(b.userName) ? String(b.userName).trim() : 'Player');
            refereeInjection = buildRefereeDepth0Block(refereeDecision, userLabel);
          }
        }
      }
      const finalInjection = tensionMutated
        ? buildCurrentStateInjection(reg, b.userName, b.userPersona, {
            activeNpcName: b.characterCard?.name || '',
            characterCard: b.characterCard || null,
            userMessage: b.userMessage || '',
          })
        : injection;
      sendJson(res, 200, { ok: true, busy: false, pipelineLocked: isPipelineLocked(), injection: finalInjection, block: finalInjection, refereeInjection, refereeDecision, registry: reg, snapshot: reg }); return;
    }
    if (reqUrl.pathname === '/v1/chat/memory-action' && req.method === 'POST') {
      const b = await readJsonBody(req);
      const cid = String(b.chatId || 'default');
      const reg = getOrCreateChatRegistry(db, cid);
      const act = String(b.action || '');
      if (act === 'revive_player') {
        reg.player_state.alive = true;
        reg.player_state.death_reason = '';
        reg.player_state.condition = '';
        reg.player_state.injuries = (reg.player_state.injuries || []).filter((i) => i.severity !== 'critical' && i.severity !== 'severe');
        reg.last_referee_decision = null;
        reg.revived_at = new Date().toISOString();
        reg.active_tension = createEmptyActiveTension();
      } else if (act === 'clear_injuries') {
        reg.player_state.injuries = [];
        reg.player_state.condition = '';
      } else if (act === 'remove_injury' && b.injuryId) {
        reg.player_state.injuries = reg.player_state.injuries.filter((i) => i.id !== b.injuryId);
      } else if (act === 'clear_tension') {
        reg.active_tension = createEmptyActiveTension();
      } else if (act === 'set_power_tier') {
        reg.player_state.power_tier = Math.round(clampNum(b.powerTier, 1, 5, 2));
        reg.player_state.combat_role = roleForPowerTier(reg.player_state.power_tier, reg.player_state.combat_role);
        reg.player_state.xp_next = getXpThresholdForTier(reg.player_state.power_tier);
        const pChar = Object.values(reg.characters || {}).find((c) => c && c.is_player);
        if (pChar) {
          pChar.power_tier = reg.player_state.power_tier;
          pChar.combat_role = reg.player_state.combat_role;
          pChar.xp_next = reg.player_state.xp_next;
          pChar.power_locked = true;
        }
      } else if (act === 'set_char_power_tier' && b.charName) {
        const key = findCanonicalCharKey(reg.characters, b.charName);
        if (key && reg.characters[key]) {
          const nextRole = ['civilian', 'combatant', 'elite', 'boss'].includes(b.combatRole) ? b.combatRole : reg.characters[key].combat_role;
          reg.characters[key].combat_role = nextRole || 'combatant';
          reg.characters[key].power_tier = Math.round(clampNum(b.powerTier, 1, 5, 3));
          reg.characters[key].xp_next = getXpThresholdForTier(reg.characters[key].power_tier);
          reg.characters[key].power_locked = b.lockPower !== false;
          if (reg.characters[key].is_player) {
            reg.player_state.power_tier = reg.characters[key].power_tier;
            reg.player_state.combat_role = reg.characters[key].combat_role;
            reg.player_state.xp_next = reg.characters[key].xp_next;
          }
        }
      } else if (act === 'assess_char_power') {
        const key = b.charName ? findCanonicalCharKey(reg.characters, b.charName) : null;
        const targetChar = key ? reg.characters[key] : Object.values(reg.characters || {}).find((c) => c && c.is_player) || null;
        const subject = targetChar || { name: b.charName || 'Oyuncu', is_player: !b.charName, wear: [], props: [] };
        const assessed = await runSerializedComfyJob(
          () => assessCharacterPowerWithReferee(db.config, subject, { worldLore: reg.world?.lore || '', storyContext: (reg.episode_facts || []).slice(-4).map((f) => f.summary).join(' ') }),
          `Hakem güç analizi: ${subject.name}`
        );
        if (assessed) {
          if (targetChar) {
            targetChar.power_tier = assessed.power_tier;
            targetChar.combat_role = assessed.combat_role;
            targetChar.power_basis = assessed.power_basis;
            targetChar.xp_next = getXpThresholdForTier(assessed.power_tier);
            if (assessed.initial_skills?.length && (!targetChar.skills?.length || b.overwriteSkills)) {
              targetChar.skills = normalizeSkillsList(assessed.initial_skills);
            }
            targetChar.power_assessed_by_referee = true;
            targetChar.power_locked = false;
          }
          if (!b.charName || targetChar?.is_player) {
            reg.player_state.power_tier = assessed.power_tier;
            reg.player_state.combat_role = assessed.combat_role;
            reg.player_state.power_basis = assessed.power_basis;
            reg.player_state.xp_next = getXpThresholdForTier(assessed.power_tier);
            if (assessed.initial_skills?.length && (!reg.player_state.skills?.length || b.overwriteSkills)) {
              reg.player_state.skills = normalizeSkillsList(assessed.initial_skills);
            }
            reg.player_state.power_assessed_by_referee = true;
          }
        }
      } else if (act === 'delete_memory' && b.memoryId) {
        reg.key_memories = reg.key_memories.filter((m) => m.id !== b.memoryId);
      } else if (act === 'delete_witness' && b.witnessId) {
        reg.social_ledger.witness_records = reg.social_ledger.witness_records.filter((w) => w.id !== b.witnessId);
      }
      saveChatState(cid, reg);
      sendJson(res, 200, { ok: true, registry: reg }); return;
    }
    if (reqUrl.pathname === '/v1/turn/sync-history' && req.method === 'POST') {
      const b = await readJsonBody(req);
      const cid = String(b.chatId || 'default');
      if (b.snapshot && typeof b.snapshot === 'object') {
        saveChatState(cid, normalizeRegistry(b.snapshot, cid));
      } else if ((Array.isArray(b.messages) && b.messages.length === 0) || b.snapshot === null) {
        if (db.chats[cid]) { delete db.chats[cid]; writeDbAtomic(db); }
      }
      sendJson(res, 200, { ok: true }); return;
    }
    if (reqUrl.pathname === '/v1/jobs' && req.method === 'GET') {
      const chatIdFilter = reqUrl.searchParams.get('chatId') || '';
      const pendingOnly = reqUrl.searchParams.get('pendingOnly') === '1';
      let list = readJobsStore().jobs;
      if (chatIdFilter) list = list.filter((j) => j.chatId === chatIdFilter);
      if (pendingOnly) {
        list = list.filter((j) => j.status === 'queued' || j.status === 'running' || (j.status === 'completed' && !j.appliedToChat));
      }
      sendJson(res, 200, { ok: true, jobs: list }); return;
    }
    if (reqUrl.pathname.startsWith('/v1/jobs/image/') && req.method === 'GET') {
      const safeFile = path.basename(decodeURIComponent(reqUrl.pathname.slice('/v1/jobs/image/'.length)));
      const p = path.join(JOB_OUTPUTS_DIR, safeFile);
      if (!safeFile || !fs.existsSync(p)) { sendJson(res, 404, { error: 'Job image not found' }); return; }
      res.writeHead(200, corsHeaders({ 'Content-Type': getMimeTypeForFile(p), 'Cache-Control': 'no-store' }));
      fs.createReadStream(p).pipe(res); return;
    }
    const jobAckMatch = reqUrl.pathname.match(/^\/v1\/jobs\/([^/]+)\/ack$/);
    if (jobAckMatch && req.method === 'POST') {
      const jobId = decodeURIComponent(jobAckMatch[1]);
      const updated = updateJobRecord(jobId, { appliedToChat: true });
      if (!updated) { sendJson(res, 404, { error: 'Job not found' }); return; }
      sendJson(res, 200, { ok: true, job: updated }); return;
    }
    const jobGetMatch = reqUrl.pathname.match(/^\/v1\/jobs\/([^/]+)$/);
    if (jobGetMatch && req.method === 'GET') {
      const jobId = decodeURIComponent(jobGetMatch[1]);
      const job = readJobsStore().jobs.find((j) => j.id === jobId);
      if (!job) { sendJson(res, 404, { error: 'Job not found' }); return; }
      sendJson(res, 200, { ok: true, job }); return;
    }
    if (reqUrl.pathname === '/v1/jobs/turn-process' && req.method === 'POST') {
      const b = await readJsonBody(req);
      const cid = String(b.chatId || 'default');
      const msgId = b.messageId !== undefined && b.messageId !== null ? Number(b.messageId) : null;
      const msgHash = String(b.messageHash || '');
      const dedupeKey = msgId !== null ? `turn::${cid}::${msgId}::${msgHash}` : '';
      const job = enqueueBackgroundJob({ type: 'turn_process', chatId: cid, messageId: msgId, messageHash: msgHash, dedupeKey }, (onProg) =>
        executeTurnProcessPipeline(readDb().config, b, onProg)
      );
      sendJson(res, 202, { ok: true, jobId: job.id, job }); return;
    }
    if (reqUrl.pathname === '/v1/jobs/turn-redraw' && req.method === 'POST') {
      const b = await readJsonBody(req);
      const cid = String(b.chatId || 'default');
      const msgId = b.messageId !== undefined && b.messageId !== null ? Number(b.messageId) : null;
      const job = enqueueBackgroundJob({ type: 'turn_redraw', chatId: cid, messageId: msgId, messageHash: String(b.messageHash || '') }, async () => {
        const curDb = readDb();
        const reg = b.snapshot && typeof b.snapshot === 'object' ? normalizeRegistry(b.snapshot, cid) : getOrCreateChatRegistry(curDb, cid);
        if (!reg.scenes?.length) throw new Error('Aktif sahne bulunamadı');
        const imgRes = await generateTurnImages(curDb.config, cid, reg, reg.scenes, String(b.storyContext || ''));
        return { ok: true, snapshot: reg, images: imgRes.images };
      });
      sendJson(res, 202, { ok: true, jobId: job.id, job }); return;
    }
    if (reqUrl.pathname === '/v1/jobs/director-start' && req.method === 'POST') {
      const b = await readJsonBody(req);
      const cid = String(b.chatId || 'default');
      const job = enqueueBackgroundJob({ type: 'director_start', chatId: cid }, (onProg) =>
        executeDirectorStartPipeline(readDb().config, b, onProg)
      );
      sendJson(res, 202, { ok: true, jobId: job.id, job }); return;
    }
    if (reqUrl.pathname === '/v1/turn/process' && req.method === 'POST') {
      const b = await readJsonBody(req);
      if (b.async === true) {
        const cid = String(b.chatId || 'default');
        const msgId = b.messageId !== undefined && b.messageId !== null ? Number(b.messageId) : null;
        const msgHash = String(b.messageHash || '');
        const dedupeKey = msgId !== null ? `turn::${cid}::${msgId}::${msgHash}` : '';
        const job = enqueueBackgroundJob({ type: 'turn_process', chatId: cid, messageId: msgId, messageHash: msgHash, dedupeKey }, (onProg) =>
          executeTurnProcessPipeline(readDb().config, b, onProg)
        );
        sendJson(res, 202, { ok: true, jobId: job.id, job }); return;
      }
      const result = await runSerializedComfyJob(() => executeTurnProcessPipeline(readDb().config, b, updateJobStatus));
      sendJson(res, 200, result); return;
    }
    if (reqUrl.pathname === '/v1/turn/redraw' && req.method === 'POST') {
      const b = await readJsonBody(req);
      const cid = String(b.chatId || 'default');
      if (b.async === true) {
        const msgId = b.messageId !== undefined && b.messageId !== null ? Number(b.messageId) : null;
        const job = enqueueBackgroundJob({ type: 'turn_redraw', chatId: cid, messageId: msgId, messageHash: String(b.messageHash || '') }, async () => {
          const curDb = readDb();
          const reg = b.snapshot && typeof b.snapshot === 'object' ? normalizeRegistry(b.snapshot, cid) : getOrCreateChatRegistry(curDb, cid);
          if (!reg.scenes?.length) throw new Error('Aktif sahne bulunamadı');
          const imgRes = await generateTurnImages(curDb.config, cid, reg, reg.scenes, String(b.storyContext || ''));
          return { ok: true, snapshot: reg, images: imgRes.images };
        });
        sendJson(res, 202, { ok: true, jobId: job.id, job }); return;
      }
      const out = await runSerializedComfyJob(async () => {
        const curDb = readDb();
        const reg = b.snapshot && typeof b.snapshot === 'object'
          ? normalizeRegistry(b.snapshot, cid)
          : getOrCreateChatRegistry(curDb, cid);
        if (!reg.scenes?.length) return { errStatus: 400, error: 'Aktif sahne bulunamadı' };
        const imgRes = await generateTurnImages(curDb.config, cid, reg, reg.scenes, String(b.storyContext || ''));
        return { ok: true, snapshot: reg, registry: reg, images: imgRes.images };
      });
      if (out?.errStatus) { sendJson(res, out.errStatus, { error: out.error }); return; }
      sendJson(res, 200, out); return;
    }
    if (reqUrl.pathname === '/v1/director/start' && req.method === 'POST') {
      const b = await readJsonBody(req);
      if (b.async === true) {
        const cid = String(b.chatId || 'default');
        const job = enqueueBackgroundJob({ type: 'director_start', chatId: cid }, (onProg) =>
          executeDirectorStartPipeline(readDb().config, b, onProg)
        );
        sendJson(res, 202, { ok: true, jobId: job.id, job }); return;
      }
      const result = await runSerializedComfyJob(() => executeDirectorStartPipeline(readDb().config, b, updateJobStatus));
      sendJson(res, 200, result); return;
    }
    if (reqUrl.pathname === '/v1/character/regen-body' && req.method === 'POST') {
      const b = await readJsonBody(req);
      const cid = String(b.chatId || 'default');
      const out = await runSerializedComfyJob(async () => {
        const curDb = readDb();
        const reg = getOrCreateChatRegistry(curDb, cid);
        const key = findCanonicalCharKey(reg.characters, b.charName);
        if (!key) return { errStatus: 404, error: 'Karakter bulunamadı' };
        reg.characters[key].body_sheet.needs_regen = true; reg.characters[key].body_sheet.skip_prev_ref = true;
        const caps = await detectComfyCapabilities(curDb.config);
        try {
          updateJobStatus('unloading_llm', 'LM Studio VRAM\'den boşaltılıyor...', 0, 1);
          await unloadLmStudioModels(curDb.config);
          await ensureAssetsForTurn(curDb.config, cid, reg, [key], caps, { preferBodyRef: true });
        } finally {
          updateJobStatus('vram_free', 'ComfyUI VRAM temizleniyor...', 1, 1);
          await freeComfyVram(curDb.config);
          if (curDb.config.autoReloadLmOnGpu !== false && curDb.config.vramStrategy !== 'keep_resident' && lastUnloadedLmModel?.key) {
            updateJobStatus('reloading_llm', 'LLM tam GPU VRAM\'e geri yükleniyor...', 1, 1);
            try { await reloadLmStudioOnGpu(curDb.config); } catch {}
          }
        }
        return { ok: true, character: reg.characters[key], snapshot: reg, registry: reg };
      });
      if (out?.errStatus) { sendJson(res, out.errStatus, { error: out.error }); return; }
      sendJson(res, 200, out); return;
    }
    if (reqUrl.pathname === '/v1/character/regen-outfit' && req.method === 'POST') {
      const b = await readJsonBody(req);
      const cid = String(b.chatId || 'default');
      const out = await runSerializedComfyJob(async () => {
        const curDb = readDb();
        const reg = getOrCreateChatRegistry(curDb, cid);
        const key = findCanonicalCharKey(reg.characters, b.charName);
        if (!key) return { errStatus: 404, error: 'Karakter bulunamadı' };
        const ch = reg.characters[key];
        const o = ch.wardrobe?.[b.outfitId || ch.active_outfit_id];
        if (!o) return { errStatus: 404, error: 'Kıyafet bulunamadı' };
        if (b.revertToOriginal) { o.condition_tags = []; o.skip_prev_ref = true; o.base_image_file = null; }
        o.needs_regen = true; ch.active_outfit_id = o.id; ch.is_nude = false; ch.wear = [...o.pieces];
        const caps = await detectComfyCapabilities(curDb.config);
        try {
          updateJobStatus('unloading_llm', 'LM Studio VRAM\'den boşaltılıyor...', 0, 1);
          await unloadLmStudioModels(curDb.config);
          await ensureAssetsForTurn(curDb.config, cid, reg, [key], caps);
        } finally {
          updateJobStatus('vram_free', 'ComfyUI VRAM temizleniyor...', 1, 1);
          await freeComfyVram(curDb.config);
          if (curDb.config.autoReloadLmOnGpu !== false && curDb.config.vramStrategy !== 'keep_resident' && lastUnloadedLmModel?.key) {
            updateJobStatus('reloading_llm', 'LLM tam GPU VRAM\'e geri yükleniyor...', 1, 1);
            try { await reloadLmStudioOnGpu(curDb.config); } catch {}
          }
        }
        return { ok: true, character: ch, snapshot: reg, registry: reg };
      });
      if (out?.errStatus) { sendJson(res, out.errStatus, { error: out.error }); return; }
      sendJson(res, 200, out); return;
    }
    if (reqUrl.pathname === '/v1/character/select-outfit' && req.method === 'POST') {
      const b = await readJsonBody(req);
      const cid = String(b.chatId || 'default');
      const reg = getOrCreateChatRegistry(db, cid);
      const key = findCanonicalCharKey(reg.characters, b.charName);
      if (!key) { sendJson(res, 404, { error: 'Karakter bulunamadı' }); return; }
      const ch = reg.characters[key];
      if (b.isNude) { ch.is_nude = true; ch.active_outfit_id = null; ch.wear = []; ch.outfit_modified = false; }
      else if (b.outfitId && ch.wardrobe?.[b.outfitId]) { ch.is_nude = false; ch.active_outfit_id = b.outfitId; ch.wear = [...ch.wardrobe[b.outfitId].pieces]; }
      saveChatState(cid, reg);
      sendJson(res, 200, { ok: true, character: ch, snapshot: reg, registry: reg }); return;
    }
    if (reqUrl.pathname === '/v1/character/create-outfit' && req.method === 'POST') {
      const b = await readJsonBody(req);
      const cid = String(b.chatId || 'default');
      const reg = getOrCreateChatRegistry(db, cid);
      const key = findCanonicalCharKey(reg.characters, b.charName);
      if (!key) { sendJson(res, 404, { error: 'Karakter bulunamadı' }); return; }
      const ch = reg.characters[key];
      const pieces = ensureFootwear(splitCompoundGarmentPieces(String(b.pieces || '').split(',').map(normTxt).filter(Boolean)), ch);
      const n = Object.keys(ch.wardrobe || {}).length + 1;
      const label = String(b.label || `Kıyafet ${n}`).trim();
      const slug = slugifyId(label, `outfit_${n}`);
      const id = ch.wardrobe[slug] ? `${slug}_${n}` : slug;
      const now = new Date().toISOString();
      ch.wardrobe[id] = { id, label, pieces, accessories: [...(ch.accessories || [])], condition_tags: [], base_image_file: null, current_image_file: null, last_rendered_signature: '', version: 0, needs_regen: true, skip_prev_ref: false, created_at: now, updated_at: now };
      ch.active_outfit_id = id; ch.is_nude = false; ch.wear = [...pieces];
      saveChatState(cid, reg);
      if (b.generateNow !== false) {
        const out = await runSerializedComfyJob(async () => {
          const curDb = readDb();
          const curReg = getOrCreateChatRegistry(curDb, cid);
          const caps = await detectComfyCapabilities(curDb.config);
          try {
            updateJobStatus('unloading_llm', 'LM Studio VRAM\'den boşaltılıyor...', 0, 1);
            await unloadLmStudioModels(curDb.config);
            await ensureAssetsForTurn(curDb.config, cid, curReg, [key], caps);
          } finally {
            updateJobStatus('vram_free', 'ComfyUI VRAM temizleniyor...', 1, 1);
            await freeComfyVram(curDb.config);
            if (curDb.config.autoReloadLmOnGpu !== false && curDb.config.vramStrategy !== 'keep_resident' && lastUnloadedLmModel?.key) {
              updateJobStatus('reloading_llm', 'LLM tam GPU VRAM\'e geri yükleniyor...', 1, 1);
              try { await reloadLmStudioOnGpu(curDb.config); } catch {}
            }
          }
          return { ok: true, character: curReg.characters[key], snapshot: curReg, registry: curReg };
        });
        sendJson(res, 200, out); return;
      }
      sendJson(res, 200, { ok: true, character: ch, snapshot: reg, registry: reg }); return;
    }
    if (reqUrl.pathname === '/v1/character/upsert-profile' && req.method === 'POST') {
      const b = await readJsonBody(req);
      const cid = String(b.chatId || 'default');
      const reg = getOrCreateChatRegistry(db, cid);
      const rawName = String(b.charName || '').trim().replace(/\s+/g, '_');
      if (!rawName) { sendJson(res, 400, { error: 'Karakter adı gerekli' }); return; }
      const key = findCanonicalCharKey(reg.characters, rawName) || rawName;
      const prev = reg.characters[key];
      const baseTags = normTxt(b.baseTags || prev?.base_tags || '');
      const bodyTags = normTxt(b.bodyTags || prev?.body_sheet?.body_tags || baseTags);
      const gTag = inferGenderTag(baseTags, b.genderTag || prev?.gender_tag || '');
      if (!prev) {
        const wear = splitCompoundGarmentPieces(String(b.wearPieces || '').split(',').map(normTxt).filter(Boolean));
        const now = new Date().toISOString();
        const wardrobe = wear.length ? { outfit_1: { id: 'outfit_1', label: String(b.outfitLabel || 'Varsayılan Kıyafet').trim(), pieces: ensureFootwear(wear, { gender_tag: gTag }), accessories: [], condition_tags: [], base_image_file: null, current_image_file: null, last_rendered_signature: '', version: 0, needs_regen: true, skip_prev_ref: false, created_at: now, updated_at: now } } : {};
        reg.characters[key] = normalizeCharRecord({ name: key, species: 'human', gender_tag: gTag, base_tags: baseTags, body_sheet: { ...createEmptyBodySheet(bodyTags), needs_regen: true }, wardrobe, active_outfit_id: wear.length ? 'outfit_1' : null, is_nude: !wear.length, status: 'present' }, key);
      } else {
        prev.gender_tag = gTag; prev.base_tags = baseTags; prev.body_sheet.body_tags = bodyTags;
        if (b.regenerateBody) { prev.body_sheet.needs_regen = true; prev.body_sheet.skip_prev_ref = true; }
      }
      saveChatState(cid, reg);
      if (b.generateNow) {
        const out = await runSerializedComfyJob(async () => {
          const curDb = readDb();
          const curReg = getOrCreateChatRegistry(curDb, cid);
          const caps = await detectComfyCapabilities(curDb.config);
          try {
            updateJobStatus('unloading_llm', 'LM Studio VRAM\'den boşaltılıyor...', 0, 1);
            await unloadLmStudioModels(curDb.config);
            await ensureAssetsForTurn(curDb.config, cid, curReg, [key], caps);
          } finally {
            updateJobStatus('vram_free', 'ComfyUI VRAM temizleniyor...', 1, 1);
            await freeComfyVram(curDb.config);
            if (curDb.config.autoReloadLmOnGpu !== false && curDb.config.vramStrategy !== 'keep_resident' && lastUnloadedLmModel?.key) {
              updateJobStatus('reloading_llm', 'LLM tam GPU VRAM\'e geri yükleniyor...', 1, 1);
              try { await reloadLmStudioOnGpu(curDb.config); } catch {}
            }
          }
          return { ok: true, character: curReg.characters[key], snapshot: curReg, registry: curReg };
        });
        sendJson(res, 200, out); return;
      }
      sendJson(res, 200, { ok: true, character: reg.characters[key], snapshot: reg, registry: reg }); return;
    }

    // ========================================================================
    // Lore Forge & SillyTavern World Info Routes (/v1/lore/*)
    // ========================================================================
    if (reqUrl.pathname === '/v1/lore/state' && req.method === 'GET') {
      const loreDb = readLoreDb();
      const { library, stWorldsInfo, stCharacters, playerPersonas, activePlayerAvatar } = buildMergedLoreLibrary(loreDb);
      let lmModels = [];
      try {
        const r = await fetchWithTimeout(`${db.config.lmStudioUrl}/api/v0/models`, {}, 2500);
        if (r.ok) {
          const list = (await r.json())?.data || [];
          lmModels = list.map((m) => ({ id: m.id, state: m.state || 'not-loaded' })).filter((m) => m.id);
        }
      } catch {}
      sendJson(res, 200, {
        ok: true,
        guides: loreDb.guides,
        projects: loreDb.projects,
        library,
        stWorldsInfo,
        stCharacters,
        playerPersonas,
        activePlayerAvatar,
        lmModels,
        activationRev: loreActivationRev,
        lastActivatedLorebookName,
        lastCreatedCard: lastCreatedCardMeta,
        lastActivatedPlayer: lastActivatedPlayerMeta,
      });
      return;
    }

    if (reqUrl.pathname === '/v1/lore/active-meta' && req.method === 'GET') {
      const stInfo = readSillyTavernActiveWorlds(__dirname);
      const activeList = stInfo.globalSelect || [];
      const personaScan = scanSillyTavernUserPersonas(__dirname);
      const activePersonaObj = (personaScan.personas || []).find((p) => p.isActive) || null;
      const activePlayer = activePersonaObj
        ? {
            avatarFilename: activePersonaObj.avatarFilename,
            name: activePersonaObj.name,
            linkedWorld: activePersonaObj.linkedWorld || '',
            personaDescription: activePersonaObj.personaDescription || '',
            forgeMeta: activePersonaObj.hasForgeMeta
              ? {
                  cardMode: 'player',
                  genderTag: activePersonaObj.genderTag || '',
                  visualBaseTags: activePersonaObj.visualBaseTags || '',
                  visualBodyDetails: activePersonaObj.visualBodyDetails || '',
                  initialOutfitLabel: activePersonaObj.initialOutfitLabel || '',
                  initialWearPieces: activePersonaObj.initialWearPieces || [],
                  clothedRefAssetFile: activePersonaObj.clothedRefAssetFile || '',
                  bodyRefAssetFile: activePersonaObj.bodyRefAssetFile || '',
                  initialPowerTier: activePersonaObj.initialPowerTier || null,
                  initialCombatRole: activePersonaObj.initialCombatRole || '',
                  initialPowerBasis: activePersonaObj.initialPowerBasis || '',
                  initialSkills: activePersonaObj.initialSkills || [],
                  visualPortraitPrompt: activePersonaObj.visualPortraitPrompt || '',
                }
              : null,
          }
        : null;
      sendJson(res, 200, {
        ok: true,
        activationRev: loreActivationRev,
        lastActivatedLorebookName,
        lastActivatedBookName: lastActivatedLorebookName,
        lastCreatedCard: lastCreatedCardMeta,
        lastActivatedPlayer: lastActivatedPlayerMeta,
        activePlayerAvatar: personaScan.activeAvatar,
        activePlayer,
        globalSelect: activeList,
        activeGlobalWorlds: activeList,
        found: stInfo.found,
      });
      return;
    }

    if (reqUrl.pathname === '/v1/lore/jobs/status' && req.method === 'GET') {
      sendJson(res, 200, { ok: true, loreJob: loreBgJob });
      return;
    }

    if (reqUrl.pathname === '/v1/lore/jobs/run-all' && req.method === 'POST') {
      const b = await readJsonBody(req);
      const projectId = String(b.projectId || '').trim();
      if (!projectId) { sendJson(res, 400, { error: 'Proje kimliği (projectId) gerekli.' }); return; }
      if (loreBgJob.running) {
        sendJson(res, 202, { ok: true, alreadyRunning: true, loreJob: loreBgJob });
        return;
      }
      void runLoreAllPartsBackground(readDb().config, {
        projectId,
        modelName: String(b.modelName || b.model || '').trim(),
      });
      sendJson(res, 202, { ok: true, started: true, loreJob: loreBgJob });
      return;
    }

    if (reqUrl.pathname === '/v1/lore/jobs/pause' && req.method === 'POST') {
      if (loreBgJob.running) {
        setLoreBgJob({ stopRequested: true, message: 'Mevcut bölüm tamamlandıktan sonra duraklatılacak...' });
      }
      sendJson(res, 200, { ok: true, loreJob: loreBgJob });
      return;
    }

    if (reqUrl.pathname === '/v1/lore/jobs/compile' && req.method === 'POST') {
      const b = await readJsonBody(req);
      if (loreBgJob.running) {
        sendJson(res, 202, { ok: true, alreadyRunning: true, loreJob: loreBgJob });
        return;
      }
      void runLoreCompileBackground(readDb().config, b);
      sendJson(res, 202, { ok: true, started: true, loreJob: loreBgJob });
      return;
    }

    if (reqUrl.pathname === '/v1/lore/guides' && req.method === 'POST') {
      const b = await readJsonBody(req);
      const loreDb = readLoreDb();
      const now = new Date().toISOString();
      if (b.resetDefault) {
        const freshDef = createDefaultGuideTemplate();
        const idx = loreDb.guides.findIndex((g) => g.id === freshDef.id);
        if (idx >= 0) loreDb.guides[idx] = freshDef;
        else loreDb.guides.unshift(freshDef);
        writeLoreDbAtomic(loreDb);
        sendJson(res, 200, { ok: true, guide: freshDef, guides: loreDb.guides });
        return;
      }
      const id = String(b.id || `guide_${Date.now()}`).trim();
      const name = String(b.name || 'Özel Lore Rehberi').trim().slice(0, 120);
      const systemPrompt = String(b.systemPrompt ?? b.content ?? '').trim();
      if (!systemPrompt) { sendJson(res, 400, { error: 'Sistem rehberi metni boş olamaz.' }); return; }
      const existingIdx = loreDb.guides.findIndex((g) => g.id === id);
      const record = {
        id,
        name,
        description: String(b.description || '').trim().slice(0, 240),
        isDefault: existingIdx >= 0 ? Boolean(loreDb.guides[existingIdx].isDefault) : false,
        systemPrompt,
        updatedAt: now,
      };
      if (existingIdx >= 0) loreDb.guides[existingIdx] = record;
      else loreDb.guides.push(record);
      writeLoreDbAtomic(loreDb);
      sendJson(res, 200, { ok: true, guide: record, guides: loreDb.guides });
      return;
    }

    if (reqUrl.pathname.startsWith('/v1/lore/guides/') && req.method === 'DELETE') {
      const id = decodeURIComponent(reqUrl.pathname.slice('/v1/lore/guides/'.length));
      const loreDb = readLoreDb();
      const target = loreDb.guides.find((g) => g.id === id);
      if (target?.isDefault) { sendJson(res, 400, { error: 'Varsayılan rehber silinemez, dilerseniz düzenleyebilir veya sıfırlayabilirsiniz.' }); return; }
      loreDb.guides = loreDb.guides.filter((g) => g.id !== id);
      writeLoreDbAtomic(loreDb);
      sendJson(res, 200, { ok: true, guides: loreDb.guides });
      return;
    }

    if (reqUrl.pathname === '/v1/lore/projects' && req.method === 'POST') {
      const b = await readJsonBody(req);
      const loreDb = readLoreDb();
      const now = new Date().toISOString();
      const id = String(b.id || `proj_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`);
      const existingIdx = loreDb.projects.findIndex((p) => p.id === id);
      const guide = loreDb.guides.find((g) => g.id === b.guideId) || loreDb.guides[0] || createDefaultGuideTemplate();
      const parsedGuide = parseGuideStructure(b.guideText || guide.systemPrompt);

      let parts = Array.isArray(b.parts) && b.parts.length
        ? b.parts
        : parsedGuide.sections.map((sec) => ({
            index: sec.index,
            id: sec.id,
            title: sec.title,
            instructions: sec.instructions,
            status: 'pending',
            content: '',
            summary: '',
            wordCount: 0,
            charCount: 0,
          }));

      const prev = existingIdx >= 0 ? loreDb.projects[existingIdx] : null;
      const project = {
        id,
        title: String(b.title || prev?.title || 'Yeni Evren').trim(),
        seedPrompt: String(b.seedPrompt ?? prev?.seedPrompt ?? '').trim(),
        language: String(b.language || prev?.language || 'Türkçe').trim(),
        engine: b.engine === 'gemini' ? 'gemini' : 'lmstudio',
        modelName: String(b.modelName ?? prev?.modelName ?? '').trim(),
        mode: b.mode === 'step' ? 'step' : 'auto',
        guideId: guide.id,
        status: b.status || prev?.status || 'draft',
        outline: String(b.outline ?? prev?.outline ?? ''),
        continuityAnchor: String(b.continuityAnchor ?? prev?.continuityAnchor ?? ''),
        parts,
        compiledBookId: b.compiledBookId !== undefined ? b.compiledBookId : (prev?.compiledBookId || null),
        createdAt: prev?.createdAt || now,
        updatedAt: now,
      };
      if (existingIdx >= 0) loreDb.projects[existingIdx] = project;
      else loreDb.projects.unshift(project);
      writeLoreDbAtomic(loreDb);
      sendJson(res, 200, { ok: true, project, projects: loreDb.projects });
      return;
    }

    if (reqUrl.pathname.startsWith('/v1/lore/projects/') && req.method === 'DELETE') {
      const id = decodeURIComponent(reqUrl.pathname.slice('/v1/lore/projects/'.length));
      const loreDb = readLoreDb();
      loreDb.projects = loreDb.projects.filter((p) => p.id !== id);
      writeLoreDbAtomic(loreDb);
      sendJson(res, 200, { ok: true, projects: loreDb.projects });
      return;
    }

    if (reqUrl.pathname === '/v1/lore/generate-outline' && req.method === 'POST') {
      const b = await readJsonBody(req);
      const loreDb = readLoreDb();
      const proj = b.projectId ? loreDb.projects.find((p) => p.id === b.projectId) : null;
      const guideId = b.guideId || proj?.guideId;
      const guide = loreDb.guides.find((g) => g.id === guideId) || loreDb.guides[0] || createDefaultGuideTemplate();
      const guideText = String(b.guideText || guide.systemPrompt);
      const seedPrompt = String(b.seedPrompt || proj?.seedPrompt || '').trim();
      if (!seedPrompt) { sendJson(res, 400, { error: 'Başlangıç cümlesi (seed prompt) gerekli.' }); return; }
      const worldTitle = String(b.worldTitle || b.title || proj?.title || '').trim();
      const modelName = String(b.modelName || b.model || proj?.modelName || '').trim();
      updateJobStatus('lore_outline', 'Lore Forge: Evren iskeleti ve süreklilik çıpası hazırlanıyor...', 0, 1);
      try {
        const msgs = buildOutlineMessages({ worldTitle, seedPrompt, guideText, language: b.language || proj?.language || 'Türkçe' });
        const result = await callLmStudioForLore(db.config, msgs, { modelName, temperature: 0.72 });
        if (proj) {
          const freshDb = readLoreDb();
          const pIdx = freshDb.projects.findIndex((p) => p.id === proj.id);
          if (pIdx >= 0) {
            freshDb.projects[pIdx].outline = result.text;
            freshDb.projects[pIdx].continuityAnchor = result.text;
            freshDb.projects[pIdx].updatedAt = new Date().toISOString();
            writeLoreDbAtomic(freshDb);
          }
        }
        sendJson(res, 200, {
          ok: true,
          outline: result.text,
          continuityAnchor: result.text,
          model: result.model,
          sections: parseGuideStructure(guideText).sections,
        });
      } finally {
        updateJobStatus('idle', '', 0, 0);
      }
      return;
    }

    if (reqUrl.pathname === '/v1/lore/generate-part' && req.method === 'POST') {
      const b = await readJsonBody(req);
      const loreDb = readLoreDb();
      const proj = b.projectId ? loreDb.projects.find((p) => p.id === b.projectId) : null;
      const guideId = b.guideId || proj?.guideId;
      const guide = loreDb.guides.find((g) => g.id === guideId) || loreDb.guides[0] || createDefaultGuideTemplate();
      const guideText = String(b.guideText || guide.systemPrompt);
      const parsed = parseGuideStructure(guideText);
      const partIndex = Math.max(0, Math.min(parsed.sections.length - 1, Number(b.partIndex || 0)));
      const sec = parsed.sections[partIndex];
      const worldTitle = String(b.worldTitle || b.title || proj?.title || 'Yeni Evren');
      const seedPrompt = String(b.seedPrompt || proj?.seedPrompt || '');
      const continuityAnchor = String(b.continuityAnchor ?? proj?.continuityAnchor ?? '');
      const previousSummaries = Array.isArray(b.previousSummaries)
        ? b.previousSummaries
        : (proj?.parts || [])
            .slice(0, partIndex)
            .filter((p) => p?.summary || p?.content)
            .map((p) => ({ title: p.title, summary: p.summary || String(p.content || '').slice(0, 700) }));
      const existingContent = String(b.existingContent ?? proj?.parts?.[partIndex]?.content ?? '');
      const expandMode = Boolean(b.expandMode || b.expand);
      const modelName = String(b.modelName || b.model || proj?.modelName || '').trim();
      updateJobStatus('lore_part', `Lore Forge: ${sec.title} yazılıyor...`, partIndex + 1, parsed.sections.length);
      try {
        const msgs = buildPartGenerationMessages({
          worldTitle,
          seedPrompt,
          guideText,
          partIndex,
          continuityAnchor,
          previousSummaries,
          existingContent,
          expandMode,
          customInstruction: String(b.customInstruction || ''),
          language: String(b.language || proj?.language || 'Türkçe'),
        });
        const result = await callLmStudioForLore(db.config, msgs, { modelName, temperature: 0.75 });
        let summary = '';
        let anchorDelta = '';
        if (b.skipSummary !== true) {
          try {
            updateJobStatus('lore_anchor', `Lore Forge: Kısım ${partIndex + 1} kanon çıpası güncelleniyor...`, partIndex + 1, parsed.sections.length);
            const sumMsgs = buildSummaryAndAnchorUpdateMessages({
              partTitle: sec.title,
              partContent: result.text,
              currentAnchor: continuityAnchor,
            });
            const sumRes = await callLmStudioForLore(db.config, sumMsgs, { modelName, temperature: 0.35 });
            summary = sumRes.text;
            const deltaMatch = sumRes.text.match(/YENİ KANON EKLERİ:?([\s\S]*)$/i);
            if (deltaMatch) anchorDelta = deltaMatch[1].trim();
          } catch {}
        }
        const finalSummary = summary || result.text.slice(0, 700);
        const wc = countWords(result.text);
        if (proj) {
          const freshDb = readLoreDb();
          const pIdx = freshDb.projects.findIndex((p) => p.id === proj.id);
          if (pIdx >= 0 && Array.isArray(freshDb.projects[pIdx].parts) && freshDb.projects[pIdx].parts[partIndex]) {
            freshDb.projects[pIdx].parts[partIndex] = {
              ...freshDb.projects[pIdx].parts[partIndex],
              content: result.text,
              summary: finalSummary,
              wordCount: wc,
              charCount: result.text.length,
              status: 'awaiting_approval',
              updatedAt: new Date().toISOString(),
            };
            if (anchorDelta) {
              freshDb.projects[pIdx].continuityAnchor = `${freshDb.projects[pIdx].continuityAnchor || ''}\n\n[${sec.title}]\n${anchorDelta}`.trim();
            }
            freshDb.projects[pIdx].updatedAt = new Date().toISOString();
            writeLoreDbAtomic(freshDb);
          }
        }
        sendJson(res, 200, {
          ok: true,
          partIndex,
          title: sec.title,
          content: result.text,
          summary: finalSummary,
          anchorDelta,
          wordCount: wc,
          charCount: result.text.length,
          model: result.model,
        });
      } finally {
        updateJobStatus('idle', '', 0, 0);
      }
      return;
    }

    if (reqUrl.pathname === '/v1/lore/compile' && req.method === 'POST') {
      const b = await readJsonBody(req);
      const loreDb = readLoreDb();
      const proj = b.projectId ? loreDb.projects.find((p) => p.id === b.projectId) : null;
      const rawParts = Array.isArray(b.parts) && b.parts.length ? b.parts : (proj?.parts || []);
      const parts = rawParts.filter((p) => String(p?.content || '').trim().length > 0);
      if (!parts.length) { sendJson(res, 400, { error: 'Derlenecek en az bir dolu lore bölümü gerekli.' }); return; }
      const worldTitle = sanitizeBookFilename(b.bookName || b.worldTitle || proj?.title || 'Yeni_Lorebook');
      const guideId = b.guideId || proj?.guideId;
      const guide = loreDb.guides.find((g) => g.id === guideId) || loreDb.guides[0] || createDefaultGuideTemplate();
      const parsedGuide = parseGuideStructure(b.guideText || guide.systemPrompt);
      const deterministicOnly = b.deterministicOnly === true || b.useLlm === false;
      const modelName = String(b.modelName || b.model || proj?.modelName || '').trim();
      const compiledEntries = [];
      let nextUid = 0;

      try {
        for (let i = 0; i < parts.length; i++) {
          const p = parts[i];
          const secMeta = parsedGuide.sections[p.index ?? i] || {};
          updateJobStatus('lore_compile', `SillyTavern World Info derleniyor (${i + 1}/${parts.length}): ${p.title || `Kısım ${i + 1}`}...`, i + 1, parts.length);
          let partEntries = [];
          if (!deterministicOnly) {
            try {
              const msgs = buildCompilePartToWorldInfoMessages({
                worldTitle,
                partIndex: i,
                totalParts: parts.length,
                partTitle: p.title || `Kısım ${i + 1}`,
                partContent: p.content,
                suggestedConstant: secMeta.suggestedConstant,
                defaultPosition: secMeta.defaultPosition,
                defaultOrder: secMeta.defaultOrder,
                defaultSticky: secMeta.defaultSticky,
              });
              const llmRes = await callLmStudioForLore(db.config, msgs, { modelName, jsonMode: true });
              const parsedJson = extractJsonObjectFromText(llmRes.text);
              const rawArr = Array.isArray(parsedJson?.entries)
                ? parsedJson.entries
                : (parsedJson?.entries && typeof parsedJson.entries === 'object' ? Object.values(parsedJson.entries) : []);
              if (rawArr.length > 0) {
                partEntries = rawArr
                  .filter((e) => e && String(e.content || '').trim().length > 0)
                  .map((e, idx) => normalizeSillyTavernEntry({ ...e, uid: nextUid + idx, displayIndex: nextUid + idx }, nextUid + idx));
              }
            } catch (compileErr) {
              console.warn('[Sidecar Lore Compile Fallback]', compileErr?.message || compileErr);
            }
          }
          if (partEntries.length === 0) {
            partEntries = fallbackCompilePartDeterministic({
              partTitle: p.title || `Kısım ${i + 1}`,
              partContent: p.content,
              startUid: nextUid,
              suggestedConstant: secMeta.suggestedConstant,
              defaultPosition: secMeta.defaultPosition,
              defaultOrder: secMeta.defaultOrder,
              defaultSticky: secMeta.defaultSticky,
            });
          }
          for (const entry of partEntries) {
            entry.uid = nextUid;
            entry.displayIndex = nextUid;
            compiledEntries.push(entry);
            nextUid++;
          }
        }

        const now = new Date().toISOString();
        const stats = computeLorebookStats(compiledEntries);
        const bookId = String(b.bookId || `book_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`);
        const existingIdx = loreDb.library.findIndex((x) => x.id === bookId || sanitizeBookFilename(x.bookName).toLowerCase() === worldTitle.toLowerCase());
        const record = {
          id: existingIdx >= 0 ? loreDb.library[existingIdx].id : bookId,
          bookName: worldTitle,
          description: String(b.description || `${parts.length} kısımlı Omnibus Lore Bible`).trim(),
          seedPrompt: String(b.seedPrompt || proj?.seedPrompt || '').trim(),
          sourceProjectId: b.projectId || null,
          sourceOrigin: 'forge',
          entries: compiledEntries,
          ...stats,
          createdAt: existingIdx >= 0 ? loreDb.library[existingIdx].createdAt : now,
          updatedAt: now,
        };
        if (existingIdx >= 0) loreDb.library[existingIdx] = record;
        else loreDb.library.unshift(record);
        if (proj) {
          const pIdx = loreDb.projects.findIndex((x) => x.id === proj.id);
          if (pIdx >= 0) {
            loreDb.projects[pIdx].compiledBookId = record.id;
            loreDb.projects[pIdx].status = 'compiled';
            loreDb.projects[pIdx].updatedAt = now;
          }
        }
        writeLoreDbAtomic(loreDb);

        let stWriteInfo = null;
        if (b.writeToST !== false) {
          try { stWriteInfo = writeLorebookToSillyTavern(__dirname, worldTitle, compiledEntries); } catch {}
        }

        sendJson(res, 200, {
          ok: true,
          book: record,
          entryCount: compiledEntries.length,
          stJson: buildSillyTavernWorldInfoFile(compiledEntries),
          stFilePath: stWriteInfo?.filePath || null,
        });
      } finally {
        updateJobStatus('idle', '', 0, 0);
      }
      return;
    }

    if (reqUrl.pathname === '/v1/lore/library' && req.method === 'POST') {
      const b = await readJsonBody(req);
      const loreDb = readLoreDb();
      const now = new Date().toISOString();
      const bookName = sanitizeBookFilename(b.bookName || b.name || 'Yeni_Lorebook');
      const entries = Array.isArray(b.entries)
        ? b.entries.map((e, idx) => normalizeSillyTavernEntry({ ...e, uid: idx, displayIndex: idx }, idx))
        : parseSillyTavernWorldInfoFile(b.stJson || b.worldInfo || b);
      const stats = computeLorebookStats(entries);
      const id = String(b.id || `book_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`);
      const existingIdx = loreDb.library.findIndex((x) => x.id === id);
      const record = {
        id,
        bookName,
        description: String(b.description || '').trim(),
        seedPrompt: String(b.seedPrompt || '').trim(),
        sourceProjectId: b.sourceProjectId ?? (existingIdx >= 0 ? loreDb.library[existingIdx].sourceProjectId : null),
        sourceOrigin: b.sourceOrigin || (existingIdx >= 0 ? loreDb.library[existingIdx].sourceOrigin : 'imported'),
        entries,
        ...stats,
        createdAt: existingIdx >= 0 ? loreDb.library[existingIdx].createdAt : now,
        updatedAt: now,
      };
      if (existingIdx >= 0) loreDb.library[existingIdx] = record;
      else loreDb.library.unshift(record);
      writeLoreDbAtomic(loreDb);

      let stFilePath = null;
      if (b.syncToST !== false) {
        try { stFilePath = writeLorebookToSillyTavern(__dirname, bookName, entries).filePath; } catch {}
      }
      const merged = buildMergedLoreLibrary(loreDb);
      sendJson(res, 200, { ok: true, book: record, library: merged.library, stWorldsInfo: merged.stWorldsInfo, stFilePath });
      return;
    }

    if (reqUrl.pathname.startsWith('/v1/lore/library/') && req.method === 'DELETE') {
      const id = decodeURIComponent(reqUrl.pathname.slice('/v1/lore/library/'.length));
      const loreDb = readLoreDb();
      const target = loreDb.library.find((x) => x.id === id);
      loreDb.library = loreDb.library.filter((x) => x.id !== id);
      writeLoreDbAtomic(loreDb);
      if (target && reqUrl.searchParams.get('removeFromST') === '1') {
        try { setSillyTavernGlobalActiveLorebook(__dirname, target.bookName, 'remove'); } catch {}
      }
      const merged = buildMergedLoreLibrary(loreDb);
      sendJson(res, 200, { ok: true, library: merged.library, stWorldsInfo: merged.stWorldsInfo });
      return;
    }

    if (reqUrl.pathname === '/v1/lore/activate' && req.method === 'POST') {
      const b = await readJsonBody(req);
      const loreDb = readLoreDb();
      const mode = ['exclusive', 'add', 'remove'].includes(b.mode) ? b.mode : 'exclusive';
      let bookName = sanitizeBookFilename(b.bookName || '');
      let entries = Array.isArray(b.entries) ? b.entries.map((e, idx) => normalizeSillyTavernEntry({ ...e, uid: idx, displayIndex: idx }, idx)) : null;

      if (b.bookId) {
        const mergedBefore = buildMergedLoreLibrary(loreDb);
        const foundBook = mergedBefore.library.find((x) => x.id === b.bookId);
        if (foundBook) {
          bookName = sanitizeBookFilename(foundBook.bookName);
          if (!entries) entries = foundBook.entries;
        }
      }
      if (!bookName) { sendJson(res, 400, { error: 'Aktif edilecek Lorebook adı veya kimliği gerekli.' }); return; }

      let written = null;
      if (mode !== 'remove' && entries && entries.length > 0) {
        written = writeLorebookToSillyTavern(__dirname, bookName, entries);
        // Also ensure book is saved in Sidecar library
        const now = new Date().toISOString();
        const stats = computeLorebookStats(entries);
        const idx = loreDb.library.findIndex((x) => sanitizeBookFilename(x.bookName).toLowerCase() === bookName.toLowerCase());
        const rec = {
          id: idx >= 0 ? loreDb.library[idx].id : `book_${Date.now()}`,
          bookName,
          description: String(b.description || (idx >= 0 ? loreDb.library[idx].description : '')),
          seedPrompt: String(b.seedPrompt || (idx >= 0 ? loreDb.library[idx].seedPrompt : '')),
          sourceProjectId: b.sourceProjectId ?? (idx >= 0 ? loreDb.library[idx].sourceProjectId : null),
          sourceOrigin: b.sourceOrigin || (idx >= 0 ? loreDb.library[idx].sourceOrigin : 'forge'),
          entries,
          ...stats,
          createdAt: idx >= 0 ? loreDb.library[idx].createdAt : now,
          updatedAt: now,
        };
        if (idx >= 0) loreDb.library[idx] = rec;
        else loreDb.library.unshift(rec);
        writeLoreDbAtomic(loreDb);
      }

      const stResult = setSillyTavernGlobalActiveLorebook(__dirname, bookName, mode);
      loreActivationRev = Date.now();
      lastActivatedLorebookName = mode === 'remove' ? '' : bookName;
      const mergedAfter = buildMergedLoreLibrary(loreDb);
      sendJson(res, 200, {
        ok: true,
        mode,
        bookName,
        filePath: written?.filePath || null,
        globalSelect: stResult.globalSelect,
        settingsPath: stResult.settingsPath,
        activationRev: loreActivationRev,
        library: mergedAfter.library,
        stWorldsInfo: mergedAfter.stWorldsInfo,
        stCharacters: mergedAfter.stCharacters,
      });
      return;
    }

    if (reqUrl.pathname === '/v1/lore/character-card/generate' && req.method === 'POST') {
      const b = await readJsonBody(req);
      const loreDb = readLoreDb();
      const merged = buildMergedLoreLibrary(loreDb);
      const foundBook = b.bookId
        ? merged.library.find((x) => x.id === b.bookId)
        : (b.bookName ? merged.library.find((x) => sanitizeBookFilename(x.bookName).toLowerCase() === sanitizeBookFilename(b.bookName).toLowerCase()) : null);
      const bookName = sanitizeBookFilename(b.bookName || foundBook?.bookName || 'Yeni_Evren');
      const entries = Array.isArray(b.entries) && b.entries.length
        ? b.entries.map((e, idx) => normalizeSillyTavernEntry({ ...e, uid: idx, displayIndex: idx }, idx))
        : (foundBook?.entries || []);
      if (!entries.length) {
        sendJson(res, 400, { error: 'Karakter kartı üretmek için en az 1 Lorebook girdisi gerekli.' });
        return;
      }
      const linkedProject = foundBook?.sourceProjectId
        ? (loreDb.projects || []).find((p) => p.id === foundBook.sourceProjectId)
        : null;
      const seedPrompt = String(b.seedPrompt || foundBook?.seedPrompt || linkedProject?.seedPrompt || '').trim();
      const continuityAnchor = String(b.continuityAnchor || linkedProject?.continuityAnchor || '').trim();
      const characterConcept = String(b.characterConcept || '').trim();
      const cardMode = normalizeCardMode(b.cardMode);
      const language = String(b.language || linkedProject?.language || 'Türkçe').trim();

      const fallbackDraft = buildDeterministicCharacterCard({ bookName, entries, seedPrompt, cardMode, characterConcept });
      let draft = fallbackDraft;
      let usedLlm = false;
      let warning = '';

      if (!b.deterministic) {
        try {
          const msgs = buildCharacterCardMessages({ bookName, entries, seedPrompt, continuityAnchor, cardMode, language, characterConcept });
          const raw = await callLmStudioForLore(db.config, msgs, {
            modelName: String(b.modelName || db.config.lmModel || '').trim(),
            temperature: 0.72,
            jsonMode: false,
            timeoutMs: 360000,
          });
          draft = parseCharacterCardLlmJson(raw.text, fallbackDraft);
          draft.cardMode = cardMode;
          usedLlm = true;
        } catch (err) {
          warning = `LM Studio erişilemediği için hızlı deterministik çıkarım kullanıldı (${err?.message || err}).`;
        }
      }

      // v8.0.0: Single-call character card generation already includes initial_power_tier/skills; run 0 ms deterministic validation/fallback (skipLlm: true)
      if (cardMode !== 'narrator') {
        try {
          const worldEntriesBrief = entries.slice(0, 6).map((e) => `${e.comment || ''}: ${normTxt(e.content || '').slice(0, 180)}`).join(' | ');
          const assessed = await assessCharacterPowerWithReferee(
            db.config,
            {
              name: draft.name,
              is_player: cardMode === 'player',
              description: draft.description,
              personality: draft.personality,
              base_tags: draft.visual_base_tags,
              wear: draft.initial_wear_pieces,
              power_tier: draft.initial_power_tier,
              combat_role: draft.initial_combat_role,
              power_basis: draft.initial_power_basis,
            },
            {
              worldLore: `${continuityAnchor}\n${worldEntriesBrief}`.trim(),
              cardText: `${draft.scenario || ''}\n${characterConcept || ''}`,
              skipLlm: true,
            }
          );
          if (assessed) {
            draft.initial_power_tier = assessed.power_tier;
            draft.initial_combat_role = assessed.combat_role;
            draft.initial_power_basis = draft.initial_power_basis || assessed.power_basis;
            if (!Array.isArray(draft.initial_skills) || !draft.initial_skills.length) {
              draft.initial_skills = assessed.initial_skills;
            }
          }
        } catch {}
      }

      const cardV2 = buildSillyTavernCharacterCardV2(draft, bookName);
      sendJson(res, 200, {
        ok: true,
        bookName,
        draft,
        cardV2,
        usedLlm,
        warning,
      });
      return;
    }

    if (reqUrl.pathname === '/v1/lore/character-card/portrait' && req.method === 'POST') {
      const b = await readJsonBody(req);
      if (!b.card || typeof b.card !== 'object') {
        sendJson(res, 400, { error: 'Portre üretmek için karakter kartı taslağı gerekli.' });
        return;
      }
      const cardMode = normalizeCardMode(b.card.cardMode);
      const cardPayload = { ...b.card, cardMode };
      const generated = await generateCardPortraitWithComfy(db.config, cardPayload, updateJobStatus);
      sendJson(res, 200, {
        ok: true,
        pngBase64: generated.buffer.toString('base64'),
        assetFilename: generated.assetFilename,
        bodyRefAssetFile: generated.bodyRefAssetFile || '',
        isClothedRef: generated.isClothedRef,
        width: generated.width,
        height: generated.height,
        durationMs: generated.durationMs,
        spec: generated.spec,
      });
      return;
    }

    if (reqUrl.pathname === '/v1/lore/character-card/save' && req.method === 'POST') {
      const b = await readJsonBody(req);
      const loreDb = readLoreDb();
      const mergedBefore = buildMergedLoreLibrary(loreDb);
      const foundBook = b.bookId
        ? mergedBefore.library.find((x) => x.id === b.bookId)
        : (b.bookName ? mergedBefore.library.find((x) => sanitizeBookFilename(x.bookName).toLowerCase() === sanitizeBookFilename(b.bookName).toLowerCase()) : null);
      const bookName = sanitizeBookFilename(b.bookName || foundBook?.bookName || b.card?.world || '');
      const entries = Array.isArray(b.entries) && b.entries.length
        ? b.entries.map((e, idx) => normalizeSillyTavernEntry({ ...e, uid: idx, displayIndex: idx }, idx))
        : (foundBook?.entries || []);

      if (!bookName) {
        sendJson(res, 400, { error: 'Bağlanacak Lorebook adı gerekli.' });
        return;
      }
      if (!b.card || typeof b.card !== 'object') {
        sendJson(res, 400, { error: 'Kaydedilecek karakter kartı verisi gerekli.' });
        return;
      }

      const cardMode = normalizeCardMode(b.card.cardMode);
      const cardDraftInput = { ...b.card, cardMode };

      // Ensure linked Lorebook file exists inside SillyTavern/data/default-user/worlds/
      let worldWritten = null;
      if (entries.length > 0) {
        try { worldWritten = writeLorebookToSillyTavern(__dirname, bookName, entries); } catch {}
      }

      // Optional Global World Info activation (card already binds via data.extensions.world natively)
      let globalSelectResult = null;
      if (b.alsoActivateGlobal === true || b.globalMode === 'exclusive' || b.globalMode === 'add') {
        const gMode = b.globalMode === 'add' ? 'add' : 'exclusive';
        try {
          globalSelectResult = setSillyTavernGlobalActiveLorebook(__dirname, bookName, gMode);
          lastActivatedLorebookName = bookName;
        } catch {}
      }

      let portraitBuf = null;
      let portraitGenerated = false;
      let clothedRefAssetFile = cardMode === 'narrator'
        ? ''
        : path.basename(String(b.pregeneratedAssetFilename || cardDraftInput.clothed_ref_asset_file || '').trim());
      let bodyRefAssetFile = cardMode === 'narrator'
        ? ''
        : path.basename(String(b.pregeneratedBodyAssetFilename || cardDraftInput.body_ref_asset_file || '').trim());
      if (bodyRefAssetFile && !fs.existsSync(path.join(REFS_DIR, bodyRefAssetFile))) {
        bodyRefAssetFile = '';
      }

      // 1) Pre-generated Krea 2 clothed asset on disk (from "Krea 2 ile Giyinik Görsel Çiz" preview)
      if (clothedRefAssetFile) {
        const assetDisk = path.join(REFS_DIR, clothedRefAssetFile);
        if (fs.existsSync(assetDisk)) {
          try {
            const diskBuf = fs.readFileSync(assetDisk);
            if (diskBuf.length > 64 && diskBuf[0] === 137 && diskBuf[1] === 80) {
              portraitBuf = diskBuf;
              portraitGenerated = true;
            }
          } catch {}
        } else {
          clothedRefAssetFile = '';
        }
      }

      // 2) Or custom PNG base64 from preview
      if (!portraitBuf && typeof b.customPngBase64 === 'string' && b.customPngBase64.trim()) {
        try {
          const cleanB64 = b.customPngBase64.replace(/^data:image\/png;base64,/i, '').trim();
          const decoded = Buffer.from(cleanB64, 'base64');
          if (decoded.length > 64 && decoded[0] === 137 && decoded[1] === 80) {
            portraitBuf = decoded;
            if (cardMode !== 'narrator') {
              portraitGenerated = true;
              if (!clothedRefAssetFile) {
                clothedRefAssetFile = `card_${slugifyId(cardDraftInput.name, 'char')}_${Date.now()}.png`;
                fs.mkdirSync(REFS_DIR, { recursive: true });
                fs.writeFileSync(path.join(REFS_DIR, clothedRefAssetFile), decoded);
              }
            }
          }
        } catch {}
      }

      // 3) Or generate fresh with Krea 2 synchronously & wait for full completion (do NOT fall back silently to blank card!)
      if (!portraitBuf && b.generatePortrait === true) {
        const gen = await generateCardPortraitWithComfy(db.config, cardDraftInput, updateJobStatus);
        portraitBuf = gen.buffer;
        portraitGenerated = true;
        if (gen.isClothedRef && gen.assetFilename) {
          clothedRefAssetFile = gen.assetFilename;
        }
        if (gen.bodyRefAssetFile) {
          bodyRefAssetFile = gen.bodyRefAssetFile;
        }
      }

      // 4) Or preserve existing portrait when updating metadata without redrawing
      if (!portraitBuf && b.keepExistingPortrait !== false) {
        try {
          const paths = getSillyTavernUserPaths(__dirname);
          const safeCard = sanitizeCardFilename(cardDraftInput.name || bookName);
          const dirToCheck = cardMode === 'player' ? paths.userAvatarsDir : paths.charactersDir;
          if (paths.found && dirToCheck) {
            const existingPath = path.join(dirToCheck, `${safeCard}.png`);
            if (fs.existsSync(existingPath)) {
              portraitBuf = fs.readFileSync(existingPath);
            }
          }
        } catch {}
      }

      const enrichedCardInput = {
        ...cardDraftInput,
        clothed_ref_asset_file: cardMode === 'narrator' ? '' : clothedRefAssetFile,
        body_ref_asset_file: cardMode === 'narrator' ? '' : bodyRefAssetFile,
      };
      const cardV2 = buildSillyTavernCharacterCardV2(enrichedCardInput, bookName);

      // Register or clear clothed + body seeds in lore-db.json
      registerCardVisualSeedInLoreDb(loreDb, cardV2, bookName, clothedRefAssetFile, bodyRefAssetFile);
      writeLoreDbAtomic(loreDb);

      if (cardMode === 'player') {
        const activateNow = b.activateAsPlayer !== false;
        const saved = writePlayerPersonaToSillyTavern(__dirname, cardV2, portraitBuf, { activate: activateNow });
        loreActivationRev = Date.now();
        lastActivatedPlayerMeta = {
          name: saved.name,
          avatarFilename: saved.avatarFilename,
          linkedWorld: saved.linkedWorld,
          personaDescription: saved.personaDescription,
          forgeMeta: cardV2.data?.extensions?.webtoon_rpg_lore_forge || null,
          activatedAt: new Date().toISOString(),
          rev: loreActivationRev,
        };
        const mergedAfter = buildMergedLoreLibrary(loreDb);
        sendJson(res, 200, {
          ok: true,
          isPlayerPersona: true,
          saved,
          cardV2,
          worldFilePath: worldWritten?.filePath || null,
          globalSelect: globalSelectResult?.globalSelect || mergedAfter.stWorldsInfo.globalSelect || [],
          portraitGenerated,
          clothedRefAssetFile,
          bodyRefAssetFile,
          portraitWarning: '',
          activationRev: loreActivationRev,
          lastActivatedPlayer: lastActivatedPlayerMeta,
          library: mergedAfter.library,
          stWorldsInfo: mergedAfter.stWorldsInfo,
          stCharacters: mergedAfter.stCharacters,
          playerPersonas: mergedAfter.playerPersonas,
          activePlayerAvatar: mergedAfter.activePlayerAvatar,
        });
        return;
      }

      const saved = writeCharacterCardToSillyTavern(__dirname, cardV2, portraitBuf);
      loreActivationRev = Date.now();
      lastCreatedCardMeta = {
        name: saved.name,
        avatarFilename: saved.avatarFilename,
        linkedWorld: saved.linkedWorld,
        cardMode,
        clothedRefAssetFile,
        bodyRefAssetFile,
        createdAt: new Date().toISOString(),
        rev: loreActivationRev,
      };

      const mergedAfter = buildMergedLoreLibrary(loreDb);
      sendJson(res, 200, {
        ok: true,
        isPlayerPersona: false,
        saved,
        cardV2,
        worldFilePath: worldWritten?.filePath || null,
        globalSelect: globalSelectResult?.globalSelect || mergedAfter.stWorldsInfo.globalSelect || [],
        portraitGenerated,
        clothedRefAssetFile,
        bodyRefAssetFile,
        portraitWarning: '',
        activationRev: loreActivationRev,
        lastCreatedCard: lastCreatedCardMeta,
        library: mergedAfter.library,
        stWorldsInfo: mergedAfter.stWorldsInfo,
        stCharacters: mergedAfter.stCharacters,
        playerPersonas: mergedAfter.playerPersonas,
        activePlayerAvatar: mergedAfter.activePlayerAvatar,
      });
      return;
    }

    if (reqUrl.pathname === '/v1/lore/player-persona/activate' && req.method === 'POST') {
      const b = await readJsonBody(req);
      const avatarFilename = path.basename(String(b.avatarFilename || '').trim());
      if (!avatarFilename) {
        sendJson(res, 400, { error: 'Aktif edilecek oyuncu persona dosya adı (avatarFilename) gerekli.' });
        return;
      }
      const scan = scanSillyTavernUserPersonas(__dirname);
      const found = scan.personas.find((p) => p.avatarFilename.toLowerCase() === avatarFilename.toLowerCase());
      if (!found) {
        sendJson(res, 404, { error: `Oyuncu persona dosyası bulunamadı: ${avatarFilename}` });
        return;
      }
      const activated = activatePlayerPersonaInSillyTavern(__dirname, found.avatarFilename, found, {
        linkedWorld: b.linkedWorld || found.linkedWorld || '',
      });
      const loreDb = readLoreDb();
      if (found.clothedRefAssetFile) {
        registerCardVisualSeedInLoreDb(loreDb, {
          name: found.name,
          cardMode: 'player',
          genderTag: found.genderTag,
          visualBaseTags: found.visualBaseTags,
          visualBodyDetails: found.visualBodyDetails,
          initialOutfitLabel: found.initialOutfitLabel,
          initialWearPieces: found.initialWearPieces,
          clothedRefAssetFile: found.clothedRefAssetFile,
          bodyRefAssetFile: found.bodyRefAssetFile || '',
          world: activated.linkedWorld,
        }, activated.linkedWorld, found.clothedRefAssetFile, found.bodyRefAssetFile || '');
        writeLoreDbAtomic(loreDb);
      }
      loreActivationRev = Date.now();
      lastActivatedPlayerMeta = {
        name: activated.name,
        avatarFilename: activated.avatarFilename,
        linkedWorld: activated.linkedWorld,
        personaDescription: activated.personaDescription,
        forgeMeta: found.hasForgeMeta
          ? {
              linkedBookName: activated.linkedWorld,
              cardMode: 'player',
              genderTag: found.genderTag,
              visualBaseTags: found.visualBaseTags,
              visualBodyDetails: found.visualBodyDetails,
              initialOutfitLabel: found.initialOutfitLabel,
              initialWearPieces: found.initialWearPieces,
              clothedRefAssetFile: found.clothedRefAssetFile,
              bodyRefAssetFile: found.bodyRefAssetFile || '',
              initialPowerTier: found.initialPowerTier || null,
              initialCombatRole: found.initialCombatRole || '',
              initialPowerBasis: found.initialPowerBasis || '',
              initialSkills: found.initialSkills || [],
            }
          : null,
        activatedAt: new Date().toISOString(),
        rev: loreActivationRev,
      };
      const afterScan = scanSillyTavernUserPersonas(__dirname);
      sendJson(res, 200, {
        ok: true,
        activated,
        activationRev: loreActivationRev,
        lastActivatedPlayer: lastActivatedPlayerMeta,
        playerPersonas: afterScan.personas,
        activePlayerAvatar: afterScan.activeAvatar,
      });
      return;
    }

    if (reqUrl.pathname.startsWith('/v1/lore/character-card/png/') && req.method === 'GET') {
      const rawFile = decodeURIComponent(reqUrl.pathname.slice('/v1/lore/character-card/png/'.length));
      const base = path.basename(rawFile);
      if (!base || !base.toLowerCase().endsWith('.png') || base.includes('..')) {
        sendJson(res, 400, { error: 'Geçersiz karakter kartı dosya adı.' });
        return;
      }
      const paths = getSillyTavernUserPaths(__dirname);
      const scope = reqUrl.searchParams.get('scope') === 'persona' ? 'persona' : 'character';
      const targetDir = scope === 'persona' ? paths.userAvatarsDir : paths.charactersDir;
      if (!paths.found || !targetDir) {
        sendJson(res, 404, { error: 'SillyTavern klasörü bulunamadı.' });
        return;
      }
      const fullPath = path.join(targetDir, base);
      if (!fs.existsSync(fullPath)) {
        sendJson(res, 404, { error: 'Kart görseli bulunamadı.' });
        return;
      }
      const buf = fs.readFileSync(fullPath);
      const asDownload = reqUrl.searchParams.get('download') === '1';
      res.writeHead(200, {
        ...corsHeaders(),
        'Content-Type': 'image/png',
        'Cache-Control': 'no-store',
        ...(asDownload ? { 'Content-Disposition': `attachment; filename="${base.replace(/"/g, '')}"` } : {}),
      });
      res.end(buf);
      return;
    }

    sendJson(res, 404, { error: 'Not found' });
  } catch (err) {
    updateJobStatus('idle', '', 0, 0);
    console.error('[Sidecar Krea 2 Error]', err);
    sendJson(res, 500, { error: err?.message || String(err) });
  }
});

if (process.env.SIDECAR_NO_LISTEN !== '1') {
  server.listen(PORT, '0.0.0.0', () => {
    console.log(`[Webtoon RPG Sidecar v${readPackageVersion()} · Pure Krea 2] Listening on http://127.0.0.1:${PORT}`);
  });
}

export {
  findCanonicalCharKey,
  normalizeSkillsList,
  analyzeClothingCoverage,
  getHeightProfile,
  extractFantasyProfile,
  synthesizeUserCharacterIfNeeded,
  normalizeActiveTension,
  splitCompoundGarmentPieces,
  extractIdentityAnchorTags,
  isCharExplicitlyNudeInText,
  didCharacterExplicitlyLeave,
  resolveSceneActiveChars,
  compileScenePrompt,
  buildBodySheetPrompt,
  buildOutfitSheetPrompt,
  resolveBoundedNpcStance,
  applyPass2Delta,
  runHybridThreatReferee,
  buildRefereeDepth0Block,
  buildCurrentStateInjection,
  buildCardClothedPortraitSpec,
  trySeedCharacterInitialClothedRef,
};
