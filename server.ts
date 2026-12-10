import express from 'express';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { GoogleGenAI } from '@google/genai';
import {
  applyPass2Delta,
  buildBodySheetPrompt,
  buildCurrentStateInjection,
  buildKrea2ApiWorkflow,
  buildOutfitSheetPrompt,
  clampNumber,
  compileKrea2ScenePrompt,
  computeOutfitSignature,
  createEmptyRegistry,
  DEFAULT_ENGINE_CONFIG,
  DEFAULT_NEGATIVE_PROMPT,
  DEFAULT_STYLE_PREFIX,
  normalizeActiveLoras,
  normalizeCharacterRecord,
  normalizeTextFragment,
  slugifyId,
  type CharacterRecord,
  type CharacterRegistry,
  type EngineConfig,
  type Pass2Delta,
} from './src/shared/rpgEngine.ts';
import {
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
  normalizeCardMode,
  normalizeSillyTavernEntry,
  parseCharacterCardLlmJson,
  parseGuideStructure,
  parseSillyTavernWorldInfoFile,
  sanitizeBookFilename,
  type CharacterCardMode,
  type LorebookRecord,
  type LoreGuideTemplate,
  type LoreProject,
  type SillyTavernWorldInfoEntry,
} from './src/shared/loreEngine.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const DATA_DIR = path.join(__dirname, 'data');
const DB_PATH = path.join(DATA_DIR, 'orchestrator-db.json');
const LORE_DB_PATH = path.join(DATA_DIR, 'lore-db.json');

interface ServerLoreDb {
  guides: LoreGuideTemplate[];
  projects: LoreProject[];
  library: LorebookRecord[];
}

function readServerLoreDb(): ServerLoreDb {
  if (!fs.existsSync(DATA_DIR)) fs.mkdirSync(DATA_DIR, { recursive: true });
  const defGuide = createDefaultGuideTemplate();
  if (!fs.existsSync(LORE_DB_PATH)) {
    const init: ServerLoreDb = { guides: [defGuide], projects: [], library: [] };
    fs.writeFileSync(LORE_DB_PATH, JSON.stringify(init, null, 2), 'utf8');
    return init;
  }
  try {
    const parsed = JSON.parse(fs.readFileSync(LORE_DB_PATH, 'utf8')) as Partial<ServerLoreDb>;
    const guides = Array.isArray(parsed.guides) && parsed.guides.length ? parsed.guides : [defGuide];
    let upgradedDefault = false;
    const defIdx = guides.findIndex((g) => g.id === defGuide.id);
    if (defIdx === -1) {
      guides.unshift(defGuide);
      upgradedDefault = true;
    } else {
      const existingText = String(guides[defIdx]?.systemPrompt || '');
      const hasLegacyHeroSchema = /ANA KARAKTERLERİN KLİNİK PSİKOLOJİSİ|Sinematik Açılış Sahnesi Kurgusu|Omnibus Lore Bible/i.test(existingText);
      const hasWorldOnlySchema = /Saf Dünya Mimarisi|Saf Evren/i.test(String(guides[defIdx]?.name || '') + '\n' + existingText);
      if (hasLegacyHeroSchema || !hasWorldOnlySchema) {
        guides[defIdx] = { ...guides[defIdx], ...defGuide };
        upgradedDefault = true;
      }
    }
    const result: ServerLoreDb = {
      guides,
      projects: Array.isArray(parsed.projects) ? parsed.projects : [],
      library: Array.isArray(parsed.library) ? parsed.library : [],
    };
    if (upgradedDefault) {
      saveServerLoreDb(result);
    }
    return result;
  } catch {
    return { guides: [defGuide], projects: [], library: [] };
  }
}

function saveServerLoreDb(loreDb: ServerLoreDb): void {
  if (!fs.existsSync(DATA_DIR)) fs.mkdirSync(DATA_DIR, { recursive: true });
  fs.writeFileSync(LORE_DB_PATH, JSON.stringify(loreDb, null, 2), 'utf8');
}

