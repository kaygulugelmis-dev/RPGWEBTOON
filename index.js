import {
  eventSource,
  event_types,
  setExtensionPrompt,
  extension_prompt_types,
  extension_prompt_roles
} from '../../../../script.js';

const EXT_ID = 'rp_state_injector';
const SNAP_KEY = 'rp_state';
const PROMPT_TAG = 'RP_CURRENT_STATE_INJECT';
const REFEREE_PROMPT_TAG = 'RP_HYBRID_REFEREE_DEPTH0';
const SIDECAR_URL_STORAGE_KEY = 'webtoon_rpg_sidecar_url';

function readUrlParamSidecar() {
  try {
    if (typeof window === 'undefined' || !window.location?.search) return '';
    const params = new URLSearchParams(window.location.search);
    const val = String(params.get('sidecar') || '').trim().replace(/\/+$/, '');
    if (!val) return '';
    if (val === 'reset' || val === 'auto') {
      window.localStorage?.removeItem(SIDECAR_URL_STORAGE_KEY);
      return '';
    }
    if (/^https?:\/\/[^/\s]+/i.test(val)) {
      window.localStorage?.setItem(SIDECAR_URL_STORAGE_KEY, val);
      return val;
    }
  } catch {}
  return '';
}

function getSidecarUrl() {
  try {
    const fromParam = readUrlParamSidecar();
    if (fromParam) return fromParam;
    const custom = typeof window !== 'undefined' && window.localStorage
      ? String(window.localStorage.getItem(SIDECAR_URL_STORAGE_KEY) || '').trim().replace(/\/+$/, '')
      : '';
    if (custom) return custom;
    const host = (typeof window !== 'undefined' && window.location?.hostname)
      ? window.location.hostname
      : '127.0.0.1';
    const formattedHost = host.includes(':') && !host.startsWith('[') ? `[${host}]` : host;
    return `http://${formattedHost}:3847`;
  } catch {
    return 'http://127.0.0.1:3847';
  }
}

const inFlightMessages = new Set();
const activeJobWatchers = new Map();
const appliedJobIds = new Set();
let sidecarVersion = '8.0.1';
let sidecarReachable = false;
let sidecarConnectWarned = false;
let contextSyncSeq = 0;
let lastSyncedContextKey = '';
let lastSyncedContextAt = 0;
let lastKnownLoreActivationRev = null;
let lastLoreCheckAt = 0;
let lastRefereeDecision = null;
let lastRefereeUserHash = '';
let deathLockActive = false;
let pipelineLockActive = false;
let pipelineLockMessage = '';
let refereeEvalInFlight = false;
let sidecarPipelineLocked = false;
let sidecarPipelinePhase = 'idle';
let sidecarPipelineMessage = '';
let inputLockGuardInstalled = false;
let savedTextareaPlaceholder = null;

// Optional image generation state (defaults to true on startup/fresh config)
const IMG_GEN_STORAGE_KEY = 'webtoon_rpg_image_gen_enabled';
let imageGenerationEnabled = true;

// Mobile / background resilience state
let stGenerationActive = false;
let stGenerationStartedAt = 0;
let stStreamLastTokenAt = 0;
let stGenerationStoppedAt = 0;
let userPromptTurnArmed = false;
let userPromptArmedChatId = '';
let userPromptArmedAt = 0;
let smartSkipBadgeTimer = null;
let currentLocalBadge = null; // { source, text, tone, actionLabel, onAction }
let currentSidecarBadge = null; // { text, tone }
let statusMonitorTimer = null;
let statusPollInFlight = false;
let reconcileInFlight = false;
let wakeLockSentinel = null;

function armUserPromptTurn(chatId = '') {
  const ctx = getContextSafe();
  const resolvedChatId = String(chatId || getChatId(ctx) || '');
  if (!resolvedChatId) return;
  userPromptTurnArmed = true;
  userPromptArmedChatId = resolvedChatId;
  userPromptArmedAt = Date.now();
}

function disarmUserPromptTurn() {
  userPromptTurnArmed = false;
  userPromptArmedChatId = '';
  userPromptArmedAt = 0;
}

function isUserPromptTurnArmedForChat(chatId = '') {
  if (!userPromptTurnArmed || !userPromptArmedChatId) return false;
  const resolvedChatId = String(chatId || getChatId(getContextSafe()) || '');
  if (!resolvedChatId || userPromptArmedChatId !== resolvedChatId) return false;
  // Expire stale armed flag after 15 minutes
  if (Date.now() - (userPromptArmedAt || 0) > 15 * 60 * 1000) {
    disarmUserPromptTurn();
    return false;
  }
  return true;
}

function loadLocalImageGenSetting() {
  try {
    const ctx = getContextSafe();
    const stVal = ctx?.extensionSettings?.[EXT_ID]?.imageGenerationEnabled;
    if (typeof stVal === 'boolean') return stVal;
    const lsVal = typeof window !== 'undefined' && window.localStorage
      ? window.localStorage.getItem(IMG_GEN_STORAGE_KEY)
      : null;
    if (lsVal === '0' || lsVal === 'false') return false;
    if (lsVal === '1' || lsVal === 'true') return true;
  } catch {}
  return true;
}

function refreshExtensionSettingsUi() {
  try {
    const cb = document.getElementById('wrpg-toggle-imggen');
    if (cb) cb.checked = imageGenerationEnabled;
    const badge = document.getElementById('wrpg-imggen-mode-badge');
    if (badge) {
      badge.textContent = imageGenerationEnabled ? 'Görsel + LLM Açık' : 'Sadece LLM Modu';
      badge.style.color = imageGenerationEnabled ? '#34d399' : '#fbbf24';
    }
  } catch {}
}

async function setImageGenerationEnabled(nextVal, { syncSidecar = true, showToast = true } = {}) {
  const enabled = nextVal !== false;
  imageGenerationEnabled = enabled;
  try {
    const ctx = getContextSafe();
    if (ctx?.extensionSettings) {
      ctx.extensionSettings[EXT_ID] = ctx.extensionSettings[EXT_ID] || {};
      ctx.extensionSettings[EXT_ID].imageGenerationEnabled = enabled;
      if (typeof ctx.saveSettingsDebounced === 'function') ctx.saveSettingsDebounced();
    }
    if (typeof window !== 'undefined' && window.localStorage) {
      window.localStorage.setItem(IMG_GEN_STORAGE_KEY, enabled ? '1' : '0');
    }
  } catch {}
  refreshExtensionSettingsUi();

  if (syncSidecar) {
    try {
      await fetchWithTimeout(`${getSidecarUrl()}/v1/config`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ imageGenerationEnabled: enabled })
      }, 4000);
      sidecarReachable = true;
    } catch {}
  }

  if (showToast && typeof window.toastr?.info === 'function') {
    window.toastr.info(
      enabled
        ? 'Otomatik Krea 2 görsel üretimi AÇILDI (Görsel + LLM).'
        : 'Görsel üretimi KAPATILDI — artık sadece LLM (metin) ile ilerlenecek.',
      'Webtoon RPG Orkestratör'
    );
  }
}

function mountExtensionSettingsPanel() {
  try {
    if (typeof document === 'undefined') return;
    if (document.getElementById('wrpg-ext-settings')) {
      refreshExtensionSettingsUi();
      return;
    }
    const container = document.getElementById('extensions_settings2') || document.getElementById('extensions_settings');
    if (!container) return;

    const wrap = document.createElement('div');
    wrap.id = 'wrpg-ext-settings';
    wrap.className = 'extension_settings';
    wrap.innerHTML =
      '<div class="inline-drawer">' +
        '<div class="inline-drawer-toggle inline-drawer-header">' +
          '<b>Webtoon RPG Orkestratör (Krea 2)</b>' +
          '<div class="inline-drawer-icon fa-solid fa-circle-chevron-down down"></div>' +
        '</div>' +
        '<div class="inline-drawer-content" style="padding:8px 4px;">' +
          '<div style="display:flex;align-items:center;justify-content:space-between;gap:8px;margin-bottom:6px;">' +
            '<label class="checkbox_label" for="wrpg-toggle-imggen" style="margin:0;cursor:pointer;">' +
              '<input id="wrpg-toggle-imggen" type="checkbox" ' + (imageGenerationEnabled ? 'checked' : '') + ' />' +
              '<span>Otomatik Görsel Üretimi</span>' +
            '</label>' +
            '<span id="wrpg-imggen-mode-badge" style="font-size:11px;font-weight:600;color:' + (imageGenerationEnabled ? '#34d399' : '#fbbf24') + ';">' +
              (imageGenerationEnabled ? 'Görsel + LLM Açık' : 'Sadece LLM Modu') +
            '</span>' +
          '</div>' +
          '<small style="display:block;opacity:0.8;line-height:1.35;margin-bottom:8px;">' +
            'Başlangıçta açık gelir. Kapatıldığında ComfyUI çalışmaz ve rol yapma sadece LLM ile devam eder (komut: <code>/gorsel</code>).' +
          '</small>' +
          '<div style="display:flex;gap:6px;flex-wrap:wrap;">' +
            '<button type="button" id="wrpg-btn-open-vault" class="menu_button" style="flex:1;min-width:120px;font-size:12px;">Kasa &amp; Ayarlar (/vault)</button>' +
            '<button type="button" id="wrpg-btn-redraw-last" class="menu_button" style="flex:1;min-width:110px;font-size:12px;">Son Sahneyi Çiz</button>' +
          '</div>' +
        '</div>' +
      '</div>';

    container.appendChild(wrap);
    document.getElementById('wrpg-toggle-imggen')?.addEventListener('change', (e) => {
      void setImageGenerationEnabled(Boolean(e.target?.checked), { syncSidecar: true, showToast: true });
    });
    document.getElementById('wrpg-btn-open-vault')?.addEventListener('click', () => toggleVaultDrawer(true));
    document.getElementById('wrpg-btn-redraw-last')?.addEventListener('click', () => { void runRedrawLastMessage(); });
  } catch {}
}

function simpleTextHash(str) {
  const s = String(str || '').trim();
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return `${s.length}_${(h >>> 0).toString(16)}`;
}

async function fetchWithTimeout(url, opts = {}, timeoutMs = 8000) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    return await fetch(url, { ...opts, signal: controller.signal });
  } finally {
    clearTimeout(timer);
  }
}

function getContextSafe() {
  if (typeof SillyTavern !== 'undefined' && typeof SillyTavern.getContext === 'function') {
    return SillyTavern.getContext();
  }
  return null;
}

function getChatId(ctx) {
  return String(ctx?.chatId || ctx?.getCurrentChatId?.() || ctx?.name2 || 'default_chat');
}

function isPlaceholderPersonaName(raw) {
  const s = String(raw || '').replace(/[\[\]()]/g, '').trim().toLowerCase().replace(/[\s_-]+/g, ' ');
  if (!s) return true;
  if (/^(unnamed|unknown|default)?\s*persona$/.test(s)) return true;
  if (/^(unnamed|unknown|user|player|oyuncu|assistant|system|anon|anonymous|guest|default|none|null|undefined)$/.test(s)) return true;
  return false;
}

function getCharacterCardContext(ctx) {
  try {
    const chid = ctx?.characterId;
    let ch = Array.isArray(ctx?.characters) && chid !== undefined ? ctx.characters[chid] : null;
    if (!ch && ctx?.groupId && Array.isArray(ctx?.groups) && Array.isArray(ctx?.characters)) {
      const grp = ctx.groups.find((g) => String(g?.id) === String(ctx.groupId));
      const members = Array.isArray(grp?.members) ? grp.members : [];
      const memberChars = members
        .map((av) => ctx.characters.find((c) => c && c.avatar === av))
        .filter(Boolean);
      if (memberChars.length > 0) {
        return {
          name: grp?.name || memberChars.map((c) => c.name).join(', '),
          avatar: memberChars[0]?.avatar || '',
          description: memberChars.map((c) => `${c.name}: ${String(c.description || c.data?.description || '').slice(0, 600)}`).join('\n'),
          personality: memberChars.map((c) => `${c.name}: ${c.personality || c.data?.personality || ''}`).filter(Boolean).join('\n'),
          scenario: grp?.scenario || memberChars[0]?.scenario || '',
          forgeMeta: memberChars[0]?.data?.extensions?.webtoon_rpg_lore_forge || null,
        };
      }
    }
    if (!ch && !ctx?.name2) return null;
    return {
      name: ch?.name || ctx?.name2 || '',
      avatar: ch?.avatar || '',
      description: ch?.description || ch?.data?.description || '',
      personality: ch?.personality || ch?.data?.personality || '',
      scenario: ch?.scenario || ch?.data?.scenario || '',
      forgeMeta: ch?.data?.extensions?.webtoon_rpg_lore_forge || ch?.extensions?.webtoon_rpg_lore_forge || null,
    };
  } catch {
    return null;
  }
}

