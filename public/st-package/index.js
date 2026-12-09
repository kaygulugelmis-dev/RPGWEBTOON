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

function resolveSidecarUrl() {
  try {
    const custom = typeof window !== 'undefined' && window.localStorage
      ? String(window.localStorage.getItem('webtoon_rpg_sidecar_url') || '').trim().replace(/\/+$/, '')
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

const SIDECAR_URL = resolveSidecarUrl();

const inFlightMessages = new Set();
let sidecarVersion = '7.1.0';
let contextSyncSeq = 0;
let lastSyncedContextKey = '';
let lastSyncedContextAt = 0;
let lastKnownLoreActivationRev = null;
let lastLoreCheckAt = 0;

function getContextSafe() {
  if (typeof SillyTavern !== 'undefined' && typeof SillyTavern.getContext === 'function') {
    return SillyTavern.getContext();
  }
  return null;
}

function getChatId(ctx) {
  return String(ctx?.chatId || ctx?.getCurrentChatId?.() || ctx?.name2 || 'default_chat');
}

function getCharacterCardContext(ctx) {
  try {
    const chid = ctx?.characterId;
    const ch = Array.isArray(ctx?.characters) && chid !== undefined ? ctx.characters[chid] : null;
    if (!ch && !ctx?.name2) return null;
    return {
      name: ch?.name || ctx?.name2 || '',
      description: ch?.description || ch?.data?.description || '',
      personality: ch?.personality || ch?.data?.personality || '',
      scenario: ch?.scenario || ch?.data?.scenario || '',
    };
  } catch {
    return null;
  }
}

function getUserPersonaContext(ctx) {
  try {
    const pus = ctx?.powerUserSettings || {};
    const defaultPersonaKey = pus.default_persona || ctx?.user_avatar || '';
    const personaEntry =
      (pus.persona_descriptions && defaultPersonaKey && pus.persona_descriptions[defaultPersonaKey]) ||
      (pus.personas && defaultPersonaKey && pus.personas[defaultPersonaKey]) ||
      null;
    const rawDesc =
      pus.persona_description ||
      (typeof personaEntry === 'string' ? personaEntry : personaEntry?.description) ||
      ctx?.chatMetadata?.persona_description ||
      ctx?.persona ||
      '';
    return {
      name: ctx?.name1 || pus?.persona_name || 'Player',
      description: typeof rawDesc === 'string' ? rawDesc.trim() : '',
    };
  } catch {
    return { name: ctx?.name1 || 'Player', description: '' };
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

function showStatusBadge(text) {
  const id = 'rp-injector-status-badge';
  let el = document.getElementById(id);
  if (!el) {
    el = document.createElement('div');
    el.id = id;
    el.style.cssText =
      'position:fixed;bottom:76px;right:24px;background:rgba(11,14,20,0.96);color:#f1f5f9;border:1px solid rgba(14,165,233,0.45);padding:9px 14px;border-radius:8px;z-index:9999;font-size:13px;font-family:sans-serif;box-shadow:0 8px 24px rgba(0,0,0,0.5);';
    document.body.appendChild(el);
  }
  el.textContent = text;
}

function hideStatusBadge() {
  const el = document.getElementById('rp-injector-status-badge');
  if (el) el.remove();
}

function startStatusPolling() {
  let stopped = false;
  const tick = async () => {
    if (stopped) return;
    try {
      const res = await fetch(`${SIDECAR_URL}/v1/status`);
      if (res.ok) {
        const st = await res.json();
        if (!stopped && st?.phase && st.phase !== 'idle' && st.stepLabel) {
          const prog = st.totalSteps > 0 ? ` (${st.currentStep}/${st.totalSteps})` : '';
          showStatusBadge(`${st.stepLabel}${prog}`);
        }
      }
    } catch {}
    if (!stopped) setTimeout(tick, 800);
  };
  setTimeout(tick, 500);
  return () => { stopped = true; };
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
  if (existing) {
    if (forceOpen === true) {
      existing.style.display = 'flex';
      const frame = existing.querySelector('iframe');
      if (frame) frame.src = `${SIDECAR_URL}/vault?t=${Date.now()}`;
      return;
    }
    existing.remove();
    return;
  }

  const drawer = document.createElement('div');
  drawer.id = 'rp-vault-drawer';
  drawer.style.cssText =
    'position:fixed;top:0;right:0;width:min(94vw,640px);height:100vh;background:#0b0e14;border-left:1px solid #1e293b;z-index:10000;display:flex;flex-direction:column;box-shadow:-12px 0 32px rgba(0,0,0,0.6);';
  drawer.innerHTML =
    '<div style="display:flex;align-items:center;justify-content:space-between;padding:10px 14px;border-bottom:1px solid #1e293b;background:#111620;color:#f1f5f9;font-family:sans-serif;font-size:13px;">' +
      '<strong>Canlı Vücut &amp; Gardırop Kasası (Sidecar :3847)</strong>' +
      '<div style="display:flex;gap:8px;align-items:center;">' +
        `<a href="${SIDECAR_URL}/vault" target="_blank" rel="noopener noreferrer" style="color:#38bdf8;font-size:12px;text-decoration:none;">Yeni Sekmede Aç</a>` +
        '<button type="button" id="rp-vault-close" style="background:#1e293b;color:#f1f5f9;border:none;border-radius:6px;padding:4px 10px;cursor:pointer;">Kapat</button>' +
      '</div>' +
    '</div>' +
    `<iframe src="${SIDECAR_URL}/vault" style="border:none;width:100%;flex:1;background:#0b0e14;"></iframe>`;

  document.body.appendChild(drawer);
  document.getElementById('rp-vault-close')?.addEventListener('click', () => drawer.remove());
}

async function uploadImageToSillyTavern(ctx, rawBase64, beatIndex) {
  const headers = typeof ctx?.getRequestHeaders === 'function'
    ? ctx.getRequestHeaders()
    : { 'Content-Type': 'application/json' };
  const charFolder = String(ctx?.name2 || 'Assistant').replace(/[^a-zA-Z0-9_-]/g, '_');
  const filename = `webtoon_${Date.now()}_p${beatIndex + 1}`;

  const res = await fetch('/api/images/upload', {
    method: 'POST',
    headers,
    body: JSON.stringify({
      image: rawBase64,
      format: 'png',
      ch_name: charFolder,
      filename
    })
  });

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

  if (latestCtx.chatMetadata && typeof latestCtx.chatMetadata === 'object') {
    latestCtx.chatMetadata[EXT_ID] = snapshot;
  }

  if (Array.isArray(generatedImages) && generatedImages.length > 0) {
    const mediaAttachments = [];
    for (let i = 0; i < generatedImages.length; i++) {
      const item = generatedImages[i];
      const savedPath = await uploadImageToSillyTavern(latestCtx, item.base64, i);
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

    if (typeof latestCtx?.appendMediaToMessage === 'function' && typeof window.$ === 'function') {
      const $mesEl = window.$(`#chat .mes[mesid="${messageId}"]`);
      if ($mesEl.length) {
        latestCtx.appendMediaToMessage(msg, $mesEl);
      }
    } else if (typeof latestCtx?.updateMessageBlock === 'function') {
      latestCtx.updateMessageBlock(messageId, msg);
    }
  }

  if (typeof latestCtx?.saveChat === 'function') {
    await latestCtx.saveChat();
  } else if (typeof latestCtx?.saveMetadata === 'function') {
    await latestCtx.saveMetadata();
  }

  // Pre-warm next turn's prompt injection right after snapshot persistence
  await syncContextInjection({ force: true });
}

async function syncHistoryToSidecar(beforeIndex = null) {
  const ctx = getContextSafe();
  if (!ctx || !Array.isArray(ctx.chat)) return;
  const hasExplicitBound = typeof beforeIndex === 'number' && Number.isFinite(beforeIndex);
  const endIdx = hasExplicitBound ? beforeIndex : ctx.chat.length;
  const latestSnap = getPreviousSnapshot(ctx.chat, endIdx, {
    allowMetadataFallback: !hasExplicitBound,
  });
  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 3000);
    await fetch(`${SIDECAR_URL}/v1/turn/sync-history`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      signal: controller.signal,
      body: JSON.stringify({
        chatId: getChatId(ctx),
        snapshot: latestSnap
      })
    }).finally(() => clearTimeout(timer));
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
    allowMetadataFallback: !hasExplicitBound,
  });
  const userName = ctx.name1 || 'Player';
  const userPersona = getUserPersonaContext(ctx);

  // Deduplicate rapid back-to-back syncs (e.g., GENERATION_STARTED + GENERATE_BEFORE_COMBINE_PROMPTS)
  const syncKey = `${chatId}|${endIdx}|${prevSnap?.turn_count || 0}|${prevSnap?.loc || ''}|${userName}|${userPersona?.description?.length || 0}`;
  const now = Date.now();
  if (!opts.force && syncKey === lastSyncedContextKey && now - lastSyncedContextAt < 800) {
    return;
  }

  const seq = ++contextSyncSeq;
  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 2500);
    const res = await fetch(`${SIDECAR_URL}/v1/context-block`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      signal: controller.signal,
      body: JSON.stringify({
        chatId,
        prevSnapshot: prevSnap,
        userName,
        userPersona
      })
    }).finally(() => clearTimeout(timer));
    if (!res.ok || seq !== contextSyncSeq) return;
    const data = await res.json();
    if (seq !== contextSyncSeq) return;
    setExtensionPrompt(
      PROMPT_TAG,
      data.injection || '',
      extension_prompt_types.IN_CHAT,
      1,
      false,
      extension_prompt_roles.SYSTEM
    );
    lastSyncedContextKey = syncKey;
    lastSyncedContextAt = Date.now();
  } catch {
    // Sidecar offline or timed out — do not block SillyTavern generation
  }
}

