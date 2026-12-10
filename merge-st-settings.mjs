/**
 * SillyTavern Ayarlarını Hasarsız Birleştirme (Non-Destructive Patcher)
 * Mevcut tema, persona, aktif karakter ve diğer eklenti ayarlarını korur;
 * yalnızca Webtoon RPG Orkestratör için gereken eklenti, regex ve bağlantı alanlarını günceller.
 */

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const REGEX_ID = '694be5fa-ce97-444c-a7c9-fa6da43df08f';
const REGEX_RULE = {
  id: REGEX_ID,
  scriptName: 'Hide_Legacy_State_IMG_Display',
  findRegex: '/(<state>[\\s\\S]*?<\\/state>|\\[IMG:[\\s\\S]*?\\])/gi',
  replaceString: '',
  trimStrings: [],
  placement: [2],
  disabled: false,
  markdownOnly: true,
  promptOnly: false,
  runOnEdit: true,
  substituteRegex: 0,
  minDepth: null,
  maxDepth: null,
};

function ensureDir(dir) {
  if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
}

function makeTimestamp() {
  const d = new Date();
  const pad = (n) => String(n).padStart(2, '0');
  return `${d.getFullYear()}${pad(d.getMonth() + 1)}${pad(d.getDate())}_${pad(d.getHours())}${pad(d.getMinutes())}${pad(d.getSeconds())}`;
}