function getUserPersonaContext(ctx) {
  try {
    const pus = ctx?.powerUserSettings || {};
    const defaultPersonaKey = ctx?.chatMetadata?.persona || ctx?.user_avatar || pus.default_persona || '';
    const personaEntry =
      (pus.persona_descriptions && defaultPersonaKey && pus.persona_descriptions[defaultPersonaKey]) ||
      (pus.personas && defaultPersonaKey && pus.personas[defaultPersonaKey]) ||
      null;
    const rawDesc =
      (typeof personaEntry === 'string' ? personaEntry : personaEntry?.description) ||
      ctx?.chatMetadata?.persona_description ||
      pus.persona_description ||
      ctx?.persona ||
      '';
    const storedForge =
      (defaultPersonaKey && ctx?.extensionSettings?.[EXT_ID]?.playerPersonas?.[defaultPersonaKey]) ||
      null;
    const avatarStem = defaultPersonaKey ? String(defaultPersonaKey).replace(/\.png$/i, '').replace(/[_-]+/g, ' ').trim() : '';
    const candidates = [
      defaultPersonaKey && pus.personas && typeof pus.personas[defaultPersonaKey] === 'string' ? pus.personas[defaultPersonaKey] : '',
      ctx?.name1 || '',
      pus?.persona_name || '',
      avatarStem,
    ];
    const displayName = candidates.find((c) => !isPlaceholderPersonaName(c)) || 'Player';
    return {
      name: String(displayName).trim(),
      avatarFilename: String(defaultPersonaKey || ''),
      description: typeof rawDesc === 'string' ? rawDesc.trim() : '',
      forgeMeta: storedForge,
    };
  } catch {
    const fallbackName = !isPlaceholderPersonaName(ctx?.name1) ? String(ctx.name1).trim() : 'Player';
    return { name: fallbackName, avatarFilename: String(ctx?.user_avatar || ''), description: '', forgeMeta: null };
  }
}

function getPreviousSnapshot(chat, targetIndex, opts = {}) {
  const { allowMetadataFallback = true } = opts;
  if (!Array.isArray(chat)) return null;
  const boundedEnd = Math.min(Math.max(0, Number(targetIndex) || 0), chat.length);
  for (let i = boundedEnd - 1; i >= 0; i--) {
    const m = chat[i];
    if (m && !m.is_user && m.extra && m.extra[SNAP_KEY]) {
      return JSON.parse(JSON.stringify(m.extra[SNAP_KEY]));
    }
  }
  if (allowMetadataFallback) {
    const ctx = getContextSafe();
    if (ctx?.chatMetadata?.[EXT_ID]) {
      return JSON.parse(JSON.stringify(ctx.chatMetadata[EXT_ID]));
    }
  }
  return null;
}

function getPrecedingUserMessage(chat, targetIndex) {
  if (!Array.isArray(chat)) return '';
  for (let i = targetIndex - 1; i >= 0; i--) {
    const m = chat[i];
    if (m && m.is_user && typeof m.mes === 'string') {
      return m.mes;
    }
  }
  return '';
}

function ensureMobileBadgeStyles() {
  if (typeof document === 'undefined' || document.getElementById('wrpg-mobile-styles')) return;
  const style = document.createElement('style');
  style.id = 'wrpg-mobile-styles';
  style.textContent = `
    @keyframes wrpgPulse {
      0%, 100% { transform: scale(1); opacity: 1; }
      50% { transform: scale(1.35); opacity: 0.55; }
    }
    #rp-injector-status-badge {
      position: fixed;
      top: calc(env(safe-area-inset-top, 0px) + 50px);
      left: 50%;
      transform: translateX(-50%);
      max-width: calc(100vw - 24px);
      min-width: 200px;
      background: rgba(11, 14, 20, 0.96);
      color: #f8fafc;
      border: 1px solid rgba(56, 189, 248, 0.55);
      padding: 8px 14px;
      border-radius: 10px;
      z-index: 2147483000;
      font-size: 13px;
      line-height: 1.35;
      font-family: system-ui, -apple-system, sans-serif;
      box-shadow: 0 10px 28px rgba(0, 0, 0, 0.65);
      display: flex;
      align-items: center;
      gap: 9px;
      backdrop-filter: blur(8px);
      pointer-events: auto;
      word-break: break-word;
    }
    #rp-injector-status-badge .wrpg-dot {
      width: 9px;
      height: 9px;
      border-radius: 999px;
      background: #38bdf8;
      flex-shrink: 0;
      animation: wrpgPulse 1.2s ease-in-out infinite;
    }
    #rp-injector-status-badge.warn { border-color: rgba(251, 191, 36, 0.65); }
    #rp-injector-status-badge.warn .wrpg-dot { background: #fbbf24; }
    #rp-injector-status-badge.ok { border-color: rgba(52, 211, 153, 0.65); }
    #rp-injector-status-badge.ok .wrpg-dot { background: #34d399; animation: none; }
    #rp-injector-status-badge .wrpg-action {
      background: #0284c7;
      color: #fff;
      border: 1px solid #38bdf8;
      border-radius: 6px;
      padding: 4px 9px;
      font-size: 12px;
      font-weight: 600;
      cursor: pointer;
      flex-shrink: 0;
      margin-left: auto;
    }
  `;
  document.head?.appendChild(style);
}

function renderBadgeNow() {
  if (typeof document === 'undefined') return;
  const active = currentLocalBadge || currentSidecarBadge;
  const id = 'rp-injector-status-badge';
  let el = document.getElementById(id);
  if (!active || !active.text) {
    if (el) el.remove();
    return;
  }
  ensureMobileBadgeStyles();
  if (!el) {
    el = document.createElement('div');
    el.id = id;
    document.body.appendChild(el);
  }
  el.className = active.tone ? active.tone : '';
  el.innerHTML = '';

  const dot = document.createElement('span');
  dot.className = 'wrpg-dot';
  el.appendChild(dot);

  const txt = document.createElement('span');
  txt.textContent = active.text;
  txt.style.flex = '1';
  el.appendChild(txt);

  if (active.actionLabel && typeof active.onAction === 'function') {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'wrpg-action';
    btn.textContent = active.actionLabel;
    btn.addEventListener('click', (e) => {
      e.preventDefault();
      e.stopPropagation();
      active.onAction();
    });
    el.appendChild(btn);
  }
}

function showStatusBadge(text, opts = {}) {
  currentLocalBadge = {
    source: opts.source || 'local',
    text: String(text || ''),
    tone: opts.tone || '',
    actionLabel: opts.actionLabel || '',
    onAction: opts.onAction || null,
  };
  renderBadgeNow();
}

function hideStatusBadge(sourceFilter = null) {
  if (sourceFilter && currentLocalBadge && currentLocalBadge.source !== sourceFilter) {
    return;
  }
  currentLocalBadge = null;
  renderBadgeNow();
}

async function requestScreenWakeLock() {
  try {
    if (typeof document === 'undefined' || document.visibilityState !== 'visible') return;
    if (!navigator?.wakeLock?.request) return;
    if (wakeLockSentinel && !wakeLockSentinel.released) return;
    wakeLockSentinel = await navigator.wakeLock.request('screen');
    wakeLockSentinel.addEventListener('release', () => {
      wakeLockSentinel = null;
    });
  } catch {}
}

async function releaseScreenWakeLockIfIdle() {
  if (stGenerationActive || currentSidecarBadge || activeJobWatchers.size > 0 || inFlightMessages.size > 0) return;
  try {
    if (wakeLockSentinel && !wakeLockSentinel.released) {
      await wakeLockSentinel.release();
    }
  } catch {}
  wakeLockSentinel = null;
}

function isSillyTavernStopButtonVisible() {
  try {
    const el = document.getElementById('mes_stop');
    if (!el) return false;
    const style = window.getComputedStyle(el);
    return style.display !== 'none' && style.visibility !== 'hidden' && el.offsetParent !== null;
  } catch {
    return false;
  }
}

function isSillyTavernGenerating() {
  if (isSillyTavernStopButtonVisible()) return true;
  try {
    const ctx = getContextSafe();
    if (ctx?.is_send_press || ctx?.isGenerating || window?.is_send_press) return true;
  } catch {}
  return false;
}

function checkStalledGeneration() {
  if (!stGenerationActive) return;
  const elapsedSinceToken = Date.now() - (stStreamLastTokenAt || stGenerationStartedAt || Date.now());
  const stillGen = isSillyTavernGenerating();
  // Allow up to 45s before clearing stGenerationActive when stop button isn't detected (LM Studio may be reloading a 26B model into VRAM!)
  if (!stillGen && elapsedSinceToken > 45000) {
    stGenerationActive = false;
    if (currentLocalBadge?.source === 'llm') hideStatusBadge('llm');
    releaseScreenWakeLockIfIdle();
    return;
  }
  if (stillGen && elapsedSinceToken > 35000) {
    showStatusBadge('Hikaye akışı uzun sürüyor (model yükleniyor veya duraklamış olabilir)', {
      source: 'llm',
      tone: 'warn',
      actionLabel: 'Durdur & Kurtar',
      onAction: () => {
        try {
          document.getElementById('mes_stop')?.click();
        } catch {}
        stGenerationActive = false;
        stGenerationStoppedAt = Date.now();
        hideStatusBadge('llm');
        setTimeout(() => reconcilePendingJobs(), 1200);
      },
    });
  }
}

async function pollSidecarStatusOnce() {
  if (statusPollInFlight) return;
  statusPollInFlight = true;
  try {
    const res = await fetchWithTimeout(`${getSidecarUrl()}/v1/status`, {}, 3500);
    if (!res.ok) return;
    sidecarReachable = true;
    const st = await res.json();
    if (typeof st?.imageGenerationEnabled === 'boolean' && st.imageGenerationEnabled !== imageGenerationEnabled) {
      await setImageGenerationEnabled(st.imageGenerationEnabled, { syncSidecar: false, showToast: false });
    }
    const serverLocked = Boolean(
      st?.pipelineLocked ||
      st?.busy ||
      Number(st?.activeJobCount || 0) > 0 ||
      (st?.phase && st.phase !== 'idle')
    );
    sidecarPipelineLocked = serverLocked;
    sidecarPipelinePhase = String(st?.phase || 'idle');
    sidecarPipelineMessage = String(st?.stepLabel || st?.message || '');

    const suppressPass2OnlyBadge = !imageGenerationEnabled && st?.phase === 'pass2';
    if (st?.phase && st.phase !== 'idle' && st.stepLabel && !suppressPass2OnlyBadge) {
      const prog = st.totalSteps > 0 ? ` (${st.currentStep}/${st.totalSteps})` : '';
      currentSidecarBadge = {
        text: `${st.stepLabel}${prog}`,
        tone: '',
      };
      requestScreenWakeLock();
    } else {
      currentSidecarBadge = null;
      releaseScreenWakeLockIfIdle();
    }
    recomputeInputLockState();
    renderBadgeNow();
  } catch {
    if (sidecarPipelineLocked) {
      sidecarPipelineLocked = false;
      currentSidecarBadge = null;
      recomputeInputLockState();
      renderBadgeNow();
    }
  } finally {
    statusPollInFlight = false;
  }
}

function scheduleNextGlobalPoll(delayOverrideMs = null) {
  if (statusMonitorTimer) {
    clearTimeout(statusMonitorTimer);
    statusMonitorTimer = null;
  }
  if (typeof document !== 'undefined' && document.hidden) return;
  const isActive = stGenerationActive || Boolean(currentSidecarBadge) || activeJobWatchers.size > 0 || inFlightMessages.size > 0 || pipelineLockActive || sidecarPipelineLocked;
  const delay = delayOverrideMs !== null ? delayOverrideMs : (isActive ? 900 : 4000);
  statusMonitorTimer = setTimeout(async () => {
    await pollSidecarStatusOnce();
    checkStalledGeneration();
    scheduleNextGlobalPoll();
  }, delay);
}

function startGlobalStatusMonitor() {
  scheduleNextGlobalPoll(250);
}

