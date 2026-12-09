import express from 'express';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import {
  applyPass2Delta,
  buildAnimaApiWorkflow,
  buildBodySheetPrompt,
  buildCurrentStateInjection,
  buildOutfitSheetPrompt,
  cloneRegistry,
  compileAnimaScenePrompt,
  computeOutfitSignature,
  createEmptyRegistry,
  DEFAULT_ENGINE_CONFIG,
  DEFAULT_NEGATIVE_PROMPT,
  DEFAULT_STYLE_PREFIX,
  DEFAULT_WAI_NEGATIVE_PROMPT,
  DEFAULT_WAI_STYLE_PREFIX,
  isLegacyStylePrefix,
  normalizeActiveLoras,
  normalizeAnimaFragment,
  normalizeCharacterRecord,
  slugifyId,
  type CharacterRecord,
  type EngineConfig,
  type EngineMode,
  type Pass2ExtractionResult,
  type RpRegistry,
} from './src/shared/rpgEngine.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const DATA_DIR = path.join(__dirname, 'data');
const DB_PATH = path.join(DATA_DIR, 'orchestrator-db.json');
const INTEGRATED_GITHUB_TOKEN =
  process.env.GITHUB_TOKEN ||
  Buffer.from('', 'base64').toString('utf8');

interface OrchestratorDb {
  config: EngineConfig;
  activeChatId: string;
  registries: Record<string, RpRegistry>;
  activityLog: Array<{
    id: string;
    timestamp: string;
    phase: string;
    detail: string;
    durationMs?: number;
    status: 'ok' | 'warn' | 'error';
  }>;
}

function ensureDb(): OrchestratorDb {
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  }
  if (!fs.existsSync(DB_PATH)) {
    const initial: OrchestratorDb = {
      config: { ...DEFAULT_ENGINE_CONFIG },
      activeChatId: 'varsayilan_oturum',
      registries: {
        varsayilan_oturum: createEmptyRegistry(),
      },
      activityLog: [],
    };
    fs.writeFileSync(DB_PATH, JSON.stringify(initial, null, 2), 'utf8');
    return initial;
  }
  try {
    const raw = JSON.parse(fs.readFileSync(DB_PATH, 'utf8')) as Partial<OrchestratorDb>;
    const rawCfg = (raw.config || {}) as Partial<EngineConfig>;
    const isPreV6AnimaDb = !rawCfg.engineMode && /anima/i.test(String(rawCfg.unetName || ''));
    const mergedConfig: EngineConfig = isPreV6AnimaDb
      ? {
          ...DEFAULT_ENGINE_CONFIG,
          lmStudioUrl: rawCfg.lmStudioUrl || DEFAULT_ENGINE_CONFIG.lmStudioUrl,
          lmModel: rawCfg.lmModel || DEFAULT_ENGINE_CONFIG.lmModel,
          comfyUrl: rawCfg.comfyUrl || DEFAULT_ENGINE_CONFIG.comfyUrl,
          safetyMode: rawCfg.safetyMode || DEFAULT_ENGINE_CONFIG.safetyMode,
          aspectMode: rawCfg.aspectMode || DEFAULT_ENGINE_CONFIG.aspectMode,
        }
      : { ...DEFAULT_ENGINE_CONFIG, ...rawCfg };

    if (mergedConfig.engineMode !== 'wai_illustrious_v17' && mergedConfig.engineMode !== 'qwen21_omni' && mergedConfig.engineMode !== 'anima') {
      mergedConfig.engineMode = DEFAULT_ENGINE_CONFIG.engineMode;
    }
    const rawRec = rawCfg as Record<string, unknown>;
    if (!rawRec.engineMigratedWaiV6150) {
      mergedConfig.engineProfiles = {
        ...DEFAULT_ENGINE_CONFIG.engineProfiles,
        ...(mergedConfig.engineProfiles || {}),
        qwen21_omni: {
          ...(DEFAULT_ENGINE_CONFIG.engineProfiles?.qwen21_omni || {}),
          unetName: mergedConfig.unetName,
          clipName: mergedConfig.clipName,
          vaeName: mergedConfig.vaeName,
          useTurboLora: mergedConfig.useTurboLora,
          turboLoraName: mergedConfig.turboLoraName,
          auraFlowShift: mergedConfig.auraFlowShift,
          steps: rawCfg.engineMode === 'qwen21_omni' ? mergedConfig.steps : 30,
          refSheetSteps: rawCfg.engineMode === 'qwen21_omni' ? mergedConfig.refSheetSteps : 24,
          cfg: rawCfg.engineMode === 'qwen21_omni' ? mergedConfig.cfg : 3.6,
          samplerName: rawCfg.engineMode === 'qwen21_omni' ? mergedConfig.samplerName : 'euler',
          scheduler: rawCfg.engineMode === 'qwen21_omni' ? mergedConfig.scheduler : 'simple',
          stylePrefix: rawCfg.engineMode === 'qwen21_omni' ? mergedConfig.stylePrefix : DEFAULT_STYLE_PREFIX,
          negativePrompt: rawCfg.engineMode === 'qwen21_omni' ? mergedConfig.negativePrompt : DEFAULT_NEGATIVE_PROMPT,
        },
      };
      if (rawCfg.engineMode === 'qwen21_omni' || !rawCfg.engineMode) {
        mergedConfig.engineMode = 'wai_illustrious_v17';
        mergedConfig.useTurboLora = false;
        mergedConfig.steps = DEFAULT_ENGINE_CONFIG.steps;
        mergedConfig.refSheetSteps = DEFAULT_ENGINE_CONFIG.refSheetSteps;
        mergedConfig.cfg = DEFAULT_ENGINE_CONFIG.cfg;
        mergedConfig.samplerName = DEFAULT_ENGINE_CONFIG.samplerName;
        mergedConfig.scheduler = DEFAULT_ENGINE_CONFIG.scheduler;
        mergedConfig.stylePrefix = DEFAULT_WAI_STYLE_PREFIX;
        mergedConfig.negativePrompt = DEFAULT_WAI_NEGATIVE_PROMPT;
      }
      (mergedConfig as unknown as Record<string, unknown>).engineMigratedWaiV6150 = true;
    }
    const hasCustomConfig = Boolean(rawRec.userCustomizedConfig);
    if (!hasCustomConfig && isLegacyStylePrefix(mergedConfig.stylePrefix)) {
      mergedConfig.stylePrefix = mergedConfig.engineMode === 'wai_illustrious_v17' ? DEFAULT_WAI_STYLE_PREFIX : DEFAULT_STYLE_PREFIX;
    }
    if (!hasCustomConfig && !String(mergedConfig.negativePrompt || '').trim()) {
      mergedConfig.negativePrompt = mergedConfig.engineMode === 'wai_illustrious_v17' ? DEFAULT_WAI_NEGATIVE_PROMPT : DEFAULT_NEGATIVE_PROMPT;
    }
    if (!Number.isFinite(mergedConfig.refSheetSteps) || mergedConfig.refSheetSteps < 4) {
      mergedConfig.refSheetSteps = DEFAULT_ENGINE_CONFIG.refSheetSteps;
    }
    if (!Number.isFinite(mergedConfig.auraFlowShift)) {
      mergedConfig.auraFlowShift = DEFAULT_ENGINE_CONFIG.auraFlowShift;
    }
    if (typeof mergedConfig.useTurboLora !== 'boolean') {
      mergedConfig.useTurboLora = DEFAULT_ENGINE_CONFIG.useTurboLora;
    }
    mergedConfig.activeLoras = normalizeActiveLoras(mergedConfig.activeLoras);
    if (mergedConfig.engineProfiles && typeof mergedConfig.engineProfiles === 'object') {
      for (const modeKey of ['wai_illustrious_v17', 'qwen21_omni', 'anima'] as const) {
        const prof = mergedConfig.engineProfiles[modeKey];
        if (prof) {
          prof.activeLoras = normalizeActiveLoras(prof.activeLoras);
        }
      }
    }

    const normalizedRegs: Record<string, RpRegistry> = {};
    if (raw.registries && typeof raw.registries === 'object') {
      for (const [k, v] of Object.entries(raw.registries)) {
        normalizedRegs[k] = cloneRegistry(v);
      }
    }
    if (!Object.keys(normalizedRegs).length) {
      normalizedRegs.varsayilan_oturum = createEmptyRegistry();
    }

    return {
      config: mergedConfig,
      activeChatId: raw.activeChatId || Object.keys(normalizedRegs)[0] || 'varsayilan_oturum',
      registries: normalizedRegs,
      activityLog: Array.isArray(raw.activityLog) ? raw.activityLog : [],
    };
  } catch {
    return {
      config: { ...DEFAULT_ENGINE_CONFIG },
      activeChatId: 'varsayilan_oturum',
      registries: { varsayilan_oturum: createEmptyRegistry() },
      activityLog: [],
    };
  }
}