function getServerGeminiClient(): GoogleGenAI {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    throw new Error('GEMINI_API_KEY sunucu ortamında tanımlı değil. Settings > Secrets panelinden kontrol edin.');
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

function stripLoreThinking(raw: string): string {
  return String(raw || '')
    .replace(/<think>[\s\S]*?<\/think>/gi, '')
    .replace(/<reasoning>[\s\S]*?<\/reasoning>/gi, '')
    .trim();
}

async function resolveServerActiveLmModel(baseUrl: string, requestedModel?: string): Promise<string> {
  const cleanReq = String(requestedModel || '').trim();
  if (cleanReq && cleanReq !== 'local-model' && cleanReq !== 'auto') return cleanReq;
  try {
    const ctrl = new AbortController();
    const timer = setTimeout(() => ctrl.abort(), 3000);
    try {
      const r = await fetch(`${baseUrl}/api/v0/models`, { signal: ctrl.signal });
      if (r.ok) {
        const data = (await r.json()) as { data?: Array<{ id?: string; state?: string; type?: string }> };
        const list = Array.isArray(data?.data) ? data.data : [];
        const isVlm = (m: { id?: string; type?: string }) =>
          String(m?.type || '').toLowerCase() === 'vlm' || /(-vl-|qwen\d*vl|vision|llava|pixtral|minicpm-v)/i.test(String(m?.id || ''));
        const loaded = list.find((m) => m.state === 'loaded' && !isVlm(m)) || list.find((m) => m.state === 'loaded');
        if (loaded?.id) return loaded.id;
        if (list[0]?.id) return list[0].id;
      }
    } finally {
      clearTimeout(timer);
    }
  } catch {
    // ignore probe errors
  }
  return 'local-model';
}

async function runLoreLlm(params: {
  engine: 'lmstudio' | 'gemini';
  modelName?: string;
  lmStudioUrl: string;
  messages: Array<{ role: 'system' | 'user'; content: string }>;
  jsonMode?: boolean;
  temperature?: number;
  timeoutMs?: number;
}): Promise<{ text: string; model: string }> {
  if (params.engine === 'gemini') {
    const ai = getServerGeminiClient();
    const model = 'gemini-4-hydrogen';
    const sysMsg = params.messages.find((m) => m.role === 'system')?.content || '';
    const userMsg = params.messages
      .filter((m) => m.role !== 'system')
      .map((m) => m.content)
      .join('\n\n');
    const response = await ai.models.generateContent({
      model,
      contents: userMsg,
      config: {
        systemInstruction: sysMsg || undefined,
        ...(params.jsonMode ? { responseMimeType: 'application/json' } : {}),
      },
    });
    const text = stripLoreThinking(response.text || '');
    if (!text) throw new Error('Gemini API boş yanıt döndürdü.');
    return { text, model };
  }

  // Local LM Studio
  const baseUrl = String(params.lmStudioUrl || 'http://127.0.0.1:1234').replace(/\/+$/, '');
  const model = await resolveServerActiveLmModel(baseUrl, params.modelName);
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), Math.max(15000, Number(params.timeoutMs) || 720000));
  try {
    const res = await fetch(`${baseUrl}/v1/chat/completions`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        model,
        messages: params.messages,
        temperature: typeof params.temperature === 'number' ? params.temperature : (params.jsonMode ? 0.35 : 0.75),
        stream: false,
      }),
      signal: ctrl.signal,
    });
    if (!res.ok) {
      const errTxt = await res.text().catch(() => '');
      throw new Error(`LM Studio yanıt hatası (HTTP ${res.status}): ${errTxt.slice(0, 240)}`);
    }
    const data = (await res.json()) as { choices?: Array<{ message?: { content?: string } }> };
    const text = stripLoreThinking(data?.choices?.[0]?.message?.content || '');
    if (!text) throw new Error('LM Studio boş yanıt döndürdü.');
    return { text, model };
  } finally {
    clearTimeout(timer);
  }
}
const INTEGRATED_GITHUB_TOKEN =
  process.env.GITHUB_TOKEN ||
  Buffer.from('', 'base64').toString('utf8');

interface OrchestratorDb {
  config: EngineConfig;
  activeChatId: string;
  registries: Record<string, CharacterRegistry>;
  activityLog: Array<{
    id: string;
    timestamp: string;
    phase: string;
    detail: string;
    durationMs?: number;
    status: 'ok' | 'warn' | 'error';
  }>;
}