function showConnectionHintIfRemote(errMsg = '') {
  if (sidecarConnectWarned) return;
  const host = typeof window !== 'undefined' ? (window.location?.hostname || '') : '';
  const isLocal = /^(127\.0\.0\.1|localhost|::1)$/i.test(host);
  if (!host || isLocal) return;
  sidecarConnectWarned = true;
  const isHttps = typeof window !== 'undefined' && window.location?.protocol === 'https:';
  const sidecarUrl = getSidecarUrl();
  const msg = isHttps && sidecarUrl.startsWith('http://')
    ? `Tarayıcı HTTPS üzerinden HTTP Sidecar (${sidecarUrl}) bağlantısını engelliyor olabilir. SillyTavern'ı http://${host}:8000 olarak açın.`
    : `Telefondan Sidecar (${sidecarUrl}) erişilemedi${errMsg ? `: ${errMsg}` : ''}. PC'de Güvenlik Duvarı (3847/3848/8000 · Public/Any profili) ve WebtoonRPG_Launcher açık olmalı. Farklı adres için /sidecar komutunu kullanabilirsiniz.`;
  if (typeof window.toastr?.warning === 'function') {
    window.toastr.warning(msg, 'Webtoon RPG Uzaktan Bağlantı', { timeOut: 14000 });
  }
}

function escapeHtml(str) {
  return String(str || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function toggleVaultDrawer(forceOpen) {
  const existing = document.getElementById('rp-vault-drawer');
  const sidecarUrl = getSidecarUrl();
  if (existing) {
    if (forceOpen === true) {
      existing.style.display = 'flex';
      const frame = existing.querySelector('iframe');
      if (frame) frame.src = `${sidecarUrl}/vault?t=${Date.now()}`;
      return;
    }
    existing.remove();
    return;
  }

  const drawer = document.createElement('div');
  drawer.id = 'rp-vault-drawer';
  drawer.style.cssText =
    'position:fixed;top:0;right:0;width:min(96vw,680px);height:100dvh;background:#0b0e14;border-left:1px solid #1e293b;z-index:2147482000;display:flex;flex-direction:column;box-shadow:-12px 0 32px rgba(0,0,0,0.6);';
  const safeSidecarUrl = escapeHtml(sidecarUrl);
  drawer.innerHTML =
    '<div style="display:flex;align-items:center;justify-content:space-between;padding:10px 14px;border-bottom:1px solid #1e293b;background:#111620;color:#f1f5f9;font-family:sans-serif;font-size:13px;">' +
      '<strong>Canlı Vücut &amp; Gardırop Kasası (Sidecar :3847)</strong>' +
      '<div style="display:flex;gap:8px;align-items:center;">' +
        `<a href="${safeSidecarUrl}/vault" target="_blank" rel="noopener noreferrer" style="color:#38bdf8;font-size:12px;text-decoration:none;">Yeni Sekmede Aç</a>` +
        '<button type="button" id="rp-vault-close" style="background:#1e293b;color:#f1f5f9;border:none;border-radius:6px;padding:4px 10px;cursor:pointer;">Kapat</button>' +
      '</div>' +
    '</div>' +
    `<iframe src="${safeSidecarUrl}/vault" style="border:none;width:100%;flex:1;background:#0b0e14;"></iframe>`;

  document.body.appendChild(drawer);
  document.getElementById('rp-vault-close')?.addEventListener('click', () => drawer.remove());
}

function arrayBufferToBase64(buffer) {
  const bytes = new Uint8Array(buffer);
  const chunkSize = 0x8000;
  let binary = '';
  for (let i = 0; i < bytes.length; i += chunkSize) {
    binary += String.fromCharCode(...bytes.subarray(i, i + chunkSize));
  }
  return btoa(binary);
}

function inferImageFormat(meta, contentType = '') {
  const explicit = String(meta?.format || '').trim().toLowerCase().replace(/^\./, '');
  if (explicit === 'webp' || explicit === 'png' || explicit === 'jpg' || explicit === 'jpeg') {
    return explicit === 'jpeg' ? 'jpg' : explicit;
  }
  const fname = String(meta?.filename || meta?.urlPath || '').toLowerCase();
  if (/\.png(?:\?|$)/.test(fname)) return 'png';
  if (/\.jpe?g(?:\?|$)/.test(fname)) return 'jpg';
  if (/\.webp(?:\?|$)/.test(fname)) return 'webp';
  const ct = String(contentType || meta?.mimeType || '').toLowerCase();
  if (ct.includes('png')) return 'png';
  if (ct.includes('jpeg') || ct.includes('jpg')) return 'jpg';
  return 'webp';
}

async function fetchJobImagesAsBase64(imagesMeta) {
  const out = [];
  const sidecarUrl = getSidecarUrl();
  for (const meta of (imagesMeta || [])) {
    if (!meta?.urlPath) continue;
    const url = meta.urlPath.startsWith('http') ? meta.urlPath : `${sidecarUrl}${meta.urlPath}`;
    const res = await fetchWithTimeout(url, {}, 15000);
    if (!res.ok) throw new Error(`Arka plan görseli indirilemedi (${res.status})`);
    const fmt = inferImageFormat(meta, res.headers.get('content-type') || '');
    const buf = await res.arrayBuffer();
    out.push({
      ...meta,
      format: fmt,
      base64: arrayBufferToBase64(buf),
    });
  }
  return out;
}

async function uploadImageToSillyTavern(ctx, rawBase64, beatIndex, format = 'webp') {
  const headers = typeof ctx?.getRequestHeaders === 'function'
    ? ctx.getRequestHeaders()
    : { 'Content-Type': 'application/json' };
  const charFolder = String(ctx?.name2 || 'Assistant').replace(/[^a-zA-Z0-9_-]/g, '_');
  const safeFormat = String(format || 'webp').trim().toLowerCase().replace(/^\./, '') || 'webp';
  const filename = `webtoon_${Date.now()}_p${beatIndex + 1}`;

  const res = await fetchWithTimeout('/api/images/upload', {
    method: 'POST',
    headers,
    body: JSON.stringify({
      image: rawBase64,
      format: safeFormat,
      ch_name: charFolder,
      filename
    })
  }, 15000);

  if (!res.ok) {
    const errText = await res.text().catch(() => '');
    throw new Error(`Görsel diske kaydedilemedi (${res.status}): ${errText}`);
  }
  const data = await res.json();
  return data.path;
}

async function persistImagesAndSnapshot(ctx, messageId, snapshot, generatedImages) {
  const latestCtx = getContextSafe() || ctx;
  const msg = Array.isArray(latestCtx?.chat) ? latestCtx.chat[messageId] : null;
  if (!msg) return;

  msg.extra = msg.extra || {};
  msg.extra[SNAP_KEY] = snapshot;
  const activeSwipeId = typeof msg.swipe_id === 'number' && Array.isArray(msg.swipe_info) ? msg.swipe_id : null;
  if (activeSwipeId !== null && msg.swipe_info[activeSwipeId]) {
    msg.swipe_info[activeSwipeId].extra = msg.swipe_info[activeSwipeId].extra || {};
    msg.swipe_info[activeSwipeId].extra[SNAP_KEY] = snapshot;
  }

  if (latestCtx.chatMetadata && typeof latestCtx.chatMetadata === 'object') {
    latestCtx.chatMetadata[EXT_ID] = snapshot;
  }

  if (Array.isArray(generatedImages) && generatedImages.length > 0) {
    const mediaAttachments = [];
    for (let i = 0; i < generatedImages.length; i++) {
      const item = generatedImages[i];
      const itemFormat = inferImageFormat(item);
      const savedPath = await uploadImageToSillyTavern(latestCtx, item.base64, i, itemFormat);
      mediaAttachments.push({
        url: savedPath,
        type: 'image',
        title: item.prompt,
        source: 'generated'
      });
    }

    msg.extra.media = mediaAttachments;
    msg.extra.media_display = 'list';
    msg.extra.media_index = 0;
    msg.extra.inline_image = true;
    if (activeSwipeId !== null && msg.swipe_info[activeSwipeId]?.extra) {
      msg.swipe_info[activeSwipeId].extra.media = mediaAttachments;
      msg.swipe_info[activeSwipeId].extra.media_display = 'list';
      msg.swipe_info[activeSwipeId].extra.media_index = 0;
      msg.swipe_info[activeSwipeId].extra.inline_image = true;
    }

    const $mesEl = typeof window.$ === 'function' ? window.$(`#chat .mes[mesid="${messageId}"]`) : null;
    if ($mesEl && $mesEl.length && typeof latestCtx?.updateMessageBlock === 'function' && $mesEl.find('.mes_media_container, img.mes_img').length > 0) {
      latestCtx.updateMessageBlock(messageId, msg);
    } else if (typeof latestCtx?.appendMediaToMessage === 'function' && $mesEl && $mesEl.length) {
      latestCtx.appendMediaToMessage(msg, $mesEl);
    } else if (typeof latestCtx?.updateMessageBlock === 'function') {
      latestCtx.updateMessageBlock(messageId, msg);
    }
  }

  if (typeof latestCtx?.saveChat === 'function') {
    await latestCtx.saveChat();
  } else if (typeof latestCtx?.saveMetadata === 'function') {
    await latestCtx.saveMetadata();
  }

  syncDeathLockFromChat(latestCtx, snapshot);
  await syncContextInjection({ force: true });
}

function clearDepth0RefereePrompt() {
  try {
    if (typeof setExtensionPrompt === 'function') {
      setExtensionPrompt(REFEREE_PROMPT_TAG, '', extension_prompt_types.IN_CHAT, 0, false, extension_prompt_roles.SYSTEM);
    }
  } catch {}
}

function isPipelineInputLocked() {
  return Boolean(
    refereeEvalInFlight ||
    inFlightMessages.size > 0 ||
    activeJobWatchers.size > 0 ||
    sidecarPipelineLocked
  );
}

function getPipelineLockPlaceholder() {
  if (pipelineLockMessage) return `${pipelineLockMessage} (işlem bitene kadar yeni mesaj kilitli)`;
  if (sidecarPipelineMessage) return `${sidecarPipelineMessage} (işlem bitene kadar yeni mesaj kilitli)`;
  if (refereeEvalInFlight || sidecarPipelinePhase === 'referee') return 'Tehdit hakemi sahneyi değerlendiriyor — lütfen bekleyin...';
  if (sidecarPipelinePhase === 'pass2') return 'Sahne & hafıza analizi yapılıyor — lütfen bekleyin...';
  if (sidecarPipelinePhase === 'unloading_llm') return 'LLM VRAM\'den boşaltılıyor (Krea 2 bariyeri) — lütfen bekleyin...';
  if (sidecarPipelinePhase === 'assets' || sidecarPipelinePhase === 'comfy_scene') return 'Krea 2 görsel üretiyor — işlem bitene kadar yeni mesaj gönderilemez...';
  if (sidecarPipelinePhase === 'vram_free') return 'ComfyUI VRAM temizleniyor — lütfen bekleyin...';
  if (sidecarPipelinePhase === 'reloading_llm') return 'LLM tam GPU VRAM\'e geri yükleniyor — lütfen bekleyin...';
  return 'Aktif sahne işlemi sürüyor — tamamlanana kadar yeni prompt kilitli...';
}

function installInputLockEventGuards() {
  if (inputLockGuardInstalled || typeof document === 'undefined') return;
  inputLockGuardInstalled = true;
  const blockIfLocked = (e) => {
    if (!deathLockActive && !pipelineLockActive) return;
    const t = e.target;
    if (!t || typeof t.closest !== 'function') return;
    const isSendInput = t.id === 'send_textarea' || Boolean(t.closest('#send_textarea'));
    const isSendBtn =
      t.id === 'send_but' || Boolean(t.closest('#send_but')) ||
      t.id === 'option_continue' || Boolean(t.closest('#option_continue')) ||
      t.id === 'option_impersonate' || Boolean(t.closest('#option_impersonate')) ||
      (pipelineLockActive && (
        t.id === 'option_regenerate' || Boolean(t.closest('#option_regenerate')) ||
        Boolean(t.closest('.swipe_right')) || Boolean(t.closest('.swipe_left'))
      ));
    if (isSendInput || isSendBtn) {
      e.preventDefault();
      e.stopPropagation();
      e.stopImmediatePropagation?.();
    }
  };
  document.addEventListener('keydown', blockIfLocked, true);
  document.addEventListener('beforeinput', blockIfLocked, true);
  document.addEventListener('paste', blockIfLocked, true);
  document.addEventListener('click', (e) => {
    if (!deathLockActive && !pipelineLockActive) return;
    const t = e.target;
    if (!t || typeof t.closest !== 'function') return;
    const blockedByDeath = Boolean(
      t.closest('#send_but') ||
      t.closest('#option_continue') ||
      t.closest('#option_impersonate')
    );
    const blockedByPipeline = Boolean(
      blockedByDeath ||
      t.closest('#option_regenerate') ||
      t.closest('.swipe_right') ||
      t.closest('.swipe_left')
    );
    if ((deathLockActive && blockedByDeath) || (pipelineLockActive && blockedByPipeline)) {
      e.preventDefault();
      e.stopPropagation();
      e.stopImmediatePropagation?.();
    }
  }, true);
}

function recomputeInputLockState(explicitMessage = undefined) {
  if (typeof explicitMessage === 'string') {
    pipelineLockMessage = explicitMessage;
  }
  pipelineLockActive = isPipelineInputLocked();
  if (!pipelineLockActive) {
    pipelineLockMessage = '';
  }
  if (typeof document === 'undefined') return;
  installInputLockEventGuards();

  const ta = document.getElementById('send_textarea');
  const btn = document.getElementById('send_but');
  const contBtn = document.getElementById('option_continue');
  const impBtn = document.getElementById('option_impersonate');
  const regenBtn = document.getElementById('option_regenerate');
  const anyLocked = deathLockActive || pipelineLockActive;

  if (ta) {
    if (savedTextareaPlaceholder === null) {
      savedTextareaPlaceholder = ta.getAttribute('placeholder') || '';
    }
    if (deathLockActive) {
      ta.value = '';
      ta.disabled = true;
      ta.readOnly = true;
      ta.setAttribute('placeholder', 'Hikâye sona erdi — yeni sohbet başlatabilir veya son mesajı silerek geri dönebilirsiniz.');
      ta.style.opacity = '0.55';
      ta.style.cursor = 'not-allowed';
    } else if (pipelineLockActive) {
      ta.disabled = true;
      ta.readOnly = true;
      ta.setAttribute('placeholder', getPipelineLockPlaceholder());
      ta.style.opacity = '0.62';
      ta.style.cursor = 'wait';
    } else {
      ta.disabled = false;
      ta.readOnly = false;
      if (savedTextareaPlaceholder !== null) {
        ta.setAttribute('placeholder', savedTextareaPlaceholder);
      }
      ta.style.opacity = '';
      ta.style.cursor = '';
    }
  }
  for (const el of [btn, contBtn, impBtn]) {
    if (!el) continue;
    if (anyLocked) {
      el.setAttribute('aria-disabled', 'true');
      el.style.pointerEvents = 'none';
      el.style.opacity = '0.35';
    } else {
      el.removeAttribute('aria-disabled');
      el.style.pointerEvents = '';
      el.style.opacity = '';
    }
  }
  if (regenBtn) {
    if (pipelineLockActive) {
      regenBtn.setAttribute('aria-disabled', 'true');
      regenBtn.style.pointerEvents = 'none';
      regenBtn.style.opacity = '0.35';
    } else {
      regenBtn.removeAttribute('aria-disabled');
      regenBtn.style.pointerEvents = '';
      regenBtn.style.opacity = '';
    }
  }
}

function applyDeathLockState(isDead) {
  deathLockActive = Boolean(isDead);
  recomputeInputLockState();
}

function syncDeathLockFromChat(ctx, explicitSnap = null) {
  const c = ctx || getContextSafe();
  if (!c || !Array.isArray(c.chat) || c.chat.length === 0) {
    applyDeathLockState(false);
    return false;
  }
  const snap = explicitSnap || getPreviousSnapshot(c.chat, c.chat.length, { allowMetadataFallback: false });
  const isDead = Boolean(snap && snap.player_state && snap.player_state.alive === false);
  applyDeathLockState(isDead);
  return isDead;
}

async function syncHistoryToSidecar(beforeIndex = null) {
  const ctx = getContextSafe();
  if (!ctx || !Array.isArray(ctx.chat)) return;
  const hasExplicitBound = typeof beforeIndex === 'number' && Number.isFinite(beforeIndex);
  const endIdx = hasExplicitBound ? beforeIndex : ctx.chat.length;
  const latestSnap = getPreviousSnapshot(ctx.chat, endIdx, {
    allowMetadataFallback: false,
  });
  // Keep chatMetadata aligned with surviving chat history so deleted death messages never leave stale lock metadata
  if (ctx.chatMetadata && typeof ctx.chatMetadata === 'object') {
    if (latestSnap) ctx.chatMetadata[EXT_ID] = latestSnap;
    else delete ctx.chatMetadata[EXT_ID];
  }
  syncDeathLockFromChat(ctx, latestSnap);
  try {
    await fetchWithTimeout(`${getSidecarUrl()}/v1/turn/sync-history`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        chatId: getChatId(ctx),
        snapshot: latestSnap
      })
    }, 3000);
  } catch {}
}