async function processAssistantMessageAt(messageId) {
  const ctx = getContextSafe();
  const chat = ctx?.chat;
  if (!Array.isArray(chat) || messageId < 0 || messageId >= chat.length) return;

  const msg = chat[messageId];
  if (!msg || msg.is_user || msg.is_system || typeof msg.mes !== 'string' || !msg.mes.trim()) return;

  const chatId = getChatId(ctx);
  const lockKey = `${chatId}_${messageId}`;
  if (inFlightMessages.has(lockKey)) return;
  inFlightMessages.add(lockKey);

  const stopPolling = startStatusPolling();
  try {
    showStatusBadge(`Sidecar v${sidecarVersion}: Sahne & Gardırop durumu analiz ediliyor...`);
    const prevSnapshot = getPreviousSnapshot(chat, messageId, { allowMetadataFallback: false });
    const userMessage = getPrecedingUserMessage(chat, messageId);

    const res = await fetch(`${SIDECAR_URL}/v1/turn/process`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        chatId,
        prevSnapshot,
        userMessage,
        assistantMessage: msg.mes,
        userName: ctx.name1 || 'Player',
        characterCard: getCharacterCardContext(ctx),
        userPersona: getUserPersonaContext(ctx)
      })
    });

    if (!res.ok) {
      const err = await res.json().catch(() => ({}));
      throw new Error(err.error || `Sidecar hatası (${res.status})`);
    }

    const data = await res.json();
    await persistImagesAndSnapshot(ctx, messageId, data.snapshot, data.images || []);
  } catch (err) {
    console.error(`[${EXT_ID}] Tur işleme hatası:`, err);
    if (typeof window.toastr?.warning === 'function') {
      const isLanHost = !/^(127\.0\.0\.1|localhost)$/i.test(window.location?.hostname || '');
      const lanHint = isLanHost
        ? ` Telefondan bağlanıyorsanız PC'de Sidecar (${SIDECAR_URL}) açık ve Windows Güvenlik Duvarı 3847 portuna izinli olmalı.`
        : ' WebtoonRPG_Launcher çalışıyor mu?';
      window.toastr.warning(
        `Sidecar bağlantısı veya görsel üretimi başarısız: ${err?.message || err}.${lanHint}`,
        'Webtoon RPG Orkestratör'
      );
    }
  } finally {
    stopPolling();
    hideStatusBadge();
    inFlightMessages.delete(lockKey);
  }
}