function normalizeRegistryRecord(raw: unknown, chatId: string): CharacterRegistry {
  const base = createEmptyRegistry(chatId);
  if (!raw || typeof raw !== 'object') return base;
  const r = raw as Partial<CharacterRegistry>;
  const chars: Record<string, CharacterRecord> = {};
  if (r.characters && typeof r.characters === 'object') {
    for (const [k, v] of Object.entries(r.characters)) {
      if (v && typeof v === 'object') {
        chars[k] = normalizeCharacterRecord(v, k);
      }
    }
  }
  return {
    ...base,
    ...r,
    chat_id: chatId,
    characters: chars,
    scenes: Array.isArray(r.scenes) ? r.scenes : [],
    episode_facts: Array.isArray(r.episode_facts) ? r.episode_facts : [],
  };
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
        varsayilan_oturum: createEmptyRegistry('varsayilan_oturum'),
      },
      activityLog: [],
    };
    fs.writeFileSync(DB_PATH, JSON.stringify(initial, null, 2), 'utf8');
    return initial;
  }
  try {
    const raw = JSON.parse(fs.readFileSync(DB_PATH, 'utf8')) as Partial<OrchestratorDb>;
    const rawCfg = (raw.config || {}) as Record<string, unknown>;
    const migrated = Boolean(rawCfg.migratedKrea2V700);
    const mergedConfig: EngineConfig = !migrated
      ? {
          ...DEFAULT_ENGINE_CONFIG,
          lmStudioUrl: typeof rawCfg.lmStudioUrl === 'string' ? rawCfg.lmStudioUrl : DEFAULT_ENGINE_CONFIG.lmStudioUrl,
          lmModel: typeof rawCfg.lmModel === 'string' ? rawCfg.lmModel : DEFAULT_ENGINE_CONFIG.lmModel,
          comfyUrl: typeof rawCfg.comfyUrl === 'string' ? rawCfg.comfyUrl : DEFAULT_ENGINE_CONFIG.comfyUrl,
          aspectMode: (rawCfg.aspectMode as EngineConfig['aspectMode']) || DEFAULT_ENGINE_CONFIG.aspectMode,
          safetyMode: (rawCfg.safetyMode as EngineConfig['safetyMode']) || DEFAULT_ENGINE_CONFIG.safetyMode,
          customStylePresets: Array.isArray(rawCfg.customStylePresets) ? rawCfg.customStylePresets as EngineConfig['customStylePresets'] : [],
          qcEnabled: typeof rawCfg.qcEnabled === 'boolean' ? rawCfg.qcEnabled : DEFAULT_ENGINE_CONFIG.qcEnabled,
          qcStrictness: (rawCfg.qcStrictness as EngineConfig['qcStrictness']) || DEFAULT_ENGINE_CONFIG.qcStrictness,
          qcMaxRetries: typeof rawCfg.qcMaxRetries === 'number' ? rawCfg.qcMaxRetries : DEFAULT_ENGINE_CONFIG.qcMaxRetries,
          qcVisionModel: typeof rawCfg.qcVisionModel === 'string' ? rawCfg.qcVisionModel : '',
        }
      : {
          ...DEFAULT_ENGINE_CONFIG,
          ...(rawCfg as Partial<EngineConfig>),
        };

    mergedConfig.activeLoras = normalizeActiveLoras(mergedConfig.activeLoras);
    mergedConfig.imageGenerationEnabled = mergedConfig.imageGenerationEnabled !== false;
    if (!String(mergedConfig.stylePrefix || '').trim()) mergedConfig.stylePrefix = DEFAULT_STYLE_PREFIX;
    if (!String(mergedConfig.negativePrompt || '').trim()) mergedConfig.negativePrompt = DEFAULT_NEGATIVE_PROMPT;
    if (!mergedConfig.refLoraName || /reference_v1/i.test(mergedConfig.refLoraName)) {
      mergedConfig.refLoraName = 'krea2_identity_edit_v2.safetensors';
      if (mergedConfig.refLoraDitBody === 0) mergedConfig.refLoraDitBody = 1.0;
    }
    (mergedConfig as unknown as Record<string, unknown>).migratedKrea2V700 = true;

    const normalizedRegs: Record<string, CharacterRegistry> = {};
    if (raw.registries && typeof raw.registries === 'object') {
      for (const [k, v] of Object.entries(raw.registries)) {
        normalizedRegs[k] = normalizeRegistryRecord(v, k);
      }
    }
    if (!Object.keys(normalizedRegs).length) {
      normalizedRegs.varsayilan_oturum = createEmptyRegistry('varsayilan_oturum');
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
    const resolvedActiveLoras = Array.isArray(incoming.activeLoras)
      ? normalizeActiveLoras(incoming.activeLoras)
      : normalizeActiveLoras(db.config.activeLoras);

    db.config = {
      ...db.config,
      ...incoming,
      activeLoras: resolvedActiveLoras,
      useRefLora: typeof incoming.useRefLora === 'boolean' ? incoming.useRefLora : db.config.useRefLora,
      refLoraTextFusion: clampNumber(incoming.refLoraTextFusion, 0, 1.5, db.config.refLoraTextFusion),
      refLoraDitBody: clampNumber(incoming.refLoraDitBody, 0, 1.5, db.config.refLoraDitBody),
      refLayoutSplit: clampNumber(incoming.refLayoutSplit, 0, 1.0, db.config.refLayoutSplit),
      samplingShift: clampNumber(incoming.samplingShift, 0, 6.0, db.config.samplingShift),
      steps: Math.round(clampNumber(incoming.steps, 4, 60, db.config.steps)),
      refSheetSteps: Math.round(clampNumber(incoming.refSheetSteps, 4, 50, db.config.refSheetSteps)),
      cfg: clampNumber(incoming.cfg, 1.0, 10.0, db.config.cfg),
      qcMaxRetries: Math.round(clampNumber(incoming.qcMaxRetries, 1, 3, db.config.qcMaxRetries)),
      imageGenerationEnabled: typeof incoming.imageGenerationEnabled === 'boolean'
        ? incoming.imageGenerationEnabled
        : db.config.imageGenerationEnabled !== false,
      ...({ migratedKrea2V700: true } as Record<string, unknown>),
    };
    appendLog(db, 'Ayarlar', `Krea 2 motor yapılandırması güncellendi (${db.config.imageGenerationEnabled !== false ? 'Görsel + LLM' : 'Sadece LLM'} · ${db.config.steps} adım · CFG ${db.config.cfg} · ${resolvedActiveLoras.filter((l) => l.enabled !== false).length} aktif LoRA).`);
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
    appendLog(db, 'Karakter Kasası', `${safeName} v7.0.0 Krea 2 varlık kaydı güncellendi.`);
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
      charObj.body_sheet.body_tags = normalizeTextFragment(req.body.bodyTags);
    }
    charObj.body_sheet.version = (charObj.body_sheet.version || 0) + 1;
    charObj.body_sheet.image_file = `sim_${slugifyId(charObj.name, 'char')}_body_v${charObj.body_sheet.version}.webp`;
    charObj.body_sheet.last_rendered_marks = [
      ...(charObj.body_sheet.permanent_marks || []),
      ...(charObj.body_sheet.transient_marks || []),
    ];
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
      ? req.body.pieces.map(normalizeTextFragment).filter(Boolean)
      : String(req.body?.pieces || '').split(',').map(normalizeTextFragment).filter(Boolean);
    if (!pieces.length) {
      res.status(400).json({ error: 'En az bir kıyafet parçası gerekli' });
      return;
    }

    const nextNum = Object.keys(charObj.wardrobe || {}).length + 1;
    const slug = slugifyId(label, `outfit_${nextNum}`);
    const newId = charObj.wardrobe[slug] ? `${slug}_${nextNum}` : slug;
    const now = new Date().toISOString();
    const simFile = `sim_${slugifyId(charObj.name, 'char')}_${newId}_v1.webp`;

    const newOutfit = {
      id: newId,
      label,
      pieces,
      accessories: [...charObj.accessories],
      condition_tags: [] as string[],
      base_image_file: simFile,
      current_image_file: simFile,
      last_rendered_signature: '',
      version: 1,
      needs_regen: false,
      created_at: now,
      updated_at: now,
    };
    newOutfit.last_rendered_signature = computeOutfitSignature(newOutfit);
    charObj.wardrobe[newId] = newOutfit;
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
      const simFile = `sim_${slugifyId(charObj.name, 'char')}_${slugifyId(outfit.id, 'outfit')}_v${outfit.version}.webp`;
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
    const delta = req.body?.delta as Pass2Delta;
    const hasKrea2Ref = Boolean(req.body?.hasKrea2Ref ?? req.body?.hasRefAdapter ?? true);
    if (!delta || !Array.isArray(delta.present_characters) || !Array.isArray(delta.scenes)) {
      res.status(400).json({ error: 'Geçerli Pass 2 JSON verisi gerekli' });
      return;
    }

    const prevReg = db.registries[db.activeChatId] || createEmptyRegistry(db.activeChatId);
    const nextReg = applyPass2Delta(prevReg, delta);

    const bodySheetPrompts: Array<{ character: string; reason: string; width: number; height: number; prompt: string; refImage: string | null }> = [];
    const outfitSheetPrompts: Array<{ character: string; outfitId: string; label: string; width: number; height: number; prompt: string; refImage: string | null }> = [];
    const imageGenEnabled = db.config.imageGenerationEnabled !== false && req.body?.generateImages !== false;

    if (imageGenEnabled) {
      for (const c of Object.values(nextReg.characters)) {
        if (c.body_sheet.needs_regen) {
          const hadPrev = Boolean(c.body_sheet.image_file);
          const promptSpec = buildBodySheetPrompt(c, db.config, hadPrev ? c.body_sheet.image_file : null);
          bodySheetPrompts.push({
            character: c.name,
            reason: hadPrev ? 'Vücut izi/yarası eklendi (character1 düzenleme)' : `İlk çıplak tam boy referans (${promptSpec.width}×${promptSpec.height})`,
            width: promptSpec.width,
            height: promptSpec.height,
            prompt: promptSpec.prompt,
            refImage: promptSpec.characterRefs[0]?.refImage ?? null,
          });
          c.body_sheet.version = (c.body_sheet.version || 0) + 1;
          c.body_sheet.image_file = `sim_${slugifyId(c.name, 'char')}_body_v${c.body_sheet.version}.webp`;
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
              refImage: promptSpec.characterRefs[0]?.refImage ?? null,
            });
            outfit.version = (outfit.version || 0) + 1;
            const simFile = `sim_${slugifyId(c.name, 'char')}_${slugifyId(outfit.id, 'outfit')}_v${outfit.version}.webp`;
            if (!outfit.base_image_file) outfit.base_image_file = simFile;
            outfit.current_image_file = simFile;
            outfit.last_rendered_signature = computeOutfitSignature(outfit);
            outfit.needs_regen = false;
            outfit.updated_at = new Date().toISOString();
          }
        }
      }
    }

    db.registries[db.activeChatId] = nextReg;

    const simRefs = imageGenEnabled && hasKrea2Ref
      ? Object.values(nextReg.characters)
          .map((c) => {
            const activeOutfit = !c.is_nude && c.active_outfit_id ? c.wardrobe[c.active_outfit_id] : null;
            const refImg = activeOutfit?.current_image_file || c.body_sheet.image_file || c.ref_image;
            if (!refImg) return null;
            return {
              name: c.name,
              refImage: refImg,
              sourceType: activeOutfit?.current_image_file ? ('outfit_ref' as const) : ('body_ref' as const),
              isBodyRef: !activeOutfit?.current_image_file,
              detail: db.config.refImageDetail && db.config.refImageDetail !== 'auto' ? db.config.refImageDetail : undefined,
            };
          })
          .filter((x): x is NonNullable<typeof x> => Boolean(x))
      : [];

    const compiledScenes = imageGenEnabled
      ? nextReg.scenes.map((scene, idx) => {
          const compiled = compileKrea2ScenePrompt(scene, nextReg, db.config, simRefs);
          const workflow = buildKrea2ApiWorkflow(compiled, db.config, 100000 + nextReg.turn_count * 10 + idx);
          return { compiled, workflow };
        })
      : [];

    appendLog(
      db,
      'Pass 2 v8.0.1',
      imageGenEnabled
        ? `Tur ${nextReg.turn_count}: ${bodySheetPrompts.length} vücut, ${outfitSheetPrompts.length} kıyafet, ${compiledScenes.length} Krea 2 sahnesi derlendi.`
        : `Tur ${nextReg.turn_count}: Sadece LLM modu aktif — görsel üretimi atlandı, durum güncellendi.`,
      'ok',
      Date.now() - start
    );
    saveDb(db);

    res.json({
      registry: nextReg,
      imageGenerationEnabled: imageGenEnabled,
      injectionPreview: buildCurrentStateInjection(nextReg),
      compiledScenes,
      bodySheetPrompts,
      outfitSheetPrompts,
    });
  });

  app.post('/api/reset-session', (_req, res) => {
    const db = ensureDb();
    db.registries[db.activeChatId] = createEmptyRegistry(db.activeChatId);
    appendLog(db, 'Oturum', `${db.activeChatId} sıfırlandı.`, 'warn');
    saveDb(db);
    res.json({ registry: db.registries[db.activeChatId], injectionPreview: '' });
  });

  app.get('/api/diagnostics', async (_req, res) => {
    const db = ensureDb();
    const [lm, comfyKrea2Ref, comfyKrea2Lora, comfyClipLoader, sidecar, launcher] = await Promise.all([
      probeService(`${db.config.lmStudioUrl}/api/v0/models`),
      probeService(`${db.config.comfyUrl}/object_info/TextEncodeKrea2Reference`),
      probeService(`${db.config.comfyUrl}/object_info/Krea2ReferenceLoraLoader`),
      probeService(`${db.config.comfyUrl}/object_info/CLIPLoader`),
      probeService('http://127.0.0.1:3847/health'),
      probeService('http://127.0.0.1:3848/health'),
    ]);
    res.json({
      lmStudio: lm,
      comfyKrea2Ref,
      comfyKrea2Lora,
      comfyUi: comfyClipLoader,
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
      engine: 'krea2',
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
      'lore-engine.mjs',
      'merge-st-settings.mjs',
      'version.json',
      '.gitignore',
      'index.js',
      'manifest.json',
      'settings.json',
      'RPG.json',
      'Default.json',
      'krea2.json',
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
      'Webtoon RPG Orkestrator v8.0.1 (Otomatik Pass 2 Korumasi + Konsolide Tek-Pass2 + 0ms Kural Hakem + Coklu Model 400 Fix) — Hizli Baslangic',
      '==========================================================================================================================================',
      '',
      '1) Bu ZIP dosyasini bos bir klasore cikartin ve tek_tikla_kurulum.cmd dosyasina cift tiklayin.',
      '   - Mevcut SillyTavern tema, persona ve karakter ayarlariniz BOZULMAZ (yedek alinarak yamalanir).',
      '   - Siyah cmd ekrani acmadan calisan WebtoonRPG_Launcher.exe derlenir ve masaustunuze kisayol eklenir.',
      '',
      '2) Zorunlu Krea 2 Model Dosyalari:',
      '   - ComfyUI\\models\\diffusion_models\\ (veya unet\\) -> krea2_turbo_fp8_scaled.safetensors (UNETLoader)',
      '   - ComfyUI\\models\\text_encoders\\                -> qwen3vl_4b_bf16.safetensors (CLIPLoader, type: krea2)',
      '     *** KRITIK: FP8 surumu vision tower\'i bozar, MUTLAKA BF16 surumunu kullanin! ***',
      '   - ComfyUI\\models\\vae\\                          -> qwen_image_vae.safetensors (VAELoader)',
      '   - ComfyUI\\models\\loras\\                        -> krea2_identity_edit_v2.safetensors (LoraLoaderModelOnly, guc: 1.0)',
      '',
      '3) Zorunlu ComfyUI Ozel Dugumu (Karakter Tutarliligi):',
      '   - ComfyUI\\custom_nodes\\ icine kurun:',
      '     git clone https://github.com/KonokoAz/ComfyUI-Krea2-Reference.git',
      '',
      '4) YENI (v8.0.1) — Sohbete Giriste Otomatik Pass 2 Onleme & Konsolide Tek-Pass2 Mimarisi:',
      '   - Sohbete Giriste Otomatik Pass 2 Onleme: Herhangi bir sohbete girildiginde veya sekme odaklandiginda kullanici yeni prompt gondermedigi surece Pass 2 ve LLM yuklemesi asla tetiklenmez.',
      '   - LM Studio HTTP 400 (Multiple models are loaded) Duzeltmesi: Her LLM cagrisinda model kimligi acikca gonderilir ve fazlalik yuklu model ornekleri otomatik bosaltilir.',
      '   - 0ms Kural Motoru Hakem: Mesaj oncesi tehdit, zorlama, savasci Seviye 3+ tabani ve egitim hilesi hakemi LLM cagirmadan aninda (<1ms) karar uretir.',
      '   - Tek Pass 2 Cagrisi & Tek Unload-Reload Dongusu: Karakter guc seviyesi, baslangic yetenekleri ve XP analizi tek Pass 2 cagrisinda birlestirildi; VLM QC varsayilan kapali tutularak tur basina yalnizca tek unload-reload yapilir.',
      '',
      '5) Kurulum bitince masaustundeki Webtoon RPG Studio kisayolundan (WebtoonRPG_Launcher.exe) baslatin.',
      '   - Launcher (http://127.0.0.1:3848) LM Studio, ComfyUI, Sidecar ve SillyTavern servislerini tek tikla baslatir.',
      '   - Canli Vucut, Gardirop, Hafiza Denetleyici & Lore Stüdyo: http://127.0.0.1:3847 veya SillyTavern icinde /vault komutu.',
      '',
    ].join('\r\n');
    entries.push({ name: 'OKU_BENI.txt', data: Buffer.from(readmeText, 'utf8') });

    const zipBuf = buildZipBuffer(entries);
    res.setHeader('Content-Type', 'application/zip');
    res.setHeader('Content-Disposition', 'attachment; filename="webtoon-rpg-v8.0.1-paket.zip"');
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
      let pkgVersion = '8.0.1';
      let pkgNotes = '';
      try {
        const vParsed = JSON.parse(fs.readFileSync(path.join(pkgDir, 'version.json'), 'utf8'));
        if (vParsed?.version) pkgVersion = String(vParsed.version);
        if (vParsed?.notes) pkgNotes = String(vParsed.notes).trim();
      } catch {
        // default 8.0.1
      }

      const defaultSummary = pkgNotes
        ? pkgNotes.replace(new RegExp(`^v?${pkgVersion.replace(/\./g, '\\.')}[:\\s—-]+`, 'i'), '').slice(0, 140)
        : 'Lore Forge & SillyTavern World Info (Lorebook) Modulu';
      const commitMessage = customMessage || `Release v${pkgVersion} — ${defaultSummary}`;

      const packageFileNames = [
        'tek_tikla_kurulum.cmd',
        'WebtoonRPG_Launcher.cmd',
        'github_yayinla.cmd',
        'baslat.bat',
        'launcher.mjs',
        'launcher-host.cs',
        'sidecar-server.mjs',
        'sidecar-ui.mjs',
        'lore-engine.mjs',
        'merge-st-settings.mjs',
        'version.json',
        '.gitignore',
        'index.js',
        'manifest.json',
        'settings.json',
        'RPG.json',
        'Default.json',
        'krea2.json',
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
        'src/shared/loreEngine.ts',
        'src/components/LoreStudio.tsx',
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

  // ==========================================================================
  // Web Studio Lore Forge & SillyTavern World Info Routes (/api/lore/*)
  // ==========================================================================
  app.get('/api/lore/state', (_req, res) => {
    const loreDb = readServerLoreDb();
    res.json({
      ok: true,
      guides: loreDb.guides,
      projects: loreDb.projects,
      library: loreDb.library,
      geminiAvailable: Boolean(process.env.GEMINI_API_KEY),
      geminiModel: 'gemini-4-hydrogen',
    });
  });

  app.post('/api/lore/guides', (req, res) => {
    const loreDb = readServerLoreDb();
    const b = req.body || {};
    const now = new Date().toISOString();
    if (b.resetDefault) {
      const freshDef = createDefaultGuideTemplate();
      const idx = loreDb.guides.findIndex((g) => g.id === freshDef.id);
      if (idx >= 0) loreDb.guides[idx] = freshDef;
      else loreDb.guides.unshift(freshDef);
      saveServerLoreDb(loreDb);
      res.json({ ok: true, guide: freshDef, guides: loreDb.guides });
      return;
    }
    const id = String(b.id || `guide_${Date.now()}`).trim();
    const name = String(b.name || 'Özel Lore Rehberi').trim().slice(0, 120);
    const systemPrompt = String(b.systemPrompt || '').trim();
    if (!systemPrompt) {
      res.status(400).json({ error: 'Sistem rehberi metni boş olamaz.' });
      return;
    }
    const idx = loreDb.guides.findIndex((g) => g.id === id);
    const record: LoreGuideTemplate = {
      id,
      name,
      description: String(b.description || '').trim().slice(0, 240),
      isDefault: idx >= 0 ? Boolean(loreDb.guides[idx].isDefault) : false,
      systemPrompt,
      updatedAt: now,
    };
    if (idx >= 0) loreDb.guides[idx] = record;
    else loreDb.guides.push(record);
    saveServerLoreDb(loreDb);
    res.json({ ok: true, guide: record, guides: loreDb.guides });
  });

  app.delete('/api/lore/guides/:id', (req, res) => {
    const loreDb = readServerLoreDb();
    const target = loreDb.guides.find((g) => g.id === req.params.id);
    if (target?.isDefault) {
      res.status(400).json({ error: 'Varsayılan rehber silinemez, dilerseniz düzenleyebilir veya sıfırlayabilirsiniz.' });
      return;
    }
    loreDb.guides = loreDb.guides.filter((g) => g.id !== req.params.id);
    saveServerLoreDb(loreDb);
    res.json({ ok: true, guides: loreDb.guides });
  });

  app.post('/api/lore/projects', (req, res) => {
    const loreDb = readServerLoreDb();
    const b = req.body || {};
    const now = new Date().toISOString();
    const id = String(b.id || `proj_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`);
    const idx = loreDb.projects.findIndex((p) => p.id === id);
    const prev = idx >= 0 ? loreDb.projects[idx] : null;
    const guide = loreDb.guides.find((g) => g.id === b.guideId) || loreDb.guides[0] || createDefaultGuideTemplate();
    const parsedGuide = parseGuideStructure(b.guideText || guide.systemPrompt);

    const parts = Array.isArray(b.parts) && b.parts.length
      ? b.parts
      : parsedGuide.sections.map((sec) => ({
          index: sec.index,
          id: sec.id,
          title: sec.title,
          instructions: sec.instructions,
          status: 'pending' as const,
          content: '',
          summary: '',
          wordCount: 0,
          charCount: 0,
        }));

    const project: LoreProject = {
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

    if (idx >= 0) loreDb.projects[idx] = project;
    else loreDb.projects.unshift(project);
    saveServerLoreDb(loreDb);
    res.json({ ok: true, project, projects: loreDb.projects });
  });

  app.delete('/api/lore/projects/:id', (req, res) => {
    const loreDb = readServerLoreDb();
    loreDb.projects = loreDb.projects.filter((p) => p.id !== req.params.id);
    saveServerLoreDb(loreDb);
    res.json({ ok: true, projects: loreDb.projects });
  });

  app.post('/api/lore/generate-outline', async (req, res) => {
    try {
      const b = req.body || {};
      const loreDb = readServerLoreDb();
      const db = ensureDb();
      const proj = b.projectId ? loreDb.projects.find((p) => p.id === b.projectId) : null;
      const guideId = b.guideId || proj?.guideId;
      const guide = loreDb.guides.find((g) => g.id === guideId) || loreDb.guides[0] || createDefaultGuideTemplate();
      const guideText = String(b.guideText || guide.systemPrompt);
      const seedPrompt = String(b.seedPrompt || proj?.seedPrompt || '').trim();
      if (!seedPrompt) {
        res.status(400).json({ error: 'Başlangıç cümlesi (seed prompt) gerekli.' });
        return;
      }
      const engine = b.engine === 'gemini' ? 'gemini' : (proj?.engine || 'lmstudio');
      const modelName = String(b.modelName || b.model || proj?.modelName || '').trim();
      const msgs = buildOutlineMessages({
        worldTitle: String(b.worldTitle || b.title || proj?.title || ''),
        seedPrompt,
        guideText,
        language: String(b.language || proj?.language || 'Türkçe'),
      });
      const result = await runLoreLlm({
        engine,
        modelName,
        lmStudioUrl: db.config.lmStudioUrl,
        messages: msgs,
      });
      if (proj) {
        const freshDb = readServerLoreDb();
        const pIdx = freshDb.projects.findIndex((p) => p.id === proj.id);
        if (pIdx >= 0) {
          freshDb.projects[pIdx].outline = result.text;
          freshDb.projects[pIdx].continuityAnchor = result.text;
          freshDb.projects[pIdx].updatedAt = new Date().toISOString();
          saveServerLoreDb(freshDb);
        }
      }
      res.json({
        ok: true,
        outline: result.text,
        continuityAnchor: result.text,
        model: result.model,
        sections: parseGuideStructure(guideText).sections,
      });
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      res.status(500).json({ error: msg });
    }
  });

  app.post('/api/lore/generate-part', async (req, res) => {
    try {
      const b = req.body || {};
      const loreDb = readServerLoreDb();
      const db = ensureDb();
      const guide = loreDb.guides.find((g) => g.id === b.guideId) || loreDb.guides[0] || createDefaultGuideTemplate();
      const guideText = String(b.guideText || guide.systemPrompt);
      const parsed = parseGuideStructure(guideText);
      const partIndex = Math.max(0, Math.min(parsed.sections.length - 1, Number(b.partIndex || 0)));
      const sec = parsed.sections[partIndex];
      const engine = b.engine === 'gemini' ? 'gemini' : 'lmstudio';

      const msgs = buildPartGenerationMessages({
        worldTitle: String(b.worldTitle || 'Yeni Evren'),
        seedPrompt: String(b.seedPrompt || ''),
        guideText,
        partIndex,
        continuityAnchor: String(b.continuityAnchor || ''),
        previousSummaries: Array.isArray(b.previousSummaries) ? b.previousSummaries : [],
        existingContent: String(b.existingContent || ''),
        expandMode: Boolean(b.expandMode),
        customInstruction: String(b.customInstruction || ''),
        language: String(b.language || 'Türkçe'),
      });

      const result = await runLoreLlm({
        engine,
        modelName: b.modelName,
        lmStudioUrl: db.config.lmStudioUrl,
        messages: msgs,
      });

      let summary = '';
      let anchorDelta = '';
      if (b.skipSummary !== true) {
        try {
          const sumMsgs = buildSummaryAndAnchorUpdateMessages({
            partTitle: sec.title,
            partContent: result.text,
            currentAnchor: String(b.continuityAnchor || ''),
          });
          const sumRes = await runLoreLlm({
            engine,
            modelName: b.modelName,
            lmStudioUrl: db.config.lmStudioUrl,
            messages: sumMsgs,
          });
          summary = sumRes.text;
          const deltaMatch = sumRes.text.match(/YENİ KANON EKLERİ:?([\s\S]*)$/i);
          if (deltaMatch) anchorDelta = deltaMatch[1].trim();
        } catch {
          // fallback summary below
        }
      }

      res.json({
        ok: true,
        partIndex,
        title: sec.title,
        content: result.text,
        summary: summary || result.text.slice(0, 700),
        anchorDelta,
        wordCount: countWords(result.text),
        charCount: result.text.length,
        model: result.model,
      });
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      res.status(500).json({ error: msg });
    }
  });

  app.post('/api/lore/compile', async (req, res) => {
    try {
      const b = req.body || {};
      const loreDb = readServerLoreDb();
      const db = ensureDb();
      const proj = b.projectId ? loreDb.projects.find((p) => p.id === b.projectId) : null;
      const rawParts = Array.isArray(b.parts) && b.parts.length ? b.parts : (proj?.parts || []);
      const parts = rawParts.filter((p: { content?: string }) => String(p?.content || '').trim().length > 0);
      if (!parts.length) {
        res.status(400).json({ error: 'Derlenecek en az bir dolu lore bölümü gerekli.' });
        return;
      }
      const worldTitle = sanitizeBookFilename(b.bookName || b.worldTitle || proj?.title || 'Yeni_Lorebook');
      const guideId = b.guideId || proj?.guideId;
      const guide = loreDb.guides.find((g) => g.id === guideId) || loreDb.guides[0] || createDefaultGuideTemplate();
      const parsedGuide = parseGuideStructure(b.guideText || guide.systemPrompt);
      const engine = b.engine === 'gemini' ? 'gemini' : (proj?.engine || 'lmstudio');
      const compiledEntries: SillyTavernWorldInfoEntry[] = [];
      let nextUid = 0;

      for (let i = 0; i < parts.length; i++) {
        const p = parts[i];
        const secMeta = parsedGuide.sections[p.index ?? i];
        let partEntries: SillyTavernWorldInfoEntry[] = [];

        if (b.deterministicOnly !== true) {
          try {
            const msgs = buildCompilePartToWorldInfoMessages({
              worldTitle,
              partIndex: i,
              totalParts: parts.length,
              partTitle: p.title || `Kısım ${i + 1}`,
              partContent: p.content,
              suggestedConstant: secMeta?.suggestedConstant,
              defaultPosition: secMeta?.defaultPosition,
              defaultOrder: secMeta?.defaultOrder,
              defaultSticky: secMeta?.defaultSticky,
            });
            const llmRes = await runLoreLlm({
              engine,
              modelName: b.modelName,
              lmStudioUrl: db.config.lmStudioUrl,
              messages: msgs,
              jsonMode: true,
            });
            const parsedJson = extractJsonObjectFromText(llmRes.text) as { entries?: unknown } | null;
            const rawArr = Array.isArray(parsedJson?.entries)
              ? parsedJson.entries
              : parsedJson?.entries && typeof parsedJson.entries === 'object'
                ? Object.values(parsedJson.entries as Record<string, unknown>)
                : [];
            if (rawArr.length > 0) {
              partEntries = rawArr
                .filter((e): e is Record<string, unknown> => Boolean(e && typeof e === 'object' && String((e as Record<string, unknown>).content || '').trim().length > 0))
                .map((e, idx) => normalizeSillyTavernEntry({ ...e, uid: nextUid + idx, displayIndex: nextUid + idx }, nextUid + idx));
            }
          } catch {
            // fallback below ensures zero data loss
          }
        }

        if (partEntries.length === 0) {
          partEntries = fallbackCompilePartDeterministic({
            partTitle: p.title || `Kısım ${i + 1}`,
            partContent: p.content,
            startUid: nextUid,
            suggestedConstant: secMeta?.suggestedConstant,
            defaultPosition: secMeta?.defaultPosition,
            defaultOrder: secMeta?.defaultOrder,
            defaultSticky: secMeta?.defaultSticky,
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
      const existingIdx = loreDb.library.findIndex(
        (x) => x.id === bookId || sanitizeBookFilename(x.bookName).toLowerCase() === worldTitle.toLowerCase()
      );
      const record: LorebookRecord = {
        id: existingIdx >= 0 ? loreDb.library[existingIdx].id : bookId,
        bookName: worldTitle,
        description: String(b.description || `${parts.length} kısımlı Omnibus Lore Bible`).trim(),
        seedPrompt: String(b.seedPrompt || '').trim(),
        sourceProjectId: b.projectId || null,
        sourceOrigin: 'forge',
        entries: compiledEntries,
        ...stats,
        createdAt: existingIdx >= 0 ? loreDb.library[existingIdx].createdAt : now,
        updatedAt: now,
      };
      if (existingIdx >= 0) loreDb.library[existingIdx] = record;
      else loreDb.library.unshift(record);
      saveServerLoreDb(loreDb);

      res.json({
        ok: true,
        book: record,
        entryCount: compiledEntries.length,
        stJson: buildSillyTavernWorldInfoFile(compiledEntries),
      });
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      res.status(500).json({ error: msg });
    }
  });

  app.post('/api/lore/library', (req, res) => {
    const loreDb = readServerLoreDb();
    const b = req.body || {};
    const now = new Date().toISOString();
    const bookName = sanitizeBookFilename(b.bookName || b.name || 'Yeni_Lorebook');
    const entries = Array.isArray(b.entries)
      ? b.entries.map((e: Record<string, unknown>, idx: number) => normalizeSillyTavernEntry({ ...e, uid: idx, displayIndex: idx }, idx))
      : parseSillyTavernWorldInfoFile(b.stJson || b.worldInfo || b);
    const stats = computeLorebookStats(entries);
    const id = String(b.id || `book_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`);
    const existingIdx = loreDb.library.findIndex((x) => x.id === id);
    const record: LorebookRecord = {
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
    saveServerLoreDb(loreDb);
    res.json({ ok: true, book: record, library: loreDb.library });
  });

  app.delete('/api/lore/library/:id', (req, res) => {
    const loreDb = readServerLoreDb();
    loreDb.library = loreDb.library.filter((x) => x.id !== req.params.id);
    saveServerLoreDb(loreDb);
    res.json({ ok: true, library: loreDb.library });
  });

  app.post('/api/lore/character-card/generate', async (req, res) => {
    try {
      const b = req.body || {};
      const loreDb = readServerLoreDb();
      const db = ensureDb();
      const foundBook = b.bookId
        ? loreDb.library.find((x) => x.id === b.bookId)
        : (b.bookName ? loreDb.library.find((x) => sanitizeBookFilename(x.bookName).toLowerCase() === sanitizeBookFilename(b.bookName).toLowerCase()) : null);
      const bookName = sanitizeBookFilename(b.bookName || foundBook?.bookName || 'Yeni_Evren');
      const entries: SillyTavernWorldInfoEntry[] = Array.isArray(b.entries) && b.entries.length
        ? b.entries.map((e: Record<string, unknown>, idx: number) => normalizeSillyTavernEntry({ ...e, uid: idx, displayIndex: idx }, idx))
        : (foundBook?.entries || []);
      if (!entries.length) {
        res.status(400).json({ error: 'Karakter kartı üretmek için en az 1 Lorebook girdisi gerekli.' });
        return;
      }
      const linkedProj = foundBook?.sourceProjectId
        ? loreDb.projects.find((p) => p.id === foundBook.sourceProjectId)
        : null;
      const seedPrompt = String(b.seedPrompt || foundBook?.seedPrompt || linkedProj?.seedPrompt || '').trim();
      const continuityAnchor = String(b.continuityAnchor || linkedProj?.continuityAnchor || '').trim();
      const characterConcept = String(b.characterConcept || '').trim();
      const cardMode: CharacterCardMode = normalizeCardMode(b.cardMode);
      const language = String(b.language || linkedProj?.language || 'Türkçe').trim();
      const engine = b.engine === 'gemini' ? 'gemini' : 'lmstudio';
      const modelName = String(b.modelName || b.model || '').trim();

      const fallbackDraft = buildDeterministicCharacterCard({ bookName, entries, seedPrompt, cardMode, characterConcept });
      let draft = fallbackDraft;
      let usedLlm = false;
      let warning = '';

      if (!b.deterministic) {
        try {
          const msgs = buildCharacterCardMessages({ bookName, entries, seedPrompt, continuityAnchor, cardMode, language, characterConcept });
          const result = await runLoreLlm({
            engine,
            modelName,
            lmStudioUrl: db.config.lmStudioUrl,
            messages: msgs,
            jsonMode: engine === 'gemini',
            temperature: 0.72,
            timeoutMs: 360000,
          });
          draft = parseCharacterCardLlmJson(result.text, fallbackDraft);
          draft.cardMode = cardMode;
          usedLlm = true;
        } catch (err) {
          warning = `LLM erişilemediği için hızlı deterministik çıkarım kullanıldı (${err instanceof Error ? err.message : String(err)}).`;
        }
      }

      const cardV2 = buildSillyTavernCharacterCardV2(draft, bookName);
      res.json({ ok: true, bookName, draft, cardV2, usedLlm, warning });
    } catch (err) {
      res.status(500).json({ error: err instanceof Error ? err.message : String(err) });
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