async function syncContextInjection(opts = {}) {
  if (typeof setExtensionPrompt !== 'function') return;
  const ctx = getContextSafe();
  if (!ctx || !Array.isArray(ctx.chat)) return;

  const hasExplicitBound = typeof opts.beforeIndex === 'number' && Number.isFinite(opts.beforeIndex);
  const endIdx = hasExplicitBound ? opts.beforeIndex : ctx.chat.length;
  const chatId = getChatId(ctx);
  const prevSnap = getPreviousSnapshot(ctx.chat, endIdx, {
    allowMetadataFallback: !hasExplicitBound && ctx.chat.length > 0,
  });
  const isDead = syncDeathLockFromChat(ctx, prevSnap);
  const userPersona = getUserPersonaContext(ctx);
  const userName = !isPlaceholderPersonaName(ctx.name1) ? String(ctx.name1).trim() : (userPersona?.name || 'Player');
  const characterCard = getCharacterCardContext(ctx);

  // Extract latest user attempt & short recent tail for selective memory + hybrid referee
  let latestUserMsg = '';
  for (let i = Math.min(endIdx, ctx.chat.length) - 1; i >= 0; i--) {
    const m = ctx.chat[i];
    if (m && m.is_user && typeof m.mes === 'string' && m.mes.trim()) {
      latestUserMsg = m.mes.trim();
      break;
    }
  }
  const lastMsg = ctx.chat[Math.min(endIdx, ctx.chat.length) - 1];
  const latestUserHash = simpleTextHash(latestUserMsg);
  const shouldEvalReferee = Boolean(
    opts.evaluateReferee &&
    !isDead &&
    lastMsg &&
    lastMsg.is_user &&
    latestUserMsg &&
    latestUserHash !== lastRefereeUserHash
  );
  const recentMessages = ctx.chat
    .slice(Math.max(0, Math.min(endIdx, ctx.chat.length) - 3), Math.min(endIdx, ctx.chat.length))
    .filter((m) => m && !m.is_system && typeof m.mes === 'string')
    .map((m) => ({ is_user: Boolean(m.is_user), name: m.name || '', mes: String(m.mes || '').slice(0, 320) }));

  const cardHash = characterCard ? simpleTextHash(`${characterCard.name || ''}|${characterCard.description || ''}`) : '';
  const personaHash = userPersona?.description ? simpleTextHash(userPersona.description) : '';
  const syncKey = `${chatId}|${endIdx}|${prevSnap?.turn_count || 0}|${prevSnap?.loc || ''}|${userName}|${personaHash}|${cardHash}|${latestUserHash}|${shouldEvalReferee ? 'ref' : 'std'}`;
  const now = Date.now();
  if (!opts.force && !shouldEvalReferee && syncKey === lastSyncedContextKey && now - lastSyncedContextAt < 800) {
    return;
  }

  const seq = ++contextSyncSeq;
  if (shouldEvalReferee) {
    refereeEvalInFlight = true;
    recomputeInputLockState('Tehdit hakemi sahneyi değerlendiriyor...');
  }
  try {
    const res = await fetchWithTimeout(`${getSidecarUrl()}/v1/context-block`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        chatId,
        prevSnapshot: prevSnap,
        userName,
        userPersona,
        characterCard,
        userMessage: latestUserMsg,
        recentMessages,
        evaluateReferee: shouldEvalReferee
      })
    }, shouldEvalReferee ? 14500 : 2500);
    if (!res.ok) return;
    if (getChatId(getContextSafe()) !== chatId) return;
    if (seq !== contextSyncSeq && !shouldEvalReferee) return;
    const data = await res.json();
    if (getChatId(getContextSafe()) !== chatId) return;
    if (seq !== contextSyncSeq && !shouldEvalReferee) return;
    if (data.busy || data.pipelineLocked) {
      sidecarPipelineLocked = true;
      sidecarPipelinePhase = String(data.phase || 'busy');
      sidecarPipelineMessage = String(data.message || 'Aktif işlem sürüyor...');
      recomputeInputLockState();
      return;
    }
    setExtensionPrompt(
      PROMPT_TAG,
      data.injection || '',
      extension_prompt_types.IN_CHAT,
      1,
      false,
      extension_prompt_roles.SYSTEM
    );
    if (shouldEvalReferee) {
      lastRefereeUserHash = latestUserHash;
      lastRefereeDecision = data.refereeDecision || null;
      setExtensionPrompt(
        REFEREE_PROMPT_TAG,
        data.refereeInjection || '',
        extension_prompt_types.IN_CHAT,
        0,
        false,
        extension_prompt_roles.SYSTEM
      );
    } else if (!opts.keepReferee) {
      clearDepth0RefereePrompt();
    }
    if (data.snapshot) {
      syncDeathLockFromChat(ctx, data.snapshot);
    }
    lastSyncedContextKey = syncKey;
    lastSyncedContextAt = Date.now();
  } catch {}
  finally {
    if (shouldEvalReferee) {
      refereeEvalInFlight = false;
      recomputeInputLockState();
    }
  }
}

function findTargetMessageForJob(chat, job) {
  if (!Array.isArray(chat)) return -1;
  if (job.messageId !== null && job.messageId !== undefined) {
    const idx = Number(job.messageId);
    if (idx >= 0 && idx < chat.length && chat[idx] && !chat[idx].is_user && !chat[idx].is_system) {
      if (!job.messageHash || simpleTextHash(chat[idx].mes) === job.messageHash) {
        return idx;
      }
    }
  }
  if (job.messageHash) {
    for (let i = chat.length - 1; i >= 0; i--) {
      const m = chat[i];
      if (m && !m.is_user && !m.is_system && simpleTextHash(m.mes) === job.messageHash) {
        return i;
      }
    }
  }
  return -1;
}

async function applyCompletedJobToChat(job, { showRecoveryToast = false } = {}) {
  if (!job || job.status !== 'completed' || job.appliedToChat || appliedJobIds.has(job.id)) return false;
  const ctx = getContextSafe();
  if (!ctx || !Array.isArray(ctx.chat)) return false;
  if (job.chatId && job.chatId !== getChatId(ctx)) return false;

  appliedJobIds.add(job.id);
  let imgs = [];
  let targetIdx = -1;
  try {
    const resObj = job.result || {};
    imgs = await fetchJobImagesAsBase64(resObj.imagesMeta || []);

    if (job.type === 'director_start') {
      const openingText = resObj.openingText || 'Hikaye başlıyor...';
      const existingIdx = ctx.chat.findIndex((m) => !m.is_user && String(m.mes || '').trim() === openingText.trim());
      if (existingIdx >= 0) {
        targetIdx = existingIdx;
      } else {
        const newMsg = {
          name: ctx.name2 || 'Assistant',
          is_user: false,
          send_date: new Date().toISOString(),
          mes: openingText,
          extra: { [SNAP_KEY]: resObj.snapshot },
        };
        ctx.chat.push(newMsg);
        targetIdx = ctx.chat.length - 1;
        if (typeof ctx.addOneMessage === 'function') {
          ctx.addOneMessage(newMsg);
        }
      }
    } else {
      targetIdx = findTargetMessageForJob(ctx.chat, job);
    }

    if (targetIdx < 0) {
      // Target message was deleted from chat; ack the orphan job so it doesn't loop forever
      try {
        await fetchWithTimeout(`${getSidecarUrl()}/v1/jobs/${encodeURIComponent(job.id)}/ack`, { method: 'POST' }, 3000);
      } catch {}
      return false;
    }

    await persistImagesAndSnapshot(ctx, targetIdx, resObj.snapshot, imgs);

    try {
      await fetchWithTimeout(`${getSidecarUrl()}/v1/jobs/${encodeURIComponent(job.id)}/ack`, {
        method: 'POST',
      }, 4000);
    } catch {}
  } catch (applyErr) {
    appliedJobIds.delete(job.id);
    throw applyErr;
  }

  const resObj = job.result || {};

  if (resObj.smartSkipped && imgs.length === 0) {
    if (smartSkipBadgeTimer) clearTimeout(smartSkipBadgeTimer);
    showStatusBadge('Diyalog turu — yeni çizim gerekmedi (KV önbellek korundu)', {
      source: 'skip',
      actionLabel: 'Yine de Çiz',
      onAction: () => {
        if (smartSkipBadgeTimer) { clearTimeout(smartSkipBadgeTimer); smartSkipBadgeTimer = null; }
        hideStatusBadge('skip');
        void processAssistantMessageAt(targetIdx, { forceDraw: true });
      },
    });
    smartSkipBadgeTimer = setTimeout(() => {
      smartSkipBadgeTimer = null;
      hideStatusBadge('skip');
    }, 6500);
  } else if (showRecoveryToast && typeof window.toastr?.success === 'function') {
    window.toastr.success(
      imgs.length
        ? `Arka planda tamamlanan ${imgs.length} sahne görseli sohbete eklendi.`
        : 'Arka planda tamamlanan sahne durumu sohbete işlendi.',
      'Webtoon RPG Orkestratör'
    );
  }
  return true;
}