export function mergeSillyTavernSettings({ stRoot, srcDir = __dirname, backupDir = null } = {}) {
  if (!stRoot) {
    throw new Error('stRoot klasör yolu gerekli');
  }
  const cleanRoot = path.resolve(stRoot);
  const dataUserDir = path.join(cleanRoot, 'data', 'default-user');
  const settingsPath = path.join(dataUserDir, 'settings.json');
  const templateSettingsPath = path.join(srcDir, 'settings.json');
  const ts = makeTimestamp();
  const actualBackupDir = backupDir || path.join(cleanRoot, `_yedek_${ts}`);

  ensureDir(dataUserDir);
  const actions = [];

  // 1. Non-destructive settings.json patch
  let current = {};
  let mode = 'created';
  if (fs.existsSync(settingsPath)) {
    try {
      current = JSON.parse(fs.readFileSync(settingsPath, 'utf8'));
      mode = 'patched';
      ensureDir(actualBackupDir);
      fs.copyFileSync(settingsPath, path.join(actualBackupDir, 'settings.json'));
      actions.push(`Yedek alındı: ${path.relative(cleanRoot, path.join(actualBackupDir, 'settings.json'))}`);
    } catch {
      if (fs.existsSync(templateSettingsPath)) {
        current = JSON.parse(fs.readFileSync(templateSettingsPath, 'utf8'));
        mode = 'recovered_from_template';
      }
    }
  } else if (fs.existsSync(templateSettingsPath)) {
    current = JSON.parse(fs.readFileSync(templateSettingsPath, 'utf8'));
    mode = 'created_from_template';
  }

  if (!current || typeof current !== 'object') current = {};

  // Ensure main_api and LM Studio endpoint without overriding user theme/personas
  if (!current.main_api) current.main_api = 'openai';

  current.textgenerationwebui_settings =
    current.textgenerationwebui_settings && typeof current.textgenerationwebui_settings === 'object'
      ? current.textgenerationwebui_settings
      : {};
  current.textgenerationwebui_settings.type = current.textgenerationwebui_settings.type || 'generic';
  current.textgenerationwebui_settings.server_urls =
    current.textgenerationwebui_settings.server_urls && typeof current.textgenerationwebui_settings.server_urls === 'object'
      ? current.textgenerationwebui_settings.server_urls
      : {};
  if (!current.textgenerationwebui_settings.server_urls.generic) {
    current.textgenerationwebui_settings.server_urls.generic = 'http://127.0.0.1:1234/v1';
  }

  current.oai_settings =
    current.oai_settings && typeof current.oai_settings === 'object'
      ? current.oai_settings
      : {};
  if (!current.oai_settings.preset_settings_openai) {
    current.oai_settings.preset_settings_openai = 'RPG';
  }

  current.extension_settings =
    current.extension_settings && typeof current.extension_settings === 'object'
      ? current.extension_settings
      : {};

  // Un-disable our extension in disabledExtensions while preserving other disabled extensions
  if (Array.isArray(current.extension_settings.disabledExtensions)) {
    current.extension_settings.disabledExtensions = current.extension_settings.disabledExtensions.filter(
      (id) => id !== 'third-party/state-img-injector' && id !== 'state-img-injector'
    );
  } else {
    current.extension_settings.disabledExtensions = [];
  }

  // Ensure Hide_Legacy_State_IMG_Display regex without erasing user's other regexes
  const existingRegex = Array.isArray(current.extension_settings.regex)
    ? [...current.extension_settings.regex]
    : [];
  const ruleIdx = existingRegex.findIndex(
    (r) => r && (r.id === REGEX_ID || r.scriptName === REGEX_RULE.scriptName)
  );
  if (ruleIdx >= 0) {
    existingRegex[ruleIdx] = { ...existingRegex[ruleIdx], ...REGEX_RULE };
  } else {
    existingRegex.push(REGEX_RULE);
  }
  current.extension_settings.regex = existingRegex;

  // Ensure SD/ComfyUI defaults safely
  current.extension_settings.sd =
    current.extension_settings.sd && typeof current.extension_settings.sd === 'object'
      ? current.extension_settings.sd
      : {};
  if (!current.extension_settings.sd.source) current.extension_settings.sd.source = 'comfy';
  if (!current.extension_settings.sd.comfy_url) current.extension_settings.sd.comfy_url = 'http://127.0.0.1:8188';
  if (String(current.extension_settings.sd.comfy_workflow || '') !== 'krea2.json') {
    current.extension_settings.sd.comfy_workflow = 'krea2.json';
  }
  if (!String(current.extension_settings.sd.model || '').toLowerCase().includes('krea2')) {
    current.extension_settings.sd.model = 'krea2_turbo_fp8_scaled.safetensors';
  }

  // Ensure QuickReply v2 Default set is visible without overwriting custom sets
  current.extension_settings.quickReplyV2 =
    current.extension_settings.quickReplyV2 && typeof current.extension_settings.quickReplyV2 === 'object'
      ? current.extension_settings.quickReplyV2
      : { isEnabled: true, isCombined: false, isPopout: false, showPopoutButton: true, config: { setList: [] } };
  current.extension_settings.quickReplyV2.isEnabled = true;
  current.extension_settings.quickReplyV2.config = current.extension_settings.quickReplyV2.config || {};
  const setList = Array.isArray(current.extension_settings.quickReplyV2.config.setList)
    ? current.extension_settings.quickReplyV2.config.setList
    : [];
  if (!setList.some((s) => s && s.set === 'Default')) {
    setList.push({ set: 'Default', isVisible: true });
  }
  current.extension_settings.quickReplyV2.config.setList = setList;

  fs.writeFileSync(settingsPath, JSON.stringify(current, null, 4), 'utf8');
  actions.push(`settings.json (${mode}): eklenti, regex ve bağlantı alanları yamalandı.`);

  // 2. Copy RPG.json OpenAI Preset cleanly
  const srcRpg = path.join(srcDir, 'RPG.json');
  if (fs.existsSync(srcRpg)) {
    const oaiDir = path.join(dataUserDir, 'OpenAI Settings');
    ensureDir(oaiDir);
    const dstRpg = path.join(oaiDir, 'RPG.json');
    if (fs.existsSync(dstRpg)) {
      ensureDir(actualBackupDir);
      fs.copyFileSync(dstRpg, path.join(actualBackupDir, 'RPG.json'));
    }
    fs.copyFileSync(srcRpg, dstRpg);
    actions.push('RPG.json preseti güncellendi.');
  }

  // 3. Non-destructive QuickReplies/Default.json merge
  const srcQr = path.join(srcDir, 'Default.json');
  if (fs.existsSync(srcQr)) {
    const qrDir = path.join(dataUserDir, 'QuickReplies');
    ensureDir(qrDir);
    const dstQr = path.join(qrDir, 'Default.json');
    try {
      const templateQr = JSON.parse(fs.readFileSync(srcQr, 'utf8'));
      if (fs.existsSync(dstQr)) {
        const userQr = JSON.parse(fs.readFileSync(dstQr, 'utf8'));
        const userList = Array.isArray(userQr.qrList) ? [...userQr.qrList] : [];
        let maxId = Number(userQr.idIndex || 1);
        for (const item of userList) {
          if (Number(item?.id) >= maxId) maxId = Number(item.id) + 1;
        }
        for (const tplItem of templateQr.qrList || []) {
          const exists = userList.some(
            (u) =>
              u &&
              (String(u.message || '').trim() === String(tplItem.message || '').trim() ||
                String(u.label || '').toLowerCase() === String(tplItem.label || '').toLowerCase())
          );
          if (!exists) {
            userList.push({ ...tplItem, id: maxId++ });
          }
        }
        userQr.qrList = userList;
        userQr.idIndex = Math.max(maxId, Number(userQr.idIndex || 1));
        fs.writeFileSync(dstQr, JSON.stringify(userQr, null, 4), 'utf8');
        actions.push('Default.json QuickReplies mevcut tuşlar korunarak birleştirildi.');
      } else {
        fs.copyFileSync(srcQr, dstQr);
        actions.push('Default.json QuickReplies kuruldu.');
      }
    } catch {
      fs.copyFileSync(srcQr, dstQr);
    }
  }

  // 4. Copy krea2.json workflow to user/workflows/krea2.json if present
  const srcKrea2 = path.join(srcDir, 'krea2.json');
  if (fs.existsSync(srcKrea2)) {
    const wfDir = path.join(dataUserDir, 'user', 'workflows');
    ensureDir(wfDir);
    fs.copyFileSync(srcKrea2, path.join(wfDir, 'krea2.json'));
    actions.push('krea2.json ComfyUI iş akışı kopyalandı.');
  }

  return { ok: true, mode, settingsPath, actions };
}

const isCli = process.argv[1] && path.resolve(process.argv[1]) === __filename;
if (isCli) {
  const args = process.argv.slice(2);
  let stRoot = '';
  let srcDir = __dirname;
  let backupDir = '';
  for (let i = 0; i < args.length; i++) {
    if (args[i] === '--stRoot' && args[i + 1]) stRoot = args[++i];
    else if (args[i] === '--srcDir' && args[i + 1]) srcDir = args[++i];
    else if (args[i] === '--backupDir' && args[i + 1]) backupDir = args[++i];
  }
  if (!stRoot) {
    console.error('Kullanım: node merge-st-settings.mjs --stRoot <SillyTavernKlasörü> [--srcDir <PaketKlasörü>]');
    process.exit(1);
  }
  const result = mergeSillyTavernSettings({ stRoot, srcDir, backupDir: backupDir || null });
  for (const line of result.actions) {
    console.log(`[AYAR YAMASI] ${line}`);
  }
}