async function runRedrawLastMessage() {
  const ctx = getContextSafe();
  const chat = ctx?.chat;
  if (!Array.isArray(chat)) return;

  for (let i = chat.length - 1; i >= 0; i--) {
    const m = chat[i];
    if (m && !m.is_user && !m.is_system) {
      const stopPolling = startStatusPolling();
      showStatusBadge('Son sahne aktif vücut + gardırop kartlarıyla yeniden çiziliyor...');
      try {
        const res = await fetch(`${SIDECAR_URL}/v1/turn/redraw`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            chatId: getChatId(ctx),
            snapshot: m.extra?.[SNAP_KEY] || getPreviousSnapshot(chat, i)
          })
        });
        if (!res.ok) throw new Error(`Yeniden çizim hatası (${res.status})`);
        const data = await res.json();
        await persistImagesAndSnapshot(ctx, i, data.snapshot, data.images || []);
      } catch (err) {
        if (typeof window.toastr?.error === 'function') {
          window.toastr.error(String(err?.message || err), 'Redraw');
        }
      } finally {
        stopPolling();
        hideStatusBadge();
      }
      return;
    }
  }
}

async function runStoryDirector(ideaText) {
  const ctx = getContextSafe();
  if (!ctx || !Array.isArray(ctx.chat)) return;

  const stopPolling = startStatusPolling();
  showStatusBadge('Evren, çıplak vücut sayfaları, gardırop kartları & açılış sahnesi hazırlanıyor...');
  try {
    const res = await fetch(`${SIDECAR_URL}/v1/director/start`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        chatId: getChatId(ctx),
        idea: String(ideaText || ''),
        userName: ctx.name1 || 'Player',
        characterCard: getCharacterCardContext(ctx),
        userPersona: getUserPersonaContext(ctx)
      })
    });
    if (!res.ok) {
      const err = await res.json().catch(() => ({}));
      throw new Error(err.error || `Director hatası (${res.status})`);
    }
    const data = await res.json();
    const newMsg = {
      name: ctx.name2 || 'Assistant',
      is_user: false,
      send_date: new Date().toISOString(),
      mes: data.openingText || 'Hikaye başlıyor...',
      extra: {
        [SNAP_KEY]: data.snapshot
      }
    };

    ctx.chat.push(newMsg);
    const msgIdx = ctx.chat.length - 1;
    if (typeof ctx.addOneMessage === 'function') {
      ctx.addOneMessage(newMsg);
    }

    await persistImagesAndSnapshot(ctx, msgIdx, data.snapshot, data.images || []);
    await syncContextInjection();
  } catch (err) {
    if (typeof window.toastr?.error === 'function') {
      window.toastr.error(String(err?.message || err), 'Story Director');
    }
  } finally {
    stopPolling();
    hideStatusBadge();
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

  if (tokens[0] === 'yenile' && tokens[1]) {
    const charName = tokens[1];
    const stopPolling = startStatusPolling();
    showStatusBadge(`${charName} çıplak vücut sayfası yenileniyor...`);
    try {
      const res = await fetch(`${SIDECAR_URL}/v1/character/regen-body`, {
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
      stopPolling();
      hideStatusBadge();
    }
    return;
  }

  const chars = Object.values(snap?.characters || {});
  if (!chars.length) {
    window.toastr?.info('Henüz kayıtlı karakter yok.', 'Vücut Kasası');
    return;
  }

  const html = chars.map((ch) => {
    const imgUrl = ch.body_sheet?.image_file ? `${SIDECAR_URL}/v1/assets/${encodeURIComponent(ch.body_sheet.image_file)}` : '';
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

  if (sub === 'ciplak' && tokens[1]) {
    try {
      const res = await fetch(`${SIDECAR_URL}/v1/character/select-outfit`, {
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
      const res = await fetch(`${SIDECAR_URL}/v1/character/select-outfit`, {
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
    const stopPolling = startStatusPolling();
    showStatusBadge(`${tokens[1]} aktif kıyafet kartı yenileniyor...`);
    try {
      const res = await fetch(`${SIDECAR_URL}/v1/character/regen-outfit`, {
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
      stopPolling();
      hideStatusBadge();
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
      const imgUrl = o.current_image_file ? `${SIDECAR_URL}/v1/assets/${encodeURIComponent(o.current_image_file)}` : '';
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
          try {
            const res = await fetch(`${SIDECAR_URL}/v1/lore/active-meta`);
            const meta = res.ok ? await res.json() : null;
            const activeList = Array.isArray(meta?.activeGlobalWorlds) && meta.activeGlobalWorlds.length
              ? meta.activeGlobalWorlds.map((w) => escapeHtml(w)).join(', ')
              : 'Aktif global lorebook yok';
            const studioUrl = `${SIDECAR_URL}/vault#lore`;
            window.toastr?.info(
              `<b>Aktif Global Lorebook:</b> ${activeList}<br><b>Lore Stüdyo:</b> <a href="${studioUrl}" target="_blank" rel="noopener noreferrer" style="color:#38bdf8;text-decoration:underline;">${studioUrl}</a>`,
              `Lore Stüdyo v${sidecarVersion}`,
              { timeOut: 14000, escapeHtml: false }
            );
          } catch {
            window.toastr?.warning(`Sidecar (${SIDECAR_URL}) bağlantısı kurulamadı.`, 'Lore Stüdyo');
          }
          return '';
        },
        helpString: 'Aktif SillyTavern Lorebook durumunu ve Lore Stüdyo bağlantısını gösterir.'
      }));
    } catch (err) {
      console.warn(`[${EXT_ID}] Slash komut kaydı uyarısı:`, err);
    }
  }
}

function showLoreReloadBanner(bookName) {
  try {
    const id = 'webtoon-rpg-lore-reload-banner';
    let el = document.getElementById(id);
    if (!el) {
      el = document.createElement('div');
      el.id = id;
      el.style.cssText = 'position:fixed;top:14px;right:14px;z-index:99999;max-width:360px;background:#0f172a;color:#f8fafc;border:1px solid #38bdf8;border-radius:10px;padding:12px 14px;box-shadow:0 12px 32px rgba(0,0,0,0.55);font-family:system-ui,sans-serif;font-size:13px;';
      document.body.appendChild(el);
    }
    el.innerHTML =
      `<div style="font-weight:700;margin-bottom:4px;color:#38bdf8;">Yeni Lorebook Aktif Edildi</div>` +
      `<div style="color:#cbd5e1;margin-bottom:10px;line-height:1.4;"><b>${escapeHtml(bookName || 'World Info')}</b> SillyTavern ayarlarına işlendi. Değişikliğin sohbete anında yansıması için sayfayı yenileyin.</div>` +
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
    const res = await fetch(`${SIDECAR_URL}/v1/lore/active-meta`);
    if (!res.ok) return;
    const meta = await res.json();
    const rev = Number(meta?.activationRev || 0);
    if (lastKnownLoreActivationRev === null) {
      lastKnownLoreActivationRev = rev;
      return;
    }
    if (rev > lastKnownLoreActivationRev) {
      lastKnownLoreActivationRev = rev;
      const label = meta?.lastActivatedBookName || (Array.isArray(meta?.activeGlobalWorlds) ? meta.activeGlobalWorlds.join(', ') : '');
      showLoreReloadBanner(label);
    }
  } catch {}
}

function initExtension() {
  if (typeof eventSource === 'undefined' || !event_types) return;

  registerSlashCommands();

  // Awaitable hooks before prompt assembly so Turn 1 and subsequent turns never race
  if (event_types.GENERATE_BEFORE_COMBINE_PROMPTS) {
    eventSource.on(event_types.GENERATE_BEFORE_COMBINE_PROMPTS, async () => {
      await syncContextInjection();
    });
  }

  eventSource.on(event_types.GENERATION_STARTED, async () => {
    await syncContextInjection();
  });

  if (event_types.MESSAGE_SENT) {
    eventSource.on(event_types.MESSAGE_SENT, async () => {
      await syncContextInjection({ force: true });
    });
  }

  if (event_types.CHAT_CHANGED) {
    eventSource.on(event_types.CHAT_CHANGED, async () => {
      lastSyncedContextKey = '';
      await syncHistoryToSidecar();
      await syncContextInjection({ force: true });
      checkSidecarLoreActivation(false);
    });
  }

  if (typeof window !== 'undefined') {
    window.addEventListener('focus', () => checkSidecarLoreActivation(false));
    document.addEventListener('visibilitychange', () => {
      if (document.visibilityState === 'visible') checkSidecarLoreActivation(false);
    });
  }

  eventSource.on(event_types.MESSAGE_RECEIVED, (messageId) => {
    processAssistantMessageAt(messageId);
  });

  eventSource.on(event_types.MESSAGE_SWIPED, async (messageId) => {
    const idx = typeof messageId === 'number' ? messageId : Number(messageId);
    const hasIdx = Number.isFinite(idx) && idx >= 0;
    lastSyncedContextKey = '';
    await syncHistoryToSidecar(hasIdx ? idx : null);
    await syncContextInjection(hasIdx ? { beforeIndex: idx, force: true } : { force: true });
    if (hasIdx) {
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
      lastSyncedContextKey = '';
      await syncHistoryToSidecar();
      await syncContextInjection({ force: true });
    });
  }

  fetch(`${SIDECAR_URL}/health`)
    .then((r) => (r.ok ? r.json() : null))
    .then((info) => {
      if (info?.ok) {
        if (info.version) sidecarVersion = String(info.version);
        console.info(`[${EXT_ID}] Sidecar v${sidecarVersion} bağlantısı hazır (Engine=${info.engine || 'krea2'}, Krea2Ready=${Boolean(info.comfyKrea2Ready)}, Krea2Ref=${Boolean(info.comfyKrea2RefInstalled)}, RefLoRA=${Boolean(info.comfyKrea2RefLoraMatched)}${info.clipIsFp8Warning ? ', UYARI: CLIP FP8!' : ''}).`);
        syncContextInjection({ force: true });
        checkSidecarLoreActivation(true);
      } else {
        console.warn(`[${EXT_ID}] Sidecar (${SIDECAR_URL}) yanıt vermedi. WebtoonRPG_Launcher.cmd çalışıyor mu?`);
      }
    })
    .catch(() => {
      console.warn(`[${EXT_ID}] Sidecar (${SIDECAR_URL}) kapalı görünüyor. WebtoonRPG_Launcher.cmd dosyasını başlatın.`);
    });
}

initExtension();