async function waitForJobCompletion(jobId, initialLabel = 'Sidecar arka planda sahneyi çiziyor...') {
  if (activeJobWatchers.has(jobId)) {
    return activeJobWatchers.get(jobId);
  }

  const p = (async () => {
    requestScreenWakeLock();
    showStatusBadge(initialLabel, { source: 'job' });
    scheduleNextGlobalPoll(500);

    try {
      let consecutiveErrors = 0;
      const maxWaitDeadline = Date.now() + 20 * 60 * 1000;
      while (Date.now() < maxWaitDeadline) {
        if (typeof document !== 'undefined' && document.hidden) {
          // Pause fast polling while backgrounded; resume immediately when visible
          await new Promise((resolve) => {
            const onVis = () => {
              if (!document.hidden) {
                document.removeEventListener('visibilitychange', onVis);
                resolve();
              }
            };
            document.addEventListener('visibilitychange', onVis);
            setTimeout(() => {
              document.removeEventListener('visibilitychange', onVis);
              resolve();
            }, 8000);
          });
        }

        let job = null;
        try {
          const r = await fetchWithTimeout(`${getSidecarUrl()}/v1/jobs/${encodeURIComponent(jobId)}`, {}, 4500);
          if (r.ok) {
            const payload = await r.json();
            job = payload?.job || null;
            consecutiveErrors = 0;
          } else if (r.status === 404) {
            throw new Error('Arka plan işi bulunamadı');
          } else {
            consecutiveErrors += 1;
            if (consecutiveErrors >= 20) throw new Error(`Sidecar iş durumu okunamadı (HTTP ${r.status})`);
          }
        } catch (netErr) {
          if (String(netErr?.message || '').includes('bulunamadı') || String(netErr?.message || '').includes('okunamadı')) throw netErr;
          consecutiveErrors += 1;
          if (consecutiveErrors >= 30) {
            throw new Error('Sidecar bağlantısı uzun süre kesildi, kilit serbest bırakılıyor.');
          }
          // Transient sleep / Wi-Fi / Tailscale reconnect -> keep waiting cleanly
          showStatusBadge('Sidecar yeniden bağlanıyor, çizim arka planda devam ediyor...', { source: 'job', tone: 'warn' });
          await new Promise((r) => setTimeout(r, 1500));
          continue;
        }

        if (job) {
          if (job.status === 'completed') {
            return job;
          }
          if (job.status === 'failed') {
            throw new Error(job.error || job.progressMessage || 'Görsel üretimi başarısız');
          }
          if (job.progressMessage) {
            if (initialLabel) showStatusBadge(job.progressMessage, { source: 'job' });
            recomputeInputLockState(job.progressMessage);
          }
        }
        await new Promise((r) => setTimeout(r, 950));
      }
      throw new Error('Arka plan işi zaman aşımına uğradı.');
    } finally {
      activeJobWatchers.delete(jobId);
      hideStatusBadge('job');
      releaseScreenWakeLockIfIdle();
      sidecarPipelineLocked = false;
      recomputeInputLockState('');
      void pollSidecarStatusOnce();
    }
  })();

  activeJobWatchers.set(jobId, p);
  recomputeInputLockState(initialLabel || 'Sahne analizi yapılıyor...');
  return p;
}

async function trackRunningJobInBackground(job) {
  if (!job?.id || activeJobWatchers.has(job.id)) return;
  try {
    const doneJob = await waitForJobCompletion(job.id, job.progressMessage || 'Sahne arka planda üretiliyor...');
    await applyCompletedJobToChat(doneJob, { showRecoveryToast: true });
  } catch (err) {
    console.warn(`[${EXT_ID}] Arka plan iş takibi hatası:`, err);
  }
}

async function reconcilePendingJobs() {
  if (reconcileInFlight) return;
  const ctx = getContextSafe();
  if (!ctx || !Array.isArray(ctx.chat)) return;
  const chatId = getChatId(ctx);
  reconcileInFlight = true;

  try {
    const res = await fetchWithTimeout(
      `${getSidecarUrl()}/v1/jobs?chatId=${encodeURIComponent(chatId)}&pendingOnly=1`,
      {},
      4500
    );
    if (!res.ok) return;
    sidecarReachable = true;
    const data = await res.json();
    const pendingJobs = Array.isArray(data?.jobs) ? data.jobs : [];

    for (const job of pendingJobs) {
      try {
        if (job.status === 'completed' && !job.appliedToChat) {
          await applyCompletedJobToChat(job, { showRecoveryToast: true });
        } else if (job.status === 'queued' || job.status === 'running') {
          void trackRunningJobInBackground(job);
        }
      } catch (jobErr) {
        console.warn(`[${EXT_ID}] Bekleyen iş işlenemedi (${job?.id}):`, jobErr);
      }
    }

    // Detect if ST received an assistant message while browser slept and missed MESSAGE_RECEIVED
    // CRITICAL (v8.0.1): Never fire Pass 2 on chat entry, boot, or window focus unless the user
    // actively sent a prompt / started generation in THIS chat session (isUserPromptTurnArmedForChat)!
    const recentlyStreamed = Date.now() - (stStreamLastTokenAt || 0) < 8000;
    const recentlyStopped = Date.now() - (stGenerationStoppedAt || 0) < 10000;
    if (
      isUserPromptTurnArmedForChat(chatId) &&
      !stGenerationActive &&
      !isSillyTavernGenerating() &&
      !recentlyStreamed &&
      !recentlyStopped &&
      ctx.chat.length > 0
    ) {
      const lastIdx = ctx.chat.length - 1;
      const lastMsg = ctx.chat[lastIdx];
      if (lastMsg && !lastMsg.is_user && !lastMsg.is_system && typeof lastMsg.mes === 'string' && lastMsg.mes.trim()) {
        const hasStateOrMedia = Boolean(lastMsg.extra?.[SNAP_KEY] || (Array.isArray(lastMsg.extra?.media) && lastMsg.extra.media.length));
        const hash = simpleTextHash(lastMsg.mes);
        const alreadyTracked = pendingJobs.some((j) => j.messageHash === hash || j.messageId === lastIdx);
        const lockKey = `${chatId}_${lastIdx}`;
        if (!hasStateOrMedia && !alreadyTracked && !inFlightMessages.has(lockKey) && lastIdx > 0) {
          void processAssistantMessageAt(lastIdx);
        }
      }
    }
  } catch {
    // Offline or sleeping
  } finally {
    reconcileInFlight = false;
  }
}

async function processAssistantMessageAt(messageId, opts = {}) {
  const forceDraw = Boolean(opts?.forceDraw);
  const ctx = getContextSafe();
  const chat = ctx?.chat;
  if (!Array.isArray(chat) || messageId < 0 || messageId >= chat.length) return;

  const chatId = getChatId(ctx);
  // CRITICAL (v8.0.1): Never run automatic Pass 2 unless the user actively submitted a prompt or swiped in this chat!
  if (!forceDraw && !isUserPromptTurnArmedForChat(chatId)) return;

  // Never interrupt an active SillyTavern generation stream with a Pass 2 request
  if (!forceDraw && (stGenerationActive || isSillyTavernGenerating())) return;

  const msg = chat[messageId];
  if (!msg || msg.is_user || msg.is_system || typeof msg.mes !== 'string' || !msg.mes.trim()) return;
  if (!forceDraw && Date.now() - (stGenerationStoppedAt || 0) < 1500 && msg.mes.trim().length < 40) return;

  // In LLM-only mode, if Sidecar isn't even running, skip immediately without warnings
  if (!forceDraw && !imageGenerationEnabled && !sidecarReachable) {
    disarmUserPromptTurn();
    return;
  }

  const lockKey = `${chatId}_${messageId}`;
  if (inFlightMessages.has(lockKey)) return;
  disarmUserPromptTurn();
  inFlightMessages.add(lockKey);
  const effectiveRender = forceDraw || imageGenerationEnabled;
  recomputeInputLockState(
    effectiveRender
      ? (forceDraw ? 'Sahne zorunlu olarak çiziliyor...' : 'Sahne analizi & görsel hattı çalışıyor...')
      : 'Sahne & hafıza analizi yapılıyor...'
  );
  if (effectiveRender) requestScreenWakeLock();

  try {
    const prevSnapshot = getPreviousSnapshot(chat, messageId, { allowMetadataFallback: false });
    const userMessage = getPrecedingUserMessage(chat, messageId);
    const messageHash = simpleTextHash(msg.mes);

    if (effectiveRender) {
      showStatusBadge(
        forceDraw
          ? `Sidecar v${sidecarVersion}: Sahne zorunlu olarak çiziliyor...`
          : `Sidecar v${sidecarVersion}: Sahne & Gardırop durumu analiz ediliyor...`,
        { source: 'job' }
      );
    }

    const resolvedUserPersona = getUserPersonaContext(ctx);
    const resolvedUserName = !isPlaceholderPersonaName(ctx.name1)
      ? String(ctx.name1).trim()
      : (resolvedUserPersona?.name || 'Player');

    const activeRefDecision = lastRefereeDecision;
    const submitRes = await fetchWithTimeout(`${getSidecarUrl()}/v1/jobs/turn-process`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        chatId,
        messageId,
        messageHash: forceDraw ? `${messageHash}_force_${Date.now()}` : messageHash,
        generateImages: effectiveRender,
        forceDraw,
        prevSnapshot,
        userMessage,
        assistantMessage: msg.mes,
        userName: resolvedUserName,
        characterCard: getCharacterCardContext(ctx),
        userPersona: resolvedUserPersona,
        refereeDecision: activeRefDecision
      })
    }, 8000);

    if (!submitRes.ok) {
      const err = await submitRes.json().catch(() => ({}));
      throw new Error(err.error || `Sidecar hatası (${submitRes.status})`);
    }
    lastRefereeDecision = null;
    clearDepth0RefereePrompt();

    const submitted = await submitRes.json();
    const job = await waitForJobCompletion(
      submitted.jobId,
      effectiveRender ? 'Pass 2 durum & sahne çıkarımı yapılıyor...' : ''
    );
    await applyCompletedJobToChat(job, { showRecoveryToast: false });
  } catch (err) {
    console.error(`[${EXT_ID}] Tur işleme hatası:`, err);
    if (imageGenerationEnabled) {
      showConnectionHintIfRemote(err?.message || '');
      if (typeof window.toastr?.warning === 'function') {
        const isLanHost = !/^(127\.0\.0\.1|localhost)$/i.test(window.location?.hostname || '');
        const lanHint = isLanHost
          ? ` Telefondan bağlanıyorsanız PC'de Sidecar (${getSidecarUrl()}) açık ve Windows Güvenlik Duvarı 3847 portuna Public/Any izinli olmalı.`
          : ' WebtoonRPG_Launcher çalışıyor mu?';
        window.toastr.warning(
          `Sidecar bağlantısı veya görsel üretimi başarısız: ${err?.message || err}.${lanHint}`,
          'Webtoon RPG Orkestratör'
        );
      }
    }
  } finally {
    hideStatusBadge('job');
    inFlightMessages.delete(lockKey);
    releaseScreenWakeLockIfIdle();
    recomputeInputLockState();
  }
}