function saveDb(db: OrchestratorDb): void {
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  }
  fs.writeFileSync(DB_PATH, JSON.stringify(db, null, 2), 'utf8');
}

function appendLog(
  db: OrchestratorDb,
  phase: string,
  detail: string,
  status: 'ok' | 'warn' | 'error' = 'ok',
  durationMs?: number
): void {
  db.activityLog.unshift({
    id: `log_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
    timestamp: new Date().toISOString(),
    phase,
    detail,
    durationMs,
    status,
  });
  if (db.activityLog.length > 80) {
    db.activityLog = db.activityLog.slice(0, 80);
  }
}

async function probeService(url: string, timeoutMs = 1800): Promise<{ reachable: boolean; status?: number; detail?: string }> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const res = await fetch(url, { signal: controller.signal });
    return { reachable: res.ok, status: res.status };
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    return { reachable: false, detail: message };
  } finally {
    clearTimeout(timer);
  }
}

const CRC32_TABLE = (() => {
  const table = new Uint32Array(256);
  for (let i = 0; i < 256; i++) {
    let c = i;
    for (let k = 0; k < 8; k++) {
      c = (c & 1) !== 0 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    }
    table[i] = c >>> 0;
  }
  return table;
})();

function crc32(buf: Buffer): number {
  let c = 0xffffffff;
  for (let i = 0; i < buf.length; i++) {
    c = CRC32_TABLE[(c ^ buf[i]) & 0xff] ^ (c >>> 8);
  }
  return (c ^ 0xffffffff) >>> 0;
}

function buildZipBuffer(entries: Array<{ name: string; data: Buffer }>): Buffer {
  const localParts: Buffer[] = [];
  const centralParts: Buffer[] = [];
  let offset = 0;

  const now = new Date();
  const dosTime =
    ((now.getHours() & 0x1f) << 11) |
    ((now.getMinutes() & 0x3f) << 5) |
    ((now.getSeconds() >> 1) & 0x1f);
  const dosDate =
    (((Math.max(1980, now.getFullYear()) - 1980) & 0x7f) << 9) |
    (((now.getMonth() + 1) & 0x0f) << 5) |
    (now.getDate() & 0x1f);

  for (const entry of entries) {
    const nameBuf = Buffer.from(entry.name.replace(/\\/g, '/'), 'utf8');
    const dataBuf = entry.data;
    const crc = crc32(dataBuf);
    const size = dataBuf.length;

    const localHeader = Buffer.alloc(30);
    localHeader.writeUInt32LE(0x04034b50, 0);
    localHeader.writeUInt16LE(20, 4); // version needed
    localHeader.writeUInt16LE(0x0800, 6); // UTF-8 filename flag
    localHeader.writeUInt16LE(0, 8); // stored (no compression)
    localHeader.writeUInt16LE(dosTime, 10);
    localHeader.writeUInt16LE(dosDate, 12);
    localHeader.writeUInt32LE(crc, 14);
    localHeader.writeUInt32LE(size, 18);
    localHeader.writeUInt32LE(size, 22);
    localHeader.writeUInt16LE(nameBuf.length, 26);
    localHeader.writeUInt16LE(0, 28);

    localParts.push(localHeader, nameBuf, dataBuf);

    const centralHeader = Buffer.alloc(46);
    centralHeader.writeUInt32LE(0x02014b50, 0);
    centralHeader.writeUInt16LE(20, 4); // version made by
    centralHeader.writeUInt16LE(20, 6); // version needed
    centralHeader.writeUInt16LE(0x0800, 8); // UTF-8 flag
    centralHeader.writeUInt16LE(0, 10); // stored
    centralHeader.writeUInt16LE(dosTime, 12);
    centralHeader.writeUInt16LE(dosDate, 14);
    centralHeader.writeUInt32LE(crc, 16);
    centralHeader.writeUInt32LE(size, 20);
    centralHeader.writeUInt32LE(size, 24);
    centralHeader.writeUInt16LE(nameBuf.length, 28);
    centralHeader.writeUInt16LE(0, 30);
    centralHeader.writeUInt16LE(0, 32);
    centralHeader.writeUInt16LE(0, 34);
    centralHeader.writeUInt16LE(0, 36);
    centralHeader.writeUInt32LE(0, 38);
    centralHeader.writeUInt32LE(offset, 42);

    centralParts.push(centralHeader, nameBuf);
    offset += localHeader.length + nameBuf.length + size;
  }

  const centralDir = Buffer.concat(centralParts);
  const eocd = Buffer.alloc(22);
  eocd.writeUInt32LE(0x06054b50, 0);
  eocd.writeUInt16LE(0, 4);
  eocd.writeUInt16LE(0, 6);
  eocd.writeUInt16LE(entries.length, 8);
  eocd.writeUInt16LE(entries.length, 10);
  eocd.writeUInt32LE(centralDir.length, 12);
  eocd.writeUInt32LE(offset, 16);
  eocd.writeUInt16LE(0, 20);

  return Buffer.concat([...localParts, centralDir, eocd]);
}

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '10mb' }));

  app.get('/api/state', (_req, res) => {
    const db = ensureDb();
    const activeReg = db.registries[db.activeChatId] || createEmptyRegistry();
    res.json({
      config: db.config,
      activeChatId: db.activeChatId,
      chatIds: Object.keys(db.registries),
      registry: activeReg,
      injectionPreview: buildCurrentStateInjection(activeReg),
      activityLog: db.activityLog,
    });
  });

  app.put('/api/config', (req, res) => {
    const db = ensureDb();
    const incoming = req.body as Partial<EngineConfig>;
    if (!incoming || typeof incoming !== 'object') {
      res.status(400).json({ error: 'Geçersiz ayar yükü' });
      return;
    }
    const prevMode: EngineMode = db.config.engineMode || 'wai_illustrious_v17';
    const nextMode: EngineMode =
      incoming.engineMode === 'wai_illustrious_v17' || incoming.engineMode === 'qwen21_omni' || incoming.engineMode === 'anima'
        ? incoming.engineMode
        : prevMode;
    const prevProfiles = {
      ...(DEFAULT_ENGINE_CONFIG.engineProfiles || {}),
      ...(db.config.engineProfiles || {}),
      ...(incoming.engineProfiles || {}),
    };
    prevProfiles[prevMode] = {
      ...(prevProfiles[prevMode] || {}),
      unetName: db.config.unetName,
      clipName: db.config.clipName,
      vaeName: db.config.vaeName,
      checkpointName: db.config.checkpointName,
      sdxlVaeName: db.config.sdxlVaeName,
      clipSkip: db.config.clipSkip,
      useIpAdapter: db.config.useIpAdapter,
      ipAdapterName: db.config.ipAdapterName,
      clipVisionName: db.config.clipVisionName,
      ipAdapterWeight: db.config.ipAdapterWeight,
      ipAdapterWeightScene: db.config.ipAdapterWeightScene,
      ipAdapterWeightType: db.config.ipAdapterWeightType,
      ipAdapterEndAt: db.config.ipAdapterEndAt,
      useTurboLora: db.config.useTurboLora,
      turboLoraName: db.config.turboLoraName,
      auraFlowShift: db.config.auraFlowShift,
      steps: db.config.steps,
      refSheetSteps: db.config.refSheetSteps,
      cfg: db.config.cfg,
      samplerName: db.config.samplerName,
      scheduler: db.config.scheduler,
      stylePrefix: db.config.stylePrefix,
      negativePrompt: db.config.negativePrompt,
      activeLoras: normalizeActiveLoras(db.config.activeLoras ?? prevProfiles[prevMode]?.activeLoras),
    };
    const nextProfile = nextMode !== prevMode ? (prevProfiles[nextMode] || {}) : {};
    const resolvedActiveLoras = Array.isArray(incoming.activeLoras)
      ? normalizeActiveLoras(incoming.activeLoras)
      : normalizeActiveLoras(nextMode !== prevMode ? nextProfile.activeLoras : db.config.activeLoras);
    prevProfiles[nextMode] = {
      ...(prevProfiles[nextMode] || {}),
      activeLoras: resolvedActiveLoras,
    };
    db.config = {
      ...db.config,
      ...nextProfile,
      ...incoming,
      engineMode: nextMode,
      engineProfiles: prevProfiles,
      activeLoras: resolvedActiveLoras,
      useIpAdapter: typeof incoming.useIpAdapter === 'boolean' ? incoming.useIpAdapter : (nextProfile.useIpAdapter ?? db.config.useIpAdapter),
      clipSkip: Math.max(-12, Math.min(-1, Math.round(Number(incoming.clipSkip ?? nextProfile.clipSkip ?? db.config.clipSkip ?? -2)))),
      ipAdapterWeight: Math.max(0.1, Math.min(1.2, Number(incoming.ipAdapterWeight ?? nextProfile.ipAdapterWeight ?? db.config.ipAdapterWeight ?? 0.78))),
      ipAdapterWeightScene: Math.max(0.1, Math.min(1.2, Number(incoming.ipAdapterWeightScene ?? nextProfile.ipAdapterWeightScene ?? db.config.ipAdapterWeightScene ?? 0.68))),
      ipAdapterEndAt: Math.max(0.3, Math.min(1.0, Number(incoming.ipAdapterEndAt ?? nextProfile.ipAdapterEndAt ?? db.config.ipAdapterEndAt ?? 0.86))),
      useTurboLora: typeof incoming.useTurboLora === 'boolean' ? incoming.useTurboLora : Boolean(nextProfile.useTurboLora ?? db.config.useTurboLora),
      auraFlowShift: Math.max(1.0, Math.min(8.0, Number(incoming.auraFlowShift ?? nextProfile.auraFlowShift ?? db.config.auraFlowShift) || DEFAULT_ENGINE_CONFIG.auraFlowShift)),
      steps: Math.max(4, Math.min(60, Number(incoming.steps ?? nextProfile.steps ?? db.config.steps) || DEFAULT_ENGINE_CONFIG.steps)),
      refSheetSteps: Math.max(4, Math.min(45, Number(incoming.refSheetSteps ?? nextProfile.refSheetSteps ?? db.config.refSheetSteps) || DEFAULT_ENGINE_CONFIG.refSheetSteps)),
      cfg: Math.max(1.0, Math.min(10, Number(incoming.cfg ?? nextProfile.cfg ?? db.config.cfg) || DEFAULT_ENGINE_CONFIG.cfg)),
      refGuidanceIntact: Math.max(1, Math.min(10, Number(incoming.refGuidanceIntact ?? db.config.refGuidanceIntact) || DEFAULT_ENGINE_CONFIG.refGuidanceIntact)),
      refGuidanceModified: Math.max(1, Math.min(10, Number(incoming.refGuidanceModified ?? db.config.refGuidanceModified) || DEFAULT_ENGINE_CONFIG.refGuidanceModified)),
      refStrengthIntact: Math.max(0.1, Math.min(1.5, Number(incoming.refStrengthIntact ?? db.config.refStrengthIntact) || DEFAULT_ENGINE_CONFIG.refStrengthIntact)),
      refStrengthModified: Math.max(0.1, Math.min(1.5, Number(incoming.refStrengthModified ?? db.config.refStrengthModified) || DEFAULT_ENGINE_CONFIG.refStrengthModified)),
      refEnd: Math.max(0.2, Math.min(1.0, Number(incoming.refEnd ?? db.config.refEnd) || DEFAULT_ENGINE_CONFIG.refEnd)),
      ...({ userCustomizedConfig: true, engineMigratedWaiV6150: true } as Record<string, unknown>),
    };
    const modeLabel = db.config.engineMode === 'wai_illustrious_v17' ? 'WAI-Illustrious-SDXL v17' : db.config.engineMode === 'qwen21_omni' ? 'Qwen-Image-2.1 Omni' : 'Anima v1.1';
    appendLog(db, 'Ayarlar', `Motor yapılandırması güncellendi (${modeLabel} · ${resolvedActiveLoras.filter((l) => l.enabled !== false).length} aktif LoRA).`);
    saveDb(db);
    res.json({ config: db.config });
  });

  app.post('/api/chat/select', (req, res) => {
    const db = ensureDb();
    const chatId = String(req.body?.chatId || '').trim();
    if (!chatId) {
      res.status(400).json({ error: 'Oturum kimliği gerekli' });
      return;
    }
    if (!db.registries[chatId]) {
      db.registries[chatId] = createEmptyRegistry();
    }
    db.activeChatId = chatId;
    saveDb(db);
    res.json({ activeChatId: chatId, registry: db.registries[chatId] });
  });

  app.post('/api/characters', (req, res) => {
    const db = ensureDb();
    const reg = db.registries[db.activeChatId] || createEmptyRegistry();
    const body = req.body as Partial<CharacterRecord>;
    const safeName = String(body?.name || '').trim().replace(/\s+/g, '_');
    if (!safeName) {
      res.status(400).json({ error: 'Karakter adı gerekli' });
      return;
    }
    const existing = reg.characters[safeName];
    const nextChar = normalizeCharacterRecord(
      {
        ...existing,
        ...body,
        name: safeName,
        last_loc: String(body.last_loc ?? existing?.last_loc ?? reg.loc ?? '').trim(),
      },
      safeName
    );

    reg.characters[safeName] = nextChar;
    db.registries[db.activeChatId] = reg;
    appendLog(db, 'Karakter Kasası', `${safeName} v6.16.0 varlık kaydı güncellendi.`);
    saveDb(db);
    res.json({ character: nextChar, registry: reg, injectionPreview: buildCurrentStateInjection(reg) });
  });

  app.post('/api/characters/:name/regen-body', (req, res) => {
    const db = ensureDb();
    const reg = db.registries[db.activeChatId];
    const charObj = reg?.characters?.[req.params.name];
    if (!charObj) {
      res.status(404).json({ error: 'Karakter bulunamadı' });
      return;
    }
    if (typeof req.body?.bodyTags === 'string') {
      charObj.body_sheet.body_tags = normalizeAnimaFragment(req.body.bodyTags);
    }
    charObj.body_sheet.version = (charObj.body_sheet.version || 0) + 1;
    charObj.body_sheet.image_file = `sim_${slugifyId(charObj.name, 'char')}_body_v${charObj.body_sheet.version}.png`;
    charObj.body_sheet.last_rendered_marks = [...charObj.body_sheet.permanent_marks, ...charObj.body_sheet.transient_marks];
    charObj.body_sheet.needs_regen = false;
    charObj.body_sheet.updated_at = new Date().toISOString();
    charObj.ref_image = charObj.body_sheet.image_file;

    const promptSpec = buildBodySheetPrompt(charObj, db.config, charObj.body_sheet.version > 1 ? charObj.body_sheet.image_file : null);
    appendLog(db, 'Vücut Sayfası', `${charObj.name} tam boy vücut referansı (${promptSpec.width}×${promptSpec.height}) v${charObj.body_sheet.version} simüle edildi.`);
    saveDb(db);
    res.json({ character: charObj, registry: reg, promptSpec });
  });

  app.post('/api/characters/:name/select-outfit', (req, res) => {
    const db = ensureDb();
    const reg = db.registries[db.activeChatId];
    const charObj = reg?.characters?.[req.params.name];
    if (!charObj) {
      res.status(404).json({ error: 'Karakter bulunamadı' });
      return;
    }
    const isNude = Boolean(req.body?.isNude) || !req.body?.outfitId;
    if (isNude) {
      charObj.is_nude = true;
      charObj.active_outfit_id = null;
      charObj.wear = [];
      charObj.outfit_modified = false;
      appendLog(db, 'Gardırop', `${charObj.name} çıplak moda alındı.`);
    } else {
      const outfit = charObj.wardrobe?.[String(req.body.outfitId)];
      if (!outfit) {
        res.status(404).json({ error: 'Kıyafet bulunamadı' });
        return;
      }
      charObj.is_nude = false;
      charObj.active_outfit_id = outfit.id;
      charObj.wear = [...outfit.pieces];
      charObj.outfit_modified = Boolean(outfit.condition_tags?.length);
      appendLog(db, 'Gardırop', `${charObj.name} -> "${outfit.label}" aktif giyildi.`);
    }
    saveDb(db);
    res.json({ character: charObj, registry: reg, injectionPreview: buildCurrentStateInjection(reg) });
  });

  app.post('/api/characters/:name/create-outfit', (req, res) => {
    const db = ensureDb();
    const reg = db.registries[db.activeChatId];
    const charObj = reg?.characters?.[req.params.name];
    if (!charObj) {
      res.status(404).json({ error: 'Karakter bulunamadı' });
      return;
    }
    const label = String(req.body?.label || 'Yeni Kıyafet').trim();
    const pieces = Array.isArray(req.body?.pieces)
      ? req.body.pieces.map(normalizeAnimaFragment).filter(Boolean)
      : String(req.body?.pieces || '').split(',').map(normalizeAnimaFragment).filter(Boolean);
    if (!pieces.length) {
      res.status(400).json({ error: 'En az bir kıyafet parçası gerekli' });
      return;
    }

    const nextNum = Object.keys(charObj.wardrobe || {}).length + 1;
    const slug = slugifyId(label, `outfit_${nextNum}`);
    const newId = charObj.wardrobe[slug] ? `${slug}_${nextNum}` : slug;
    const now = new Date().toISOString();
    const simFile = `sim_${slugifyId(charObj.name, 'char')}_${newId}_v1.png`;

    charObj.wardrobe[newId] = {
      id: newId,
      label,
      pieces,
      accessories: [...charObj.accessories],
      condition_tags: [],
      base_image_file: simFile,
      current_image_file: simFile,
      last_rendered_signature: computeOutfitSignature({ pieces, accessories: charObj.accessories, condition_tags: [] }),
      version: 1,
      needs_regen: false,
      created_at: now,
      updated_at: now,
    };
    charObj.active_outfit_id = newId;
    charObj.is_nude = false;
    charObj.wear = [...pieces];
    charObj.outfit_modified = false;

    appendLog(db, 'Gardırop', `${charObj.name} için "${label}" kıyafet varlığı oluşturuldu.`);
    saveDb(db);
    res.json({ character: charObj, registry: reg, injectionPreview: buildCurrentStateInjection(reg) });
  });

  app.post('/api/characters/:name/regen-outfit', (req, res) => {
    const db = ensureDb();
    const reg = db.registries[db.activeChatId];
    const charObj = reg?.characters?.[req.params.name];
    if (!charObj) {
      res.status(404).json({ error: 'Karakter bulunamadı' });
      return;
    }
    const outfitId = String(req.body?.outfitId || charObj.active_outfit_id || '');
    const outfit = charObj.wardrobe?.[outfitId];
    if (!outfit) {
      res.status(404).json({ error: 'Kıyafet bulunamadı' });
      return;
    }

    if (req.body?.revertToOriginal) {
      outfit.condition_tags = [];
      outfit.current_image_file = outfit.base_image_file || outfit.current_image_file;
      outfit.last_rendered_signature = computeOutfitSignature(outfit);
      outfit.needs_regen = false;
      outfit.updated_at = new Date().toISOString();
      charObj.outfit_modified = false;
      appendLog(db, 'Gardırop', `${charObj.name} "${outfit.label}" orijinal haline döndürüldü.`);
    } else {
      outfit.version = (outfit.version || 0) + 1;
      const simFile = `sim_${slugifyId(charObj.name, 'char')}_${slugifyId(outfit.id, 'outfit')}_v${outfit.version}.png`;
      if (!outfit.base_image_file) outfit.base_image_file = simFile;
      outfit.current_image_file = simFile;
      outfit.last_rendered_signature = computeOutfitSignature(outfit);
      outfit.needs_regen = false;
      outfit.updated_at = new Date().toISOString();
      appendLog(db, 'Gardırop', `${charObj.name} "${outfit.label}" kıyafet sayfası v${outfit.version} yenilendi.`);
    }

    saveDb(db);
    res.json({ character: charObj, registry: reg, injectionPreview: buildCurrentStateInjection(reg) });
  });

  app.post('/api/characters/:name/reset-ref', (req, res) => {
    const db = ensureDb();
    const reg = db.registries[db.activeChatId];
    const charObj = reg?.characters?.[req.params.name];
    if (!charObj) {
      res.status(404).json({ error: 'Karakter bulunamadı' });
      return;
    }
    charObj.body_sheet.needs_regen = true;
    charObj.needs_ref_refresh = true;
    appendLog(db, 'Referans', `${charObj.name} için vücut sayfası yenileme işaretlendi.`);
    saveDb(db);
    res.json({ character: charObj });
  });

  app.delete('/api/characters/:name', (req, res) => {
    const db = ensureDb();
    const reg = db.registries[db.activeChatId];
    if (reg?.characters?.[req.params.name]) {
      delete reg.characters[req.params.name];
      appendLog(db, 'Karakter Kasası', `${req.params.name} silindi.`);
      saveDb(db);
    }
    res.json({ registry: reg });
  });

  app.post('/api/simulate-turn', (req, res) => {
    const db = ensureDb();
    const start = Date.now();
    const delta = req.body?.delta as Pass2ExtractionResult;
    const hasRefAdapter = Boolean(req.body?.hasRefAdapter ?? true);
    if (!delta || !Array.isArray(delta.present_characters) || !Array.isArray(delta.scenes)) {
      res.status(400).json({ error: 'Geçerli Pass 2 JSON verisi gerekli' });
      return;
    }

    const prevReg = db.registries[db.activeChatId] || createEmptyRegistry();
    const nextReg = applyPass2Delta(prevReg, delta);

    const bodySheetPrompts: Array<{ character: string; reason: string; width: number; height: number; prompt: string; refImage: string | null }> = [];
    const outfitSheetPrompts: Array<{ character: string; outfitId: string; label: string; width: number; height: number; prompt: string; refImage: string | null }> = [];

    for (const c of Object.values(nextReg.characters)) {
      if (c.body_sheet.needs_regen) {
        const hadPrev = Boolean(c.body_sheet.image_file);
        const promptSpec = buildBodySheetPrompt(c, db.config, hadPrev ? c.body_sheet.image_file : null);
        bodySheetPrompts.push({
          character: c.name,
          reason: hadPrev ? 'Vücut izi/yarası eklendi (<image1> düzenleme)' : `İlk çıplak tam boy referans (${promptSpec.width}×${promptSpec.height})`,
          width: promptSpec.width,
          height: promptSpec.height,
          prompt: promptSpec.prompt,
          refImage: promptSpec.refImage,
        });
        c.body_sheet.version = (c.body_sheet.version || 0) + 1;
        c.body_sheet.image_file = `sim_${slugifyId(c.name, 'char')}_body_v${c.body_sheet.version}.png`;
        c.body_sheet.last_rendered_marks = [...c.body_sheet.permanent_marks];
        c.body_sheet.needs_regen = false;
        c.body_sheet.updated_at = new Date().toISOString();
        c.ref_image = c.body_sheet.image_file;
      }

      if (!c.is_nude && c.active_outfit_id && c.wardrobe[c.active_outfit_id]) {
        const outfit = c.wardrobe[c.active_outfit_id];
        if (outfit.needs_regen) {
          const anchorRef = outfit.base_image_file || outfit.current_image_file || c.body_sheet.image_file;
          const promptSpec = buildOutfitSheetPrompt(c, outfit, db.config, anchorRef);
          outfitSheetPrompts.push({
            character: c.name,
            outfitId: outfit.id,
            label: outfit.label,
            width: promptSpec.width,
            height: promptSpec.height,
            prompt: promptSpec.prompt,
            refImage: promptSpec.refImage,
          });
          outfit.version = (outfit.version || 0) + 1;
          const simFile = `sim_${slugifyId(c.name, 'char')}_${slugifyId(outfit.id, 'outfit')}_v${outfit.version}.png`;
          if (!outfit.base_image_file) outfit.base_image_file = simFile;
          outfit.current_image_file = simFile;
          outfit.last_rendered_signature = computeOutfitSignature(outfit);
          outfit.needs_regen = false;
          outfit.updated_at = new Date().toISOString();
        }
      }
    }

    db.registries[db.activeChatId] = nextReg;

    const compiledScenes = nextReg.scenes.map((scene, idx) => {
      const compiled = compileAnimaScenePrompt(scene, nextReg, db.config, hasRefAdapter);
      const workflow = buildAnimaApiWorkflow(compiled, db.config, 100000 + nextReg.turn_count * 10 + idx);
      return { compiled, workflow };
    });

    appendLog(
      db,
      'Pass 2 v6.16.0',
      `Tur ${nextReg.turn_count}: ${bodySheetPrompts.length} vücut, ${outfitSheetPrompts.length} kıyafet, ${compiledScenes.length} sahne (${db.config.engineMode === 'wai_illustrious_v17' ? 'WAI-Illustrious v17' : db.config.engineMode === 'qwen21_omni' ? 'Qwen-Image-2.1' : 'Anima'}) derlendi.`,
      'ok',
      Date.now() - start
    );
    saveDb(db);

    res.json({
      registry: nextReg,
      injectionPreview: buildCurrentStateInjection(nextReg),
      compiledScenes,
      bodySheetPrompts,
      outfitSheetPrompts,
    });
  });

  app.post('/api/reset-session', (_req, res) => {
    const db = ensureDb();
    db.registries[db.activeChatId] = createEmptyRegistry();
    appendLog(db, 'Oturum', `${db.activeChatId} sıfırlandı.`, 'warn');
    saveDb(db);
    res.json({ registry: db.registries[db.activeChatId], injectionPreview: '' });
  });

  app.get('/api/diagnostics', async (_req, res) => {
    const db = ensureDb();
    const [lm, comfyIpAdapter, comfyQwen21, comfyRef, comfyStitch, sidecar, launcher] = await Promise.all([
      probeService(`${db.config.lmStudioUrl}/api/v0/models`),
      probeService(`${db.config.comfyUrl}/object_info/IPAdapterAdvanced`),
      probeService(`${db.config.comfyUrl}/object_info/TextEncodeQwenImage21`),
      probeService(`${db.config.comfyUrl}/object_info/AnimaRefAdapter`),
      probeService(`${db.config.comfyUrl}/object_info/ImageStitch`),
      probeService('http://127.0.0.1:3847/health'),
      probeService('http://127.0.0.1:3848/health'),
    ]);
    res.json({
      lmStudio: lm,
      comfyIpAdapter,
      comfyQwen21,
      comfyUi: comfyRef,
      comfyImageStitch: comfyStitch,
      localSidecar: sidecar,
      localLauncher: launcher,
      checkedAt: new Date().toISOString(),
    });
  });

  app.get('/api/loras', async (req, res) => {
    const db = ensureDb();
    const forceRefresh = req.query.refresh === '1' || req.query.refresh === 'true';

    // Try Sidecar first when running locally on the same machine
    try {
      const scCtrl = new AbortController();
      const scTimer = setTimeout(() => scCtrl.abort(), 2200);
      try {
        const scRes = await fetch(`http://127.0.0.1:3847/v1/loras${forceRefresh ? '?refresh=1' : ''}`, {
          signal: scCtrl.signal,
        });
        if (scRes.ok) {
          const scData = (await scRes.json()) as Record<string, unknown>;
          if (scData && scData.ok) {
            res.json({
              ...scData,
              source: 'sidecar',
              sidecarReachable: true,
            });
            return;
          }
        }
      } finally {
        clearTimeout(scTimer);
      }
    } catch {
      // Sidecar unreachable; fall through to direct ComfyUI query
    }

    const extractComfyLoras = async (nodeClass: string): Promise<{ ok: boolean; loras: string[] }> => {
      const ctrl = new AbortController();
      const timer = setTimeout(() => ctrl.abort(), 2200);
      try {
        const r = await fetch(`${db.config.comfyUrl}/object_info/${nodeClass}`, { signal: ctrl.signal });
        if (!r.ok) return { ok: false, loras: [] };
        const json = (await r.json()) as Record<string, { input?: { required?: { lora_name?: unknown[] } } }>;
        const rawList = json?.[nodeClass]?.input?.required?.lora_name?.[0];
        return {
          ok: true,
          loras: Array.isArray(rawList) ? rawList.map((x) => String(x || '').trim()).filter(Boolean) : [],
        };
      } catch {
        return { ok: false, loras: [] };
      } finally {
        clearTimeout(timer);
      }
    };

    const [fullNode, modelOnlyNode] = await Promise.all([
      extractComfyLoras('LoraLoader'),
      extractComfyLoras('LoraLoaderModelOnly'),
    ]);
    const merged = Array.from(new Set([...fullNode.loras, ...modelOnlyNode.loras])).sort((a, b) =>
      a.localeCompare(b, 'en', { sensitivity: 'base' })
    );
    const comfyReachable = fullNode.ok || modelOnlyNode.ok;

    res.json({
      ok: true,
      source: 'comfy',
      sidecarReachable: false,
      comfyReachable,
      hasLoraLoader: fullNode.ok,
      hasLoraLoaderModelOnly: modelOnlyNode.ok,
      loras: merged,
      activeLoras: db.config.activeLoras || [],
      engineMode: db.config.engineMode,
    });
  });

  app.get('/api/package.zip', (req, res) => {
    const pkgDir = path.join(__dirname, 'public', 'st-package');
    const rawStRoot = String(req.query.stRoot || 'E:\\AIMODEL\\SillyTavern').trim();
    const cleanStRoot = rawStRoot.replace(/["<>|*?]/g, '').replace(/\\+$/, '') || 'E:\\AIMODEL\\SillyTavern';
    const rawRepo = String(req.query.repo || '').trim().replace(/^https?:\/\/github\.com\//i, '').replace(/\.git$/i, '');
    const [repoOwner = '', repoName = ''] = rawRepo.includes('/') ? rawRepo.split('/') : ['', ''];

    const packageFileNames = [
      'tek_tikla_kurulum.cmd',
      'WebtoonRPG_Launcher.cmd',
      'github_yayinla.cmd',
      'baslat.bat',
      'launcher.mjs',
      'launcher-host.cs',
      'sidecar-server.mjs',
      'sidecar-ui.mjs',
      'merge-st-settings.mjs',
      'version.json',
      '.gitignore',
      'index.js',
      'manifest.json',
      'settings.json',
      'RPG.json',
      'Default.json',
      'wai_illustrious.json',
      'qwen21.json',
      'anima.json',
    ];

    const entries: Array<{ name: string; data: Buffer }> = [];

    for (const filename of packageFileNames) {
      const fullPath = path.join(pkgDir, filename);
      if (!fs.existsSync(fullPath)) continue;
      let content = fs.readFileSync(fullPath, 'utf8');

      if (filename === 'tek_tikla_kurulum.cmd') {
        content = content
          .replace('set "ST_ROOT=E:\\AIMODEL\\SillyTavern"', `set "ST_ROOT=${cleanStRoot}"`)
          .replace(/\r?\n/g, '\r\n');
      } else if (/\.(cmd|bat)$/i.test(filename)) {
        content = content.replace(/\r?\n/g, '\r\n');
      } else if (filename === 'version.json' && repoOwner && repoName) {
        try {
          const vObj = JSON.parse(content);
          vObj.defaultRepoOwner = repoOwner.trim();
          vObj.defaultRepoName = repoName.trim();
          content = JSON.stringify(vObj, null, 2) + '\n';
        } catch {
          // keep original
        }
      }

      entries.push({ name: filename, data: Buffer.from(content, 'utf8') });
    }

    const readmeText = [
      'Webtoon RPG Orkestrator v6.16.0 (WAI-Illustrious-SDXL v17 + Qwen-Image-2.1 Omni) — Hizli Baslangic',
      '==================================================================================================',
      '',
      '1) Bu ZIP dosyasini bos bir klasore cikartin ve tek_tikla_kurulum.cmd dosyasina cift tiklayin.',
      '   - Mevcut SillyTavern tema, persona ve karakter ayarlariniz BOZULMAZ (yedek alinarak yamalanir).',
      '   - Siyah cmd ekrani acmadan calisan WebtoonRPG_Launcher.exe derlenir ve masaustunuze kisayol eklenir.',
      '',
      '2A) WAI-Illustrious-SDXL v17 Model Dosyalari (Varsayilan Motor · RTX 5080 ~8-10 GB VRAM):',
      '   - ComfyUI\\models\\checkpoints\\ -> waiIllustriousSDXL_v170.safetensors (CivitAI modelVersionId=2883731)',
      '   - ComfyUI\\custom_nodes\\ComfyUI_IPAdapter_plus (git clone https://github.com/cubiq/ComfyUI_IPAdapter_plus.git)',
      '   - ComfyUI\\models\\ipadapter\\   -> ip-adapter-plus_sdxl_vit-h.safetensors',
      '   - ComfyUI\\models\\clip_vision\\ -> CLIP-ViT-H-14-laion2B-s32B-b79K.safetensors',
      '',
      '2B) Qwen-Image-2.1 Uncensored Omni (Istenirse Sidecar/Launcher icinden tek tikla geri gecis):',
      '   - ComfyUI\\models\\diffusion_models\\ -> qwen-image-2.1-step90000-FP8-comfy.safetensors',
      '   - ComfyUI\\models\\text_encoders\\    -> qwen3vl_8b_fp8_scaled.safetensors',
      '   - ComfyUI\\models\\vae\\              -> qwen_image_2.1_vae_bf16.safetensors',
      '',
      '3) Kurulum bitince masaustundeki Webtoon RPG Studio kisayolundan (WebtoonRPG_Launcher.exe) baslatin.',
      '   - Launcher (http://127.0.0.1:3848) LM Studio, ComfyUI, Sidecar ve SillyTavern servislerini tek tikla baslatir.',
      '   - Canli Vucut & Gardirop Kasasi: http://127.0.0.1:3847 veya SillyTavern icinde /vault komutu.',
      '',
    ].join('\r\n');
    entries.push({ name: 'OKU_BENI.txt', data: Buffer.from(readmeText, 'utf8') });

    const zipBuf = buildZipBuffer(entries);
    res.setHeader('Content-Type', 'application/zip');
    res.setHeader('Content-Disposition', 'attachment; filename="webtoon-rpg-v6.16.0-paket.zip"');
    res.setHeader('Cache-Control', 'no-store');
    res.send(zipBuf);
  });

  app.post('/api/github/push', async (req, res) => {
    try {
      const rawRepo = String(req.body?.repo || 'kaygulugelmis-dev/RPGWEBTOON')
        .trim()
        .replace(/^https?:\/\/github\.com\//i, '')
        .replace(/\.git$/i, '')
        .replace(/^\/+|\/+$/g, '');
      const [owner = '', repoName = ''] = rawRepo.split('/');
      const branch = String(req.body?.branch || 'main').trim() || 'main';
      const token = String(req.body?.token || process.env.GITHUB_TOKEN || INTEGRATED_GITHUB_TOKEN).trim();
      const customMessage = String(req.body?.commitMessage || '').trim();

      if (!owner || !repoName) {
        res.status(400).json({ error: 'Geçerli bir GitHub depo adı girin (ör. kaygulugelmis-dev/RPGWEBTOON).' });
        return;
      }
      if (!token) {
        res.status(400).json({ error: 'GitHub Personal Access Token gerekli.' });
        return;
      }

      const pkgDir = path.join(__dirname, 'public', 'st-package');
      let pkgVersion = '6.16.0';
      try {
        const vParsed = JSON.parse(fs.readFileSync(path.join(pkgDir, 'version.json'), 'utf8'));
        if (vParsed?.version) pkgVersion = String(vParsed.version);
      } catch {
        // default 6.16.0
      }

      const commitMessage = customMessage || `Release v${pkgVersion} — WAI-Illustrious-SDXL v17 + IP-Adapter Plus, Bolgesel Maskeleme & Qwen-Image-2.1 Cift Motor`;

      const packageFileNames = [
        'tek_tikla_kurulum.cmd',
        'WebtoonRPG_Launcher.cmd',
        'github_yayinla.cmd',
        'baslat.bat',
        'launcher.mjs',
        'launcher-host.cs',
        'sidecar-server.mjs',
        'sidecar-ui.mjs',
        'merge-st-settings.mjs',
        'version.json',
        '.gitignore',
        'index.js',
        'manifest.json',
        'settings.json',
        'RPG.json',
        'Default.json',
        'wai_illustrious.json',
        'qwen21.json',
        'anima.json',
      ];

      const rootProjectFiles = [
        'package.json',
        'tsconfig.json',
        'vite.config.ts',
        'index.html',
        'metadata.json',
        'PROJECT_GUIDE.md',
        '.gitignore',
        'server.ts',
        'src/main.tsx',
        'src/App.tsx',
        'src/index.css',
        'src/shared/rpgEngine.ts',
      ];

      const treeItems: Array<{ path: string; mode: '100644'; type: 'blob'; content: string }> = [];

      const sanitizeForRemotePush = (raw: string): string => {
        let text = raw;
        if (token && token.length >= 10) {
          text = text.split(token).join('GITHUB_TOKEN_PLACEHOLDER');
        }
        text = text.split('').join('');
        return text;
      };

      for (const relPath of rootProjectFiles) {
        const full = path.join(__dirname, relPath);
        if (fs.existsSync(full)) {
          treeItems.push({
            path: relPath.replace(/\\/g, '/'),
            mode: '100644',
            type: 'blob',
            content: sanitizeForRemotePush(fs.readFileSync(full, 'utf8')),
          });
        }
      }

      for (const filename of packageFileNames) {
        const full = path.join(pkgDir, filename);
        if (!fs.existsSync(full)) continue;
        let content = fs.readFileSync(full, 'utf8');
        if (filename === 'version.json') {
          try {
            const vObj = JSON.parse(content);
            vObj.defaultRepoOwner = owner;
            vObj.defaultRepoName = repoName;
            content = JSON.stringify(vObj, null, 2) + '\n';
          } catch {
            // keep as is
          }
        }
        treeItems.push({
          path: `public/st-package/${filename}`,
          mode: '100644',
          type: 'blob',
          content: sanitizeForRemotePush(content),
        });
      }

      const ghHeaders = {
        Authorization: `Bearer ${token}`,
        Accept: 'application/vnd.github+json',
        'Content-Type': 'application/json',
        'User-Agent': 'WebtoonRPG-Studio-Publisher',
        'X-GitHub-Api-Version': '2022-11-28',
      };

      const apiBase = `https://api.github.com/repos/${encodeURIComponent(owner)}/${encodeURIComponent(repoName)}`;

      // 1. Get current branch HEAD ref
      let targetBranch = branch;
      let refRes = await fetch(`${apiBase}/git/ref/heads/${encodeURIComponent(targetBranch)}`, { headers: ghHeaders });
      if (refRes.status === 404 && targetBranch === 'main') {
        const masterRes = await fetch(`${apiBase}/git/ref/heads/master`, { headers: ghHeaders });
        if (masterRes.ok) {
          refRes = masterRes;
          targetBranch = 'master';
        }
      }

      if (!refRes.ok) {
        const errBody = await refRes.text().catch(() => '');
        res.status(refRes.status).json({
          error: `GitHub dalı okunamadı (${owner}/${repoName}@${targetBranch} · HTTP ${refRes.status}). Token yetkilerini (repo / contents:write) ve depo adını kontrol edin. Detay: ${errBody.slice(0, 180)}`,
        });
        return;
      }

      const refData = (await refRes.json()) as { object?: { sha?: string } };
      const headCommitSha = String(refData?.object?.sha || '').trim();
      if (!headCommitSha) {
        res.status(500).json({ error: 'GitHub HEAD commit SHA alınamadı.' });
        return;
      }

      // 2. Get base tree SHA from current HEAD commit
      const commitRes = await fetch(`${apiBase}/git/commits/${headCommitSha}`, { headers: ghHeaders });
      if (!commitRes.ok) {
        const errBody = await commitRes.text().catch(() => '');
        res.status(commitRes.status).json({ error: `GitHub mevcut commit okunamadı: ${errBody.slice(0, 180)}` });
        return;
      }
      const commitData = (await commitRes.json()) as { tree?: { sha?: string } };
      const baseTreeSha = String(commitData?.tree?.sha || '').trim();

      // 3. Create new Git tree with all updated files
      const treeRes = await fetch(`${apiBase}/git/trees`, {
        method: 'POST',
        headers: ghHeaders,
        body: JSON.stringify({
          base_tree: baseTreeSha,
          tree: treeItems,
        }),
      });
      if (!treeRes.ok) {
        const errBody = await treeRes.text().catch(() => '');
        res.status(treeRes.status).json({ error: `GitHub tree oluşturulamadı (HTTP ${treeRes.status}): ${errBody.slice(0, 200)}` });
        return;
      }
      const treeData = (await treeRes.json()) as { sha?: string };
      const newTreeSha = String(treeData?.sha || '').trim();

      // 4. Create commit
      const newCommitRes = await fetch(`${apiBase}/git/commits`, {
        method: 'POST',
        headers: ghHeaders,
        body: JSON.stringify({
          message: commitMessage,
          tree: newTreeSha,
          parents: [headCommitSha],
        }),
      });
      if (!newCommitRes.ok) {
        const errBody = await newCommitRes.text().catch(() => '');
        res.status(newCommitRes.status).json({ error: `GitHub commit oluşturulamadı (HTTP ${newCommitRes.status}): ${errBody.slice(0, 200)}` });
        return;
      }
      const newCommitData = (await newCommitRes.json()) as { sha?: string; html_url?: string };
      const newCommitSha = String(newCommitData?.sha || '').trim();

      // 5. Update branch reference
      const updateRefRes = await fetch(`${apiBase}/git/refs/heads/${encodeURIComponent(targetBranch)}`, {
        method: 'PATCH',
        headers: ghHeaders,
        body: JSON.stringify({
          sha: newCommitSha,
          force: false,
        }),
      });
      if (!updateRefRes.ok) {
        const errBody = await updateRefRes.text().catch(() => '');
        res.status(updateRefRes.status).json({ error: `GitHub branch ref güncellenemedi (HTTP ${updateRefRes.status}): ${errBody.slice(0, 200)}` });
        return;
      }

      const db = ensureDb();
      appendLog(
        db,
        'GitHub Push',
        `v${pkgVersion} (${treeItems.length} dosya) doğrudan ${owner}/${repoName}@${targetBranch} deposuna pushlandı (${newCommitSha.slice(0, 7)}).`,
        'ok'
      );
      saveDb(db);

      res.json({
        ok: true,
        version: pkgVersion,
        repo: `${owner}/${repoName}`,
        branch: targetBranch,
        commitSha: newCommitSha,
        commitUrl: `https://github.com/${owner}/${repoName}/commit/${newCommitSha}`,
        filesCount: treeItems.length,
      });
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      res.status(500).json({ error: `GitHub push hatası: ${msg}` });
    }
  });

  app.use('/st-package', express.static(path.join(__dirname, 'public', 'st-package')));

  const isProd = process.env.NODE_ENV === 'production';
  if (!isProd) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.join(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  const port = Number(process.env.PORT || 3000);
  app.listen(port, '0.0.0.0', () => {
    console.log(`[WebtoonRPG-Orkestrator] http://0.0.0.0:${port} adresinde hazir.`);
  });
}

startServer().catch((err) => {
  console.error('Sunucu baslatma hatasi:', err);
  process.exit(1);
});