async function runRedrawLastMessage() {
  const ctx = getContextSafe();
  const chat = ctx?.chat;
  if (!Array.isArray(chat)) return;

  for (let i = chat.length - 1; i >= 0; i--) {
    const m = chat[i];
    if (m && !m.is_user && !m.is_system) {
      const snap = m.extra?.[SNAP_KEY] || getPreviousSnapshot(chat, i);
      // If this dialogue turn was smart-skipped (no fresh scenes in snapshot) or has no media, run full Pass 2 + forceDraw!
      if (!snap?.scenes?.length || Number(snap?.turns_since_image || 0) > 0) {
        await processAssistantMessageAt(i, { forceDraw: true });
        return;
      }
      requestScreenWakeLock();
      showStatusBadge('Son sahne aktif vücut + gardırop kartlarıyla yeniden çiziliyor...', { source: 'job' });
      try {
        const res = await fetchWithTimeout(`${getSidecarUrl()}/v1/jobs/turn-redraw`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            chatId: getChatId(ctx),
            messageId: i,
            messageHash: simpleTextHash(m.mes),
            snapshot: snap
          })
        }, 8000);
        if (!res.ok) throw new Error(`Yeniden çizim hatası (${res.status})`);
        const submitted = await res.json();
        const job = await waitForJobCompletion(submitted.jobId, 'Sahne yeniden çiziliyor...');
        await applyCompletedJobToChat(job, { showRecoveryToast: false });
      } catch (err) {
        if (typeof window.toastr?.error === 'function') {
          window.toastr.error(String(err?.message || err), 'Redraw');
        }
      } finally {
        hideStatusBadge('job');
        releaseScreenWakeLockIfIdle();
      }
      return;
    }
  }
}

async function runStoryDirector(ideaText) {
  const ctx = getContextSafe();
  if (!ctx || !Array.isArray(ctx.chat)) return;

  requestScreenWakeLock();
  showStatusBadge(
    imageGenerationEnabled
      ? 'Evren, çıplak vücut sayfaları, gardırop kartları & açılış sahnesi hazırlanıyor...'
      : 'Sadece LLM modu: Evren & açılış sahnesi hazırlanıyor...',
    { source: 'job' }
  );
  try {
    const res = await fetchWithTimeout(`${getSidecarUrl()}/v1/jobs/director-start`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        chatId: getChatId(ctx),
        idea: String(ideaText || ''),
        generateImages: imageGenerationEnabled,
        userName: ctx.name1 || 'Player',
        characterCard: getCharacterCardContext(ctx),
        userPersona: getUserPersonaContext(ctx)
      })
    }, 8000);
    if (!res.ok) {
      const err = await res.json().catch(() => ({}));
      throw new Error(err.error || `Director hatası (${res.status})`);
    }
    const submitted = await res.json();
    const job = await waitForJobCompletion(submitted.jobId, 'Evren & açılış sahnesi hazırlanıyor...');
    await applyCompletedJobToChat(job, { showRecoveryToast: false });
    await syncContextInjection();
  } catch (err) {
    if (typeof window.toastr?.error === 'function') {
      window.toastr.error(String(err?.message || err), 'Story Director');
    }
  } finally {
    hideStatusBadge('job');
    releaseScreenWakeLockIfIdle();
  }
}

async function updateChatSnapshotOnly(ctx, nextSnapshot) {
  const chat = ctx?.chat || [];
  for (let i = chat.length - 1; i >= 0; i--) {
    const m = chat[i];
    if (m && !m.is_user && m.extra) {
      m.extra[SNAP_KEY] = nextSnapshot;
      break;
    }
  }
  if (ctx?.chatMetadata && typeof ctx.chatMetadata === 'object') {
    ctx.chatMetadata[EXT_ID] = nextSnapshot;
  }
  if (typeof ctx?.saveChat === 'function') {
    await ctx.saveChat();
  }
  await syncContextInjection({ force: true });
}

async function handleBodyCommand(argText) {
  const ctx = getContextSafe();
  const snap = getPreviousSnapshot(ctx?.chat || [], (ctx?.chat || []).length);
  const tokens = String(argText || '').trim().split(/\s+/).filter(Boolean);
  const sidecarUrl = getSidecarUrl();

  if (tokens[0] === 'yenile' && tokens[1]) {
    const charName = tokens[1];
    showStatusBadge(`${charName} çıplak vücut sayfası yenileniyor...`, { source: 'job' });
    scheduleNextGlobalPoll(500);
    try {
      const res = await fetch(`${sidecarUrl}/v1/character/regen-body`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ chatId: getChatId(ctx), charName })
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Vücut sayfası yenilenemedi');
      await updateChatSnapshotOnly(ctx, data.snapshot);
      window.toastr?.success(`${charName} vücut sayfası güncellendi (v${data.character?.body_sheet?.version || 1}).`, 'Vücut Sayfası');
    } catch (err) {
      window.toastr?.error(String(err?.message || err), '/body');
    } finally {
      hideStatusBadge('job');
    }
    return;
  }

  const chars = Object.values(snap?.characters || {});
  if (!chars.length) {
    window.toastr?.info('Henüz kayıtlı karakter yok.', 'Vücut Kasası');
    return;
  }

  const html = chars.map((ch) => {
    const imgUrl = ch.body_sheet?.image_file ? `${sidecarUrl}/v1/assets/${encodeURIComponent(ch.body_sheet.image_file)}` : '';
    const marks = [...(ch.body_sheet?.permanent_marks || []), ...(ch.body_sheet?.transient_marks || [])].join(', ');
    return `<div style="margin-bottom:10px;"><b>${escapeHtml(ch.name)}</b> (v${ch.body_sheet?.version || 0})${marks ? `<br><small>İzler: ${escapeHtml(marks)}</small>` : ''}${imgUrl ? `<br><img src="${imgUrl}" style="max-width:260px;border-radius:6px;margin-top:4px;" />` : '<br><small>Vücut görseli henüz üretilmedi.</small>'}</div>`;
  }).join('');

  window.toastr?.info(html + '<small>Yenilemek için: /body yenile KarakterAdi · Tam panel: /vault</small>', 'Çıplak Vücut Turnaround Kasası', { timeOut: 14000 });
}

async function handleWardrobeCommand(argText) {
  const ctx = getContextSafe();
  const snap = getPreviousSnapshot(ctx?.chat || [], (ctx?.chat || []).length);
  const tokens = String(argText || '').trim().split(/\s+/).filter(Boolean);
  const sub = (tokens[0] || '').toLowerCase();
  const sidecarUrl = getSidecarUrl();

  if (sub === 'ciplak' && tokens[1]) {
    try {
      const res = await fetch(`${sidecarUrl}/v1/character/select-outfit`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ chatId: getChatId(ctx), charName: tokens[1], isNude: true })
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'İşlem başarısız');
      await updateChatSnapshotOnly(ctx, data.snapshot);
      window.toastr?.success(`${tokens[1]} çıplak moda alındı.`, 'Gardırop');
    } catch (err) {
      window.toastr?.error(String(err?.message || err), '/wardrobe');
    }
    return;
  }

  if (sub === 'giy' && tokens[1] && tokens[2]) {
    try {
      const res = await fetch(`${sidecarUrl}/v1/character/select-outfit`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ chatId: getChatId(ctx), charName: tokens[1], outfitId: tokens.slice(2).join('_') })
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Kıyafet değiştirilemedi');
      await updateChatSnapshotOnly(ctx, data.snapshot);
      window.toastr?.success(`${tokens[1]} için aktif kıyafet güncellendi.`, 'Gardırop');
    } catch (err) {
      window.toastr?.error(String(err?.message || err), '/wardrobe');
    }
    return;
  }

  if (sub === 'yenile' && tokens[1]) {
    showStatusBadge(`${tokens[1]} aktif kıyafet kartı yenileniyor...`, { source: 'job' });
    scheduleNextGlobalPoll(500);
    try {
      const res = await fetch(`${sidecarUrl}/v1/character/regen-outfit`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ chatId: getChatId(ctx), charName: tokens[1], outfitId: tokens[2] || '' })
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Kıyafet yenilenemedi');
      await updateChatSnapshotOnly(ctx, data.snapshot);
      window.toastr?.success(`${tokens[1]} kıyafet kartı güncellendi.`, 'Gardırop');
    } catch (err) {
      window.toastr?.error(String(err?.message || err), '/wardrobe');
    } finally {
      hideStatusBadge('job');
    }
    return;
  }

  const chars = Object.values(snap?.characters || {});
  if (!chars.length) {
    window.toastr?.info('Henüz kayıtlı karakter gardırobu yok.', 'Gardırop');
    return;
  }

  const html = chars.map((ch) => {
    const outfits = Object.values(ch.wardrobe || {});
    const items = outfits.map((o) => {
      const isAct = !ch.is_nude && ch.active_outfit_id === o.id;
      const imgUrl = o.current_image_file ? `${sidecarUrl}/v1/assets/${encodeURIComponent(o.current_image_file)}` : '';
      return `<div style="margin-top:6px;"><b>${escapeHtml(o.label)}</b> <code>${escapeHtml(o.id)}</code> ${isAct ? '[AKTİF]' : ''}${o.condition_tags?.length ? ` (${escapeHtml(o.condition_tags.join(', '))})` : ''}${imgUrl ? `<br><img src="${imgUrl}" style="max-width:140px;border-radius:6px;margin-top:3px;" />` : ''}</div>`;
    }).join('');
    return `<div style="margin-bottom:12px;"><b>${escapeHtml(ch.name)}</b> ${ch.is_nude ? '[ÇIPLAK MOD]' : ''}${items || '<br><small>Kıyafet yok</small>'}</div>`;
  }).join('');

  window.toastr?.info(html + '<small>Komutlar: /wardrobe giy İsim id · /wardrobe ciplak İsim · /wardrobe yenile İsim · /vault</small>', 'Karakter Gardırop Kasası', { timeOut: 15000 });
}

function registerSlashCommands() {
  const ctx = getContextSafe();
  const Parser = ctx?.SlashCommandParser || (typeof SlashCommandParser !== 'undefined' ? SlashCommandParser : null);
  const Cmd = Parser?.Command;

  if (Parser && typeof Parser.addCommandObject === 'function' && Cmd?.fromProps) {
    try {
      Parser.addCommandObject(Cmd.fromProps({
        name: 'story',
        callback: async (_args, value) => {
          await runStoryDirector(value || '');
          return '';
        },
        helpString: 'Yeni roleplay evreni, çıplak vücut sayfaları, başlangıç gardırobu ve açılış sahnesi başlatır: /story <fikir>'
      }));

      Parser.addCommandObject(Cmd.fromProps({
        name: 'vault',
        callback: async () => {
          toggleVaultDrawer();
          return '';
        },
        helpString: 'SillyTavern içinde Canlı Vücut & Gardırop Kasası çekmecesini açar/kapatır.'
      }));

      Parser.addCommandObject(Cmd.fromProps({
        name: 'redraw',
        callback: async () => {
          await runRedrawLastMessage();
          return '';
        },
        helpString: 'Son mesajın webtoon karelerini aktif vücut+gardırop referanslarıyla yeniden üretir.'
      }));

      Parser.addCommandObject(Cmd.fromProps({
        name: 'body',
        callback: async (_args, value) => {
          await handleBodyCommand(value || '');
          return '';
        },
        helpString: 'Karakterlerin çıplak ön/arka vücut sayfalarını gösterir veya yeniler (/body yenile İsim).'
      }));

      Parser.addCommandObject(Cmd.fromProps({
        name: 'wardrobe',
        callback: async (_args, value) => {
          await handleWardrobeCommand(value || '');
          return '';
        },
        helpString: 'Karakter gardırobunu gösterir/yönetir (/wardrobe giy|ciplak|yenile İsim).'
      }));

      Parser.addCommandObject(Cmd.fromProps({
        name: 'rpstate',
        callback: async () => {
          const c = getContextSafe();
          const snap = getPreviousSnapshot(c?.chat || [], (c?.chat || []).length);
          const chars = Object.values(snap?.characters || {})
            .map((ch) => {
              const activeOutfit = !ch.is_nude && ch.active_outfit_id ? ch.wardrobe?.[ch.active_outfit_id] : null;
              const outfitText = ch.is_nude
                ? 'ÇIPLAK MOD'
                : activeOutfit
                  ? `${activeOutfit.label}: ${activeOutfit.pieces?.join(', ')}${activeOutfit.condition_tags?.length ? ` (${activeOutfit.condition_tags.join(', ')})` : ''}`
                  : ch.wear?.join(', ') || 'none';
              return `<b>${escapeHtml(ch.name)}</b> [Vücut v${ch.body_sheet?.version || 0}] → ${escapeHtml(outfitText)}${ch.accessories?.length ? ` {${escapeHtml(ch.accessories.join(', '))}}` : ''}${ch.marks?.length ? ` (${escapeHtml(ch.marks.join(', '))})` : ''}`;
            })
            .join('<br>');
          window.toastr?.info(
            `<b>Mekan:</b> ${escapeHtml(snap?.loc || '-')}<br>${chars || 'Henüz karakter yok.'}`,
            `Kilitli RP Durumu v${sidecarVersion}`,
            { timeOut: 12000 }
          );
          return '';
        },
        helpString: 'Aktif kilitli karakter, vücut sayfası, gardırop ve mekan durumunu gösterir.'
      }));

      Parser.addCommandObject(Cmd.fromProps({
        name: 'lore',
        callback: async () => {
          const sidecarUrl = getSidecarUrl();
          try {
            const res = await fetchWithTimeout(`${sidecarUrl}/v1/lore/active-meta`, {}, 4000);
            const meta = res.ok ? await res.json() : null;
            const activeList = Array.isArray(meta?.activeGlobalWorlds) && meta.activeGlobalWorlds.length
              ? meta.activeGlobalWorlds.map((w) => escapeHtml(w)).join(', ')
              : 'Aktif global lorebook yok';
            const studioUrl = `${sidecarUrl}/vault#lore`;
            window.toastr?.info(
              `<b>Aktif Global Lorebook:</b> ${activeList}<br><b>Lore Stüdyo:</b> <a href="${studioUrl}" target="_blank" rel="noopener noreferrer" style="color:#38bdf8;text-decoration:underline;">${studioUrl}</a>`,
              `Lore Stüdyo v${sidecarVersion}`,
              { timeOut: 14000, escapeHtml: false }
            );
          } catch {
            window.toastr?.warning(`Sidecar (${sidecarUrl}) bağlantısı kurulamadı.`, 'Lore Stüdyo');
          }
          return '';
        },
        helpString: 'Aktif SillyTavern Lorebook durumunu ve Lore Stüdyo bağlantısını gösterir.'
      }));

      Parser.addCommandObject(Cmd.fromProps({
        name: 'sidecar',
        callback: async (_args, value) => {
          const val = String(value || '').trim().replace(/\/+$/, '');
          if (!val || val === 'status') {
            window.toastr?.info(
              `<b>Aktif Sidecar URL:</b> <code>${escapeHtml(getSidecarUrl())}</code><br>Sıfırlamak için: <code>/sidecar reset</code><br>Özel adres: <code>/sidecar http://100.x.y.z:3847</code>`,
              'Sidecar Bağlantısı',
              { timeOut: 12000 }
            );
            return '';
          }
          if (val === 'reset' || val === 'auto') {
            window.localStorage?.removeItem(SIDECAR_URL_STORAGE_KEY);
            sidecarConnectWarned = false;
            window.toastr?.success(`Sidecar otomatik adrese sıfırlandı: ${getSidecarUrl()}`, 'Sidecar');
          } else if (/^https?:\/\/[^/\s]+/i.test(val)) {
            window.localStorage?.setItem(SIDECAR_URL_STORAGE_KEY, val);
            sidecarConnectWarned = false;
            window.toastr?.success(`Sidecar adresi ayarlandı: ${val}`, 'Sidecar');
          } else {
            window.toastr?.warning('Geçerli bir adres girin. Örnek: /sidecar http://100.85.12.34:3847', 'Sidecar');
            return '';
          }
          void pollSidecarStatusOnce();
          void reconcilePendingJobs();
          return '';
        },
        helpString: 'Sidecar adresini ayarlar veya gösterir (/sidecar http://100.x.y.z:3847 | reset).'
      }));

      const handleImgToggleCmd = async (_args, value) => {
        const arg = String(value || '').trim().toLowerCase();
        if (['ciz', 'çiz', 'draw', 'force'].includes(arg)) {
          const c = getContextSafe();
          const ch = c?.chat || [];
          for (let i = ch.length - 1; i >= 0; i--) {
            if (ch[i] && !ch[i].is_user && !ch[i].is_system && String(ch[i].mes || '').trim()) {
              await processAssistantMessageAt(i, { forceDraw: true });
              return '';
            }
          }
          window.toastr?.info('Çizilecek asistan mesajı bulunamadı.', 'Webtoon RPG Orkestratör');
          return '';
        }
        if (arg === 'durum' || arg === 'status') {
          window.toastr?.info(
            `Otomatik Görsel Üretimi: <b>${imageGenerationEnabled ? 'AÇIK (Akıllı Sahne Kapısı + LLM)' : 'KAPALI (Sadece LLM)'}</b><br>Komutlar: <code>/gorsel ac</code> · <code>/gorsel kapat</code> · <code>/gorsel ciz</code> (son mesajı zorla çiz)`,
            'Webtoon RPG Orkestratör'
          );
          return '';
        }
        let target = !imageGenerationEnabled;
        if (['ac', 'aç', 'on', 'true', '1', 'enable'].includes(arg)) target = true;
        else if (['kapat', 'off', 'false', '0', 'disable'].includes(arg)) target = false;
        await setImageGenerationEnabled(target, { syncSidecar: true, showToast: true });
        return '';
      };

      Parser.addCommandObject(Cmd.fromProps({
        name: 'gorsel',
        aliases: ['images'],
        callback: handleImgToggleCmd,
        helpString: 'Otomatik görsel üretimini yönetir (/gorsel ac | kapat | durum | ciz).'
      }));
    } catch (err) {
      console.warn(`[${EXT_ID}] Slash komut kaydı uyarısı:`, err);
    }
  }
}

function showLoreReloadBanner(bookName, customTitle = '', customMessage = '') {
  try {
    const id = 'webtoon-rpg-lore-reload-banner';
    let el = document.getElementById(id);
    if (!el) {
      el = document.createElement('div');
      el.id = id;
      el.style.cssText = 'position:fixed;top:calc(env(safe-area-inset-top, 0px) + 52px);right:14px;z-index:2147482500;max-width:min(92vw,360px);background:#0f172a;color:#f8fafc;border:1px solid #38bdf8;border-radius:10px;padding:12px 14px;box-shadow:0 12px 32px rgba(0,0,0,0.55);font-family:system-ui,sans-serif;font-size:13px;';
      document.body.appendChild(el);
    }
    const headerTitle = customTitle || 'Yeni Lorebook Aktif Edildi';
    const bodyHtml = customMessage
      ? customMessage
      : `<b>${escapeHtml(bookName || 'World Info')}</b> SillyTavern ayarlarına işlendi. Değişikliğin sohbete anında yansıması için sayfayı yenileyin.`;
    el.innerHTML =
      `<div style="font-weight:700;margin-bottom:4px;color:#38bdf8;">${escapeHtml(headerTitle)}</div>` +
      `<div style="color:#cbd5e1;margin-bottom:10px;line-height:1.4;">${bodyHtml}</div>` +
      `<div style="display:flex;gap:8px;justify-content:flex-end;">` +
        `<button type="button" id="${id}-dismiss" style="background:#1e293b;color:#cbd5e1;border:1px solid #334155;border-radius:6px;padding:6px 10px;cursor:pointer;font-size:12px;">Kapat</button>` +
        `<button type="button" id="${id}-reload" style="background:#0284c7;color:#fff;border:1px solid #38bdf8;border-radius:6px;padding:6px 10px;cursor:pointer;font-weight:600;font-size:12px;">Yenile ve Yükle</button>` +
      `</div>`;
    document.getElementById(`${id}-dismiss`)?.addEventListener('click', () => el.remove());
    document.getElementById(`${id}-reload`)?.addEventListener('click', () => window.location.reload());
  } catch {}
}

async function checkSidecarLoreActivation(initial = false) {
  const now = Date.now();
  if (!initial && now - lastLoreCheckAt < 5000) return;
  lastLoreCheckAt = now;
  try {
    const res = await fetchWithTimeout(`${getSidecarUrl()}/v1/lore/active-meta`, {}, 3500);
    if (!res.ok) return;
    const meta = await res.json();
    const rev = Number(meta?.activationRev || 0);
    const applyActivePlayerToStContext = (playerMeta) => {
      if (!playerMeta || !playerMeta.avatarFilename) return false;
      try {
        const ctx = getContextSafe();
        if (!ctx) return false;
        const avatar = String(playerMeta.avatarFilename);
        const fallbackStem = avatar.replace(/\.png$/i, '').replace(/[_-]+/g, ' ').trim();
        const playerName = !isPlaceholderPersonaName(playerMeta.name)
          ? String(playerMeta.name).trim()
          : (!isPlaceholderPersonaName(fallbackStem) ? fallbackStem : '');
        if (!playerName) return false;
        const personaDesc = String(playerMeta.personaDescription || '').trim();
        const linkedWorld = String(playerMeta.linkedWorld || '').trim();

        ctx.user_avatar = avatar;
        ctx.name1 = playerName;
        if (ctx.powerUserSettings && typeof ctx.powerUserSettings === 'object') {
          ctx.powerUserSettings.default_persona = avatar;
          ctx.powerUserSettings.personas = ctx.powerUserSettings.personas || {};
          ctx.powerUserSettings.personas[avatar] = playerName;
          ctx.powerUserSettings.persona_descriptions = ctx.powerUserSettings.persona_descriptions || {};
          ctx.powerUserSettings.persona_descriptions[avatar] = {
            ...(ctx.powerUserSettings.persona_descriptions[avatar] || {}),
            description: personaDesc || ctx.powerUserSettings.persona_descriptions[avatar]?.description || '',
            position: 0,
            depth: 2,
            role: 0,
            lorebook: linkedWorld || ctx.powerUserSettings.persona_descriptions[avatar]?.lorebook || '',
          };
          if (personaDesc) ctx.powerUserSettings.persona_description = personaDesc;
          if (linkedWorld) ctx.powerUserSettings.persona_description_lorebook = linkedWorld;
        }
        if (ctx.extensionSettings && playerMeta.forgeMeta) {
          ctx.extensionSettings[EXT_ID] = ctx.extensionSettings[EXT_ID] || {};
          ctx.extensionSettings[EXT_ID].playerPersonas = ctx.extensionSettings[EXT_ID].playerPersonas || {};
          ctx.extensionSettings[EXT_ID].playerPersonas[avatar] = playerMeta.forgeMeta;
        }
        const nameInput = document.getElementById('your_name');
        if (nameInput && isPlaceholderPersonaName(nameInput.value)) {
          nameInput.value = playerName;
        }
        if (typeof ctx.saveSettingsDebounced === 'function') {
          ctx.saveSettingsDebounced();
        }
        lastSyncedContextKey = '';
        return true;
      } catch {
        return false;
      }
    };

    if (lastKnownLoreActivationRev === null) {
      lastKnownLoreActivationRev = rev;
      // Silent self-heal on boot if SillyTavern fell back to "[Unnamed Persona]"
      try {
        const ctx = getContextSafe();
        const bootPlayer = meta?.activePlayer || meta?.lastActivatedPlayer || null;
        if (ctx && bootPlayer && (isPlaceholderPersonaName(ctx.name1) || (bootPlayer.avatarFilename && !ctx.user_avatar))) {
          if (applyActivePlayerToStContext(bootPlayer)) {
            void syncContextInjection({ force: true });
          }
        }
      } catch {}
      return;
    }
    if (rev > lastKnownLoreActivationRev) {
      lastKnownLoreActivationRev = rev;
      const activatedPlayer = meta?.lastActivatedPlayer && Number(meta.lastActivatedPlayer.rev) === rev ? meta.lastActivatedPlayer : null;
      const createdCard = meta?.lastCreatedCard && Number(meta.lastCreatedCard.rev) === rev ? meta.lastCreatedCard : null;

      if (activatedPlayer && activatedPlayer.avatarFilename) {
        applyActivePlayerToStContext(activatedPlayer);

        showLoreReloadBanner(
          activatedPlayer.name,
          'Aktif Oyuncu ({{user}}) Güncellendi',
          `<b>${escapeHtml(activatedPlayer.name || 'Oyuncu')}</b> SillyTavern'da ana karakter (<code>{{user}}</code> Persona) olarak seçildi` +
            (activatedPlayer.linkedWorld ? ` · Bağlı Lorebook: <code>${escapeHtml(activatedPlayer.linkedWorld)}</code>.` : '.') +
            ' Arayüz avatarının tam güncellenmesi için gerekirse sayfayı yenileyin.'
        );
        if (typeof window.toastr?.success === 'function') {
          window.toastr.success(
            `Aktif Oyuncu ({{user}}): <b>${escapeHtml(activatedPlayer.name || '')}</b>` +
              (activatedPlayer.linkedWorld ? ` (Lore: <code>${escapeHtml(activatedPlayer.linkedWorld)}</code>)` : ''),
            'Lore Stüdyo · Oyuncu Kartı',
            { timeOut: 10000 }
          );
        }
      } else if (createdCard) {
        try {
          const ctx = getContextSafe();
          if (typeof ctx?.getCharacters === 'function') {
            await ctx.getCharacters();
          }
        } catch {}
        showLoreReloadBanner(`Karakter Kartı: ${createdCard.name} (Lore: ${createdCard.linkedWorld || '-'})`);
        if (typeof window.toastr?.success === 'function') {
          window.toastr.success(
            `Yeni Karakter Kartı eklendi: <b>${escapeHtml(createdCard.name)}</b> (Bağlı Lorebook: <code>${escapeHtml(createdCard.linkedWorld || '')}</code>). Karakter listesinden seçip yeni sohbet başlatabilirsiniz.`,
            'Lore Stüdyo · Karakter Kartı',
            { timeOut: 12000 }
          );
        }
      } else {
        const label = meta?.lastActivatedBookName || (Array.isArray(meta?.activeGlobalWorlds) ? meta.activeGlobalWorlds.join(', ') : '');
        showLoreReloadBanner(label);
      }
    }
  } catch {}
}

function onAppResume() {
  void pollSidecarStatusOnce();
  scheduleNextGlobalPoll(300);
  void reconcilePendingJobs();
  void checkSidecarLoreActivation(false);
  checkStalledGeneration();
  if (stGenerationActive || currentSidecarBadge || activeJobWatchers.size > 0) {
    requestScreenWakeLock();
  }
}

function initExtension() {
  if (typeof eventSource === 'undefined' || !event_types) return;

  imageGenerationEnabled = loadLocalImageGenSetting();
  readUrlParamSidecar();
  mountExtensionSettingsPanel();
  registerSlashCommands();
  startGlobalStatusMonitor();

  if (event_types.APP_READY) {
    eventSource.on(event_types.APP_READY, () => {
      mountExtensionSettingsPanel();
      syncDeathLockFromChat();
    });
  }

  if (event_types.GENERATE_BEFORE_COMBINE_PROMPTS) {
    eventSource.on(event_types.GENERATE_BEFORE_COMBINE_PROMPTS, async (type) => {
      const ctx = getContextSafe();
      armUserPromptTurn(getChatId(ctx));
      const chatLen = Array.isArray(ctx?.chat) ? ctx.chat.length : 0;
      const isRegenOrSwipe = (type === 'regenerate' || type === 'swipe') && chatLen > 0 && ctx?.chat?.[chatLen - 1] && !ctx.chat[chatLen - 1].is_user;
      await syncContextInjection({
        ...(isRegenOrSwipe ? { beforeIndex: chatLen - 1 } : {}),
        evaluateReferee: !refereeEvalInFlight,
        keepReferee: true,
      });
    });
  }

  eventSource.on(event_types.GENERATION_STARTED, async (type) => {
    const ctx = getContextSafe();
    const chatLen = Array.isArray(ctx?.chat) ? ctx.chat.length : 0;
    const isRegenOrSwipe = (type === 'regenerate' || type === 'swipe') && chatLen > 0 && ctx?.chat?.[chatLen - 1] && !ctx.chat[chatLen - 1].is_user;
    if (isRegenOrSwipe && typeof syncHistoryToSidecar === 'function') {
      await syncHistoryToSidecar(chatLen - 1);
    }
    const isDeadNow = syncDeathLockFromChat(ctx, isRegenOrSwipe ? getPreviousSnapshot(ctx?.chat, chatLen - 1, { allowMetadataFallback: false }) : null);
    const isHardPipeLocked = inFlightMessages.size > 0 || activeJobWatchers.size > 0 || sidecarPipelineLocked;
    if (isDeadNow || isHardPipeLocked) {
      disarmUserPromptTurn();
      try {
        if (typeof ctx?.stopGeneration === 'function') ctx.stopGeneration();
        else document.getElementById('mes_stop')?.click();
      } catch {}
      if (isHardPipeLocked && !isDeadNow && typeof window.toastr?.info === 'function') {
        window.toastr.info(getPipelineLockPlaceholder(), 'Webtoon RPG Sıkı Sıralama Kilidi', { timeOut: 3500 });
      }
      return;
    }
    armUserPromptTurn(getChatId(ctx));
    stGenerationActive = true;
    stGenerationStartedAt = Date.now();
    stStreamLastTokenAt = Date.now();
    requestScreenWakeLock();
    showStatusBadge('LM Studio hikaye yanıtı üretiyor...', { source: 'llm' });
    scheduleNextGlobalPoll(600);
    if (!refereeEvalInFlight) {
      await syncContextInjection({
        ...(isRegenOrSwipe ? { beforeIndex: chatLen - 1 } : {}),
        keepReferee: true,
      });
    }
  });

  if (event_types.STREAM_TOKEN_RECEIVED) {
    eventSource.on(event_types.STREAM_TOKEN_RECEIVED, () => {
      // Always keep stGenerationActive true while tokens are actively streaming so reconcilePendingJobs NEVER fires Pass 2 mid-stream!
      stGenerationActive = true;
      stStreamLastTokenAt = Date.now();
      if (currentLocalBadge?.source === 'llm' && currentLocalBadge?.tone === 'warn') {
        showStatusBadge('LM Studio yanıt yazıyor...', { source: 'llm' });
      }
    });
  }

  const endLlmStatus = (wasStopped = false) => {
    stGenerationActive = false;
    if (wasStopped) {
      stGenerationStoppedAt = Date.now();
      disarmUserPromptTurn();
      clearDepth0RefereePrompt();
    }
    if (currentLocalBadge?.source === 'llm') hideStatusBadge('llm');
    releaseScreenWakeLockIfIdle();
  };
  if (event_types.GENERATION_ENDED) eventSource.on(event_types.GENERATION_ENDED, () => endLlmStatus(false));
  if (event_types.GENERATION_STOPPED) eventSource.on(event_types.GENERATION_STOPPED, () => endLlmStatus(true));

  if (event_types.MESSAGE_SENT) {
    eventSource.on(event_types.MESSAGE_SENT, async () => {
      if (isPipelineInputLocked()) return;
      armUserPromptTurn(getChatId(getContextSafe()));
      lastRefereeUserHash = '';
      await syncContextInjection({ force: true, evaluateReferee: true, keepReferee: true });
    });
  }

  if (event_types.CHAT_CHANGED) {
    eventSource.on(event_types.CHAT_CHANGED, async () => {
      const targetChatId = getChatId(getContextSafe());
      // Disarm immediately on chat entry/switch so opening a chat NEVER triggers Pass 2 automatically
      disarmUserPromptTurn();
      lastSyncedContextKey = '';
      lastRefereeDecision = null;
      lastRefereeUserHash = '';
      clearDepth0RefereePrompt();
      await syncHistoryToSidecar();
      if (getChatId(getContextSafe()) !== targetChatId) return;
      await syncContextInjection({ force: true });
      void reconcilePendingJobs();
      void checkSidecarLoreActivation(false);
    });
  }

  if (typeof window !== 'undefined') {
    window.addEventListener('focus', onAppResume);
    window.addEventListener('pageshow', onAppResume);
    window.addEventListener('online', onAppResume);
    document.addEventListener('visibilitychange', () => {
      if (document.visibilityState === 'visible') {
        onAppResume();
      } else if (statusMonitorTimer) {
        clearTimeout(statusMonitorTimer);
        statusMonitorTimer = null;
      }
    });
  }

  eventSource.on(event_types.MESSAGE_RECEIVED, (messageId) => {
    endLlmStatus();
    const currentChatId = getChatId(getContextSafe());
    if (!isUserPromptTurnArmedForChat(currentChatId)) {
      return;
    }
    processAssistantMessageAt(messageId);
  });

  eventSource.on(event_types.MESSAGE_SWIPED, async (messageId) => {
    if (isPipelineInputLocked()) return;
    if (messageId === null || messageId === undefined || messageId === '') return;
    const idx = typeof messageId === 'number' ? messageId : Number(messageId);
    const hasIdx = Number.isFinite(idx) && idx >= 0;
    if (!hasIdx) return;
    const ctx = getContextSafe();
    const msg = Array.isArray(ctx?.chat) ? ctx.chat[idx] : null;
    if (!msg || msg.is_user) return;
    const swipeId = typeof msg.swipe_id === 'number' ? msg.swipe_id : null;
    const cachedSwipeExtra = swipeId !== null && Array.isArray(msg.swipe_info) ? msg.swipe_info[swipeId]?.extra : null;
    if (cachedSwipeExtra && cachedSwipeExtra[SNAP_KEY]) {
      msg.extra = msg.extra || {};
      msg.extra[SNAP_KEY] = JSON.parse(JSON.stringify(cachedSwipeExtra[SNAP_KEY]));
      if (cachedSwipeExtra.media) msg.extra.media = JSON.parse(JSON.stringify(cachedSwipeExtra.media));
      lastSyncedContextKey = '';
      await syncHistoryToSidecar(idx + 1);
      await syncContextInjection({ beforeIndex: idx + 1, force: true });
      return;
    }
    if (stGenerationActive || isSillyTavernGenerating()) return;
    armUserPromptTurn(getChatId(ctx));
    lastSyncedContextKey = '';
    lastRefereeDecision = null;
    lastRefereeUserHash = '';
    clearDepth0RefereePrompt();
    await syncHistoryToSidecar(idx);
    await syncContextInjection({ beforeIndex: idx, force: true });
    if (typeof msg.mes === 'string' && msg.mes.trim()) {
      await processAssistantMessageAt(idx);
    }
  });

  if (event_types.MESSAGE_EDITED) {
    eventSource.on(event_types.MESSAGE_EDITED, async () => {
      lastSyncedContextKey = '';
      await syncHistoryToSidecar();
      await syncContextInjection({ force: true });
    });
  }

  if (event_types.MESSAGE_DELETED) {
    eventSource.on(event_types.MESSAGE_DELETED, async () => {
      disarmUserPromptTurn();
      lastSyncedContextKey = '';
      lastRefereeDecision = null;
      lastRefereeUserHash = '';
      clearDepth0RefereePrompt();
      await syncHistoryToSidecar();
      await syncContextInjection({ force: true });
    });
  }

  const sidecarUrl = getSidecarUrl();
  fetchWithTimeout(`${sidecarUrl}/health`, {}, 4500)
    .then((r) => (r.ok ? r.json() : null))
    .then((info) => {
      if (info?.ok) {
        sidecarReachable = true;
        if (info.version) sidecarVersion = String(info.version);
        if (typeof info.imageGenerationEnabled === 'boolean') {
          void setImageGenerationEnabled(info.imageGenerationEnabled, { syncSidecar: false, showToast: false });
        }
        if (Number(info.activeJobCount || 0) > 0) {
          sidecarPipelineLocked = true;
          recomputeInputLockState('Arka planda aktif sahne işlemi sürüyor...');
        }
        console.info(`[${EXT_ID}] Sidecar v${sidecarVersion} bağlantısı hazır (${sidecarUrl}, Engine=${info.engine || 'krea2'}, ImgGen=${imageGenerationEnabled ? 'ON' : 'OFF'}, ActiveJobs=${info.activeJobCount || 0}, PendingAck=${info.pendingAckCount || 0}).`);
        void syncContextInjection({ force: true });
        void checkSidecarLoreActivation(true);
        void reconcilePendingJobs();
      } else {
        console.warn(`[${EXT_ID}] Sidecar (${sidecarUrl}) yanıt vermedi.`);
        if (imageGenerationEnabled) showConnectionHintIfRemote('HTTP yanıt vermedi');
      }
    })
    .catch((err) => {
      console.warn(`[${EXT_ID}] Sidecar (${sidecarUrl}) kapalı veya erişilemiyor.`);
      if (imageGenerationEnabled) showConnectionHintIfRemote(err?.name === 'AbortError' ? 'zaman aşımı' : 'bağlantı reddedildi');
    });
}

initExtension();
