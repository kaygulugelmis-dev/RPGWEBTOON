/**
 * Sidecar Canlı Vücut, Gardırop Kasası, Krea 2 Motor & Lore Stüdyo Paneli (http://127.0.0.1:3847/vault)
 * v8.0.1 — Sohbete Girişte Otomatik Pass 2 Önleme, Konsolide Tek-Pass2 Mimarisi, 0ms Kural Motoru Hakem & Tekli Model Çözücü (HTTP 400 Fix)
 */
export function renderSidecarHtml() {
  return `<!doctype html>
<html lang="tr">
<head>
<meta charset="utf-8" />
<meta name="viewport" content="width=device-width,initial-scale=1" />
<title>Webtoon RPG Studio — Krea 2 &amp; Lore Stüdyo Paneli</title>
<style>
  :root {
    --bg: #0b0e14; --panel: #111620; --panel2: #161c28; --border: #232c3d;
    --text: #e2e8f0; --muted: #94a3b8; --accent: #38bdf8; --ok: #34d399;
    --warn: #fbbf24; --danger: #f87171;
  }
  * { box-sizing: border-box; }
  body { margin: 0; font-family: system-ui, -apple-system, Segoe UI, Roboto, sans-serif; background: var(--bg); color: var(--text); font-size: 13px; }
  header { position: sticky; top: 0; z-index: 20; background: rgba(11,14,20,0.95); backdrop-filter: blur(8px); border-bottom: 1px solid var(--border); padding: 10px 14px; display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: 10px; }
  .brand { display: flex; align-items: center; gap: 10px; }
  .brand h1 { margin: 0; font-size: 15px; font-weight: 700; letter-spacing: -0.01em; }
  .tag { font-size: 11px; padding: 2px 7px; border-radius: 5px; border: 1px solid var(--border); background: var(--panel2); color: var(--muted); }
  .tag.ok { border-color: rgba(52,211,153,0.4); color: var(--ok); background: rgba(16,185,129,0.1); }
  .tag.warn { border-color: rgba(251,191,36,0.45); color: var(--warn); background: rgba(245,158,11,0.1); }
  .tag.err { border-color: rgba(248,113,113,0.45); color: var(--danger); background: rgba(239,68,68,0.12); }
  .tabs { display: flex; gap: 6px; padding: 10px 14px 0; border-bottom: 1px solid var(--border); background: var(--panel); }
  .tab { background: transparent; border: none; color: var(--muted); padding: 8px 12px; cursor: pointer; font-weight: 600; border-bottom: 2px solid transparent; font-size: 13px; }
  .tab.active { color: var(--accent); border-bottom-color: var(--accent); }
  main { padding: 14px; max-width: 1200px; margin: 0 auto; }
  .panel { background: var(--panel); border: 1px solid var(--border); border-radius: 10px; padding: 12px; margin-bottom: 12px; }
  .row { display: flex; flex-wrap: wrap; gap: 10px; align-items: center; }
  .grid { display: grid; gap: 10px; grid-template-columns: repeat(auto-fill, minmax(290px, 1fr)); }
  .grid2 { display: grid; gap: 10px; grid-template-columns: repeat(auto-fit, minmax(220px, 1fr)); }
  label { display: block; font-size: 11px; color: var(--muted); margin-bottom: 4px; font-weight: 600; }
  input[type="text"], input[type="number"], select, textarea {
    width: 100%; background: var(--bg); color: var(--text); border: 1px solid var(--border);
    border-radius: 6px; padding: 7px 9px; font-size: 12px; font-family: inherit;
  }
  textarea { min-height: 70px; resize: vertical; font-family: ui-monospace, SFMono-Regular, Menlo, monospace; }
  button { background: var(--panel2); color: var(--text); border: 1px solid var(--border); border-radius: 6px; padding: 6px 11px; cursor: pointer; font-size: 12px; font-weight: 600; }
  button:hover { border-color: var(--accent); }
  button.primary { background: #0284c7; border-color: #38bdf8; color: #fff; }
  button.primary:hover { background: #0369a1; }
  button.danger { background: rgba(239,68,68,0.14); border-color: rgba(248,113,113,0.45); color: #fca5a5; }
  button:disabled { opacity: 0.5; cursor: not-allowed; }
  .muted { color: var(--muted); font-size: 12px; }
  .mono { font-family: ui-monospace, SFMono-Regular, Menlo, monospace; }
  .alert { padding: 10px 12px; border-radius: 8px; border: 1px solid rgba(248,113,113,0.5); background: rgba(239,68,68,0.12); color: #fecaca; margin-bottom: 12px; font-size: 12px; line-height: 1.5; }
  .alert.info { border-color: rgba(56,189,248,0.4); background: rgba(14,165,233,0.08); color: #bae6fd; }
  .card { background: var(--panel2); border: 1px solid var(--border); border-radius: 9px; padding: 11px; display: flex; flex-direction: column; gap: 9px; }
  .thumb { width: 100%; max-height: 260px; object-fit: contain; background: #070a0f; border: 1px solid var(--border); border-radius: 6px; }
  .outfit-row { border: 1px solid var(--border); border-radius: 7px; padding: 8px; background: rgba(11,14,20,0.6); display: flex; gap: 8px; align-items: flex-start; }
  .outfit-row.active { border-color: var(--accent); background: rgba(14,165,233,0.08); }
  .outfit-thumb { width: 64px; height: 96px; object-fit: cover; border-radius: 5px; background: #070a0f; border: 1px solid var(--border); flex-shrink: 0; }
  .subtabs { display: flex; gap: 6px; margin-bottom: 12px; flex-wrap: wrap; }
  .subtab { padding: 6px 10px; border-radius: 6px; background: var(--panel2); border: 1px solid var(--border); color: var(--muted); cursor: pointer; font-size: 12px; }
  .subtab.active { color: #fff; border-color: var(--accent); background: rgba(14,165,233,0.2); }
  #toast { position: fixed; bottom: 16px; right: 16px; z-index: 99; background: #0f172a; border: 1px solid var(--accent); color: #f8fafc; padding: 9px 13px; border-radius: 8px; display: none; max-width: 380px; box-shadow: 0 10px 30px rgba(0,0,0,0.5); }
  .lore-split { display: grid; gap: 10px; grid-template-columns: 270px 1fr; align-items: start; }
  @media (max-width: 780px) {
    .lore-split { grid-template-columns: 1fr; }
    .tabs { overflow-x: auto; white-space: nowrap; }
  }
  details summary { cursor: pointer; color: var(--accent); font-weight: 600; font-size: 12px; }
  .xp-box { border: 1px solid var(--border); border-radius: 7px; padding: 8px 9px; background: rgba(11,14,20,0.68); display: flex; flex-direction: column; gap: 6px; }
  .xp-bar-track { width: 100%; height: 8px; border-radius: 99px; background: #0f172a; border: 1px solid #1e293b; overflow: hidden; }
  .xp-bar-fill { height: 100%; background: linear-gradient(90deg, #0284c7, #38bdf8, #34d399); transition: width 0.25s ease; }
  .skill-chip { font-size: 11px; padding: 2px 7px; border-radius: 5px; border: 1px solid #1e3a5f; background: rgba(14,165,233,0.09); color: #bae6fd; display: inline-flex; align-items: center; gap: 4px; }
  .skill-chip .lv { font-size: 10px; color: #34d399; font-weight: 700; }
  .xp-log-list { display: flex; flex-direction: column; gap: 3px; margin-top: 2px; }
  .xp-log-item { font-size: 11px; color: var(--muted); display: flex; justify-content: space-between; gap: 6px; }
</style>
</head>
<body>
<header>
  <div class="brand">
    <h1>Webtoon RPG Studio · Krea 2</h1>
    <span class="tag ok" id="hdrVersion">v8.0.1</span>
    <span class="tag" id="hdrJob">Hazır</span>
    <button type="button" id="btnQuickImgToggle" class="tag ok" style="cursor:pointer;" title="Görsel üretimini tek tıkla aç/kapat (kapatıldığında sadece LLM ile ilerlenir)">Görsel: Açık</button>
  </div>
  <div class="row">
    <select id="chatSelect" style="width:auto;min-width:170px;"></select>
    <button type="button" id="btnRefreshAll">Yenile</button>
  </div>
</header>

<div class="tabs">
  <button type="button" class="tab active" data-tab="vault">Karakter &amp; Gardırop Kasası</button>
  <button type="button" class="tab" data-tab="memory">Hafıza &amp; Olaylar</button>
  <button type="button" class="tab" data-tab="lore">Lore Stüdyo &amp; Kütüphane</button>
  <button type="button" class="tab" data-tab="settings">Krea 2 Motor &amp; LoRA</button>
</div>

<main>
  <section id="tab-vault"></section>
  <section id="tab-memory" style="display:none;"></section>
  <section id="tab-lore" style="display:none;"></section>
  <section id="tab-settings" style="display:none;"></section>
</main>

<div id="toast"></div>

<script>
const STYLE_PRESETS = [
  { id: 'krea2_webtoon', name: 'Krea 2 Sinematik Webtoon (Varsayılan)', prefix: 'high-craft Korean webtoon manhwa illustration, clean expressive linework, luminous cel-and-painterly shading, dramatic cinematic lighting, sharp focal depth, rich atmospheric background, crisp character faces and hands', negative: 'lowres, blurry, deformed anatomy, extra fingers, missing fingers, fused limbs, distorted face, text, watermark, signature, speech bubble, split panel, collage, border frame' },
  { id: 'krea2_painterly', name: 'Krea 2 Karanlık Fantezi Boyama', prefix: 'semi-realistic dark fantasy digital painting, rich impasto brushwork, dramatic chiaroscuro rim lighting, detailed textiles and armor, atmospheric depth, refined anatomy and expressive eyes', negative: 'lowres, flat cartoon, blurry, deformed anatomy, extra fingers, text, watermark, speech bubble, collage, border frame' },
  { id: 'krea2_photoreal', name: 'Krea 2 Sinematik Fotoreal Film Karesi', prefix: 'cinematic live-action film still, 35mm anamorphic lens, natural skin texture, volumetric moody lighting, authentic costume materials, shallow depth of field, high dynamic range', negative: 'cartoon, anime, 3d cgi render, plastic skin, blurry, deformed hands, extra fingers, text, watermark, collage' },
  { id: 'krea2_anime', name: 'Krea 2 Modern Anime Film Karesi', prefix: 'theatrical anime film still, Makoto Shinkai inspired atmospheric lighting, refined cel shading, crisp lineart, detailed hair strands, vibrant depth of field, expressive character acting', negative: 'lowres, sketch, rough lines, western cartoon, deformed anatomy, extra fingers, text, watermark, speech bubble, collage' },
];

const state = {
  tab: (typeof location !== 'undefined' && location.hash === '#lore') ? 'lore' : 'vault',
  settingsSubtab: 'engine',
  chats: {},
  chatId: '',
  config: null,
  diag: null,
  loras: [],
  busy: false,
  loreSubtab: 'forge',
  loreData: null,
  loreProjectId: '',
  lorePartIndex: 0,
  loreBookId: '',
  loreEntryUid: null,
  loreGuideId: '',
  loreSearch: '',
  loreTestText: '',
  loreSimResult: null,
  loreMode: 'step',
  loreLmModel: '',
  loreRunning: false,
  loreStopFlag: false,
  loreStatus: '',
  cardBookId: '',
  cardMode: 'focal',
  cardConcept: '',
  cardDraft: null,
  cardBusy: false,
  cardPortraitBusy: false,
  cardPortraitPreview: null,
  cardStatus: '',
  cardGenPortrait: true,
  cardAlsoGlobal: false,
  cardLastSaved: null,
  networkInfo: null,
};

function esc(s) {
  return String(s ?? '').replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;');
}

let toastTimer = null;
function toast(msg, ms = 3400) {
  const el = document.getElementById('toast');
  el.textContent = msg;
  el.style.display = 'block';
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => { el.style.display = 'none'; }, ms);
}

async function api(url, opts = {}) {
  const res = await fetch(url, {
    headers: { 'Content-Type': 'application/json', ...(opts.headers || {}) },
    ...opts,
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.error || 'İstek hatası (' + res.status + ')');
  return data;
}

let lorePollTimer = null;
function syncLoreBackgroundJob(onFinished) {
  if (lorePollTimer) return;
  let pollErrors = 0;
  const pollOnce = async () => {
    try {
      const res = await api('/v1/lore/jobs/status');
      pollErrors = 0;
      const job = res?.loreJob;
      if (job?.running) {
        state.loreRunning = true;
        state.loreStatus = job.message || 'Sidecar arka planda Lore işliyor...';
        if (typeof job.currentPartIndex === 'number' && job.kind === 'run_all') {
          state.lorePartIndex = job.currentPartIndex;
        }
        await loadLoreData({ skipBgSync: true });
        if (state.tab === 'lore') renderLore();
        lorePollTimer = setTimeout(pollOnce, 1800);
        return;
      }
      lorePollTimer = null;
      const wasRunning = state.loreRunning;
      state.loreRunning = false;
      if (wasRunning || job?.kind === 'compiled' || job?.kind === 'completed' || job?.kind === 'failed') {
        await loadLoreData({ skipBgSync: true });
        if (job?.kind === 'compiled' && job.lastBookId) {
          state.loreBookId = job.lastBookId;
          state.loreEntryUid = null;
          state.loreSubtab = 'inspector';
          state.loreStatus = '';
          toast('Lorebook derlendi (' + (job.entryCount || 0) + ' girdi). Denetleyicide açıldı.');
        } else if (job?.kind === 'completed') {
          state.loreStatus = '';
          toast('Tüm Lore bölümleri arka planda tamamlandı!');
        } else if (job?.kind === 'failed') {
          state.loreStatus = job.message || 'Hata oluştu.';
          toast(job.message || 'Lore işi hata verdi.', 5500);
        } else {
          state.loreStatus = '';
        }
        if (state.tab === 'lore') renderLore();
        if (typeof onFinished === 'function') onFinished(job);
      }
    } catch {
      pollErrors += 1;
      if (pollErrors >= 8) {
        state.loreRunning = false;
        state.loreStatus = 'Sidecar bağlantısı kesildi, arka plan takibi durduruldu.';
        lorePollTimer = null;
        if (state.tab === 'lore') renderLore();
        return;
      }
      lorePollTimer = setTimeout(pollOnce, 2500);
    }
  };
  lorePollTimer = setTimeout(pollOnce, 700);
}

async function loadLoreData(opts = {}) {
  try {
    const [res, jobRes] = await Promise.all([
      api('/v1/lore/state'),
      opts.skipBgSync ? Promise.resolve(null) : api('/v1/lore/jobs/status').catch(() => null),
    ]);
    state.loreData = res;
    if (!state.loreGuideId || !(res.guides || []).some((g) => g.id === state.loreGuideId)) {
      state.loreGuideId = (res.guides && res.guides[0]?.id) || 'default_omnibus_v1';
    }
    if (!state.loreProjectId || !(res.projects || []).some((p) => p.id === state.loreProjectId)) {
      state.loreProjectId = (res.projects && res.projects[0]?.id) || '';
      state.lorePartIndex = 0;
    }
    if (!state.loreBookId || !(res.library || []).some((b) => b.id === state.loreBookId)) {
      state.loreBookId = (res.library && res.library[0]?.id) || '';
    }
    if (!state.loreLmModel && res.lmModels?.length) {
      const firstLoaded = res.lmModels.find((m) => typeof m === 'object' && m?.state === 'loaded') || res.lmModels[0];
      state.loreLmModel = typeof firstLoaded === 'string' ? firstLoaded : (firstLoaded?.id || '');
    }
    if (jobRes?.loreJob?.running) {
      state.loreRunning = true;
      state.loreStatus = jobRes.loreJob.message || 'Sidecar arka planda Lore işliyor...';
      if (jobRes.loreJob.projectId) state.loreProjectId = jobRes.loreJob.projectId;
      syncLoreBackgroundJob();
    }
  } catch (e) {
    console.warn('Lore state yüklenemedi:', e);
  }
}

async function loadAll() {
  let healthOk = true;
  const [health, chatsRes, cfgRes, diagRes, loraRes] = await Promise.all([
    api('/health').catch(() => { healthOk = false; return null; }),
    api('/v1/chats').catch(() => ({ chats: {} })),
    api('/v1/config').catch(() => ({ config: {} })),
    api('/v1/diagnostics').catch(() => null),
    api('/v1/loras').catch(() => ({ loras: [] })),
    loadLoreData(),
  ]);
  if (!healthOk) {
    toast('Sidecar (/health) yanıt vermiyor — arka plan servisini kontrol edin.', 5500);
  } else if (health?.version) {
    document.getElementById('hdrVersion').textContent = 'v' + health.version + ' · Krea 2';
  }
  state.networkInfo = health?.networkInfo || diagRes?.networkInfo || null;
  state.chats = chatsRes.chats || {};
  const ids = Object.keys(state.chats);
  if (!state.chatId || !state.chats[state.chatId]) state.chatId = ids[0] || '';
  state.config = cfgRes.config || {};
  state.diag = diagRes;
  state.loras = loraRes.loras || diagRes?.availableLoras || [];
  updateQuickImgToggleUi();
  document.querySelectorAll('.tab').forEach((b) => b.classList.toggle('active', b.dataset.tab === state.tab));
  renderChatSelect();
  renderActiveTab();
}

function updateQuickImgToggleUi() {
  const btn = document.getElementById('btnQuickImgToggle');
  if (!btn) return;
  const enabled = state.config?.imageGenerationEnabled !== false;
  btn.textContent = enabled ? 'Görsel: Açık' : 'Görsel: Kapalı (Sadece LLM)';
  btn.className = 'tag ' + (enabled ? 'ok' : 'warn');
}

function renderChatSelect() {
  const sel = document.getElementById('chatSelect');
  const ids = Object.keys(state.chats);
  if (!ids.length) {
    sel.innerHTML = '<option value="">Henüz aktif sohbet yok</option>';
    return;
  }
  sel.innerHTML = ids.map((id) => '<option value="' + esc(id) + '"' + (id === state.chatId ? ' selected' : '') + '>' + esc(id) + '</option>').join('');
}

function renderActiveTab() {
  document.getElementById('tab-vault').style.display = state.tab === 'vault' ? 'block' : 'none';
  document.getElementById('tab-memory').style.display = state.tab === 'memory' ? 'block' : 'none';
  document.getElementById('tab-lore').style.display = state.tab === 'lore' ? 'block' : 'none';
  document.getElementById('tab-settings').style.display = state.tab === 'settings' ? 'block' : 'none';
  if (state.tab === 'vault') renderVault();
  else if (state.tab === 'memory') renderMemory();
  else if (state.tab === 'lore') renderLore();
  else renderSettings();
}

function renderXpBarBlock(entity, opts = {}) {
  if (!entity || typeof entity !== 'object') return '';
  const tier = Math.max(1, Math.min(5, Number(entity.power_tier || 2)));
  const xp = Math.max(0, Number(entity.xp || 0));
  const fallbackNext = tier >= 5 ? 0 : ({ 1: 100, 2: 250, 3: 600, 4: 1200 }[tier] || 250);
  const xpNext = entity.xp_next !== undefined && entity.xp_next !== null ? Number(entity.xp_next) : fallbackNext;
  const pct = xpNext > 0 ? Math.min(100, Math.round((xp / xpNext) * 100)) : 100;
  const roleMap = { civilian: 'Sivil', combatant: 'Savaşçı', elite: 'Elit', boss: 'Efsanevi' };
  const roleLabel = opts.isPlayer ? 'Ana Karakter' : (roleMap[entity.combat_role || 'civilian'] || 'Savaşçı');
  const skills = Array.isArray(entity.skills) ? entity.skills : [];
  const xpLog = Array.isArray(entity.xp_log) ? entity.xp_log.slice(-3).reverse() : [];
  const charAttr = esc(opts.charName ?? entity.name ?? '');
  return '<div class="xp-box">' +
    '<div class="row" style="justify-content:space-between;align-items:center;">' +
      '<div class="row" style="gap:6px;align-items:center;">' +
        '<span class="tag ' + (tier >= 3 ? 'warn' : '') + '">Güç ' + esc(tier) + '/5 · ' + esc(roleLabel) + '</span>' +
        (entity.power_assessed_by_referee ? '<span class="tag ok">Hakem Analizli</span>' : '<span class="tag">Analiz Bekliyor</span>') +
      '</div>' +
      '<div class="row" style="gap:6px;align-items:center;">' +
        '<span class="mono" style="font-size:11px;color:#7dd3fc;">' + (xpNext > 0 ? (esc(xp) + ' / ' + esc(xpNext) + ' XP (' + pct + '%)') : 'MAKS. SEVİYE (5/5)') + '</span>' +
        (!opts.hideAssessBtn ? '<button type="button" class="btnAssessCharPower" data-char="' + charAttr + '" title="Hakeme lore ve vasıfları yeniden analiz ettir">Hakem Analizi</button>' : '') +
      '</div>' +
    '</div>' +
    '<div class="xp-bar-track"><div class="xp-bar-fill" style="width:' + pct + '%;"></div></div>' +
    (entity.power_basis ? '<div class="muted" style="font-size:11px;">Vasıf / Dayanak: <span style="color:var(--text);">' + esc(entity.power_basis) + '</span></div>' : '') +
    (skills.length
      ? '<div class="row" style="gap:5px;flex-wrap:wrap;">' +
          skills.map((s) => '<span class="skill-chip" title="' + esc(s.note || '') + '">' + esc(s.name) + ' <span class="lv">' + esc(s.mastery || s.level || 'Acemi') + '</span></span>').join('') +
        '</div>'
      : '<div class="muted" style="font-size:11px;">Kayıtlı özel yetenek henüz yok (zorlu eğitim/pratikle kazanılır).</div>') +
    (opts.showLog && xpLog.length
      ? '<div class="xp-log-list">' +
          xpLog.map((lg) => '<div class="xp-log-item"><span>T' + esc(lg.turn || 0) + ' · ' + esc(lg.reason || '') + '</span><span style="color:' + (lg.status === 'rejected' ? 'var(--danger)' : (lg.status === 'level_up' ? 'var(--ok)' : 'var(--accent)')) + ';">' + (lg.delta > 0 ? '+' + esc(lg.delta) + ' XP' : '0 XP (Red)') + '</span></div>').join('') +
        '</div>'
      : '') +
  '</div>';
}

function renderVault() {
  const root = document.getElementById('tab-vault');
  const reg = state.chats[state.chatId];
  const chars = Object.values(reg?.characters || {});

  let html = '<div class="panel"><div class="row" style="justify-content:space-between;">' +
    '<div><strong>Krea 2 Karakter &amp; Gardırop Kasası</strong><div class="muted">Tüm vücut sayfaları ve kıyafet kartları 640×1152 dar tekli portre formatında Krea 2 <span class="mono">character1</span> referansı ile tutarlı üretilir.</div></div>' +
    '<details><summary>+ Yeni Karakter Ekle</summary>' +
      '<div class="grid2" style="margin-top:8px;min-width:280px;">' +
        '<div><label>Karakter Adı</label><input id="newCharName" type="text" placeholder="Örn: Selin" /></div>' +
        '<div><label>Cinsiyet Etiketi</label><select id="newCharGender"><option value="1girl">1girl</option><option value="1boy">1boy</option><option value="1other">1other</option></select></div>' +
        '<div><label>Görünüm (İngilizce doğal dil)</label><input id="newCharBase" type="text" placeholder="young woman, wavy dark hair, amber eyes" /></div>' +
        '<div><label>Vücut Detayı</label><input id="newCharBody" type="text" placeholder="athletic slender build, warm olive skin" /></div>' +
        '<div><label>Başlangıç Kıyafetleri (virgülle)</label><input id="newCharWear" type="text" placeholder="black leather jacket, white shirt, jeans, boots" /></div>' +
        '<div style="display:flex;align-items:flex-end;"><button type="button" class="primary" id="btnAddChar">Kaydet &amp; Krea 2 ile Çiz</button></div>' +
      '</div>' +
    '</details>' +
  '</div></div>';

  if (!reg) {
    html += '<div class="panel muted">Henüz kayıtlı sohbet yok. SillyTavern içinde sohbet başlatın veya <span class="mono">/story</span> komutunu kullanın.</div>';
    root.innerHTML = html;
    bindVaultEvents();
    return;
  }

  if (!chars.length) {
    html += '<div class="panel muted">Bu sohbette henüz karakter kaydı yok.</div>';
  } else {
    html += '<div class="grid">';
    const vaultRoleLabels = { civilian: 'Sivil', combatant: 'Savaşçı', elite: 'Elit', boss: 'Efsanevi' };
    for (const ch of chars) {
      const bs = ch.body_sheet || {};
      const bodyUrl = bs.image_file ? '/v1/assets/' + encodeURIComponent(bs.image_file) + '?v=' + (bs.version || 0) : '';
      const outfits = Object.values(ch.wardrobe || {});
      const charTier = Number(ch.power_tier || 2);
      const charRole = vaultRoleLabels[ch.combat_role || 'civilian'] || 'Sivil';
      html += '<div class="card">' +
        '<div class="row" style="justify-content:space-between;">' +
          '<div><strong>' + esc(ch.name) + '</strong> <span class="tag">' + esc(ch.gender_tag || '') + '</span> ' +
          '<span class="tag ' + (charTier >= 3 ? 'warn' : '') + '">Güç ' + esc(charTier) + '/5 · ' + esc(ch.is_player ? 'Oyuncu' : charRole) + '</span> ' +
          (ch.is_nude ? '<span class="tag warn">Çıplak Mod</span>' : '<span class="tag ok">Giyinik</span>') + '</div>' +
          '<button type="button" class="btnNude" data-char="' + esc(ch.name) + '">Çıplak Mod</button>' +
        '</div>' +
        '<div class="muted">' + esc(ch.base_tags || '') + '</div>' +
        renderXpBarBlock(ch, { isPlayer: Boolean(ch.is_player), charName: ch.name, showLog: true }) +
        (!ch.is_player
          ? '<div class="row" style="gap:6px;align-items:center;">' +
              '<select class="selCharPowerTier" data-char="' + esc(ch.name) + '" style="flex:1;min-width:150px;">' +
                [1, 2, 3, 4, 5].map((n) => '<option value="' + n + '"' + (charTier === n ? ' selected' : '') + '>Güç ' + n + '/5' + (n === 3 ? ' (Deneyimli Savaşçı)' : n === 4 ? ' (Elit)' : n === 5 ? ' (Efsanevi)' : n === 1 ? ' (Sivil/Zayıf)' : ' (Normal)') + '</option>').join('') +
              '</select>' +
              '<button type="button" class="btnSaveCharPower" data-char="' + esc(ch.name) + '">Gücü Kilitle</button>' +
            '</div>'
          : '') +
        (bodyUrl ? '<img class="thumb" src="' + bodyUrl + '" alt="Body sheet" />' : '<div class="panel muted" style="text-align:center;">Vücut sayfası henüz üretilmedi (640×1152)</div>') +
        '<div class="row">' +
          '<button type="button" class="primary btnRegenBody" data-char="' + esc(ch.name) + '">Vücut Sayfasını Yenile (v' + (bs.version || 0) + ')</button>' +
        '</div>' +
        '<div><label>Gardırop (' + outfits.length + ')</label>' +
          outfits.map((o) => {
            const active = !ch.is_nude && ch.active_outfit_id === o.id;
            const img = o.current_image_file ? '/v1/assets/' + encodeURIComponent(o.current_image_file) + '?v=' + (o.version || 0) : '';
            return '<div class="outfit-row ' + (active ? 'active' : '') + '" style="margin-bottom:6px;">' +
              (img ? '<img class="outfit-thumb" src="' + img + '" alt="Outfit" />' : '<div class="outfit-thumb" style="display:flex;align-items:center;justify-content:center;font-size:10px;color:#64748b;">Yok</div>') +
              '<div style="flex:1;min-width:0;">' +
                '<div><strong>' + esc(o.label) + '</strong> ' + (active ? '<span class="tag ok">Aktif</span>' : '') + '</div>' +
                '<div class="muted" style="margin:3px 0;word-break:break-word;">' + esc((o.pieces || []).join(', ')) + '</div>' +
                (o.condition_tags?.length ? '<div class="tag warn" style="display:inline-block;margin-bottom:4px;">' + esc(o.condition_tags.join(', ')) + '</div>' : '') +
                '<div class="row">' +
                  (!active ? '<button type="button" class="btnSelOutfit" data-char="' + esc(ch.name) + '" data-outfit="' + esc(o.id) + '">Giy</button>' : '') +
                  '<button type="button" class="btnRegenOutfit" data-char="' + esc(ch.name) + '" data-outfit="' + esc(o.id) + '">Yenile</button>' +
                  (o.condition_tags?.length ? '<button type="button" class="btnRevertOutfit" data-char="' + esc(ch.name) + '" data-outfit="' + esc(o.id) + '">Temizle</button>' : '') +
                '</div>' +
              '</div>' +
            '</div>';
          }).join('') +
        '</div>' +
        '<details><summary>+ Yeni Kıyafet Kartı Ekle</summary>' +
          '<div style="margin-top:6px;display:flex;flex-direction:column;gap:6px;">' +
            '<input type="text" class="inOutfitLabel" data-char="' + esc(ch.name) + '" placeholder="Kıyafet adı (Örn: Gece Elbisesi)" />' +
            '<input type="text" class="inOutfitPieces" data-char="' + esc(ch.name) + '" placeholder="İngilizce parçalar (virgülle): red silk dress, black heels" />' +
            '<button type="button" class="primary btnCreateOutfit" data-char="' + esc(ch.name) + '">Krea 2 Sanal Giydirme ile Üret</button>' +
          '</div>' +
        '</details>' +
      '</div>';
    }
    html += '</div>';
  }
  root.innerHTML = html;
  bindVaultEvents();
}

function bindVaultEvents() {
  const cid = state.chatId || 'default';
  const btnAddCharEl = document.getElementById('btnAddChar');
  btnAddCharEl?.addEventListener('click', async () => {
    const charName = document.getElementById('newCharName').value.trim();
    if (!charName) return toast('Karakter adı girin.');
    if (btnAddCharEl.disabled) return;
    btnAddCharEl.disabled = true;
    try {
      toast(charName + ' oluşturuluyor ve Krea 2 kartı çiziliyor...');
      await api('/v1/character/upsert-profile', {
        method: 'POST',
        body: JSON.stringify({
          chatId: cid, charName,
          genderTag: document.getElementById('newCharGender').value,
          baseTags: document.getElementById('newCharBase').value,
          bodyTags: document.getElementById('newCharBody').value,
          wearPieces: document.getElementById('newCharWear').value,
          generateNow: true,
        }),
      });
      toast(charName + ' eklendi.');
      await loadAll();
    } catch (e) { toast('Hata: ' + e.message, 5000); }
    finally { btnAddCharEl.disabled = false; }
  });

  document.querySelectorAll('.btnRegenBody').forEach((btn) => btn.addEventListener('click', async () => {
    if (btn.disabled) return;
    btn.disabled = true;
    try {
      toast(btn.dataset.char + ' vücut sayfası Krea 2 ile yenileniyor...');
      await api('/v1/character/regen-body', { method: 'POST', body: JSON.stringify({ chatId: cid, charName: btn.dataset.char }) });
      toast('Vücut sayfası yenilendi.');
      await loadAll();
    } catch (e) { toast('Hata: ' + e.message, 5000); }
    finally { btn.disabled = false; }
  }));

  document.querySelectorAll('.btnNude').forEach((btn) => btn.addEventListener('click', async () => {
    try {
      await api('/v1/character/select-outfit', { method: 'POST', body: JSON.stringify({ chatId: cid, charName: btn.dataset.char, isNude: true }) });
      toast(btn.dataset.char + ' çıplak moda alındı.');
      await loadAll();
    } catch (e) { toast('Hata: ' + e.message, 5000); }
  }));

  document.querySelectorAll('.btnSelOutfit').forEach((btn) => btn.addEventListener('click', async () => {
    try {
      await api('/v1/character/select-outfit', { method: 'POST', body: JSON.stringify({ chatId: cid, charName: btn.dataset.char, outfitId: btn.dataset.outfit }) });
      toast('Aktif kıyafet değiştirildi.');
      await loadAll();
    } catch (e) { toast('Hata: ' + e.message, 5000); }
  }));

  document.querySelectorAll('.btnRegenOutfit').forEach((btn) => btn.addEventListener('click', async () => {
    if (btn.disabled) return;
    btn.disabled = true;
    try {
      toast('Kıyafet kartı Krea 2 ile yenileniyor...');
      await api('/v1/character/regen-outfit', { method: 'POST', body: JSON.stringify({ chatId: cid, charName: btn.dataset.char, outfitId: btn.dataset.outfit }) });
      toast('Kıyafet kartı güncellendi.');
      await loadAll();
    } catch (e) { toast('Hata: ' + e.message, 5000); }
    finally { btn.disabled = false; }
  }));

  document.querySelectorAll('.btnRevertOutfit').forEach((btn) => btn.addEventListener('click', async () => {
    if (btn.disabled) return;
    btn.disabled = true;
    try {
      toast('Kıyafet temiz haline döndürülüyor...');
      await api('/v1/character/regen-outfit', { method: 'POST', body: JSON.stringify({ chatId: cid, charName: btn.dataset.char, outfitId: btn.dataset.outfit, revertToOriginal: true }) });
      toast('Kıyafet orijinale döndürüldü.');
      await loadAll();
    } catch (e) { toast('Hata: ' + e.message, 5000); }
    finally { btn.disabled = false; }
  }));

  document.querySelectorAll('.btnSaveCharPower').forEach((btn) => btn.addEventListener('click', async () => {
    const ch = btn.dataset.char;
    const tier = Number(document.querySelector('.selCharPowerTier[data-char="' + CSS.escape(ch) + '"]')?.value || 3);
    const combatRole = tier >= 5 ? 'boss' : (tier >= 4 ? 'elite' : (tier >= 3 ? 'combatant' : 'civilian'));
    try {
      await api('/v1/chat/memory-action', {
        method: 'POST',
        body: JSON.stringify({ chatId: cid, action: 'set_char_power_tier', charName: ch, powerTier: tier, combatRole, lockPower: true }),
      });
      toast(ch + ' gücü ' + tier + '/5 olarak kilitlendi.');
      await loadAll();
    } catch (e) { toast('Hata: ' + (e.message || e), 5000); }
  }));

  document.querySelectorAll('.btnAssessCharPower').forEach((btn) => btn.addEventListener('click', async () => {
    const ch = btn.dataset.char || '';
    try {
      toast((ch || 'Ana karakter') + ' için hakem güç & vasıf analizi başlatılıyor...');
      await api('/v1/chat/memory-action', {
        method: 'POST',
        body: JSON.stringify({ chatId: cid, action: 'assess_char_power', charName: ch }),
      });
      toast('Hakem güç analizi güncellendi.');
      await loadAll();
    } catch (e) { toast('Analiz hatası: ' + (e.message || e), 5000); }
  }));

  document.querySelectorAll('.btnCreateOutfit').forEach((btn) => btn.addEventListener('click', async () => {
    if (btn.disabled) return;
    const ch = btn.dataset.char;
    const label = document.querySelector('.inOutfitLabel[data-char="' + CSS.escape(ch) + '"]')?.value.trim() || '';
    const pieces = document.querySelector('.inOutfitPieces[data-char="' + CSS.escape(ch) + '"]')?.value.trim() || '';
    if (!pieces) return toast('En az bir kıyafet parçası girin.');
    btn.disabled = true;
    try {
      toast('Yeni kıyafet kartı üretiliyor...');
      await api('/v1/character/create-outfit', { method: 'POST', body: JSON.stringify({ chatId: cid, charName: ch, label, pieces, generateNow: true }) });
      toast('Kıyafet eklendi.');
      await loadAll();
    } catch (e) { toast('Hata: ' + e.message, 5000); }
    finally { btn.disabled = false; }
  }));
}

function renderMemory() {
  const root = document.getElementById('tab-memory');
  const reg = state.chats[state.chatId];
  if (!reg) {
    root.innerHTML = '<div class="panel muted">Henüz aktif sohbet hafızası bulunamadı.</div>';
    return;
  }
  const ps = reg.player_state || { alive: true, power_tier: 2, condition: '', injuries: [] };
  const tension = reg.active_tension || { stage: 0 };
  const refDec = reg.last_referee_decision || null;
  const ledger = reg.social_ledger || { npc_attitudes: {}, witness_records: [] };
  const npcEntries = Object.entries(ledger.npc_attitudes || {});
  const witnesses = Array.isArray(ledger.witness_records) ? ledger.witness_records : [];
  const memories = Array.isArray(reg.key_memories) ? reg.key_memories : [];
  const facts = Array.isArray(reg.episode_facts) ? reg.episode_facts : [];
  const activeInjuries = Array.isArray(ps.injuries) ? ps.injuries.filter(Boolean) : [];

  const tierLabels = {
    1: '1 · Savunmasız / Sivil',
    2: '2 · Normal Yetenekli',
    3: '3 · Deneyimli / Eğitimli',
    4: '4 · Elit / Usta / Ağır Silahlı',
    5: '5 · Efsanevi / Doğaüstü / Ağır Zırhlı',
  };
  const stageLabels = {
    0: '0 · Sakin / Olağan',
    1: '1 · Sosyal Gerilim / Sınır İhlali',
    2: '2 · Silahlı Tehdit / Açık Son Uyarı',
    3: '3 · Ölümcül Çatışma',
  };
  const visLabels = {
    unwitnessed: 'Tanıksız (Gizli)',
    private_target_only: 'Yalnızca Hedef Biliyor',
    local_witnesses: 'Yerel Tanıklar',
    authority_reported: 'Otorite / Muhafız Kaydı',
    wide_known: 'Geniş Yayılım / Bilinen Ün',
  };
  const visBadgeClass = (v) => v === 'unwitnessed' ? '' : (v === 'authority_reported' || v === 'wide_known' ? 'err' : 'warn');
  const sevBadgeClass = (s) => (s === 'critical' || s === 'severe') ? 'err' : (s === 'moderate' ? 'warn' : '');
  const stageClass = Number(tension.stage || 0) >= 3 ? 'err' : (Number(tension.stage || 0) >= 2 ? 'warn' : (Number(tension.stage || 0) === 1 ? 'warn' : 'ok'));

  const playerChar = Object.values(reg.characters || {}).find((c) => c && c.is_player);
  const playerTitle = playerChar?.name || 'Ana Karakter';

  let html =
    '<div class="panel">' +
      '<div class="row" style="justify-content:space-between;margin-bottom:6px;">' +
        '<div><strong>' + esc(reg.world?.title || state.chatId) + '</strong> <span class="tag">Tur #' + esc(reg.turn_count || 0) + '</span> <span class="tag">' + esc(reg.loc || 'Belirsiz Mekan') + '</span></div>' +
        '<div class="row">' +
          '<span class="tag ' + (ps.alive === false ? 'err' : 'ok') + '">' + (ps.alive === false ? 'ÖLÜ (Sohbet Kilitli)' : 'HAYATTA') + '</span>' +
          '<span class="tag ' + stageClass + '">Gerilim: ' + esc(stageLabels[Number(tension.stage || 0)] || String(tension.stage || 0)) + '</span>' +
        '</div>' +
      '</div>' +
      '<div class="muted">Bu panelde tutulan yara, güç dengesi, aktif gerilim, tanık itibarı ve kilit olaylar SillyTavern sohbetinde sıfır bildirimle (yalnızca doğal anlatı içinde) işlenir.</div>' +
    '</div>';

  html += '<div class="grid2">';

  // 1) Ana Karakter Durumu & Yaralar
  html += '<div class="panel">' +
    '<div class="row" style="justify-content:space-between;margin-bottom:8px;">' +
      '<strong>Ana Karakter Durumu (' + esc(playerTitle) + ')</strong>' +
      (ps.alive === false ? '<button type="button" class="primary" id="btnMemRevive">Yeniden Canlandır</button>' : '') +
    '</div>' +
    (ps.alive === false
      ? '<div class="alert" style="margin-bottom:8px;"><strong>Ölüm Kaydı:</strong> ' + esc(ps.death_reason || 'Ölümcül darbe') + '. SillyTavern sohbetinde yeni giriş kilitlidir; ölüm mesajını silerek, swipe ederek veya buradan canlandırarak geri dönebilirsiniz.</div>'
      : '') +
    '<div class="row" style="margin-bottom:8px;align-items:flex-end;">' +
      '<div style="flex:1;min-width:170px;">' +
        '<label>Güç Ölçeği (Evrensel 1–5)</label>' +
        '<select id="selMemPowerTier">' +
          [1, 2, 3, 4, 5].map((n) => '<option value="' + n + '"' + (Number(ps.power_tier || 2) === n ? ' selected' : '') + '>' + esc(tierLabels[n]) + '</option>').join('') +
        '</select>' +
      '</div>' +
      '<button type="button" id="btnMemSetPower">Kaydet</button>' +
    '</div>' +
    '<div class="muted" style="margin-bottom:8px;">Genel durum: <strong style="color:var(--text);">' + esc(ps.condition || 'sağlıklı') + '</strong></div>' +
    renderXpBarBlock(ps, { isPlayer: true, charName: playerChar?.name || '', showLog: true }) +
    '<div class="row" style="justify-content:space-between;margin:8px 0 6px;">' +
      '<strong style="font-size:12px;">Aktif Yaralar (' + activeInjuries.length + ')</strong>' +
      (activeInjuries.length ? '<button type="button" class="danger" id="btnMemClearInjuries">Tümünü İyileştir</button>' : '') +
    '</div>' +
    (activeInjuries.length
      ? activeInjuries.map((inj) =>
          '<div class="outfit-row" style="margin-bottom:6px;align-items:center;justify-content:space-between;">' +
            '<div style="flex:1;min-width:0;">' +
              '<div><strong>' + esc(inj.part || 'vücut') + '</strong> <span class="tag ' + sevBadgeClass(inj.severity) + '">' + esc(inj.severity || 'moderate') + '</span>' + (inj.turn_added ? ' <span class="muted" style="font-size:11px;">Tur #' + esc(inj.turn_added) + '</span>' : '') + '</div>' +
              (inj.effect ? '<div class="muted" style="margin-top:2px;">Etki: ' + esc(inj.effect) + '</div>' : '') +
            '</div>' +
            '<button type="button" class="danger btnMemRemoveInjury" data-id="' + esc(inj.id) + '" title="Bu yarayı temizle">×</button>' +
          '</div>'
        ).join('')
      : '<div class="muted">Aktif yara kaydı yok.</div>') +
  '</div>';

  // 2) Aktif Gerilim & Son Hibrit Hakem Kararı
  html += '<div class="panel">' +
    '<div class="row" style="justify-content:space-between;margin-bottom:8px;">' +
      '<strong>Aktif Gerilim &amp; Hibrit Hakem</strong>' +
      (Number(tension.stage || 0) > 0 ? '<button type="button" id="btnMemClearTension">Gerilimi Sıfırla</button>' : '') +
    '</div>' +
    '<div style="margin-bottom:10px;">' +
      '<div class="row" style="margin-bottom:4px;">' +
        '<span class="tag ' + stageClass + '">' + esc(stageLabels[Number(tension.stage || 0)] || ('Aşama ' + tension.stage)) + '</span>' +
        (tension.explicit_warning_given ? '<span class="tag err">Açık Son Uyarı Verildi</span>' : '') +
      '</div>' +
      (Number(tension.stage || 0) > 0
        ? '<div class="muted">Karşı Taraf: <strong style="color:var(--text);">' + esc(tension.opponent_name || 'Belirsiz') + '</strong>' +
            (tension.opponent_role ? ' (' + esc(tension.opponent_role) + ')' : '') +
            ' · Güç: <strong>' + esc(tension.opponent_power_tier || 2) + '/5</strong>' +
            (tension.threat_weapon_or_means ? ' · Araç/Tehdit: ' + esc(tension.threat_weapon_or_means) : '') +
          '</div>' +
          (tension.reason ? '<div class="muted" style="margin-top:3px;">Sebep: ' + esc(tension.reason) + '</div>' : '')
        : '<div class="muted">Şu an aktif çatışma veya tehdit gerilimi yok (olağan diyaloglarda 0 ms hakem yükü).</div>') +
    '</div>' +
    '<div style="border-top:1px solid var(--border);padding-top:8px;">' +
      '<strong style="font-size:12px;">Son Hakem Kararı (Depth 0)</strong>' +
      (refDec
        ? '<div class="row" style="margin:6px 0 4px;">' +
            '<span class="tag ' + (refDec.fatal_for_player ? 'err' : (refDec.outcome_verdict === 'partial_or_blocked' || refDec.outcome_verdict === 'fails_severely' ? 'warn' : 'ok')) + '">Sonuç: ' + esc(refDec.outcome_verdict || '-') + '</span>' +
            '<span class="tag">Aşama: ' + esc(refDec.stage ?? '-') + '/3</span>' +
            (refDec.category ? '<span class="tag">' + esc(refDec.category) + '</span>' : '') +
            '<span class="tag">Rakip Gücü: ' + esc(refDec.opponent_power_tier ?? '-') + '/5</span>' +
            (refDec.fatal_for_player ? '<span class="tag err">ÖLÜMCÜL KARAR</span>' : '') +
          '</div>' +
          '<div class="muted" style="margin-bottom:4px;"><strong>Bağlayıcı Direktif:</strong> ' + esc(refDec.binding_directive || '-') + '</div>' +
          (refDec.opponent_name ? '<div class="muted" style="font-size:11px;">Hedef/Rakip: ' + esc(refDec.opponent_name) + (refDec.turn ? ' · Tur #' + esc(refDec.turn) : '') + '</div>' : '')
        : '<div class="muted" style="margin-top:4px;">Bu sohbette henüz tehdit/çatışma hakemi tetiklenmedi.</div>') +
    '</div>' +
  '</div>';

  html += '</div>'; // end first grid2

  html += '<div class="grid2">';

  // 3) Tanık & İtibar Defteri + NPC Tutumları
  html += '<div class="panel">' +
    '<strong>Tanık &amp; Sosyal İtibar Defteri (' + witnesses.length + ')</strong>' +
    '<div class="muted" style="margin:4px 0 8px;">Tanıksız (unwitnessed) olaylar başka NPC&#39;lere asla sızdırılmaz; yalnızca hedef veya gerçek tanıklar/otorite haberdar olur.</div>' +
    (witnesses.length
      ? witnesses.slice().reverse().map((w) =>
          '<div class="outfit-row" style="margin-bottom:6px;align-items:flex-start;justify-content:space-between;">' +
            '<div style="flex:1;min-width:0;">' +
              '<div class="row" style="gap:5px;margin-bottom:3px;">' +
                '<span class="tag ' + visBadgeClass(w.visibility) + '">' + esc(visLabels[w.visibility] || w.visibility) + '</span>' +
                (w.region_or_group ? '<span class="tag">' + esc(w.region_or_group) + '</span>' : '') +
                '<span class="muted" style="font-size:11px;">Tur #' + esc(w.turn || 0) + (w.loc ? ' · ' + esc(w.loc) : '') + '</span>' +
              '</div>' +
              '<div>' + esc(w.summary || '') + '</div>' +
              ((w.witnesses?.length || w.evidence)
                ? '<div class="muted" style="margin-top:2px;font-size:11px;">' +
                    (w.witnesses?.length ? 'Tanıklar: ' + esc(w.witnesses.join(', ')) : '') +
                    (w.witnesses?.length && w.evidence ? ' · ' : '') +
                    (w.evidence ? 'Kanıt: ' + esc(w.evidence) : '') +
                  '</div>'
                : '') +
            '</div>' +
            '<button type="button" class="danger btnMemDelWitness" data-id="' + esc(w.id) + '" title="Kaydı sil">×</button>' +
          '</div>'
        ).join('')
      : '<div class="muted">Henüz tanık veya sosyal itibar kaydı yok.</div>') +
    '<div style="border-top:1px solid var(--border);margin-top:10px;padding-top:8px;">' +
      '<strong style="font-size:12px;">Yan Karakter / NPC Güç, Tecrübe (XP) &amp; Tutum Kayıtları</strong>' +
      ((() => {
        const npcChars = Object.values(reg.characters || {}).filter((c) => c && !c.is_player);
        const attMap = new Map(npcEntries.map(([k, v]) => [String(k).toLowerCase(), { name: k, att: v }]));
        const renderedNames = new Set();
        const rows = [];
        for (const ch of npcChars) {
          renderedNames.add(String(ch.name || '').toLowerCase());
          const attEntry = attMap.get(String(ch.name || '').toLowerCase())?.att || null;
          rows.push({ ch, name: ch.name, att: attEntry });
        }
        for (const [npcName, att] of npcEntries) {
          if (!renderedNames.has(String(npcName).toLowerCase())) {
            rows.push({ ch: null, name: npcName, att });
          }
        }
        if (!rows.length) return '<div class="muted" style="margin-top:4px;">Henüz kaydedilmiş yan karakter / NPC yok.</div>';
        return '<div style="margin-top:6px;display:flex;flex-direction:column;gap:6px;">' +
          rows.map(({ ch, name, att }) => {
            const npcTier = ch?.power_tier ? Number(ch.power_tier) : null;
            const roleMap = { civilian: 'Sivil', combatant: 'Savaşçı', elite: 'Elit', boss: 'Efsanevi' };
            const npcRoleLabel = ch?.combat_role ? (roleMap[ch.combat_role] || '') : '';
            return '<div class="outfit-row" style="padding:7px 9px;flex-direction:column;gap:5px;">' +
              '<div class="row" style="justify-content:space-between;width:100%;">' +
                '<strong>' + esc(name) + '</strong>' +
                '<div class="row" style="gap:4px;">' +
                  (npcTier ? '<span class="tag ' + (npcTier >= 3 ? 'warn' : '') + '">Güç ' + esc(npcTier) + '/5' + (npcRoleLabel ? ' · ' + esc(npcRoleLabel) : '') + '</span>' : '') +
                  (att ? '<span class="tag ' + (att.stance === 'hostile' ? 'err' : (att.stance === 'wary' || att.stance === 'fearful' ? 'warn' : (att.stance === 'friendly' || att.stance === 'romantic' ? 'ok' : ''))) + '">' + esc(att.stance || 'neutral') + '</span>' : '') +
                  (att?.last_interaction_turn ? '<span class="muted" style="font-size:11px;">Tur #' + esc(att.last_interaction_turn) + '</span>' : '') +
                '</div>' +
              '</div>' +
              (ch ? renderXpBarBlock(ch, { isPlayer: false, charName: ch.name, showLog: true }) : '') +
              (att?.trust_note ? '<div class="muted" style="font-size:11px;">Güven: ' + esc(att.trust_note) + '</div>' : '') +
              (att?.grievance_or_debt ? '<div class="muted" style="font-size:11px;color:var(--warn);">Kırgınlık/Borç: ' + esc(att.grievance_or_debt) + '</div>' : '') +
            '</div>';
          }).join('') +
        '</div>';
      })()) +
    '</div>' +
  '</div>';

  // 4) Sıkıştırılmış Kilit Olay Hafızası (Düşük Token)
  html += '<div class="panel">' +
    '<strong>Seçici Kilit Olay Hafızası (' + memories.length + ')</strong>' +
    '<div class="muted" style="margin:4px 0 8px;">Sıradan sohbetler atlanır; yalnızca dönüm noktaları sıkıştırılarak kaydedilir ve her tur en alakalı ~5 kayıt otomatik çağrılır.</div>' +
    (memories.length
      ? memories.slice().reverse().map((m) =>
          '<div class="outfit-row" style="margin-bottom:6px;align-items:flex-start;justify-content:space-between;">' +
            '<div style="flex:1;min-width:0;">' +
              '<div class="row" style="gap:5px;margin-bottom:3px;">' +
                '<span class="tag ' + (m.importance === 'permanent' ? 'err' : (m.importance === 'major' ? 'warn' : '')) + '">' + esc(m.importance || 'notable') + '</span>' +
                '<span class="tag ' + visBadgeClass(m.visibility) + '">' + esc(visLabels[m.visibility] || m.visibility) + '</span>' +
                '<span class="muted" style="font-size:11px;">Tur #' + esc(m.turn || 0) + (m.loc ? ' · ' + esc(m.loc) : '') + '</span>' +
              '</div>' +
              '<div>' + esc(m.summary || '') + '</div>' +
              (m.entities?.length ? '<div class="muted" style="margin-top:2px;font-size:11px;">Kişiler: ' + esc(m.entities.join(', ')) + '</div>' : '') +
            '</div>' +
            '<button type="button" class="danger btnMemDelKey" data-id="' + esc(m.id) + '" title="Anıyı sil">×</button>' +
          '</div>'
        ).join('')
      : '<div class="muted">Henüz dönüm noktası kaydı yok.</div>') +
    (facts.length
      ? '<details style="margin-top:10px;"><summary>Son Sahne Akışı Notları (' + facts.length + ')</summary>' +
          '<ul style="padding-left:18px;margin:6px 0 0;">' +
            facts.slice(-12).reverse().map((f) => {
              const line = f && typeof f === 'object'
                ? ((f.turn ? '[Tur #' + f.turn + '] ' : '') + (f.summary || f.text || '') + (Array.isArray(f.characters) && f.characters.length ? ' (' + f.characters.join(', ') + ')' : ''))
                : String(f || '');
              return '<li style="margin-bottom:4px;" class="muted">' + esc(line || '-') + '</li>';
            }).join('') +
          '</ul></details>'
      : '') +
  '</div>';

  html += '</div>'; // end second grid2
  root.innerHTML = html;
  bindMemoryEvents();
}

function bindMemoryEvents() {
  const cid = state.chatId || 'default';
  const runMemAction = async (payload, okMsg) => {
    try {
      await api('/v1/chat/memory-action', { method: 'POST', body: JSON.stringify({ chatId: cid, ...payload }) });
      if (okMsg) toast(okMsg);
      await loadAll();
    } catch (e) {
      toast('İşlem hatası: ' + (e.message || e), 5000);
    }
  };

  document.getElementById('btnMemRevive')?.addEventListener('click', () =>
    runMemAction({ action: 'revive_player' }, 'Ana karakter yeniden canlandırıldı ve ölüm kilidi açıldı.')
  );
  document.getElementById('btnMemClearInjuries')?.addEventListener('click', () =>
    runMemAction({ action: 'clear_injuries' }, 'Tüm aktif yaralar temizlendi.')
  );
  document.getElementById('btnMemClearTension')?.addEventListener('click', () =>
    runMemAction({ action: 'clear_tension' }, 'Aktif gerilim sıfırlandı.')
  );
  document.getElementById('btnMemSetPower')?.addEventListener('click', () => {
    const tier = Number(document.getElementById('selMemPowerTier')?.value || 2);
    runMemAction({ action: 'set_power_tier', powerTier: tier }, 'Güç seviyesi ' + tier + '/5 olarak güncellendi.');
  });
  document.querySelectorAll('.btnMemRemoveInjury').forEach((btn) =>
    btn.addEventListener('click', () => runMemAction({ action: 'remove_injury', injuryId: btn.dataset.id }, 'Yara kaydı silindi.'))
  );
  document.querySelectorAll('.btnMemDelWitness').forEach((btn) =>
    btn.addEventListener('click', () => runMemAction({ action: 'delete_witness', witnessId: btn.dataset.id }, 'Tanık kaydı silindi.'))
  );
  document.querySelectorAll('.btnMemDelKey').forEach((btn) =>
    btn.addEventListener('click', () => runMemAction({ action: 'delete_memory', memoryId: btn.dataset.id }, 'Kilit olay anısı silindi.'))
  );
  document.querySelectorAll('.btnAssessCharPower').forEach((btn) =>
    btn.addEventListener('click', () => runMemAction({ action: 'assess_char_power', charName: btn.dataset.char || '' }, (btn.dataset.char || 'Ana karakter') + ' hakem güç analizi güncellendi.'))
  );
}

function renderSettings() {
  const root = document.getElementById('tab-settings');
  const cfg = state.config || {};
  const d = state.diag || {};
  const clipVal = String(cfg.clipName || 'qwen3vl_4b_bf16.safetensors');
  const fp8Risk = d.clipIsFp8Warning || /fp8/i.test(clipVal);

  const badge = (ok, label) => '<span class="tag ' + (ok ? 'ok' : 'err') + '">' + (ok ? '✓ ' : '✗ ') + esc(label) + '</span>';

  let html = '<div class="panel">' +
    '<div class="row" style="justify-content:space-between;margin-bottom:8px;">' +
      '<strong>Krea 2 Canlı Sistem Teşhisi</strong>' +
      '<button type="button" id="btnRecheckDiag">Tekrar Tara</button>' +
    '</div>' +
    '<div class="row">' +
      badge(d.comfyReachable, 'ComfyUI :8188') +
      badge(d.hasKrea2ClipType, 'CLIPLoader type=krea2') +
      badge(d.hasKrea2RefEncoder || d.hasAltKrea2Encoder, 'TextEncodeKrea2Reference') +
      badge(d.hasKrea2RefLoraLoader || d.hasLoraLoaderModelOnly, 'Ref LoRA Yükleyici') +
      badge(d.unetMatched, 'UNet (krea2)') +
      badge(d.clipMatched && !fp8Risk, 'Text Encoder (bf16)') +
      badge(d.vaeMatched, 'VAE (qwen_image_vae)') +
      badge(d.refLoraMatched, 'Identity LoRA (krea2_identity_edit_v2)') +
      badge(d.hasSaveAnimatedWebp || d.hasSaveWebp, 'Native WebP (' + (d.hasSaveAnimatedWebp ? 'SaveAnimatedWEBP' : (d.hasSaveWebp ? 'SaveWEBP' : 'Eksik')) + ')') +
      badge(d.lmStudioReachable, 'LM Studio :1234') +
    '</div>' +
    (state.networkInfo ? '<div class="alert info" style="margin-top:10px;margin-bottom:0;"><strong>Telefon &amp; Tailscale Adresleri:</strong> ' +
      ((state.networkInfo.tailscaleIps || []).length ? 'Tailscale: <span class="mono">http://' + esc(state.networkInfo.tailscaleIps[0]) + ':8000</span> (ST) · <span class="mono">http://' + esc(state.networkInfo.tailscaleIps[0]) + ':3847/vault</span> (Sidecar) ' : 'Tailscale IP bulunamadı · ') +
      ((state.networkInfo.lanIps || []).length ? ' | Ev Wi-Fi: <span class="mono">http://' + esc(state.networkInfo.lanIps[0]) + ':8000</span>' : '') +
    '</div>' : '') +
    (!d.hasKrea2RefEncoder && d.comfyReachable ? '<div class="alert" style="margin-top:10px;margin-bottom:0;"><strong>ComfyUI-Krea2-Reference eksik:</strong> Karakter referansları için <span class="mono">ComfyUI&#92;custom_nodes</span> içine kurun: <span class="mono">git clone https://github.com/KonokoAz/ComfyUI-Krea2-Reference.git</span></div>' : '') +
    (fp8Risk ? '<div class="alert" style="margin-top:10px;margin-bottom:0;"><strong>KRİTİK BF16 UYARISI:</strong> Text Encoder dosyası FP8 görünüyor (<span class="mono">' + esc(clipVal) + '</span>). Qwen3-VL 4B FP8 sürümü vision tower&#39;ı bozar; mutlaka <strong>bf16</strong> (<span class="mono">qwen3vl_4b_bf16.safetensors</span>) kullanın!</div>' : '') +
  '</div>';

  html += '<div class="subtabs">' +
    '<button type="button" class="subtab ' + (state.settingsSubtab === 'engine' ? 'active' : '') + '" data-sub="engine">Krea 2 Motor &amp; Modeller</button>' +
    '<button type="button" class="subtab ' + (state.settingsSubtab === 'speed' ? 'active' : '') + '" data-sub="speed">Hız &amp; RTX Optimizasyonları</button>' +
    '<button type="button" class="subtab ' + (state.settingsSubtab === 'style' ? 'active' : '') + '" data-sub="style">Stil &amp; Prompt</button>' +
    '<button type="button" class="subtab ' + (state.settingsSubtab === 'loras' ? 'active' : '') + '" data-sub="loras">LoRA Yöneticisi (' + (cfg.activeLoras || []).length + ')</button>' +
    '<button type="button" class="subtab ' + (state.settingsSubtab === 'qc' ? 'active' : '') + '" data-sub="qc">Görsel Kalite Kontrolü (QC)</button>' +
  '</div>';

  if (state.settingsSubtab === 'engine') {
    const dl = (id, arr) => '<datalist id="' + id + '">' + (arr || []).map((x) => '<option value="' + esc(x) + '"></option>').join('') + '</datalist>';
    const imgGenOn = cfg.imageGenerationEnabled !== false;
    html += dl('dlUnets', d.availableUnets) + dl('dlClips', d.availableClips) + dl('dlVaes', d.availableVaes) + dl('dlLoras', state.loras);

    html += '<div class="panel" style="border-color:' + (imgGenOn ? 'rgba(52,211,153,0.45)' : 'rgba(251,191,36,0.45)') + ';">' +
      '<div class="row" style="justify-content:space-between;">' +
        '<div style="flex:1;min-width:220px;">' +
          '<strong>Otomatik Görsel Üretimi (ComfyUI / Krea 2)</strong>' +
          '<div class="muted" style="margin-top:3px;">Başlangıçta her zaman açık gelir. Kapatırsanız ComfyUI çalışmaz, LM Studio VRAM boşaltılmaz ve hikaye yalnızca LLM ile ilerler.</div>' +
        '</div>' +
        '<label style="display:flex;align-items:center;gap:8px;margin:0;color:var(--text);font-size:13px;cursor:pointer;padding:6px 10px;border-radius:7px;border:1px solid var(--border);background:var(--bg);">' +
          '<input id="cfgImageGenEnabled" type="checkbox" ' + (imgGenOn ? 'checked' : '') + ' />' +
          '<span>' + (imgGenOn ? 'Açık (Görsel + LLM)' : 'Kapalı (Sadece LLM)') + '</span>' +
        '</label>' +
      '</div>' +
    '</div>';

    html += '<div class="panel">' +
      '<div class="row" style="justify-content:space-between;margin-bottom:10px;">' +
        '<strong>Hızlı Krea 2 Profili</strong>' +
        '<div class="row">' +
          '<button type="button" class="primary" id="btnPresetTurbo">Krea 2 Turbo (8 Adım · CFG 1.0)</button>' +
          '<button type="button" id="btnPresetRaw">Krea 2 Raw (28 Adım · CFG 4.0)</button>' +
        '</div>' +
      '</div>' +
      '<div class="grid2">' +
        '<div><label>Diffusion Model (UNETLoader · diffusion_models/)</label><input id="cfgUnet" type="text" list="dlUnets" value="' + esc(cfg.unetName || 'krea2_turbo_fp8_scaled.safetensors') + '" /></div>' +
        '<div><label>Text Encoder (CLIPLoader type:krea2 · ZORUNLU BF16)</label><input id="cfgClip" type="text" list="dlClips" value="' + esc(clipVal) + '" /></div>' +
        '<div><label>VAE (VAELoader · vae/)</label><input id="cfgVae" type="text" list="dlVaes" value="' + esc(cfg.vaeName || 'qwen_image_vae.safetensors') + '" /></div>' +
        '<div><label>Identity Edit LoRA (loras/ · LoraLoaderModelOnly)</label><input id="cfgRefLora" type="text" list="dlLoras" value="' + esc(cfg.refLoraName || 'krea2_identity_edit_v2.safetensors') + '" /></div>' +
      '</div>' +
      '<div class="row" style="margin-top:10px;">' +
        '<label style="display:flex;align-items:center;gap:6px;margin:0;color:var(--text);"><input id="cfgUseRefLora" type="checkbox" ' + (cfg.useRefLora !== false ? 'checked' : '') + ' /> Krea 2 Identity Edit LoRA Aktif (<span class="mono">krea2_identity_edit_v2</span>)</label>' +
      '</div>' +
      '<div class="grid2" style="margin-top:10px;">' +
        '<div><label>Identity LoRA Gücü (Önerilen: 1.0)</label><input id="cfgRefText" type="number" step="0.05" min="0" max="2" value="' + esc(cfg.refLoraTextFusion ?? 1.0) + '" /></div>' +
        '<div><label>Yedek DiT Gücü (Önerilen: 1.0)</label><input id="cfgRefDit" type="number" step="0.05" min="0" max="2" value="' + esc(cfg.refLoraDitBody ?? 1.0) + '" /></div>' +
        '<div><label>Referans Görsel Detayı</label><select id="cfgRefDetail">' +
          [['auto','auto (1-2 kar: high, 3-4 kar: normal)'],['high','high'],['normal','normal'],['low','low'],['max','max']].map(([v, l]) => '<option value="' + v + '"' + ((cfg.refImageDetail || 'auto') === v ? ' selected' : '') + '>' + l + '</option>').join('') +
        '</select></div>' +
        '<div><label>Layout Split (0.0 önerilir)</label><input id="cfgLayoutSplit" type="number" step="0.05" min="0" max="1" value="' + esc(cfg.refLayoutSplit ?? 0.0) + '" /></div>' +
        '<div><label>Sahne Adımı (Turbo=8, Raw=28)</label><input id="cfgSteps" type="number" min="4" max="60" value="' + esc(cfg.steps ?? 8) + '" /></div>' +
        '<div><label>Referans Kart Adımı (Vücut/Kıyafet · Önerilen: 6)</label><input id="cfgRefSteps" type="number" min="4" max="50" value="' + esc(cfg.refSheetSteps ?? 6) + '" /></div>' +
        '<div><label>CFG (Turbo=1.0, Raw=3.5-4.5)</label><input id="cfgCfg" type="number" step="0.1" min="1" max="10" value="' + esc(cfg.cfg ?? 1.0) + '" /></div>' +
        '<div><label>Sampler</label><input id="cfgSampler" type="text" value="' + esc(cfg.samplerName || 'euler') + '" /></div>' +
        '<div><label>Scheduler</label><input id="cfgScheduler" type="text" value="' + esc(cfg.scheduler || 'simple') + '" /></div>' +
        '<div><label>AuraFlow Sampling Shift (0=kapalı)</label><input id="cfgShift" type="number" step="0.1" min="0" max="6" value="' + esc(cfg.samplingShift ?? 0.0) + '" /></div>' +
        '<div><label>Tuval Oranı</label><select id="cfgAspect">' +
          [['vertical_webtoon','Dikey Webtoon (832×1216)'],['portrait_2_3','Portre 2:3 (896×1344)'],['portrait_3_4','Portre 3:4 (896×1152)'],['landscape_16_9','Geniş 16:9 (1344×768)']].map(([v, l]) => '<option value="' + v + '"' + ((cfg.aspectMode || 'vertical_webtoon') === v ? ' selected' : '') + '>' + l + '</option>').join('') +
        '</select></div>' +
        '<div><label>İçerik Modu</label><select id="cfgSafety">' +
          [['auto','Otomatik (Sahneye Göre)'],['explicit','Sansürsüz / Explicit'],['sfw','SFW (Güvenli)']].map(([v, l]) => '<option value="' + v + '"' + ((cfg.safetyMode || 'auto') === v ? ' selected' : '') + '>' + l + '</option>').join('') +
        '</select></div>' +
        '<div><label>Görsel Çıktı Formatı (v7.7.0)</label><select id="cfgImageFormat">' +
          [['webp','WebP (Önerilen — %85-90 daha küçük boyut, tam netlik)'],['png','PNG (Kayıpsız, büyük dosya)']].map(([v, l]) => '<option value="' + v + '"' + ((cfg.imageFormat || 'webp') === v ? ' selected' : '') + '>' + l + '</option>').join('') +
        '</select></div>' +
        '<div><label>WebP Kalitesi (60–100 · Önerilen: 88)</label><input id="cfgWebpQuality" type="number" min="60" max="100" value="' + esc(cfg.webpQuality ?? 88) + '" /></div>' +
      '</div>' +
    '</div>' +
    '<div class="panel"><div class="grid2">' +
      '<div><label>ComfyUI URL</label><input id="cfgComfyUrl" type="text" value="' + esc(cfg.comfyUrl || 'http://127.0.0.1:8188') + '" /></div>' +
      '<div><label>LM Studio URL</label><input id="cfgLmUrl" type="text" value="' + esc(cfg.lmStudioUrl || 'http://127.0.0.1:1234') + '" /></div>' +
      '<div><label>LM Studio Model</label><input id="cfgLmModel" type="text" value="' + esc(cfg.lmModel || 'local-model') + '" /></div>' +
    '</div></div>';
  } else if (state.settingsSubtab === 'speed') {
    const optBadge = (ok, label, warnText) => '<span class="tag ' + (ok ? 'ok' : 'warn') + '">' + (ok ? '✓ ' : '○ ') + esc(ok ? label : (warnText || label)) + '</span>';
    const sageReady = Boolean(d.comfyHasSageCliFlag || d.hasSageAttentionKJ);
    const t = d.lastTurnTimings || null;
    const fmtS = (ms) => ((Number(ms) || 0) / 1000).toFixed(1) + 's';
    const lmModels = Array.isArray(d.lmAllModels) ? d.lmAllModels : [];

    const vramUsedGb = d.vramTotalGb != null && d.vramFreeGb != null ? (Math.max(0, d.vramTotalGb - d.vramFreeGb)).toFixed(1) : null;
    const ramUsedGb = d.ramTotalGb != null && d.ramFreeGb != null ? (Math.max(0, d.ramTotalGb - d.ramFreeGb)).toFixed(1) : null;
    const oh = d.lastOffloadHealth || null;
    const ramRisk = Boolean(oh && oh.ramOffloadSuspected);

    html += '<div class="panel">' +
      '<div class="row" style="justify-content:space-between;margin-bottom:8px;">' +
        '<div>' +
          '<strong>GPU, VRAM &amp; ComfyUI Hızlandırma Durumu</strong>' +
          '<div class="muted" style="margin-top:2px;">' + (d.gpuName ? esc(d.gpuName) + (d.vramTotalGb ? ' · VRAM: ' + (vramUsedGb != null ? esc(vramUsedGb) + ' / ' : '') + esc(d.vramTotalGb) + ' GB' : '') + (d.ramTotalGb ? ' · RAM: ' + (ramUsedGb != null ? esc(ramUsedGb) + ' / ' : '') + esc(d.ramTotalGb) + ' GB' : '') + (d.pytorchVersion ? ' · PyTorch ' + esc(d.pytorchVersion) : '') : 'ComfyUI bağlı olduğunda GPU ve bellek bilgisi otomatik okunur') + '</div>' +
        '</div>' +
        '<div class="row">' +
          '<button type="button" class="primary" id="btnReloadLmGpu" title="ComfyUI VRAM temizler, LM Studio modelini sıfırlar ve %100 GPU VRAM üzerine (KV cache dahil) geri yükler">LLM&#39;yi Tam GPU&#39;ya Yükle</button>' +
          '<button type="button" class="danger" id="btnFreeVramNow" title="ComfyUI ve LM Studio modellerini VRAM ve RAM önbelleğinden hemen boşaltır">VRAM &amp; RAM Temizle</button>' +
        '</div>' +
      '</div>' +
      (ramRisk ? '<div class="alert err" style="margin-bottom:10px;"><strong>SİSTEM RAM OFFLOAD UYARISI:</strong> ' + esc(oh.warningTr || 'LM Studio modeli kısmen veya tamamen Sistem RAM üzerinde çalışıyor olabilir!') + ' Yukarıdaki <strong>&quot;LLM&#39;yi Tam GPU&#39;ya Yükle&quot;</strong> butonuna basarak modeli temiz VRAM&#39;e alabilirsiniz.</div>' : '') +
      (d.comfyHasCacheLruFlag ? '<div class="alert err" style="margin-bottom:10px;"><strong>VRAM/RAM Şişme Uyarısı:</strong> ComfyUI şu an <span class="mono">--cache-lru</span> bayrağıyla çalışıyor. 16 GB VRAM / 32 GB RAM sistemlerde bu bayrak paylaşılan GPU belleğini şişirip yavaşlamaya yol açar. Launcher &gt; Teşhis ekranında <strong>"Başlatma .bat Optimize Et"</strong> butonuna basıp ComfyUI&#39;yi yeniden başlatın.</div>' : '') +
      '<div class="row">' +
        optBadge((d.effectiveWeightDtype || 'default') === 'default', 'UNet: default (Scaled FP8 Güvenli)', 'UNet: ' + (d.effectiveWeightDtype || 'özel')) +
        optBadge(Boolean(d.hasSaveAnimatedWebp || d.hasSaveWebp), 'Görsel Formatı: ' + String(d.imageFormat || cfg.imageFormat || 'webp').toUpperCase() + ' (Q' + Number(d.webpQuality ?? cfg.webpQuality ?? 88) + ')', 'WebP düğümü yok (PNG yedeği)') +
        optBadge(!ramRisk, oh && oh.loadedCount > 0 ? 'LLM GPU Durumu: Sağlıklı (' + esc(oh.primaryModel || 'yüklü') + ')' : 'LLM Boşta (VRAM Temiz)', 'UYARI: LLM RAM Üzerinde Olabilir!') +
        optBadge(sageReady, d.comfyHasSageCliFlag ? 'SageAttention (CLI aktif)' : 'SageAttention (KJNodes hazır)', 'SageAttention kurulu değil (Launcher Yardımcısına bakın)') +
        optBadge(d.comfyHasFastCliFlag, 'ComfyUI --fast bayrağı', 'ComfyUI --fast bayrağı yok') +
        optBadge(!d.comfyHasCacheLruFlag, '--cache-lru kapalı (RAM/VRAM güvenli)', 'UYARI: --cache-lru aktif!') +
        optBadge(d.hasTorchCompile, 'TorchCompile (' + (d.torchCompileNode || 'hazır') + ')', 'TorchCompile düğümü yok') +
        optBadge(d.hasFirstBlockCache, 'FirstBlockCache hazır', 'FirstBlockCache kurulu değil') +
        '<span class="tag ok">Disk Upload Önbelleği: ' + Number(d.uploadCacheSize || 0) + ' dosya</span>' +
      '</div>' +
      (t ? '<div class="alert info" style="margin-top:10px;margin-bottom:0;">' +
        '<strong>Son Tur Performans Dökümü:</strong> ' +
        'Pass 2 LLM: <strong>' + fmtS(t.pass2Ms) + '</strong> · ' +
        (t.smartSkipped
          ? '<strong style="color:var(--ok);">Diyalog turu — yeni çizim atlandı (KV önbellek korundu)</strong> · ' +
            (t.skipReason ? '<span class="muted">' + esc(t.skipReason) + '</span> · ' : '')
          : 'VRAM Geçişi: <strong>' + fmtS((t.vramUnloadMs || 0) + (t.vramFreeMs || 0)) + '</strong>' + (t.lmReloadMs ? ' · LLM GPU Yükleme: <strong>' + fmtS(t.lmReloadMs) + '</strong>' : '') + ' · ' +
            'Referans Kartları: <strong>' + fmtS(t.assetsMs) + '</strong> (' + Number(t.assetsGenerated || 0) + ' yeni, ' + Number(t.uploadsSkipped || 0) + ' önbellek isabeti) · ' +
            'Krea 2 Çizim: <strong>' + fmtS(t.scenesMs) + '</strong> (' + Number(t.panelCount || 0) + ' panel · ' + esc(String(t.imageFormat || 'webp').toUpperCase()) + ') · ') +
        '<strong>Toplam: ' + fmtS(t.totalMs) + '</strong>' +
        (t.pass2Metrics ? '<div class="muted" style="margin-top:4px;">Pass 2 Detayı: <span class="mono">' + esc(t.pass2Metrics.modelActual || '-') + '</span> · Prompt: <strong>' + Number(t.pass2Metrics.promptTokens || 0) + ' tok</strong> · Çıktı: <strong>' + Number(t.pass2Metrics.completionTokens || 0) + ' tok</strong>' + (Number(t.pass2Metrics.reasoningTokens || 0) > 0 ? ' (think: <strong style="color:var(--warn);">' + Number(t.pass2Metrics.reasoningTokens) + ' tok</strong>)' : ' (think: 0)') + ' · Hız: <strong>' + esc(String(t.pass2Metrics.tokensPerSecond || '-')) + ' tok/sn</strong> · Şema: <span class="mono">' + esc(t.pass2Metrics.schemaMode || '-') + '</span>' + (t.pass2Metrics.diagnosis?.label ? ' · Teşhis: <strong>' + esc(t.pass2Metrics.diagnosis.label) + '</strong>' : '') + '</div>' : '') +
        ((t.accelerations || []).length ? '<div class="muted" style="margin-top:4px;">Aktif hızlandırıcılar: <span class="mono">' + esc(t.accelerations.join(', ')) + '</span></div>' : '') +
      '</div>' : '<div class="muted" style="margin-top:8px;">Bir sahne ürettiğinizde aşama bazlı süre dökümü (Pass 2 / VRAM / Kartlar / Çizim) burada canlı görünecektir.</div>') +
    '</div>';

    html += '<div class="panel">' +
      '<div class="row" style="justify-content:space-between;margin-bottom:8px;">' +
        '<strong>Tek Tık Hız Profilleri</strong>' +
        '<div class="row">' +
          '<button type="button" class="primary" id="btnSpeedBalanced">Dengeli · RTX 5080 (Sıfır Kalite Kaybı)</button>' +
          '<button type="button" id="btnSpeedMax">Maksimum Hız (6 Adım · 1 Panel)</button>' +
          '<button type="button" id="btnSpeedQuality">Maksimum Kalite (8 Adım · Sabit High)</button>' +
        '</div>' +
      '</div>' +
      '<div class="grid2">' +
        '<div><label>UNet Hassasiyeti (UNETLoader weight_dtype)</label><select id="cfgUnetDtype">' +
          [['default','default (Önerilen — krea2_fp8_scaled &amp; 16 GB VRAM güvenli)'],['auto','Otomatik (16 GB/scaled için default, 24 GB+ için fp8_fast)'],['fp8_e4m3fn_fast','fp8_e4m3fn_fast (Deneysel — 16 GB offload ile yavaşlayabilir)'],['fp8_e4m3fn','fp8_e4m3fn'],['fp8_e5m2','fp8_e5m2']].map(([v, l]) => '<option value="' + v + '"' + ((cfg.unetWeightDtype || 'default') === v ? ' selected' : '') + '>' + l + '</option>').join('') +
        '</select></div>' +
        '<div><label>SageAttention Desteği (Sıfır Kalite Kaybı)</label><select id="cfgSageAttn">' +
          [['auto','Otomatik (Kuruluysa devreye al)'],['on','Açık (KJNodes varsa zorla)'],['off','Kapalı']].map(([v, l]) => '<option value="' + v + '"' + ((cfg.useSageAttention || 'auto') === v ? ' selected' : '') + '>' + l + '</option>').join('') +
        '</select></div>' +
        '<div><label>Akıllı Referans Detayı (Qwen3-VL-4B)</label><select id="cfgSpeedRefDetail">' +
          [['auto','Otomatik (1-2 kar: high, 3-4 kar: normal)'],['high','Sabit high (Maks. tutarlılık)'],['normal','Sabit normal (Daha hızlı)'],['low','low']].map(([v, l]) => '<option value="' + v + '"' + ((cfg.refImageDetail || 'auto') === v ? ' selected' : '') + '>' + l + '</option>').join('') +
        '</select></div>' +
        '<div><label>Tur Başına Maks. Sahne Paneli</label><select id="cfgMaxPanels">' +
          [['2','2 Panel (Varsayılan — Geniş sahnelerde 2 kare)'],['1','1 Panel (Tek odaklı sahne — 2x hızlı)']].map(([v, l]) => '<option value="' + v + '"' + (String(cfg.maxPanelsPerTurn ?? 2) === v ? ' selected' : '') + '>' + l + '</option>').join('') +
        '</select></div>' +
        '<div><label>Referans Kart Adım Sayısı (640×1152)</label><input id="cfgSpeedRefSteps" type="number" min="4" max="30" value="' + esc(cfg.refSheetSteps ?? 6) + '" /></div>' +
        '<div><label>TorchCompile Modu (Aktif edilirse)</label><select id="cfgTorchMode">' +
          [['max-autotune-no-cudagraphs','max-autotune-no-cudagraphs (RTX 5080 Önerilen)'],['default','default'],['reduce-overhead','reduce-overhead']].map(([v, l]) => '<option value="' + v + '"' + ((cfg.torchCompileMode || 'max-autotune-no-cudagraphs') === v ? ' selected' : '') + '>' + l + '</option>').join('') +
        '</select></div>' +
      '</div>' +
      '<div style="display:flex;flex-direction:column;gap:8px;margin-top:12px;">' +
        '<label style="display:flex;align-items:center;gap:8px;margin:0;color:var(--text);cursor:pointer;"><input id="cfgThreatReferee" type="checkbox" ' + (cfg.threatRefereeEnabled !== false ? 'checked' : '') + ' /> <span><strong>Hibrit Tehdit &amp; Gerçekçilik Hakemi (Önerilen):</strong> Normal sohbet turlarında 0 ms ek yük; yalnızca tehdit, silahlı gerilim, çatışma, sınır ihlali veya ağır yara zorlamasında kısa bir ön karar üreterek NPC pasifliğini kırar, güç dengesini ve gerçek ölümcüllüğü zorunlu kılar.</span></label>' +
        '<label style="display:flex;align-items:center;gap:8px;margin:0;color:var(--text);cursor:pointer;"><input id="cfgSmartSceneSkip" type="checkbox" ' + (cfg.smartSceneSkip !== false ? 'checked' : '') + ' /> <span><strong>Akıllı Diyalog Kapısı (Önerilen):</strong> Karakterler yalnızca konuşuyorsa ve mekan, kadro, kıyafet veya belirgin fiziksel eylem/poz değişmediyse gereksiz yeni çizim atlanır ve LLM&#39;nin VRAM KV önbelleği sıcak kalır. (İstediğinizde <span class="mono">/gorsel ciz</span> veya tek tıkla çizdirebilirsiniz.)</span></label>' +
        '<label style="display:flex;align-items:center;gap:8px;margin:0;color:var(--text);cursor:pointer;"><input id="cfgLazyBody" type="checkbox" ' + (cfg.lazyBodySheet !== false ? 'checked' : '') + ' /> <span><strong>Tembel Vücut Kartı (Önerilen):</strong> Giyinik yeni karakterlerde önce sadece kıyafet kartı üretilir; çıplak vücut kartı yalnızca soyunma veya kıyafet değişiminde üretilir (ilk tur %40–50 hızlanır).</span></label>' +
        '<label style="display:flex;align-items:center;gap:8px;margin:0;color:var(--text);cursor:pointer;"><input id="cfgTorchCompile" type="checkbox" ' + (cfg.useTorchCompile ? 'checked' : '') + ' /> <span><strong>TorchCompileModel (Opsiyonel):</strong> İlk çizimde 20–40sn derleme süresi alır, sonraki çizimlerde %10–15 ekstra hız sağlar.</span></label>' +
        '<div class="row">' +
          '<label style="display:flex;align-items:center;gap:8px;margin:0;color:var(--text);cursor:pointer;"><input id="cfgFbCache" type="checkbox" ' + (cfg.useFirstBlockCache ? 'checked' : '') + ' /> <span><strong>FirstBlockCache (Opsiyonel):</strong> Kuruluysa ekstra hız (Dengeli sıfır-kayıp modunda kapalı tutulur).</span></label>' +
          '<input id="cfgFbThresh" type="number" step="0.01" min="0.05" max="0.35" value="' + esc(cfg.firstBlockCacheThreshold ?? 0.12) + '" style="width:90px;" title="residual_diff_threshold" />' +
        '</div>' +
      '</div>' +
    '</div>';

    html += '<div class="panel">' +
      '<strong>6000–8000 Kelimelik Lore Hafızası, VRAM &amp; Pass 2 Güvenli Optimizasyonu</strong>' +
      '<div class="alert info" style="margin-top:8px;">' +
        '<strong>Lore &amp; VRAM Güvencesi (v7.5.3):</strong> Ana RP modelinizin SillyTavern World Info (Lorebook) girdileri, sohbet geçmişi ve Pass 2&#39;ye giden karakter kartı / persona bilgileri <strong>hiçbir şekilde kırpılmaz</strong>. Her görsel turu sonunda ComfyUI VRAM + CUDA/RAM önbelleği (<span class="mono">unload_models + free_memory</span>) tamamen boşaltılıp doğrulandığı için paylaşılan GPU belleği (Shared Memory) şişmez.' +
      '</div>' +
      '<div class="grid2">' +
        '<div><label>VRAM &amp; RAM Boşaltma Stratejisi</label><select id="cfgVramStrategy">' +
          [
            ['smart_16gb','Akıllı 16 GB (RTX 5080 Varsayılan — Tam VRAM/RAM Temizleme + Disk Upload Önbelleği)'],
            ['aggressive_swap','Agresif Boşaltma (27B-32B büyük LLM — Her geçişte sıfırlama + upload temizliği)'],
            ['keep_resident','Bellekte Tut (Yalnızca 24 GB+ VRAM veya çok küçük LLM — 16 GB&#39;de önerilmez)'],
          ].map(([v, l]) => '<option value="' + v + '"' + ((cfg.vramStrategy || 'smart_16gb') === v ? ' selected' : '') + '>' + l + '</option>').join('') +
        '</select></div>' +
        '<div><label>Özel Pass 2 Modeli (Boş = Aktif RP Modeli · Önerilen)</label>' +
          '<datalist id="dlPass2Models">' + lmModels.map((m) => '<option value="' + esc(m.id) + '"></option>').join('') + '</datalist>' +
          '<input id="cfgPass2Model" type="text" list="dlPass2Models" value="' + esc(cfg.pass2Model || '') + '" placeholder="Boş bırakın (model takası ve Lore KV kaybı olmaz)" />' +
          '<div class="muted" style="margin-top:3px;">Not: 16 GB tek GPU&#39;da farklı yerel model seçmek ana RP modelini ve Lore KV önbelleğini boşaltabilir; yalnızca ayrı/hafif sunucu kullanıyorsanız doldurun.</div>' +
        '</div>' +
        '<div><label>Pass 2 JSON Şema Modu</label><select id="cfgPass2SchemaMode">' +
          [
            ['hybrid_compact','Hibrit Kompakt (Önerilen — Boş delta dizileri & Tur-2+ tekrarları elenir, %100 kalite)'],
            ['strict_full','Tam Sıkı Şema (Eski davranış — Tüm 20 karakter alanını her tur zorunlu tutar)'],
          ].map(([v, l]) => '<option value="' + v + '"' + ((cfg.pass2SchemaMode || 'hybrid_compact') === v ? ' selected' : '') + '>' + l + '</option>').join('') +
        '</select></div>' +
      '</div>' +
      '<div style="display:flex;flex-direction:column;gap:8px;margin-top:10px;">' +
        '<label style="display:flex;align-items:center;gap:8px;margin:0;color:var(--text);cursor:pointer;"><input id="cfgStrictOffload" type="checkbox" ' + (cfg.strictOffloadBarrier !== false ? 'checked' : '') + ' /> <span><strong>Katı Offload Bariyeri (v7.7.0 · Önerilen):</strong> LM Studio 0 yüklü model ve VRAM temizliği doğrulanmadan ComfyUI/Krea 2 kesinlikle başlatılmaz; LLM + görsel motor çakışmasını ve Sistem RAM taşmasını engeller.</span></label>' +
        '<label style="display:flex;align-items:center;gap:8px;margin:0;color:var(--text);cursor:pointer;"><input id="cfgAutoReloadLmGpu" type="checkbox" ' + (cfg.autoReloadLmOnGpu !== false ? 'checked' : '') + ' /> <span><strong>Çizim Sonrası Otomatik Tam-GPU LLM Geri Yükleme (v7.7.0 · Önerilen):</strong> Krea 2 işi bitip ComfyUI VRAM&#39;i iki aşamalı temizlendikten sonra LM Studio modeli otomatik olarak %100 GPU VRAM + GPU KV Cache ile geri yüklenir; yeni mesaj gönderdiğinizde model asla RAM&#39;e düşmez.</span></label>' +
        '<label style="display:flex;align-items:center;gap:8px;margin:0;color:var(--text);cursor:pointer;"><input id="cfgPass2FastReason" type="checkbox" ' + (cfg.pass2FastReasoning !== false ? 'checked' : '') + ' /> <span><strong>Pass 2 Çok Katmanlı Düşünme Bastırma (Önerilen):</strong> LM Studio düşünme modellerinde (<span class="mono">Qwen3 / DeepSeek / QwQ</span>) hem şablon (<span class="mono">enable_thinking:false</span> + <span class="mono">/no_think</span>) hem <span class="mono">reasoning_effort</span> katmanını model bazında önbellekleyerek sessiz ve hızlı JSON çıkarımı yapar. Canlı token analizi için Launcher &gt; Hata Ayıklama sekmesine bakın.</span></label>' +
      '</div>' +
    '</div>';
  } else if (state.settingsSubtab === 'style') {
    const custom = Array.isArray(cfg.customStylePresets) ? cfg.customStylePresets : [];
    const allPresets = [...STYLE_PRESETS, ...custom];
    html += '<div class="panel">' +
      '<label>Hazır Krea 2 Stil Presetleri</label>' +
      '<div class="row" style="margin-bottom:10px;">' +
        allPresets.map((p) => '<button type="button" class="btnApplyPreset" data-id="' + esc(p.id) + '">' + esc(p.name || p.label || p.id) + '</button>').join('') +
      '</div>' +
      '<label>Krea 2 Stil Öneki (Doğal İngilizce — pozitif prompt başına eklenir)</label>' +
      '<textarea id="cfgStylePrefix">' + esc(cfg.stylePrefix || '') + '</textarea>' +
      '<label style="margin-top:8px;">Negatif Prompt (CFG &gt; 1.0 iken kullanılır; Turbo CFG=1.0&#39;da ConditioningZeroOut devreye girer)</label>' +
      '<textarea id="cfgNegPrompt">' + esc(cfg.negativePrompt || '') + '</textarea>' +
    '</div>';
  } else if (state.settingsSubtab === 'loras') {
    const active = Array.isArray(cfg.activeLoras) ? cfg.activeLoras : [];
    html += '<div class="panel">' +
      '<div class="row" style="justify-content:space-between;margin-bottom:10px;">' +
        '<strong>Ek Stil / Karakter / NSFW LoRA Yöneticisi</strong>' +
        '<div class="row">' +
          '<button type="button" class="primary" id="btnOptimizeLorasVram" title="snofs / ExpressiveH gibi ağır NSFW LoRA&#39;ları yalnızca açık sahnelere sınırlar ve gereksiz VRAM taşmasını önler">RTX 5080 LoRA VRAM Optimize Et</button>' +
          '<button type="button" id="btnRefreshLoras">ComfyUI LoRA Listesini Yenile</button>' +
        '</div>' +
      '</div>' +
      '<div class="alert info" style="margin-bottom:10px;">' +
        '<strong>VRAM &amp; Kalite İpucu (RTX 5080 · 16 GB):</strong> <span class="mono">snofs_krea</span> ve <span class="mono">ExpressiveH</span> gibi NSFW LoRA&#39;ları <strong>&quot;Sadece NSFW / Açık&quot;</strong> ve <strong>CLIP = 0 (<span class="mono">LoraLoaderModelOnly</span>)</strong> yapın (<span class="mono">RTX 5080 LoRA VRAM Optimize Et</span> bunu otomatik uygular). Böylece <span class="mono">Qwen3-VL</span> CLIP + <span class="mono">Capitan01R</span> referans kodlaması bozulmaz; normal sahnelerde VRAM&#39;e yüklenmez, cinsel/çıplak sahnelerde ise güvenle devreye girer.' +
      '</div>' +
      '<div class="row" style="margin-bottom:10px;">' +
        '<select id="selAddLora" style="flex:1;min-width:220px;">' +
          (state.loras.length ? state.loras.map((l) => '<option value="' + esc(l) + '">' + esc(l) + '</option>').join('') : '<option value="">ComfyUI&#39;de LoRA bulunamadı</option>') +
        '</select>' +
        '<button type="button" class="primary" id="btnAddLora">+ Ekle</button>' +
      '</div>' +
      (active.length ? active.map((l, idx) =>
        '<div class="outfit-row" style="margin-bottom:6px;align-items:center;flex-wrap:wrap;">' +
          '<input type="checkbox" class="loraEn" data-idx="' + idx + '" ' + (l.enabled !== false ? 'checked' : '') + ' />' +
          '<strong class="mono" style="flex:1;min-width:160px;">' + esc(l.name) + '</strong>' +
          '<label style="margin:0;">Kapsam <select class="loraApply" data-idx="' + idx + '" style="width:142px;">' +
            [
              ['all', 'Tümü (Sahne+Kart)'],
              ['scenes_only', 'Sadece Sahneler'],
              ['nsfw_only', 'Sadece NSFW / Açık'],
            ].map(([v, lbl]) => '<option value="' + v + '"' + ((l.applyTo || 'all') === v ? ' selected' : '') + '>' + lbl + '</option>').join('') +
          '</select></label>' +
          '<label style="margin:0;">Model <input type="number" step="0.05" min="-2" max="2" class="loraSm" data-idx="' + idx + '" value="' + esc(l.strengthModel ?? 0.7) + '" style="width:68px;" /></label>' +
          '<label style="margin:0;">CLIP <input type="number" step="0.05" min="-2" max="2" class="loraSc" data-idx="' + idx + '" value="' + esc(l.strengthClip ?? 0.7) + '" style="width:68px;" /></label>' +
          '<input type="text" class="loraTw" data-idx="' + idx + '" value="' + esc(l.triggerWords || '') + '" placeholder="Tetikleyici kelime..." style="width:155px;" />' +
          '<button type="button" class="danger btnDelLora" data-idx="' + idx + '">Sil</button>' +
        '</div>'
      ).join('') : '<div class="muted">Aktif ek LoRA yok. (Not: Krea 2 Reference LoRA yukarıdaki Motor sekmesinden ayrı yönetilir.)</div>') +
    '</div>';
  } else if (state.settingsSubtab === 'qc') {
    html += '<div class="panel">' +
      '<div class="row" style="margin-bottom:10px;">' +
        '<label style="display:flex;align-items:center;gap:6px;margin:0;color:var(--text);"><input id="cfgQcEnabled" type="checkbox" ' + (cfg.qcEnabled ? 'checked' : '') + ' /> Otomatik VLM Görsel Kalite Kontrolü (QC) Aktif</label>' +
      '</div>' +
      '<div class="grid2">' +
        '<div><label>Denetim Sıkılığı</label><select id="cfgQcStrict">' +
          [['low','Düşük'],['medium','Orta'],['high','Yüksek']].map(([v, l]) => '<option value="' + v + '"' + ((cfg.qcStrictness || 'medium') === v ? ' selected' : '') + '>' + l + '</option>').join('') +
        '</select></div>' +
        '<div><label>Maks. Yeniden Deneme</label><input id="cfgQcRetries" type="number" min="1" max="3" value="' + esc(cfg.qcMaxRetries ?? 1) + '" /></div>' +
        '<div><label>VLM Model Kimliği (boş = otomatik)</label><input id="cfgQcModel" type="text" value="' + esc(cfg.qcVisionModel || '') + '" placeholder="Örn: qwen2.5-vl-7b-instruct" /></div>' +
      '</div>' +
    '</div>';
  }

  html += '<div class="row" style="justify-content:flex-end;">' +
    '<button type="button" class="primary" id="btnSaveConfig">Krea 2 Ayarlarını Kaydet</button>' +
  '</div>';

  root.innerHTML = html;
  bindSettingsEvents();
}

function collectCurrentSubtabPatch() {
  const patch = {};
  if (state.settingsSubtab === 'engine') {
    const imgCb = document.getElementById('cfgImageGenEnabled');
    if (imgCb) patch.imageGenerationEnabled = imgCb.checked;
    patch.unetName = document.getElementById('cfgUnet').value.trim();
    patch.clipName = document.getElementById('cfgClip').value.trim();
    patch.vaeName = document.getElementById('cfgVae').value.trim();
    patch.refLoraName = document.getElementById('cfgRefLora').value.trim();
    patch.useRefLora = document.getElementById('cfgUseRefLora').checked;
    patch.refLoraTextFusion = Number(document.getElementById('cfgRefText').value);
    patch.refLoraDitBody = Number(document.getElementById('cfgRefDit').value);
    patch.refImageDetail = document.getElementById('cfgRefDetail').value;
    patch.refLayoutSplit = Number(document.getElementById('cfgLayoutSplit').value);
    patch.steps = Number(document.getElementById('cfgSteps').value);
    patch.refSheetSteps = Number(document.getElementById('cfgRefSteps').value);
    patch.cfg = Number(document.getElementById('cfgCfg').value);
    patch.samplerName = document.getElementById('cfgSampler').value.trim();
    patch.scheduler = document.getElementById('cfgScheduler').value.trim();
    patch.samplingShift = Number(document.getElementById('cfgShift').value);
    patch.aspectMode = document.getElementById('cfgAspect').value;
    patch.safetyMode = document.getElementById('cfgSafety').value;
    patch.imageFormat = document.getElementById('cfgImageFormat')?.value === 'png' ? 'png' : 'webp';
    patch.webpQuality = Number(document.getElementById('cfgWebpQuality')?.value ?? 88);
    patch.comfyUrl = document.getElementById('cfgComfyUrl').value.trim();
    patch.lmStudioUrl = document.getElementById('cfgLmUrl').value.trim();
    patch.lmModel = document.getElementById('cfgLmModel').value.trim();
  } else if (state.settingsSubtab === 'speed') {
    patch.unetWeightDtype = document.getElementById('cfgUnetDtype').value;
    patch.useSageAttention = document.getElementById('cfgSageAttn').value;
    patch.refImageDetail = document.getElementById('cfgSpeedRefDetail').value;
    patch.maxPanelsPerTurn = Number(document.getElementById('cfgMaxPanels').value);
    patch.refSheetSteps = Number(document.getElementById('cfgSpeedRefSteps').value);
    patch.threatRefereeEnabled = document.getElementById('cfgThreatReferee')?.checked !== false;
    patch.smartSceneSkip = document.getElementById('cfgSmartSceneSkip')?.checked !== false;
    patch.lazyBodySheet = document.getElementById('cfgLazyBody').checked;
    patch.useTorchCompile = document.getElementById('cfgTorchCompile').checked;
    patch.torchCompileMode = document.getElementById('cfgTorchMode').value;
    patch.useFirstBlockCache = document.getElementById('cfgFbCache').checked;
    patch.firstBlockCacheThreshold = Number(document.getElementById('cfgFbThresh').value);
    patch.vramStrategy = document.getElementById('cfgVramStrategy').value;
    patch.strictOffloadBarrier = document.getElementById('cfgStrictOffload')?.checked !== false;
    patch.autoReloadLmOnGpu = document.getElementById('cfgAutoReloadLmGpu')?.checked !== false;
    patch.pass2Model = document.getElementById('cfgPass2Model').value.trim();
    patch.pass2FastReasoning = document.getElementById('cfgPass2FastReason').checked;
    patch.pass2SchemaMode = document.getElementById('cfgPass2SchemaMode')?.value === 'strict_full' ? 'strict_full' : 'hybrid_compact';
  } else if (state.settingsSubtab === 'style') {
    patch.stylePrefix = document.getElementById('cfgStylePrefix').value;
    patch.negativePrompt = document.getElementById('cfgNegPrompt').value;
  } else if (state.settingsSubtab === 'loras') {
    const list = (state.config.activeLoras || []).map((l, idx) => {
      const rawApply = document.querySelector('.loraApply[data-idx="' + idx + '"]')?.value || l.applyTo || 'all';
      return {
        ...l,
        enabled: document.querySelector('.loraEn[data-idx="' + idx + '"]')?.checked ?? true,
        applyTo: rawApply === 'scenes_only' || rawApply === 'nsfw_only' ? rawApply : 'all',
        strengthModel: Number(document.querySelector('.loraSm[data-idx="' + idx + '"]')?.value ?? 0.7),
        strengthClip: Number(document.querySelector('.loraSc[data-idx="' + idx + '"]')?.value ?? 0.7),
        triggerWords: document.querySelector('.loraTw[data-idx="' + idx + '"]')?.value.trim() || '',
      };
    });
    patch.activeLoras = list;
  } else if (state.settingsSubtab === 'qc') {
    patch.qcEnabled = document.getElementById('cfgQcEnabled').checked;
    patch.qcStrictness = document.getElementById('cfgQcStrict').value;
    patch.qcMaxRetries = Number(document.getElementById('cfgQcRetries').value);
    patch.qcVisionModel = document.getElementById('cfgQcModel').value.trim();
  }
  return patch;
}

function bindSettingsEvents() {
  document.querySelectorAll('.subtab').forEach((btn) => btn.addEventListener('click', () => {
    state.config = { ...state.config, ...collectCurrentSubtabPatch() };
    state.settingsSubtab = btn.dataset.sub;
    renderSettings();
  }));

  document.getElementById('btnRecheckDiag')?.addEventListener('click', async () => {
    toast('Krea 2 modelleri ve düğümleri taranıyor...');
    await loadAll();
    toast('Teşhis güncellendi.');
  });

  document.getElementById('btnPresetTurbo')?.addEventListener('click', () => {
    document.getElementById('cfgUnet').value = 'krea2_turbo_fp8_scaled.safetensors';
    document.getElementById('cfgSteps').value = '8';
    document.getElementById('cfgRefSteps').value = '6';
    document.getElementById('cfgCfg').value = '1.0';
    document.getElementById('cfgSampler').value = 'euler';
    document.getElementById('cfgScheduler').value = 'simple';
    toast('Krea 2 Turbo (8 Adım · Kart 6 Adım · CFG 1.0) dolduruldu — kaydetmeyi unutmayın.');
  });

  document.getElementById('btnPresetRaw')?.addEventListener('click', () => {
    document.getElementById('cfgSteps').value = '28';
    document.getElementById('cfgRefSteps').value = '20';
    document.getElementById('cfgCfg').value = '4.0';
    document.getElementById('cfgSampler').value = 'euler';
    document.getElementById('cfgScheduler').value = 'simple';
    toast('Krea 2 Raw (28 Adım · CFG 4.0) değerleri dolduruldu — kaydetmeyi unutmayın.');
  });

  document.getElementById('btnReloadLmGpu')?.addEventListener('click', async () => {
    const btn = document.getElementById('btnReloadLmGpu');
    if (btn) { btn.disabled = true; btn.textContent = "GPU'ya Yükleniyor..."; }
    try {
      const r = await api('/v1/system/reload-llm-gpu', { method: 'POST', body: JSON.stringify({}) });
      const h = r?.offloadHealth || {};
      const msg = r?.ok
        ? "LLM tam GPU VRAM'e yüklendi! (" + (h.primaryModel || 'model') + (h.vramUsedGb != null ? ' · VRAM: ' + h.vramUsedGb + '/' + h.vramTotalGb + ' GB' : '') + ')'
        : "LLM yüklenemedi — LM Studio'da en az bir model seçili olduğundan emin olun.";
      toast(msg, r?.ok ? 3600 : 5500);
      state.diag = await api('/v1/diagnostics').catch(() => state.diag);
      renderSettings();
    } catch (e) {
      toast('GPU yükleme hatası: ' + (e.message || e), 5500);
      if (btn) { btn.disabled = false; btn.textContent = "LLM'yi Tam GPU'ya Yükle"; }
    }
  });

  document.getElementById('btnFreeVramNow')?.addEventListener('click', async () => {
    const btn = document.getElementById('btnFreeVramNow');
    if (btn) { btn.disabled = true; btn.textContent = 'Temizleniyor...'; }
    try {
      const r = await api('/v1/system/free-vram', { method: 'POST', body: JSON.stringify({ unloadLm: true }) });
      const after = r?.after;
      const msg = after?.vramFreeGb != null
        ? 'VRAM & RAM temizlendi! Boş VRAM: ' + after.vramFreeGb + ' / ' + after.vramTotalGb + ' GB'
        : 'ComfyUI ve LM Studio belleği temizlendi.';
      toast(msg);
      state.diag = await api('/v1/diagnostics').catch(() => state.diag);
      renderSettings();
    } catch (e) {
      toast('Temizleme hatası: ' + (e.message || e), 5500);
      if (btn) { btn.disabled = false; btn.textContent = 'VRAM & RAM Temizle'; }
    }
  });

  const applySpeedPreset = (presetPatch, label) => {
    state.config = { ...(state.config || {}), ...presetPatch };
    renderSettings();
    toast(label + ' dolduruldu — kaydetmek için "Krea 2 Ayarlarını Kaydet"e basın.');
  };
  document.getElementById('btnSpeedBalanced')?.addEventListener('click', () => applySpeedPreset({
    unetWeightDtype: 'default', useSageAttention: 'auto', refImageDetail: 'auto', steps: 8, refSheetSteps: 6,
    maxPanelsPerTurn: 2, threatRefereeEnabled: true, smartSceneSkip: true, lazyBodySheet: true, useTorchCompile: false, useFirstBlockCache: false,
    vramStrategy: 'smart_16gb', strictOffloadBarrier: true, autoReloadLmOnGpu: true, imageFormat: 'webp', webpQuality: 88, pass2FastReasoning: true, pass2SchemaMode: 'hybrid_compact',
  }, 'Dengeli · RTX 5080 (16 GB VRAM Güvenli + WebP)'));
  document.getElementById('btnSpeedMax')?.addEventListener('click', () => applySpeedPreset({
    unetWeightDtype: 'default', useSageAttention: 'auto', refImageDetail: 'auto', steps: 6, refSheetSteps: 5,
    maxPanelsPerTurn: 1, threatRefereeEnabled: true, smartSceneSkip: true, lazyBodySheet: true, useTorchCompile: false, useFirstBlockCache: false,
    vramStrategy: 'smart_16gb', strictOffloadBarrier: true, autoReloadLmOnGpu: true, imageFormat: 'webp', webpQuality: 85, pass2FastReasoning: true, pass2SchemaMode: 'hybrid_compact',
  }, 'Maksimum Hız (6 Adım · 1 Panel · WebP)'));
  document.getElementById('btnSpeedQuality')?.addEventListener('click', () => applySpeedPreset({
    unetWeightDtype: 'default', useSageAttention: 'auto', refImageDetail: 'high', steps: 8, refSheetSteps: 8,
    maxPanelsPerTurn: 2, threatRefereeEnabled: true, smartSceneSkip: true, lazyBodySheet: true, useTorchCompile: false, useFirstBlockCache: false,
    vramStrategy: 'smart_16gb', strictOffloadBarrier: true, autoReloadLmOnGpu: true, imageFormat: 'webp', webpQuality: 92, pass2FastReasoning: true, pass2SchemaMode: 'hybrid_compact',
  }, 'Maksimum Kalite (8 Adım · Sabit High · WebP Q92)'));

  document.querySelectorAll('.btnApplyPreset').forEach((btn) => btn.addEventListener('click', () => {
    const all = [...STYLE_PRESETS, ...(state.config.customStylePresets || [])];
    const p = all.find((x) => x.id === btn.dataset.id);
    if (!p) return;
    document.getElementById('cfgStylePrefix').value = p.prefix || p.stylePrefix || '';
    document.getElementById('cfgNegPrompt').value = p.negative || p.negativePrompt || '';
    toast('Stil preseti uygulandı: ' + (p.name || p.label || p.id));
  }));

  document.getElementById('btnOptimizeLorasVram')?.addEventListener('click', async () => {
    const current = collectCurrentSubtabPatch().activeLoras || state.config.activeLoras || [];
    if (!current.length) { toast('Optimize edilecek ek LoRA yok.'); return; }
    let changed = 0;
    const optimized = current.map((l) => {
      const n = String(l.name || '').toLowerCase();
      const next = { ...l };
      if (/snofs|expressiveh|shadow.*expressive|nsfw|explicit|nudity|nude|hentai|sex|uncensor/i.test(n)) {
        if (next.applyTo !== 'nsfw_only') { next.applyTo = 'nsfw_only'; changed++; }
        if (Number(next.strengthClip) !== 0) { next.strengthClip = 0; changed++; }
      } else if (/refusal|abliterat/i.test(n)) {
        if (next.applyTo !== 'all') { next.applyTo = 'all'; changed++; }
        if (Number(next.strengthClip) !== 0) { next.strengthClip = 0; changed++; }
      }
      return next;
    });
    const unsavedPatch = collectCurrentSubtabPatch();
    state.config = { ...state.config, ...unsavedPatch, activeLoras: optimized };
    renderSettings();
    try {
      const saved = await api('/v1/config', { method: 'PUT', body: JSON.stringify({ activeLoras: optimized }) });
      state.config = { ...state.config, ...(saved.config || {}), ...unsavedPatch, activeLoras: saved.config?.activeLoras || optimized };
      toast(changed > 0
        ? 'RTX 5080 LoRA optimizasyonu kaydedildi (' + changed + ' ayar güncellendi — NSFW LoRA\'lar CLIP=0 ile yalnızca açık sahnelerde yüklenir).'
        : 'LoRA ayarlarınız zaten RTX 5080 VRAM & Krea 2 CLIP için optimize durumda.');
    } catch (e) {
      toast('Kaydetme hatası: ' + (e.message || e), 5500);
    }
  });

  document.getElementById('btnRefreshLoras')?.addEventListener('click', async () => {
    try {
      const r = await api('/v1/loras?refresh=1');
      state.loras = r.loras || [];
      renderSettings();
      toast(state.loras.length + ' LoRA listelendi.');
    } catch (e) {
      toast('LoRA listesi alınamadı: ' + (e.message || e), 5500);
    }
  });

  document.getElementById('btnAddLora')?.addEventListener('click', () => {
    const name = document.getElementById('selAddLora').value;
    if (!name) return;
    const list = Array.isArray(state.config.activeLoras) ? [...state.config.activeLoras] : [];
    if (!list.some((x) => x.name === name)) {
      const isNsfwLora = /snofs|expressiveh|nsfw|explicit|nudity|nude|hentai|sex/i.test(name);
      list.push({
        id: 'lora_' + Date.now(),
        name,
        enabled: true,
        strengthModel: 0.75,
        strengthClip: (isNsfwLora || /refusal/i.test(name)) ? 0 : 0.7,
        triggerWords: '',
        applyTo: isNsfwLora ? 'nsfw_only' : 'all',
      });
      state.config.activeLoras = list;
      renderSettings();
    }
  });

  document.querySelectorAll('.btnDelLora').forEach((btn) => btn.addEventListener('click', () => {
    const idx = Number(btn.dataset.idx);
    state.config.activeLoras = (state.config.activeLoras || []).filter((_, i) => i !== idx);
    renderSettings();
  }));

  document.getElementById('btnSaveConfig')?.addEventListener('click', async () => {
    const patch = collectCurrentSubtabPatch();
    const merged = { ...state.config, ...patch };
    try {
      const res = await api('/v1/config', { method: 'PUT', body: JSON.stringify(merged) });
      state.config = res.config || merged;
      updateQuickImgToggleUi();
      state.diag = await api('/v1/diagnostics').catch(() => state.diag);
      renderSettings();
      toast('Krea 2 ayarları kaydedildi.');
    } catch (e) { toast('Kaydetme hatası: ' + e.message, 5000); }
  });
}

/* ===================== LORE STÜDYO & SILLYTAVERN WORLD INFO ===================== */
const ST_POSITIONS = [
  [0, '0 · Karakter Öncesi (Before Char)'],
  [1, '1 · Karakter Sonrası (After Char)'],
  [2, '2 · AN Üstü (ANTop)'],
  [3, '3 · AN Altı (ANBottom)'],
  [4, '4 · Belirli Derinlikte (@Depth)'],
  [5, '5 · Örnek Diyalog Üstü (EMTop)'],
  [6, '6 · Örnek Diyalog Altı (EMBottom)'],
  [7, '7 · Outlet'],
];

const ST_SELECTIVE_LOGIC = [
  [0, '0 · AND ANY (İkincilden biri)'],
  [1, '1 · NOT ALL (Hepsi yoksa)'],
  [2, '2 · NOT ANY (Hiçbiri yoksa)'],
  [3, '3 · AND ALL (Hepsi varsa)'],
];

function loreWordCount(t) {
  return String(t || '').trim() ? String(t || '').trim().split(/\\s+/).length : 0;
}

function loreEstTokens(t) {
  return Math.ceil(String(t || '').length / 3.8);
}

function parseLoreGuideSectionsLocal(content) {
  const lines = String(content || '').split(/\\r?\\n/);
  const found = [];
  const re = /^(?:#{1,4}\\s*)?(?:KISIM|BÖLÜM|BOLUM|PART|SECTION)\\s+([IVXLCDM]+|\\d+)\\s*[:\\-–—.]\\s*(.+)$/i;
  for (const line of lines) {
    const m = line.trim().match(re);
    if (m) found.push({ index: found.length, code: 'KISIM ' + m[1], title: m[2].trim() });
  }
  return found;
}

function getBookName(book) {
  return String(book?.bookName || book?.name || 'Lorebook');
}

function getBookEntries(book) {
  if (!book) return [];
  if (Array.isArray(book.entries)) return book.entries;
  if (book.worldInfo && book.worldInfo.entries && typeof book.worldInfo.entries === 'object') {
    return Object.values(book.worldInfo.entries);
  }
  return [];
}

function bookEntriesToStJson(entriesArr) {
  const mapped = {};
  (entriesArr || []).forEach((e, idx) => {
    mapped[String(idx)] = { ...e, uid: idx, displayIndex: idx };
  });
  return { entries: mapped };
}

function simulateSTTriggersLocal(entriesObj, testText) {
  const entries = Object.values(entriesObj || {});
  const textLower = String(testText || '').toLowerCase();
  const matchedUids = new Set();
  const reasons = {};
  const matchKey = (hay, k, whole, cs) => {
    const kw = String(k || '').trim();
    if (!kw) return false;
    const h = cs ? hay : hay.toLowerCase();
    const n = cs ? kw : kw.toLowerCase();
    if (!whole) return h.includes(n);
    const escRe = n.replace(/[.*+?^\\$\\{\\}()|[\\]\\\\]/g, '\\\\$&');
    return new RegExp('(^|[^\\\\p{L}\\\\p{N}_])' + escRe + '($|[^\\\\p{L}\\\\p{N}_])', 'iu').test(h);
  };
  const passesSecondary = (hay, entry) => {
    const sec = (entry.keysecondary || []).filter((x) => String(x || '').trim());
    if (!entry.selective || !sec.length) return true;
    const hits = sec.map((k) => matchKey(hay, k, Boolean(entry.matchWholeWords), Boolean(entry.caseSensitive)));
    const logic = Number(entry.selectiveLogic || 0);
    if (logic === 0) return hits.some(Boolean);
    if (logic === 1) return !hits.every(Boolean);
    if (logic === 2) return !hits.some(Boolean);
    if (logic === 3) return hits.every(Boolean);
    return true;
  };
  for (const e of entries) {
    if (e.disable) continue;
    if (e.constant) {
      matchedUids.add(e.uid);
      reasons[e.uid] = 'Sabit (Constant)';
    } else if (textLower) {
      const hit = (e.key || []).find((k) => matchKey(testText, k, Boolean(e.matchWholeWords), Boolean(e.caseSensitive)));
      if (hit && passesSecondary(testText, e)) {
        matchedUids.add(e.uid);
        reasons[e.uid] = 'Anahtar: "' + hit + '"';
      }
    }
  }
  for (let pass = 1; pass <= 3; pass++) {
    let added = false;
    const corpus = entries
      .filter((e) => matchedUids.has(e.uid) && !e.preventRecursion)
      .map((e) => e.content || '')
      .join('\\n');
    if (!corpus) break;
    for (const e of entries) {
      if (e.disable || matchedUids.has(e.uid) || e.excludeRecursion) continue;
      const hit = (e.key || []).find((k) => matchKey(corpus, k, Boolean(e.matchWholeWords), Boolean(e.caseSensitive)));
      if (hit && passesSecondary(corpus, e)) {
        matchedUids.add(e.uid);
        reasons[e.uid] = 'Özyineleme Tur ' + pass + ' ("' + hit + '")';
        added = true;
      }
    }
    if (!added) break;
  }
  const active = entries.filter((e) => matchedUids.has(e.uid)).sort((a, b) => (Number(a.order) || 100) - (Number(b.order) || 100));
  const totalTokens = active.reduce((acc, e) => acc + loreEstTokens(e.content), 0);
  return { active, reasons, totalTokens };
}

function downloadJsonFile(filename, dataObj) {
  const blob = new Blob([JSON.stringify(dataObj, null, 2)], { type: 'application/json' });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = filename;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
}

function renderLore() {
  const root = document.getElementById('tab-lore');
  const data = state.loreData;
  if (!data) {
    root.innerHTML = '<div class="panel muted">Lore veritabanı yükleniyor... <button type="button" id="btnReloadLoreInit">Yenile</button></div>';
    document.getElementById('btnReloadLoreInit')?.addEventListener('click', async () => { await loadLoreData(); renderLore(); });
    return;
  }
  const stInfo = data.stWorldsInfo || {};
  const activeBooks = Array.isArray(stInfo.globalSelect)
    ? stInfo.globalSelect
    : (Array.isArray(stInfo.activeGlobalWorlds) ? stInfo.activeGlobalWorlds : []);
  const guides = data.guides || [];
  const projects = data.projects || [];
  const library = data.library || [];
  const stCharacters = data.stCharacters || [];
  const playerPersonas = data.playerPersonas || [];
  const activePlayerAvatar = data.activePlayerAvatar || '';
  const lmModels = (data.lmModels || []).map((m) => (typeof m === 'string' ? { id: m, state: '' } : m)).filter((m) => m && m.id);

  let html = '<div class="panel"><div class="row" style="justify-content:space-between;">' +
    '<div><strong>Sınırsız Omnibus Lore Stüdyo, World Info V3 &amp; ST Karakter/Oyuncu Kartı</strong>' +
    '<div class="muted">Evren ansiklopedisi üretin, SillyTavern World Info JSON&#39;a derleyin ve Krea 2 giyinik referanslı <span class="mono">SillyTavern Karakter / Oyuncu Kartı (.png)</span> oluşturup yeni sohbette doğrudan başlatın.</div></div>' +
    '<div class="row">' +
      '<span class="tag ' + (activeBooks.length ? 'ok' : 'warn') + '">ST Aktif: ' + (activeBooks.length ? esc(activeBooks.join(', ')) : 'Yok') + '</span>' +
      '<span class="tag ' + (stCharacters.length ? 'ok' : '') + '">Karakter: ' + stCharacters.length + '</span>' +
      '<span class="tag ' + (playerPersonas.length ? 'ok' : '') + '">Oyuncu: ' + playerPersonas.length + '</span>' +
      '<button type="button" id="btnRefreshLore">Lore Verisini Yenile</button>' +
    '</div>' +
  '</div></div>';

  html += '<div class="subtabs">' +
    '<button type="button" class="subtab ' + (state.loreSubtab === 'forge' ? 'active' : '') + '" data-lsub="forge">1. Üretim Atölyesi (' + projects.length + ')</button>' +
    '<button type="button" class="subtab ' + (state.loreSubtab === 'inspector' ? 'active' : '') + '" data-lsub="inspector">2. ST Girdi Denetleyici &amp; Test</button>' +
    '<button type="button" class="subtab ' + (state.loreSubtab === 'library' ? 'active' : '') + '" data-lsub="library">3. Lore Kütüphanesi (' + library.length + ')</button>' +
    '<button type="button" class="subtab ' + (state.loreSubtab === 'card' ? 'active' : '') + '" data-lsub="card">4. ST Karakter Kartı (' + stCharacters.length + ')</button>' +
    '<button type="button" class="subtab ' + (state.loreSubtab === 'guide' ? 'active' : '') + '" data-lsub="guide">5. Sistem Rehberi (' + guides.length + ')</button>' +
  '</div>';

  if (state.loreStatus) {
    html += '<div class="alert info">' + esc(state.loreStatus) + '</div>';
  }

  if (state.loreSubtab === 'forge') {
    const proj = projects.find((p) => p.id === state.loreProjectId) || null;
    const part = proj?.parts?.[state.lorePartIndex] || proj?.parts?.[0] || null;
    const totalWords = (proj?.parts || []).reduce((acc, p) => acc + loreWordCount(p.content), 0);
    const doneCount = (proj?.parts || []).filter((p) => p.content && p.content.trim().length > 40).length;

    html += '<div class="panel"><details ' + (!proj ? 'open' : '') + '><summary>+ Yeni Evren / Lore Projesi Başlat</summary>' +
      '<div class="grid2" style="margin-top:8px;">' +
        '<div><label>Evren / Lorebook Adı</label><input type="text" id="newLoreTitle" placeholder="Örn: Eldoria Gölgeleri" /></div>' +
        '<div><label>Sistem Rehberi Şablonu</label><select id="newLoreGuide">' +
          guides.map((g) => '<option value="' + esc(g.id) + '"' + (g.id === state.loreGuideId ? ' selected' : '') + '>' + esc(g.name) + '</option>').join('') +
        '</select></div>' +
      '</div>' +
      '<div style="margin-top:8px;"><label>Evren Tohumu (Yalnızca Evren · Kahraman veya Açılış Olayı Yazmadan)</label>' +
        '<textarea id="newLoreSeed" style="min-height:85px;" placeholder="Yalnızca evreni, coğrafyayı, devletleri ve güç/büyü yasalarını tarif edin (karakteri sonra Kart stüdyosunda ekleyeceksiniz). Örn: Büyünün kan ve borçla ödendiği, kıyı loncalarının kadim kiliseyle çekiştiği karanlık feodal evren..."></textarea></div>' +
      '<div class="row" style="margin-top:8px;">' +
        '<button type="button" class="primary" id="btnCreateLoreProject" ' + (state.loreRunning ? 'disabled' : '') + '>Projeyi Oluştur &amp; 10 Bölümlük Plan Çıkar</button>' +
        '<button type="button" id="btnCreateLoreProjectFast" ' + (state.loreRunning ? 'disabled' : '') + '>Hızlı Oluştur (Ön Plan Atla)</button>' +
      '</div>' +
    '</details></div>';

    if (proj) {
      html += '<div class="panel"><div class="row" style="justify-content:space-between;">' +
        '<div class="row">' +
          '<select id="selLoreProject" style="width:auto;min-width:210px;">' +
            projects.map((p) => '<option value="' + esc(p.id) + '"' + (p.id === proj.id ? ' selected' : '') + '>' + esc(p.title) + ' (' + (p.parts || []).filter((x) => x.content).length + '/' + (p.parts || []).length + ')</option>').join('') +
          '</select>' +
          '<select id="selLoreLmModel" style="width:auto;min-width:190px;">' +
            (lmModels.length
              ? lmModels.map((m) => '<option value="' + esc(m.id) + '"' + (m.id === state.loreLmModel ? ' selected' : '') + '>LM: ' + esc(m.id) + (m.state === 'loaded' ? ' (yüklü)' : '') + '</option>').join('')
              : '<option value="">LM Studio (Aktif Model)</option>') +
          '</select>' +
          '<select id="selLoreMode" style="width:auto;">' +
            '<option value="step"' + (state.loreMode === 'step' ? ' selected' : '') + '>Adım Adım Onay Modu</option>' +
            '<option value="auto"' + (state.loreMode === 'auto' ? ' selected' : '') + '>Tam Otomatik (Tüm Bölümler)</option>' +
          '</select>' +
        '</div>' +
        '<div class="row">' +
          '<span class="tag ok">' + doneCount + '/' + (proj.parts?.length || 0) + ' Bölüm · ~' + totalWords + ' kelime</span>' +
          (state.loreRunning
            ? '<button type="button" class="danger" id="btnStopLoreRun">Duraklat</button>'
            : '<button type="button" class="primary" id="btnRunAllParts">Kalan Tüm Bölümleri Üret</button>') +
          '<button type="button" id="btnCompileLoreLlm" ' + (state.loreRunning || !doneCount ? 'disabled' : '') + '>ST Lorebook Derle (LLM)</button>' +
          '<button type="button" id="btnCompileLoreFast" ' + (state.loreRunning || !doneCount ? 'disabled' : '') + '>Hızlı Derle</button>' +
          '<button type="button" class="danger" id="btnDeleteLoreProject" ' + (state.loreRunning ? 'disabled' : '') + '>Projeyi Sil</button>' +
        '</div>' +
      '</div>' +
      '<details style="margin-top:8px;"><summary>Tutarlılık Çapası (Continuity Anchor) &amp; Evren Tohumu</summary>' +
        '<div class="grid2" style="margin-top:8px;">' +
          '<div><label>Evren Tohumu (Saf Dünya Konsepti)</label><textarea id="editProjSeed">' + esc(proj.seedPrompt || '') + '</textarea></div>' +
          '<div><label>Tutarlılık Çapası (Devletler, Kurallar, Tarihçe &amp; Kurumlar — Kahraman Dayatmaz)</label><textarea id="editProjAnchor">' + esc(proj.continuityAnchor || '') + '</textarea></div>' +
        '</div>' +
        '<div style="margin-top:6px;"><button type="button" id="btnSaveProjMeta">Proje Bilgilerini Kaydet</button></div>' +
      '</details></div>';

      html += '<div class="lore-split">' +
        '<div class="panel" style="padding:8px;">' +
          '<label style="margin:4px 4px 8px;">Bölüm Haritası (' + (proj.parts?.length || 0) + ')</label>' +
          (proj.parts || []).map((p, idx) => {
            const active = idx === state.lorePartIndex;
            const stTag = p.status === 'approved' ? '<span class="tag ok">Onaylı</span>' : (p.content ? '<span class="tag warn">Taslak</span>' : '<span class="tag">Bekliyor</span>');
            return '<div class="outfit-row ' + (active ? 'active' : '') + '" data-pidx="' + idx + '" style="margin-bottom:6px;cursor:pointer;flex-direction:column;gap:4px;">' +
              '<div class="row" style="justify-content:space-between;width:100%;"><strong>Kısım ' + (idx + 1) + '</strong>' + stTag + '</div>' +
              '<div class="muted" style="font-size:11px;">' + esc(p.title) + '</div>' +
              (p.content ? '<div class="muted" style="font-size:10px;">' + loreWordCount(p.content) + ' kelime</div>' : '') +
            '</div>';
          }).join('') +
        '</div>' +
        '<div class="panel">' +
          (part ? (
            '<div class="row" style="justify-content:space-between;margin-bottom:8px;">' +
              '<div><strong>Kısım ' + (state.lorePartIndex + 1) + ' — ' + esc(part.title) + '</strong>' +
              '<div class="muted">' + loreWordCount(part.content) + ' kelime · ~' + loreEstTokens(part.content) + ' token · Durum: ' + esc(part.status || 'pending') + '</div></div>' +
              '<div class="row">' +
                '<button type="button" class="primary" id="btnGenThisPart" ' + (state.loreRunning ? 'disabled' : '') + '>' + (part.content ? 'Yeniden Üret' : 'Bu Bölümü Üret') + '</button>' +
                '<button type="button" id="btnExpandThisPart" ' + (state.loreRunning || !part.content ? 'disabled' : '') + '>2x Derinleştir</button>' +
                '<button type="button" id="btnApproveNextPart" ' + (state.loreRunning || !part.content ? 'disabled' : '') + '>Onayla &amp; Sonraki</button>' +
              '</div>' +
            '</div>' +
            '<div style="margin-bottom:8px;"><label>Bu Bölüm İçin Ek Yönlendirme (İsteğe Bağlı)</label>' +
              '<input type="text" id="inPartCustomNote" placeholder="Örn: Yeraltı köle ticareti ve büyü bedelini ekstra ayrıntılandır..." /></div>' +
            '<label>Bölüm İçeriği (Serbestçe Düzenleyebilirsiniz)</label>' +
            '<textarea id="txtPartContent" style="min-height:380px;line-height:1.5;">' + esc(part.content || '') + '</textarea>' +
            '<div class="row" style="margin-top:8px;justify-content:space-between;">' +
              '<span class="muted">Çıktı uzunluk limiti kapalıdır; her bölüm bağımsız tam kapasiteyle üretilir.</span>' +
              '<button type="button" id="btnSavePartText">Metni Kaydet</button>' +
            '</div>'
          ) : '<div class="muted">Bölüm seçin.</div>') +
        '</div>' +
      '</div>';
    } else {
      html += '<div class="panel muted">Henüz Lore projesi yok. Yukarıdan giriş cümlesini yazıp yeni proje oluşturun.</div>';
    }
  } else if (state.loreSubtab === 'inspector') {
    const book = library.find((b) => b.id === state.loreBookId) || library[0] || null;
    if (!book) {
      html += '<div class="panel muted">Kütüphanede henüz derlenmiş SillyTavern Lorebook yok. Önce Üretim Atölyesinde lore üretip derleyin veya Kütüphaneden JSON içe aktarın.</div>';
    } else {
      const entriesArr = [...getBookEntries(book)].sort((a, b) => (Number(a.order) || 100) - (Number(b.order) || 100));
      const q = state.loreSearch.trim().toLowerCase();
      const filtered = q
        ? entriesArr.filter((e) => (e.comment || '').toLowerCase().includes(q) || (e.key || []).join(' ').toLowerCase().includes(q) || (e.content || '').toLowerCase().includes(q))
        : entriesArr;
      let curEntry = entriesArr.find((e) => String(e.uid) === String(state.loreEntryUid)) || filtered[0] || entriesArr[0] || null;
      if (curEntry) state.loreEntryUid = curEntry.uid;
      const bName = getBookName(book);
      const isActive = activeBooks.includes(bName) || Boolean(book.isActiveInST);

      html += '<div class="panel"><div class="row" style="justify-content:space-between;">' +
        '<div class="row">' +
          '<select id="selInspBook" style="width:auto;min-width:220px;">' +
            library.map((b) => '<option value="' + esc(b.id) + '"' + (b.id === book.id ? ' selected' : '') + '>' + esc(getBookName(b)) + ' (' + getBookEntries(b).length + ' girdi)</option>').join('') +
          '</select>' +
          (isActive ? '<span class="tag ok">ST&#39;de Aktif</span>' : '<span class="tag">Pasif</span>') +
        '</div>' +
        '<div class="row">' +
          '<button type="button" class="primary" id="btnInspActivate">SillyTavern&#39;da Tek Tıkla Aktif Et</button>' +
          '<button type="button" class="primary" id="btnInspOpenCard" style="background:#0f766e;border-color:#14b8a6;">ST Karakter Kartı Oluştur</button>' +
          '<button type="button" id="btnInspAddEntry">+ Yeni Girdi</button>' +
          '<button type="button" id="btnInspExportJson">JSON İndir</button>' +
          '<button type="button" id="btnInspSaveBook">Kitabı Kaydet</button>' +
        '</div>' +
      '</div></div>';

      html += '<div class="lore-split">' +
        '<div class="panel" style="padding:8px;">' +
          '<input type="text" id="inInspSearch" value="' + esc(state.loreSearch) + '" placeholder="Girdi / anahtar ara..." style="margin-bottom:8px;" />' +
          '<div style="max-height:540px;overflow-y:auto;">' +
            filtered.map((e) => {
              const sel = curEntry && String(curEntry.uid) === String(e.uid);
              return '<div class="outfit-row ' + (sel ? 'active' : '') + '" data-euid="' + esc(e.uid) + '" style="margin-bottom:5px;cursor:pointer;flex-direction:column;gap:3px;">' +
                '<div class="row" style="justify-content:space-between;width:100%;"><strong>' + esc(e.comment || ('Girdi #' + e.uid)) + '</strong>' +
                  (e.constant ? '<span class="tag ok">Sabit</span>' : '<span class="tag">O:' + esc(e.order) + '</span>') +
                '</div>' +
                '<div class="muted" style="font-size:11px;word-break:break-word;">' + esc((e.key || []).slice(0, 5).join(', ') || '(Anahtarsız)') + '</div>' +
              '</div>';
            }).join('') +
          '</div>' +
        '</div>' +
        '<div class="panel">' +
          (curEntry ? (
            '<div class="row" style="justify-content:space-between;margin-bottom:8px;">' +
              '<strong>Girdi #' + esc(curEntry.uid) + ' Düzenleyici</strong>' +
              '<button type="button" class="danger" id="btnInspDelEntry">Bu Girdiyi Sil</button>' +
            '</div>' +
            '<div class="grid2">' +
              '<div><label>Başlık (comment)</label><input type="text" id="efComment" value="' + esc(curEntry.comment || '') + '" /></div>' +
              '<div><label>Sıra (order) / Derinlik (depth)</label><div class="row"><input type="number" id="efOrder" value="' + esc(curEntry.order ?? 100) + '" style="width:90px;" /><input type="number" id="efDepth" value="' + esc(curEntry.depth ?? 4) + '" style="width:80px;" /></div></div>' +
              '<div><label>Birincil Anahtarlar (key · virgülle, Türkçe kök önerilir)</label><input type="text" id="efKeys" value="' + esc((curEntry.key || []).join(', ')) + '" /></div>' +
              '<div><label>İkincil Anahtarlar (keysecondary)</label><input type="text" id="efKeys2" value="' + esc((curEntry.keysecondary || []).join(', ')) + '" /></div>' +
              '<div><label>Enjeksiyon Konumu (position 0-7)</label><select id="efPosition">' +
                ST_POSITIONS.map(([v, lbl]) => '<option value="' + v + '"' + (Number(curEntry.position) === v ? ' selected' : '') + '>' + esc(lbl) + '</option>').join('') +
              '</select></div>' +
              '<div><label>Seçici Mantık (selectiveLogic)</label><select id="efSelLogic">' +
                ST_SELECTIVE_LOGIC.map(([v, lbl]) => '<option value="' + v + '"' + (Number(curEntry.selectiveLogic) === v ? ' selected' : '') + '>' + esc(lbl) + '</option>').join('') +
              '</select></div>' +
              '<div><label>Sticky / Cooldown / Olasılık (%)</label><div class="row">' +
                '<input type="number" id="efSticky" value="' + esc(curEntry.sticky ?? 0) + '" style="width:70px;" title="Sticky" />' +
                '<input type="number" id="efCooldown" value="' + esc(curEntry.cooldown ?? 0) + '" style="width:70px;" title="Cooldown" />' +
                '<input type="number" id="efProb" value="' + esc(curEntry.probability ?? 100) + '" style="width:70px;" title="Probability" />' +
              '</div></div>' +
              '<div><label>Rol (@Depth Role)</label><select id="efRole">' +
                '<option value=""' + (curEntry.role === null || curEntry.role === undefined ? ' selected' : '') + '>Varsayılan (null)</option>' +
                '<option value="0"' + (curEntry.role === 0 ? ' selected' : '') + '>0 · System</option>' +
                '<option value="1"' + (curEntry.role === 1 ? ' selected' : '') + '>1 · User</option>' +
                '<option value="2"' + (curEntry.role === 2 ? ' selected' : '') + '>2 · Assistant</option>' +
              '</select></div>' +
            '</div>' +
            '<div class="row" style="margin:8px 0;">' +
              '<label style="display:inline-flex;align-items:center;gap:5px;"><input type="checkbox" id="efConstant" ' + (curEntry.constant ? 'checked' : '') + ' /> Sabit (Constant)</label>' +
              '<label style="display:inline-flex;align-items:center;gap:5px;"><input type="checkbox" id="efDisable" ' + (curEntry.disable ? 'checked' : '') + ' /> Devre Dışı</label>' +
              '<label style="display:inline-flex;align-items:center;gap:5px;"><input type="checkbox" id="efWhole" ' + (curEntry.matchWholeWords ? 'checked' : '') + ' /> Tam Kelime (Türkçede kapalı önerilir)</label>' +
              '<label style="display:inline-flex;align-items:center;gap:5px;"><input type="checkbox" id="efExclRec" ' + (curEntry.excludeRecursion ? 'checked' : '') + ' /> Özyineleme Hariç</label>' +
              '<label style="display:inline-flex;align-items:center;gap:5px;"><input type="checkbox" id="efPrevRec" ' + (curEntry.preventRecursion ? 'checked' : '') + ' /> Özyineleme Tetikleme</label>' +
            '</div>' +
            '<label>Girdi İçeriği (content · ~' + loreEstTokens(curEntry.content) + ' token)</label>' +
            '<textarea id="efContent" style="min-height:220px;line-height:1.5;">' + esc(curEntry.content || '') + '</textarea>' +
            '<div class="row" style="margin-top:8px;"><button type="button" class="primary" id="btnApplyEntryEdit">Girdiyi Güncelle &amp; Kaydet</button></div>'
          ) : '<div class="muted">Girdi bulunamadı.</div>') +
          '<hr style="border:none;border-top:1px solid var(--border);margin:14px 0;" />' +
          '<strong>Canlı Tetikleme Simülatörü (Türkçe Kök + Özyineleme)</strong>' +
          '<div class="row" style="margin-top:6px;">' +
            '<input type="text" id="inLoreTestText" value="' + esc(state.loreTestText) + '" placeholder="Örnek RP mesajı yazın (örn: Prensesin mühürlü kılıcıyla zindana indik)..." style="flex:1;" />' +
            '<button type="button" class="primary" id="btnRunLoreSim">Test Et</button>' +
          '</div>' +
          (state.loreSimResult ? (
            '<div style="margin-top:8px;padding:8px;border:1px solid var(--border);border-radius:6px;background:rgba(11,14,20,0.6);">' +
              '<div class="muted" style="margin-bottom:6px;">Tetiklenen: <strong>' + state.loreSimResult.active.length + '</strong> girdi · Toplam ~<strong>' + state.loreSimResult.totalTokens + '</strong> token</div>' +
              state.loreSimResult.active.map((e) => '<div style="margin-bottom:3px;"><span class="tag ok">' + esc(state.loreSimResult.reasons[e.uid]) + '</span> <strong>' + esc(e.comment) + '</strong> <span class="muted">(~' + loreEstTokens(e.content) + ' tok)</span></div>').join('') +
            '</div>'
          ) : '') +
        '</div>' +
      '</div>';
    }
  } else if (state.loreSubtab === 'library') {
    html += '<div class="panel"><div class="row" style="justify-content:space-between;">' +
      '<div><strong>SillyTavern Lore Kütüphanesi</strong>' +
      '<div class="muted">ST Worlds klasörü: <span class="mono">' + esc(stInfo.worldsDir || 'Bulunamadı') + '</span></div></div>' +
      '<div class="row">' +
        '<input type="file" id="inImportLoreJson" accept=".json" style="display:none;" />' +
        '<button type="button" id="btnImportLoreJson">JSON Lorebook İçe Aktar</button>' +
      '</div>' +
    '</div></div>';

    if (!library.length) {
      html += '<div class="panel muted">Kütüphane boş. Üretim Atölyesinden yeni bir evren derleyin veya ST World Info JSON dosyası yükleyin.</div>';
    } else {
      html += '<div class="grid">';
      for (const book of library) {
        const bEntries = getBookEntries(book);
        const entryCount = bEntries.length;
        const tokCount = Number(book.estimatedTokens) || bEntries.reduce((acc, e) => acc + loreEstTokens(e.content), 0);
        const bName = getBookName(book);
        const active = activeBooks.includes(bName) || Boolean(book.isActiveInST);
        const isExt = book.sourceOrigin === 'st_folder' || Boolean(book.externalFromST);
        const linkedCards = Array.isArray(book.linkedCards) ? book.linkedCards : [];
        html += '<div class="card">' +
          '<div class="row" style="justify-content:space-between;">' +
            '<strong>' + esc(bName) + '</strong>' +
            '<div class="row">' +
              (linkedCards.length ? '<span class="tag ok">ST Kartı: ' + esc(linkedCards[0].name) + '</span>' : '') +
              (active ? '<span class="tag ok">ST Aktif</span>' : '<span class="tag">Hazır</span>') +
            '</div>' +
          '</div>' +
          '<div class="muted">' + entryCount + ' girdi · ~' + tokCount + ' token · ' + (isExt ? 'ST worlds/ klasöründen' : 'Lore Stüdyo') + '</div>' +
          (book.description ? '<div class="muted" style="font-size:11px;">' + esc(book.description).slice(0, 140) + '</div>' : '') +
          '<div class="row">' +
            '<button type="button" class="primary btnLibActExcl" data-bid="' + esc(book.id) + '">Tek Tıkla Aktif Et</button>' +
            '<button type="button" class="primary btnLibOpenCard" data-bid="' + esc(book.id) + '" style="background:#0f766e;border-color:#14b8a6;">' + (linkedCards.length ? 'ST Kartını Düzenle' : 'ST Karakter Kartı Oluştur') + '</button>' +
            (active
              ? '<button type="button" class="btnLibDeact" data-bid="' + esc(book.id) + '">Devre Dışı Bırak</button>'
              : '<button type="button" class="btnLibActAdd" data-bid="' + esc(book.id) + '">Aktife Ekle</button>') +
          '</div>' +
          '<div class="row">' +
            '<button type="button" class="btnLibInspect" data-bid="' + esc(book.id) + '">Girdileri İncele</button>' +
            '<button type="button" class="btnLibExport" data-bid="' + esc(book.id) + '">JSON İndir</button>' +
            (!isExt ? '<button type="button" class="danger btnLibDel" data-bid="' + esc(book.id) + '">Sil</button>' : '') +
          '</div>' +
        '</div>';
      }
      html += '</div>';
    }
  } else if (state.loreSubtab === 'card') {
    const cardBook = library.find((b) => b.id === state.cardBookId) || library.find((b) => b.id === state.loreBookId) || library[0] || null;
    if (cardBook && !state.cardBookId) state.cardBookId = cardBook.id;
    const cardBookName = cardBook ? getBookName(cardBook) : '';
    const linkedForBook = cardBookName
      ? stCharacters.filter((c) => String(c.linkedWorld || '').toLowerCase() === String(cardBookName).toLowerCase())
      : [];
    const draft = state.cardDraft;
    const curMode = state.cardMode === 'narrator' ? 'narrator' : (state.cardMode === 'player' ? 'player' : 'focal');
    const isCardActionBusy = Boolean(state.cardBusy || state.cardPortraitBusy);

    html += '<div class="panel">' +
      '<div class="row" style="justify-content:space-between;margin-bottom:8px;">' +
        '<div><strong>SillyTavern Karakter, Oyuncu (Persona) &amp; Rol Kartı Oluşturucu (.png · Krea 2 Paylaşımlı Referans)</strong>' +
        '<div class="muted">Karakter veya <strong>Oyuncu ({{user}})</strong> kartları Krea 2 ile 640×1152 tam boy giyinik referans olarak çizilir; hikâyenin 1. turunda kıyafet sabit kalıyorsa aynı görsel doğrudan sahneye referans verilir. Oyuncu kartları kaydedildiğinde SillyTavern&#39;da otomatik aktif <span class="mono">{{user}}</span> yapılır.</div></div>' +
      '</div>' +
      (!cardBook ? '<div class="muted">Önce bir Lorebook derleyin veya Kütüphaneye içe aktarın.</div>' : (
        '<div class="grid2" style="margin-bottom:10px;">' +
          '<div><label>Kaynak Lorebook (Evren)</label><select id="selCardBook">' +
            library.map((b) => '<option value="' + esc(b.id) + '"' + (b.id === cardBook.id ? ' selected' : '') + '>' + esc(getBookName(b)) + ' (' + getBookEntries(b).length + ' girdi)</option>').join('') +
          '</select></div>' +
          '<div><label>Kart Tipi</label><select id="selCardMode">' +
            '<option value="focal"' + (curMode === 'focal' ? ' selected' : '') + '>Evrende Karakter &amp; Rol Oluştur (AI Karakter · Önerilen)</option>' +
            '<option value="player"' + (curMode === 'player' ? ' selected' : '') + '>Oyuncu Kartı / Ana Karakterim (ST Persona — {{user}})</option>' +
            '<option value="narrator"' + (curMode === 'narrator' ? ' selected' : '') + '>Evren Anlatıcısı / Hardcore RPG GM</option>' +
          '</select></div>' +
          '<div><label>LM Studio Modeli (Taslak için)</label><select id="selCardModel">' +
            '<option value="">Aktif / Varsayılan LM Studio Modeli</option>' +
            lmModels.map((m) => '<option value="' + esc(m.id) + '"' + (state.loreLmModel === m.id ? ' selected' : '') + '>' + esc(m.id) + '</option>').join('') +
          '</select></div>' +
        '</div>' +
        '<div style="margin-bottom:10px;">' +
          '<label>Karakter / Oyuncu Konsepti &amp; Bu Evrendeki Rolü (İsteğe Bağlı)</label>' +
          '<textarea id="cfConcept" style="min-height:60px;" placeholder="Örn: Başkentteki Demir Loncası&#39;na borçlu, yasak mühür kırabilen yarı-elf sürgün bir simyacı... (Boş bırakırsanız LLM seçili evrene organik bir rol ve başlangıç karakteri türetir)">' + esc(state.cardConcept || '') + '</textarea>' +
        '</div>' +
        '<div class="row">' +
          '<button type="button" class="primary" id="btnCardGenLlm"' + (isCardActionBusy ? ' disabled' : '') + '>LLM ile Kart Taslağı Üret</button>' +
          '<button type="button" id="btnCardGenFast"' + (isCardActionBusy ? ' disabled' : '') + '>Anında Hızlı Çıkar (LLM&#39;siz)</button>' +
          (linkedForBook.length && curMode !== 'player' ? '<button type="button" id="btnCardLoadExisting">Mevcut ST Kartını Yükle (' + esc(linkedForBook[0].name) + ')</button>' : '') +
        '</div>'
      )) +
      (state.cardStatus ? '<div class="alert info" style="margin-top:8px;">' + esc(state.cardStatus) + '</div>' : '') +
      (state.cardLastSaved ? (
        '<div class="alert ok" style="margin-top:8px;">' +
          (state.cardLastSaved.cardMode === 'player'
            ? '<strong>Oyuncu Persona kaydedildi ve ST ana karakteri ({{user}}) yapıldı: ' + esc(state.cardLastSaved.name) + '</strong> (' + esc(state.cardLastSaved.avatarFilename) + ')<br>' +
              'SillyTavern&#39;da bu karakter artık aktif <span class="mono">{{user}}</span> olarak seçilidir; dilediğiniz evren/GM kartıyla sohbete başladığınızda görsel referansınız doğrudan aktarılır!'
            : '<strong>SillyTavern&#39;a kaydedildi: ' + esc(state.cardLastSaved.name) + '</strong> (' + esc(state.cardLastSaved.avatarFilename) + ') · Bağlı Lorebook: <span class="mono">' + esc(state.cardLastSaved.linkedWorld) + '</span><br>' +
              'Yeni hikâyeyi başlatmak için SillyTavern&#39;de sayfayı yenileyin ve <strong>' + esc(state.cardLastSaved.name) + '</strong> kartına tıklayın!'
          ) +
        '</div>'
      ) : '') +
    '</div>';

    if (draft) {
      const savedMode = state.cardLastSaved?.cardMode || curMode;
      const existingAvatar = state.cardLastSaved?.avatarFilename || (curMode !== 'player' ? linkedForBook[0]?.avatarFilename : '') || '';
      const scopeQuery = savedMode === 'player' ? '?scope=persona&t=' : '?t=';
      const previewDataUrl = state.cardPortraitPreview?.pngBase64
        ? ('data:image/png;base64,' + state.cardPortraitPreview.pngBase64)
        : '';
      const altList = Array.isArray(draft.alternate_greetings) ? draft.alternate_greetings : [];
      const wearCsv = Array.isArray(draft.initial_wear_pieces) ? draft.initial_wear_pieces.join(', ') : String(draft.initial_wear_pieces || '');

      html += '<div class="lore-split">' +
        '<div class="panel" style="display:flex;flex-direction:column;gap:10px;">' +
          '<strong>Kart Kapağı &amp; ST Kayıt Seçenekleri</strong>' +
          (previewDataUrl
            ? '<img src="' + previewDataUrl + '" alt="' + esc(draft.name) + '" style="width:100%;aspect-ratio:9/16;object-fit:cover;border-radius:8px;border:1px solid var(--ok);" />' +
              '<div class="tag ok" style="text-align:center;">Krea 2 Görseli Hazır' + (state.cardPortraitPreview?.isClothedRef ? ' · İlk Tur Paylaşımlı Referans' : '') + ' (' + Math.round((state.cardPortraitPreview?.durationMs || 0) / 1000) + 's)</div>'
            : existingAvatar
              ? '<img src="/v1/lore/character-card/png/' + encodeURIComponent(existingAvatar) + scopeQuery + Date.now() + '" alt="' + esc(draft.name) + '" style="width:100%;aspect-ratio:9/16;object-fit:cover;border-radius:8px;border:1px solid var(--border);" />'
              : '<div style="width:100%;aspect-ratio:2/3;border-radius:8px;border:1px dashed var(--border);display:flex;flex-direction:column;align-items:center;justify-content:center;padding:16px;text-align:center;background:#0b0e14;">' +
                  '<div style="font-size:15px;font-weight:700;color:#fbbf24;margin-bottom:6px;">' + esc(draft.name || 'Karakter Kartı') + '</div>' +
                  '<div class="muted" style="font-size:11px;">' + (state.cardPortraitBusy ? 'Krea 2 görseli çiziyor... Lütfen bekleyin.' : 'Krea 2 ile giyinik tam boy referans çizin veya kaydederken otomatik üretmesini bekleyin.') + '</div>' +
                '</div>') +
          '<button type="button" class="primary" id="btnCardGenPortrait"' + (isCardActionBusy ? ' disabled' : '') + ' style="background:#7c3aed;border-color:#a78bfa;">' +
            (state.cardPortraitBusy
              ? 'Krea 2 Çiziyor (Tamamlanana Kadar Bekleniyor)...'
              : (curMode === 'narrator' ? 'Krea 2 ile Kapak Çiz &amp; Önizle' : 'Krea 2 ile Giyinik Görsel Çiz &amp; Önizle')) +
          '</button>' +
          '<div class="muted" style="font-size:11px;">Bağlı Lorebook: <span class="mono" style="color:#34d399;">' + esc(cardBookName) + '</span></div>' +
          '<label style="display:flex;align-items:flex-start;gap:6px;cursor:pointer;font-size:12px;">' +
            '<input type="checkbox" id="chkCardGenPortrait" ' + (state.cardGenPortrait ? 'checked' : '') + ' style="width:auto;margin-top:2px;" />' +
            '<span><strong>Önizleme Yoksa Kaydederken Krea 2 Üret &amp; Bekle</strong><br><span class="muted" style="font-size:11px;">Krea 2 bitene kadar kart kaydedilmez; görsel hazır olduğunda ilk turda doğrudan sahneye bağlanır.</span></span>' +
          '</label>' +
          (curMode !== 'player' ? (
            '<label style="display:flex;align-items:flex-start;gap:6px;cursor:pointer;font-size:12px;">' +
              '<input type="checkbox" id="chkCardAlsoGlobal" ' + (state.cardAlsoGlobal ? 'checked' : '') + ' style="width:auto;margin-top:2px;" />' +
              '<span><strong>Lorebook&#39;u Ayrıca Global Aktif Et</strong><br><span class="muted" style="font-size:11px;">Kapalı olsa bile kart kendi sohbetinde Lorebook&#39;u <span class="mono">extensions.world</span> ile otomatik açar.</span></span>' +
            '</label>'
          ) : '') +
          '<button type="button" class="primary" id="btnCardSaveST"' + (isCardActionBusy ? ' disabled' : '') + ' style="padding:10px;font-size:13px;">' +
            (state.cardBusy
              ? 'Kaydediliyor (Krea 2 bekleniyor)...'
              : (curMode === 'player'
                  ? 'Oyuncu Kartını Kaydet &amp; ST Ana Karakteri ({{user}}) Yap'
                  : 'SillyTavern&#39;a Kartı Kaydet &amp; Bağla (.png)')) +
          '</button>' +
          (existingAvatar
            ? '<a class="btn" href="/v1/lore/character-card/png/' + encodeURIComponent(existingAvatar) + (savedMode === 'player' ? '?scope=persona&download=1' : '?download=1') + '" style="text-align:center;text-decoration:none;padding:7px;border:1px solid var(--border);border-radius:6px;color:var(--text);font-size:12px;">Kaydedilen .PNG Kartı İndir</a>'
            : '') +
          '<button type="button" id="btnCardExportJson">V2 JSON İndir</button>' +
        '</div>' +
        '<div class="panel" style="display:flex;flex-direction:column;gap:10px;">' +
          '<div class="grid2">' +
            '<div><label>Karakter / Oyuncu Adı (SillyTavern listesinde görünür)</label><input type="text" id="cfName" value="' + esc(draft.name || '') + '" /></div>' +
            '<div><label>Etiketler (virgülle)</label><input type="text" id="cfTags" value="' + esc((draft.tags || []).join(', ')) + '" /></div>' +
          '</div>' +
          (curMode !== 'narrator' && draft.initial_power_tier ? (
            '<div class="xp-box" style="margin-bottom:2px;">' +
              '<div class="row" style="justify-content:space-between;align-items:center;">' +
                '<div class="row" style="gap:6px;">' +
                  '<span class="tag ' + (Number(draft.initial_power_tier) >= 3 ? 'warn' : '') + '">Hakem Başlangıç Gücü: ' + esc(draft.initial_power_tier) + '/5 (' + esc(draft.initial_combat_role || 'civilian') + ')</span>' +
                  '<span class="tag ok">Lore &amp; Vasıf Analizli</span>' +
                '</div>' +
                (draft.initial_power_basis ? '<span class="muted" style="font-size:11px;">' + esc(draft.initial_power_basis) + '</span>' : '') +
              '</div>' +
              (Array.isArray(draft.initial_skills) && draft.initial_skills.length
                ? '<div class="row" style="gap:5px;flex-wrap:wrap;">' +
                    draft.initial_skills.map((s) => '<span class="skill-chip">' + esc(s.name) + ' <span class="lv">' + esc(s.mastery || s.level || 'Temel') + '</span></span>').join('') +
                  '</div>'
                : '') +
            '</div>'
          ) : '') +
          (curMode !== 'narrator' ? (
            '<div style="border:1px solid #1e3a5f;background:rgba(14,165,233,0.06);border-radius:8px;padding:10px;display:flex;flex-direction:column;gap:8px;">' +
              '<strong style="color:#7dd3fc;font-size:12px;">Krea 2 Görsel Kimlik &amp; Başlangıç Giyinik Gardırop (İngilizce · Tur 1 İle Paylaşımlı)</strong>' +
              '<div class="grid2">' +
                '<div><label>Cinsiyet / Booru Etiketi</label><select id="cfGenderTag">' +
                  '<option value="1girl"' + ((draft.gender_tag || '1girl') === '1girl' ? ' selected' : '') + '>1girl (Kadın)</option>' +
                  '<option value="1boy"' + (draft.gender_tag === '1boy' ? ' selected' : '') + '>1boy (Erkek)</option>' +
                  '<option value="1other"' + (draft.gender_tag === '1other' ? ' selected' : '') + '>1other (Diğer)</option>' +
                '</select></div>' +
                '<div><label>Başlangıç Kıyafet Seti Adı (Türkçe)</label><input type="text" id="cfInitialOutfitLabel" value="' + esc(draft.initial_outfit_label || 'Başlangıç Takımı') + '" /></div>' +
              '</div>' +
              '<div><label>Fiziksel Görünüm Etiketleri (İngilizce — saç, göz, yüz, vücut yapısı)</label><input type="text" id="cfVisualBaseTags" value="' + esc(draft.visual_base_tags || '') + '" placeholder="e.g. young woman, silver shoulder-length hair, amber eyes, athletic slender build" /></div>' +
              '<div><label>Detaylar / Yara / Çil / Dövme (İngilizce)</label><input type="text" id="cfVisualBodyDetails" value="' + esc(draft.visual_body_details || '') + '" placeholder="e.g. subtle collarbone scar, pale skin" /></div>' +
              '<div><label>Başlangıç Giyilen Parçalar (İngilizce, virgülle — Krea 2 bu kıyafetle çizer ve ilk turda kullanır)</label><input type="text" id="cfInitialWearPieces" value="' + esc(wearCsv) + '" placeholder="e.g. dark weathered leather trench coat, fitted linen shirt, strapped trousers, worn boots" /></div>' +
            '</div>'
          ) : '') +
          '<div><label>Kişilik Özeti (personality)</label><textarea id="cfPersonality" style="min-height:64px;">' + esc(draft.personality || '') + '</textarea></div>' +
          '<div><label>Görünüm, Biyografi &amp; Rol Rehberi (description)</label><textarea id="cfDescription" style="min-height:140px;line-height:1.45;">' + esc(draft.description || '') + '</textarea></div>' +
          '<div><label>Başlangıç Senaryosu (scenario)</label><textarea id="cfScenario" style="min-height:80px;line-height:1.45;">' + esc(draft.scenario || '') + '</textarea></div>' +
          (curMode !== 'player' ? (
            '<div><label>İlk Açılış Mesajı (first_mes · Yeni sohbette gelen ilk mesaj)</label><textarea id="cfFirstMes" style="min-height:150px;line-height:1.5;">' + esc(draft.first_mes || '') + '</textarea></div>' +
            '<div class="grid2">' +
              '<div><label>Alternatif Giriş #1</label><textarea id="cfAlt1" style="min-height:90px;line-height:1.45;">' + esc(altList[0] || '') + '</textarea></div>' +
              '<div><label>Alternatif Giriş #2</label><textarea id="cfAlt2" style="min-height:90px;line-height:1.45;">' + esc(altList[1] || '') + '</textarea></div>' +
            '</div>'
          ) : '') +
          '<details><summary>Gelişmiş Alanlar (Krea 2 Tam Promptu, Örnek Diyalog, System Prompt)</summary>' +
            '<div style="display:flex;flex-direction:column;gap:8px;margin-top:8px;">' +
              '<div><label>Krea 2 Görsel Promptu (İngilizce)</label><textarea id="cfPortraitPrompt" style="min-height:66px;">' + esc(draft.visual_portrait_prompt || '') + '</textarea></div>' +
              '<div><label>Örnek Diyalog (mes_example)</label><textarea id="cfMesExample" style="min-height:70px;">' + esc(draft.mes_example || '') + '</textarea></div>' +
              '<div><label>System Prompt / Özerklik Kuralı</label><textarea id="cfSystemPrompt" style="min-height:64px;">' + esc(draft.system_prompt || '') + '</textarea></div>' +
              '<div><label>Post-History Hatırlatması</label><textarea id="cfPostHistory" style="min-height:52px;">' + esc(draft.post_history_instructions || '') + '</textarea></div>' +
            '</div>' +
          '</details>' +
        '</div>' +
      '</div>';
    }

    if (playerPersonas.length) {
      html += '<div class="panel" style="margin-top:12px;">' +
        '<div class="row" style="justify-content:space-between;margin-bottom:8px;">' +
          '<strong>SillyTavern Oyuncu (Persona) Kartları ({{user}} · ' + playerPersonas.length + ')</strong>' +
          (activePlayerAvatar ? '<span class="tag ok">Aktif {{user}}: ' + esc(activePlayerAvatar) + '</span>' : '') +
        '</div>' +
        '<div class="grid">' +
          playerPersonas.map((p) => (
            '<div class="card" style="display:flex;flex-direction:row;gap:10px;align-items:center;' + (p.isActive ? 'border-color:var(--ok);' : '') + '">' +
              '<img src="/v1/lore/character-card/png/' + encodeURIComponent(p.avatarFilename) + '?scope=persona&t=' + Date.now() + '" alt="' + esc(p.name) + '" style="width:58px;height:86px;object-fit:cover;border-radius:6px;border:1px solid var(--border);flex-shrink:0;" />' +
              '<div style="min-width:0;flex:1;">' +
                '<div class="row" style="gap:6px;">' +
                  '<strong style="white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">' + esc(p.name) + '</strong>' +
                  (p.isActive ? '<span class="tag ok">Aktif ({{user}})</span>' : '') +
                '</div>' +
                '<div class="muted" style="font-size:11px;">Bağlı Lore: <span class="mono">' + esc(p.linkedWorld || '-') + '</span></div>' +
                '<div class="row" style="margin-top:6px;">' +
                  (!p.isActive ? '<button type="button" class="primary btnActivatePersona" data-avatar="' + esc(p.avatarFilename) + '" data-world="' + esc(p.linkedWorld || '') + '">Aktif Oyuncu Yap</button>' : '') +
                  '<button type="button" class="btnEditPersona" data-avatar="' + esc(p.avatarFilename) + '">Düzenle</button>' +
                  '<a href="/v1/lore/character-card/png/' + encodeURIComponent(p.avatarFilename) + '?scope=persona&download=1" style="font-size:11px;color:#38bdf8;text-decoration:none;padding:4px 6px;">.PNG İndir</a>' +
                '</div>' +
              '</div>' +
            '</div>'
          )).join('') +
        '</div>' +
      '</div>';
    }

    if (stCharacters.length) {
      html += '<div class="panel" style="margin-top:12px;">' +
        '<strong style="display:block;margin-bottom:8px;">SillyTavern&#39;daki Lorebook Bağlı Karakter Kartları (' + stCharacters.length + ')</strong>' +
        '<div class="grid">' +
          stCharacters.map((c) => (
            '<div class="card" style="display:flex;flex-direction:row;gap:10px;align-items:center;">' +
              '<img src="/v1/lore/character-card/png/' + encodeURIComponent(c.avatarFilename) + '?t=' + Date.now() + '" alt="' + esc(c.name) + '" style="width:58px;height:86px;object-fit:cover;border-radius:6px;border:1px solid var(--border);flex-shrink:0;" />' +
              '<div style="min-width:0;flex:1;">' +
                '<div class="row" style="gap:6px;">' +
                  '<strong style="white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">' + esc(c.name) + '</strong>' +
                  '<span class="tag">' + (c.cardMode === 'narrator' ? 'GM' : 'Karakter') + '</span>' +
                '</div>' +
                '<div class="muted" style="font-size:11px;">Bağlı Lore: <span class="mono">' + esc(c.linkedWorld || '-') + '</span></div>' +
                '<div class="row" style="margin-top:6px;">' +
                  '<button type="button" class="btnEditStCard" data-avatar="' + esc(c.avatarFilename) + '">Düzenle</button>' +
                  '<a href="/v1/lore/character-card/png/' + encodeURIComponent(c.avatarFilename) + '?download=1" style="font-size:11px;color:#38bdf8;text-decoration:none;padding:4px 6px;">.PNG İndir</a>' +
                '</div>' +
              '</div>' +
            '</div>'
          )).join('') +
        '</div>' +
      '</div>';
    }
  } else {
    const guide = guides.find((g) => g.id === state.loreGuideId) || guides[0] || null;
    const guideText = guide ? String(guide.systemPrompt ?? guide.content ?? '') : '';
    const detected = guide ? parseLoreGuideSectionsLocal(guideText) : [];
    html += '<div class="panel"><div class="row" style="justify-content:space-between;margin-bottom:8px;">' +
      '<div class="row">' +
        '<select id="selLoreGuide" style="width:auto;min-width:240px;">' +
          guides.map((g) => '<option value="' + esc(g.id) + '"' + (guide && g.id === guide.id ? ' selected' : '') + '>' + esc(g.name) + (g.isDefault ? ' (Varsayılan)' : '') + '</option>').join('') +
        '</select>' +
        '<span class="tag ok">' + detected.length + ' Bölüm Algılandı</span>' +
      '</div>' +
      '<div class="row">' +
        '<input type="file" id="inImportGuideTxt" accept=".txt,.md" style="display:none;" />' +
        '<button type="button" id="btnImportGuideTxt">.txt / .md Yükle</button>' +
        '<button type="button" id="btnResetDefaultGuide">Varsayılana Sıfırla</button>' +
        '<button type="button" id="btnSaveGuideAsNew">Yeni Şablon Olarak Kaydet</button>' +
        '<button type="button" class="primary" id="btnSaveGuide">Rehberi Kaydet</button>' +
        (guide && !guide.isDefault ? '<button type="button" class="danger" id="btnDelGuide">Sil</button>' : '') +
      '</div>' +
    '</div>' +
    '<div style="margin-bottom:8px;"><label>Şablon Adı</label><input type="text" id="inGuideName" value="' + esc(guide?.name || '') + '" /></div>' +
    '<label>Lore Üretim Sistem Rehberi (KISIM I — ..., BÖLÜM 1: ... başlıkları otomatik olarak ayrı üretim adımlarına bölünür)</label>' +
    '<textarea id="txtGuideContent" style="min-height:420px;line-height:1.5;">' + esc(guideText) + '</textarea>' +
    '</div>';
  }

  root.innerHTML = html;
  bindLoreEvents();
}

function bindLoreEvents() {
  document.querySelectorAll('[data-lsub]').forEach((btn) => btn.addEventListener('click', () => {
    state.loreSubtab = btn.dataset.lsub;
    renderLore();
  }));
  document.getElementById('btnRefreshLore')?.addEventListener('click', async () => {
    await loadLoreData();
    renderLore();
    toast('Lore veritabanı güncellendi.');
  });

  const data = state.loreData || {};
  const projects = data.projects || [];
  const library = data.library || [];
  const guides = data.guides || [];

  // ---- FORGE EVENTS ----
  const createProj = async (withOutline) => {
    const title = document.getElementById('newLoreTitle')?.value.trim();
    const seedPrompt = document.getElementById('newLoreSeed')?.value.trim();
    const guideId = document.getElementById('newLoreGuide')?.value || state.loreGuideId;
    if (!title || !seedPrompt) return toast('Evren adı ve giriş cümlesi zorunludur.');
    state.loreRunning = true;
    state.loreStatus = withOutline ? 'Proje oluşturuluyor ve LM Studio ile 10 bölümlük tutarlılık planı çıkarılıyor...' : 'Proje oluşturuluyor...';
    renderLore();
    try {
      const created = await api('/v1/lore/projects', {
        method: 'POST',
        body: JSON.stringify({ title, seedPrompt, guideId, modelName: state.loreLmModel }),
      });
      const proj = created.project;
      if (withOutline && proj?.id) {
        await api('/v1/lore/generate-outline', {
          method: 'POST',
          body: JSON.stringify({
            projectId: proj.id,
            worldTitle: title,
            seedPrompt,
            guideId,
            modelName: state.loreLmModel,
          }),
        });
      }
      await loadLoreData();
      state.loreProjectId = proj.id;
      state.lorePartIndex = 0;
      state.loreStatus = '';
      toast('Lore projesi hazır: ' + title);
    } catch (e) {
      state.loreStatus = 'Hata: ' + e.message;
      toast('Proje oluşturma hatası: ' + e.message, 5000);
    } finally {
      state.loreRunning = false;
      renderLore();
    }
  };
  document.getElementById('btnCreateLoreProject')?.addEventListener('click', () => createProj(true));
  document.getElementById('btnCreateLoreProjectFast')?.addEventListener('click', () => createProj(false));

  document.getElementById('selLoreProject')?.addEventListener('change', (e) => {
    state.loreProjectId = e.target.value;
    state.lorePartIndex = 0;
    renderLore();
  });
  document.getElementById('selLoreLmModel')?.addEventListener('change', (e) => { state.loreLmModel = e.target.value; });
  document.getElementById('selLoreMode')?.addEventListener('change', (e) => { state.loreMode = e.target.value; });
  document.querySelectorAll('[data-pidx]').forEach((el) => el.addEventListener('click', () => {
    state.lorePartIndex = Number(el.dataset.pidx) || 0;
    renderLore();
  }));

  const activeProj = projects.find((p) => p.id === state.loreProjectId);
  document.getElementById('btnSaveProjMeta')?.addEventListener('click', async () => {
    if (!activeProj) return;
    activeProj.seedPrompt = document.getElementById('editProjSeed')?.value || activeProj.seedPrompt;
    activeProj.continuityAnchor = document.getElementById('editProjAnchor')?.value || '';
    await api('/v1/lore/projects', { method: 'POST', body: JSON.stringify(activeProj) });
    await loadLoreData();
    toast('Proje bilgileri kaydedildi.');
    renderLore();
  });

  document.getElementById('btnDeleteLoreProject')?.addEventListener('click', async () => {
    if (!activeProj) return;
    await api('/v1/lore/projects/' + encodeURIComponent(activeProj.id), { method: 'DELETE' });
    state.loreProjectId = '';
    await loadLoreData();
    toast('Proje silindi.');
    renderLore();
  });

  document.getElementById('btnSavePartText')?.addEventListener('click', async () => {
    if (!activeProj) return;
    const part = activeProj.parts?.[state.lorePartIndex];
    if (!part) return;
    part.content = document.getElementById('txtPartContent')?.value || '';
    if (part.content.trim() && part.status === 'pending') part.status = 'awaiting_approval';
    await api('/v1/lore/projects', { method: 'POST', body: JSON.stringify(activeProj) });
    await loadLoreData();
    toast('Kısım ' + (state.lorePartIndex + 1) + ' kaydedildi.');
    renderLore();
  });

  const generateSinglePart = async (partIdx, expand = false) => {
    if (!activeProj) return;
    const customInstruction = document.getElementById('inPartCustomNote')?.value.trim() || '';
    state.loreRunning = true;
    state.loreStatus = 'Kısım ' + (partIdx + 1) + (expand ? ' 2x derinleştiriliyor (çıktı limitsiz)...' : ' üretiliyor (çıktı limitsiz, lütfen bekleyin)...');
    renderLore();
    try {
      await api('/v1/lore/generate-part', {
        method: 'POST',
        body: JSON.stringify({
          projectId: activeProj.id,
          worldTitle: activeProj.title,
          seedPrompt: activeProj.seedPrompt,
          guideId: activeProj.guideId,
          partIndex: partIdx,
          expandMode: expand,
          customInstruction,
          modelName: state.loreLmModel,
        }),
      });
      await loadLoreData();
      state.loreStatus = '';
      toast('Kısım ' + (partIdx + 1) + ' tamamlandı.');
    } catch (e) {
      state.loreStatus = 'Üretim hatası: ' + e.message;
      toast('Üretim hatası: ' + e.message, 6000);
    } finally {
      state.loreRunning = false;
      renderLore();
    }
  };

  document.getElementById('btnGenThisPart')?.addEventListener('click', () => generateSinglePart(state.lorePartIndex, false));
  document.getElementById('btnExpandThisPart')?.addEventListener('click', () => generateSinglePart(state.lorePartIndex, true));
  document.getElementById('btnApproveNextPart')?.addEventListener('click', async () => {
    if (!activeProj) return;
    const part = activeProj.parts?.[state.lorePartIndex];
    if (!part) return;
    part.content = document.getElementById('txtPartContent')?.value || part.content;
    part.status = 'approved';
    await api('/v1/lore/projects', { method: 'POST', body: JSON.stringify(activeProj) });
    await loadLoreData();
    if (state.lorePartIndex + 1 < (activeProj.parts?.length || 0)) {
      state.lorePartIndex += 1;
      if (state.loreMode === 'auto' && !activeProj.parts[state.lorePartIndex]?.content) {
        return generateSinglePart(state.lorePartIndex, false);
      }
    }
    toast('Bölüm onaylandı.');
    renderLore();
  });

  document.getElementById('btnStopLoreRun')?.addEventListener('click', async () => {
    state.loreStopFlag = true;
    state.loreStatus = 'Mevcut bölüm bitince arka plan işi duraklatılacak...';
    renderLore();
    try { await api('/v1/lore/jobs/pause', { method: 'POST', body: '{}' }); } catch {}
  });

  document.getElementById('btnRunAllParts')?.addEventListener('click', async () => {
    if (!activeProj) return;
    state.loreRunning = true;
    state.loreStopFlag = false;
    state.loreStatus = 'Sidecar arka plan Lore üreticisi başlatılıyor (telefon kapansa da devam eder)...';
    renderLore();
    try {
      await api('/v1/lore/jobs/run-all', {
        method: 'POST',
        body: JSON.stringify({
          projectId: activeProj.id,
          modelName: state.loreLmModel,
        }),
      });
      syncLoreBackgroundJob();
    } catch (e) {
      state.loreRunning = false;
      state.loreStatus = 'Hata: ' + e.message;
      toast('Otomatik üretim hatası: ' + e.message, 6000);
      renderLore();
    }
  });

  const compileProject = async (useLlm) => {
    if (!activeProj) return;
    state.loreRunning = true;
    state.loreStatus = useLlm
      ? 'Bölümler arka planda LM Studio ile SillyTavern World Info V3 girdilerine ayrıştırılıyor...'
      : 'Bölümler arka planda hızlı derleyici ile SillyTavern Lorebook JSON\'una dönüştürülüyor...';
    renderLore();
    try {
      await api('/v1/lore/jobs/compile', {
        method: 'POST',
        body: JSON.stringify({
          projectId: activeProj.id,
          bookName: activeProj.title,
          worldTitle: activeProj.title,
          seedPrompt: activeProj.seedPrompt,
          guideId: activeProj.guideId,
          parts: activeProj.parts,
          deterministicOnly: !useLlm,
          modelName: state.loreLmModel,
        }),
      });
      syncLoreBackgroundJob();
    } catch (e) {
      state.loreRunning = false;
      state.loreStatus = 'Derleme hatası: ' + e.message;
      toast('Derleme hatası: ' + e.message, 6000);
      renderLore();
    }
  };
  document.getElementById('btnCompileLoreLlm')?.addEventListener('click', () => compileProject(true));
  document.getElementById('btnCompileLoreFast')?.addEventListener('click', () => compileProject(false));

  // ---- INSPECTOR EVENTS ----
  const activeBook = library.find((b) => b.id === state.loreBookId) || library[0] || null;
  document.getElementById('selInspBook')?.addEventListener('change', (e) => {
    state.loreBookId = e.target.value;
    state.loreEntryUid = null;
    state.loreSimResult = null;
    renderLore();
  });
  document.getElementById('inInspSearch')?.addEventListener('input', (e) => {
    state.loreSearch = e.target.value;
    renderLore();
  });
  document.querySelectorAll('[data-euid]').forEach((el) => el.addEventListener('click', () => {
    state.loreEntryUid = el.dataset.euid;
    renderLore();
  }));
  document.getElementById('btnInspExportJson')?.addEventListener('click', () => {
    if (!activeBook) return;
    downloadJsonFile(getBookName(activeBook) + '.json', bookEntriesToStJson(getBookEntries(activeBook)));
  });
  document.getElementById('btnInspActivate')?.addEventListener('click', async () => {
    if (!activeBook) return;
    try {
      const res = await api('/v1/lore/activate', {
        method: 'POST',
        body: JSON.stringify({ bookId: activeBook.id, bookName: getBookName(activeBook), mode: 'exclusive' }),
      });
      await loadLoreData();
      toast('SillyTavern aktif Lorebook ayarlandı: ' + (res.bookName || getBookName(activeBook)) + '. ST sayfasını yenileyin.');
      renderLore();
    } catch (e) { toast('Aktivasyon hatası: ' + e.message, 5000); }
  });
  document.getElementById('btnInspAddEntry')?.addEventListener('click', async () => {
    if (!activeBook) return;
    const entries = [...getBookEntries(activeBook)];
    const nextUid = Math.max(-1, ...entries.map((x) => Number(x.uid) || 0)) + 1;
    entries.push({
      uid: nextUid, key: ['yeni'], keysecondary: [], comment: 'Yeni Girdi #' + nextUid, content: '',
      constant: false, vectorized: false, selective: true, selectiveLogic: 0, addMemo: true, order: 100, position: 1, disable: false,
      ignoreBudget: false, excludeRecursion: false, preventRecursion: false,
      matchPersonaDescription: false, matchCharacterDescription: false, matchCharacterPersonality: false,
      matchCharacterDepthPrompt: false, matchScenario: false, matchCreatorNotes: false, delayUntilRecursion: false,
      probability: 100, useProbability: true, depth: 4, outletName: '', group: '', groupOverride: false, groupWeight: 100,
      scanDepth: null, caseSensitive: null, matchWholeWords: false, useGroupScoring: null, automationId: '',
      role: null, sticky: 0, cooldown: 0, delay: 0, triggers: [], displayIndex: nextUid,
    });
    await api('/v1/lore/library', {
      method: 'POST',
      body: JSON.stringify({ id: activeBook.id, bookName: getBookName(activeBook), description: activeBook.description || '', entries }),
    });
    await loadLoreData();
    state.loreEntryUid = nextUid;
    toast('Yeni girdi eklendi.');
    renderLore();
  });
  document.getElementById('btnInspDelEntry')?.addEventListener('click', async () => {
    if (!activeBook || state.loreEntryUid === null) return;
    const entries = getBookEntries(activeBook).filter((e) => String(e.uid) !== String(state.loreEntryUid));
    await api('/v1/lore/library', {
      method: 'POST',
      body: JSON.stringify({ id: activeBook.id, bookName: getBookName(activeBook), description: activeBook.description || '', entries }),
    });
    await loadLoreData();
    state.loreEntryUid = null;
    toast('Girdi silindi.');
    renderLore();
  });
  const saveCurrentEntry = async () => {
    if (!activeBook || state.loreEntryUid === null) return;
    const entries = [...getBookEntries(activeBook)];
    const idx = entries.findIndex((e) => String(e.uid) === String(state.loreEntryUid));
    if (idx >= 0) {
      const splitCsv = (v) => String(v || '').split(',').map((s) => s.trim()).filter(Boolean);
      const posVal = Number(document.getElementById('efPosition')?.value || 1);
      const roleRaw = document.getElementById('efRole')?.value;
      const roleVal = roleRaw === '' ? (posVal === 4 ? 0 : null) : Number(roleRaw);
      entries[idx] = {
        ...entries[idx],
        comment: document.getElementById('efComment')?.value.trim() || entries[idx].comment,
        order: Number(document.getElementById('efOrder')?.value || 100),
        depth: Number(document.getElementById('efDepth')?.value || 4),
        key: splitCsv(document.getElementById('efKeys')?.value),
        keysecondary: splitCsv(document.getElementById('efKeys2')?.value),
        position: posVal,
        selectiveLogic: Number(document.getElementById('efSelLogic')?.value || 0),
        sticky: Number(document.getElementById('efSticky')?.value || 0),
        cooldown: Number(document.getElementById('efCooldown')?.value || 0),
        probability: Number(document.getElementById('efProb')?.value || 100),
        role: roleVal,
        constant: Boolean(document.getElementById('efConstant')?.checked),
        disable: Boolean(document.getElementById('efDisable')?.checked),
        matchWholeWords: Boolean(document.getElementById('efWhole')?.checked),
        excludeRecursion: Boolean(document.getElementById('efExclRec')?.checked),
        preventRecursion: Boolean(document.getElementById('efPrevRec')?.checked),
        content: document.getElementById('efContent')?.value || '',
      };
    }
    await api('/v1/lore/library', {
      method: 'POST',
      body: JSON.stringify({ id: activeBook.id, bookName: getBookName(activeBook), description: activeBook.description || '', entries }),
    });
    await loadLoreData();
    toast('Lorebook kaydedildi.');
    renderLore();
  };
  document.getElementById('btnApplyEntryEdit')?.addEventListener('click', saveCurrentEntry);
  document.getElementById('btnInspSaveBook')?.addEventListener('click', saveCurrentEntry);
  document.getElementById('btnRunLoreSim')?.addEventListener('click', () => {
    if (!activeBook) return;
    state.loreTestText = document.getElementById('inLoreTestText')?.value || '';
    state.loreSimResult = simulateSTTriggersLocal(bookEntriesToStJson(getBookEntries(activeBook)).entries, state.loreTestText);
    renderLore();
  });

  // ---- LIBRARY EVENTS ----
  const runActivate = async (bookId, mode) => {
    try {
      const target = library.find((x) => x.id === bookId);
      const res = await api('/v1/lore/activate', {
        method: 'POST',
        body: JSON.stringify({ bookId, bookName: target ? getBookName(target) : '', mode }),
      });
      await loadLoreData();
      toast(mode === 'remove' ? 'Lorebook aktif listeden çıkarıldı.' : ('SillyTavern aktif edildi: ' + (res.bookName || '') + '. ST sekmesini yenileyin.'));
      renderLore();
    } catch (e) { toast('İşlem hatası: ' + e.message, 5000); }
  };
  document.querySelectorAll('.btnLibActExcl').forEach((b) => b.addEventListener('click', () => runActivate(b.dataset.bid, 'exclusive')));
  document.querySelectorAll('.btnLibActAdd').forEach((b) => b.addEventListener('click', () => runActivate(b.dataset.bid, 'add')));
  document.querySelectorAll('.btnLibDeact').forEach((b) => b.addEventListener('click', () => runActivate(b.dataset.bid, 'remove')));
  document.querySelectorAll('.btnLibInspect').forEach((b) => b.addEventListener('click', () => {
    state.loreBookId = b.dataset.bid;
    state.loreEntryUid = null;
    state.loreSubtab = 'inspector';
    renderLore();
  }));
  document.querySelectorAll('.btnLibExport').forEach((b) => b.addEventListener('click', () => {
    const book = library.find((x) => x.id === b.dataset.bid);
    if (book) downloadJsonFile(getBookName(book) + '.json', bookEntriesToStJson(getBookEntries(book)));
  }));
  document.querySelectorAll('.btnLibDel').forEach((b) => b.addEventListener('click', async () => {
    await api('/v1/lore/library/' + encodeURIComponent(b.dataset.bid), { method: 'DELETE' });
    await loadLoreData();
    toast('Lorebook kütüphaneden silindi.');
    renderLore();
  }));
  const openCardStudioForBook = (bookId) => {
    const target = library.find((x) => x.id === bookId) || library[0] || null;
    if (!target) return;
    state.cardBookId = target.id;
    state.cardLastSaved = null;
    state.cardPortraitPreview = null;
    state.cardStatus = '';
    const stChars = data.stCharacters || [];
    const existing = stChars.find((c) => String(c.linkedWorld || '').toLowerCase() === String(getBookName(target)).toLowerCase());
    if (existing) {
      state.cardMode = existing.cardMode || 'focal';
      state.cardDraft = {
        name: existing.name,
        cardMode: existing.cardMode || 'focal',
        description: existing.description || '',
        personality: existing.personality || '',
        scenario: existing.scenario || '',
        first_mes: existing.first_mes || '',
        alternate_greetings: existing.alternate_greetings || [],
        mes_example: existing.mes_example || '',
        system_prompt: existing.system_prompt || '',
        post_history_instructions: existing.post_history_instructions || '',
        creator_notes: existing.creator_notes || '',
        tags: existing.tags || ['WebtoonRPG', 'LoreForge'],
        gender_tag: existing.genderTag || '1girl',
        visual_base_tags: existing.visualBaseTags || '',
        visual_body_details: existing.visualBodyDetails || '',
        initial_outfit_label: existing.initialOutfitLabel || 'Başlangıç Takımı',
        initial_wear_pieces: existing.initialWearPieces || [],
        clothed_ref_asset_file: existing.clothedRefAssetFile || '',
        body_ref_asset_file: existing.bodyRefAssetFile || '',
        visual_portrait_prompt: existing.visualPortraitPrompt || '',
        initial_power_tier: existing.initialPowerTier || null,
        initial_combat_role: existing.initialCombatRole || '',
        initial_power_basis: existing.initialPowerBasis || '',
        initial_skills: existing.initialSkills || [],
      };
    } else {
      state.cardDraft = null;
    }
    state.loreSubtab = 'card';
    renderLore();
  };

  document.getElementById('btnInspOpenCard')?.addEventListener('click', () => {
    if (activeBook) openCardStudioForBook(activeBook.id);
  });
  document.querySelectorAll('.btnLibOpenCard').forEach((b) => b.addEventListener('click', () => openCardStudioForBook(b.dataset.bid)));

  // ---- CHARACTER CARD STUDIO EVENTS ----
  const readCardFormDraft = () => {
    const base = state.cardDraft || {};
    const splitTags = (v) => String(v || '').split(',').map((s) => s.trim()).filter(Boolean);
    const splitPieces = (v) => String(v || '').split(/[\\n,;]+/).map((s) => s.trim()).filter(Boolean);
    const alt1 = (document.getElementById('cfAlt1')?.value || '').trim();
    const alt2 = (document.getElementById('cfAlt2')?.value || '').trim();
    const wearRaw = document.getElementById('cfInitialWearPieces')?.value;
    const modeVal = state.cardMode === 'narrator' ? 'narrator' : (state.cardMode === 'player' ? 'player' : 'focal');
    return {
      ...base,
      cardMode: modeVal,
      name: (document.getElementById('cfName')?.value || base.name || '').trim(),
      tags: splitTags(document.getElementById('cfTags')?.value || (base.tags || []).join(', ')),
      gender_tag: document.getElementById('cfGenderTag')?.value || base.gender_tag || '1girl',
      visual_base_tags: document.getElementById('cfVisualBaseTags')?.value ?? base.visual_base_tags ?? '',
      visual_body_details: document.getElementById('cfVisualBodyDetails')?.value ?? base.visual_body_details ?? '',
      initial_outfit_label: document.getElementById('cfInitialOutfitLabel')?.value ?? base.initial_outfit_label ?? 'Başlangıç Takımı',
      initial_wear_pieces: typeof wearRaw === 'string' ? splitPieces(wearRaw) : (base.initial_wear_pieces || []),
      clothed_ref_asset_file: state.cardPortraitPreview?.assetFilename || base.clothed_ref_asset_file || '',
      personality: document.getElementById('cfPersonality')?.value ?? base.personality ?? '',
      description: document.getElementById('cfDescription')?.value ?? base.description ?? '',
      scenario: document.getElementById('cfScenario')?.value ?? base.scenario ?? '',
      first_mes: document.getElementById('cfFirstMes')?.value ?? base.first_mes ?? '',
      alternate_greetings: [alt1, alt2].filter(Boolean),
      visual_portrait_prompt: document.getElementById('cfPortraitPrompt')?.value ?? base.visual_portrait_prompt ?? '',
      mes_example: document.getElementById('cfMesExample')?.value ?? base.mes_example ?? '',
      system_prompt: document.getElementById('cfSystemPrompt')?.value ?? base.system_prompt ?? '',
      post_history_instructions: document.getElementById('cfPostHistory')?.value ?? base.post_history_instructions ?? '',
    };
  };

  document.getElementById('selCardBook')?.addEventListener('change', (e) => {
    state.cardBookId = e.target.value;
    state.cardDraft = null;
    state.cardLastSaved = null;
    state.cardPortraitPreview = null;
    state.cardStatus = '';
    renderLore();
  });
  document.getElementById('selCardMode')?.addEventListener('change', (e) => {
    const val = e.target.value;
    state.cardMode = val === 'narrator' ? 'narrator' : (val === 'player' ? 'player' : 'focal');
    if (state.cardDraft) {
      state.cardDraft = { ...state.cardDraft, cardMode: state.cardMode };
    }
    state.cardPortraitPreview = null;
    renderLore();
  });
  document.getElementById('selCardModel')?.addEventListener('change', (e) => {
    state.loreLmModel = e.target.value;
  });
  document.getElementById('cfConcept')?.addEventListener('input', (e) => {
    state.cardConcept = e.target.value;
  });
  document.getElementById('chkCardGenPortrait')?.addEventListener('change', (e) => {
    state.cardGenPortrait = Boolean(e.target.checked);
  });
  document.getElementById('chkCardAlsoGlobal')?.addEventListener('change', (e) => {
    state.cardAlsoGlobal = Boolean(e.target.checked);
  });

  const runGenerateCard = async (deterministic) => {
    const targetBook = library.find((x) => x.id === state.cardBookId) || library[0];
    if (!targetBook) return;
    const conceptVal = (document.getElementById('cfConcept')?.value ?? state.cardConcept ?? '').trim();
    state.cardConcept = conceptVal;
    state.cardBusy = true;
    state.cardLastSaved = null;
    state.cardPortraitPreview = null;
    state.cardStatus = deterministic
      ? 'Evren girdilerinden anında kart çıkarılıyor...'
      : 'LM Studio ile bu evrene özel rol, görsel kimlik, başlangıç kıyafeti ve açılış sahnesi yazılıyor...';
    renderLore();
    try {
      const res = await api('/v1/lore/character-card/generate', {
        method: 'POST',
        body: JSON.stringify({
          bookId: targetBook.id,
          bookName: getBookName(targetBook),
          cardMode: state.cardMode || 'focal',
          characterConcept: conceptVal,
          deterministic: Boolean(deterministic),
          modelName: state.loreLmModel || '',
        }),
      });
      state.cardDraft = res.draft;
      state.cardStatus = res.warning || (res.usedLlm ? 'LLM taslağı hazır! Krea 2 ile giyinik görsel çizip SillyTavern’a kaydedebilirsiniz.' : 'Hızlı kart taslağı hazır!');
      toast('Kart taslağı oluşturuldu.');
    } catch (err) {
      state.cardStatus = 'Taslak hatası: ' + err.message;
      toast('Taslak hatası: ' + err.message, 5000);
    } finally {
      state.cardBusy = false;
      renderLore();
    }
  };
  document.getElementById('btnCardGenLlm')?.addEventListener('click', () => runGenerateCard(false));
  document.getElementById('btnCardGenFast')?.addEventListener('click', () => runGenerateCard(true));
  document.getElementById('btnCardLoadExisting')?.addEventListener('click', () => {
    if (state.cardBookId) openCardStudioForBook(state.cardBookId);
  });

  document.getElementById('btnCardGenPortrait')?.addEventListener('click', async () => {
    const targetBook = library.find((x) => x.id === state.cardBookId) || library[0];
    if (!targetBook) return;
    const edited = readCardFormDraft();
    state.cardDraft = edited;
    state.cardPortraitBusy = true;
    state.cardStatus = 'Krea 2 görseli çiziyor (tamamlanana kadar kart kaydedilmez, lütfen bekleyin)...';
    renderLore();
    try {
      const res = await api('/v1/lore/character-card/portrait', {
        method: 'POST',
        body: JSON.stringify({
          bookName: getBookName(targetBook),
          card: edited,
        }),
      });
      state.cardPortraitPreview = {
        pngBase64: res.pngBase64,
        assetFilename: res.assetFilename || '',
        bodyRefAssetFile: res.bodyRefAssetFile || '',
        isClothedRef: Boolean(res.isClothedRef),
        width: res.width,
        height: res.height,
        durationMs: res.durationMs || 0,
      };
      if (res.assetFilename || res.bodyRefAssetFile) {
        state.cardDraft = {
          ...edited,
          ...(res.assetFilename ? { clothed_ref_asset_file: res.assetFilename } : {}),
          ...(res.bodyRefAssetFile ? { body_ref_asset_file: res.bodyRefAssetFile } : {}),
        };
      }
      state.cardStatus = 'Krea 2 görseli hazır! (' + Math.round((res.durationMs || 0) / 1000) + ' sn) Artık karta kaydedebilirsiniz.';
      toast('Krea 2 kart görseli tamamlandı!');
    } catch (err) {
      state.cardStatus = 'Krea 2 görseli üretilemedi: ' + err.message;
      toast('Krea 2 görsel hatası: ' + err.message, 6000);
    } finally {
      state.cardPortraitBusy = false;
      renderLore();
    }
  });

  const loadExistingCardToEditor = (found, forceMode) => {
    const matchBook = library.find((b) => String(getBookName(b)).toLowerCase() === String(found.linkedWorld || '').toLowerCase());
    if (matchBook) state.cardBookId = matchBook.id;
    const nextMode = forceMode || found.cardMode || 'focal';
    state.cardMode = nextMode;
    state.cardPortraitPreview = null;
    state.cardDraft = {
      name: found.name,
      cardMode: nextMode,
      description: found.description || '',
      personality: found.personality || '',
      scenario: found.scenario || '',
      first_mes: found.first_mes || '',
      alternate_greetings: found.alternate_greetings || [],
      mes_example: found.mes_example || '',
      system_prompt: found.system_prompt || '',
      post_history_instructions: found.post_history_instructions || '',
      creator_notes: found.creator_notes || '',
      tags: found.tags || ['WebtoonRPG', 'LoreForge'],
      gender_tag: found.genderTag || '1girl',
      visual_base_tags: found.visualBaseTags || '',
      visual_body_details: found.visualBodyDetails || '',
      initial_outfit_label: found.initialOutfitLabel || 'Başlangıç Takımı',
      initial_wear_pieces: found.initialWearPieces || [],
      clothed_ref_asset_file: found.clothedRefAssetFile || '',
      body_ref_asset_file: found.bodyRefAssetFile || '',
      visual_portrait_prompt: found.visualPortraitPrompt || '',
      initial_power_tier: found.initialPowerTier || null,
      initial_combat_role: found.initialCombatRole || '',
      initial_power_basis: found.initialPowerBasis || '',
      initial_skills: found.initialSkills || [],
    };
    state.cardLastSaved = { name: found.name, avatarFilename: found.avatarFilename, linkedWorld: found.linkedWorld, cardMode: nextMode };
    renderLore();
  };

  document.querySelectorAll('.btnEditStCard').forEach((btn) => btn.addEventListener('click', () => {
    const found = (data.stCharacters || []).find((c) => c.avatarFilename === btn.dataset.avatar);
    if (found) loadExistingCardToEditor(found);
  }));
  document.querySelectorAll('.btnEditPersona').forEach((btn) => btn.addEventListener('click', () => {
    const found = (data.playerPersonas || []).find((p) => p.avatarFilename === btn.dataset.avatar);
    if (found) loadExistingCardToEditor(found, 'player');
  }));
  document.querySelectorAll('.btnActivatePersona').forEach((btn) => btn.addEventListener('click', async () => {
    try {
      const res = await api('/v1/lore/player-persona/activate', {
        method: 'POST',
        body: JSON.stringify({
          avatarFilename: btn.dataset.avatar,
          linkedWorld: btn.dataset.world || '',
        }),
      });
      await loadLoreData();
      toast('ST Aktif Oyuncu ({{user}}) ayarlandı: ' + (res.activated?.name || btn.dataset.avatar));
      renderLore();
    } catch (err) {
      toast('Oyuncu aktivasyon hatası: ' + err.message, 5000);
    }
  }));

  document.getElementById('btnCardSaveST')?.addEventListener('click', async () => {
    const targetBook = library.find((x) => x.id === state.cardBookId) || library[0];
    if (!targetBook) return;
    const edited = readCardFormDraft();
    state.cardDraft = edited;
    const hasPreview = Boolean(state.cardPortraitPreview?.pngBase64);
    const shouldGeneratePortrait = !hasPreview && Boolean(state.cardGenPortrait);
    state.cardBusy = true;
    state.cardStatus = shouldGeneratePortrait
      ? 'Krea 2 görseli çiziyor (tamamlanana kadar kart kaydedilmez, lütfen bekleyin)...'
      : 'SillyTavern kartı (.png) oluşturulup kaydediliyor...';
    renderLore();
    try {
      const res = await api('/v1/lore/character-card/save', {
        method: 'POST',
        body: JSON.stringify({
          bookId: targetBook.id,
          bookName: getBookName(targetBook),
          card: edited,
          pregeneratedAssetFilename: state.cardPortraitPreview?.assetFilename || '',
          pregeneratedBodyAssetFilename: state.cardPortraitPreview?.bodyRefAssetFile || '',
          customPngBase64: state.cardPortraitPreview?.pngBase64 || '',
          generatePortrait: shouldGeneratePortrait,
          alsoActivateGlobal: Boolean(state.cardAlsoGlobal),
          globalMode: 'exclusive',
          activateAsPlayer: true,
        }),
      });
      await loadLoreData();
      state.cardLastSaved = res.saved;
      state.cardStatus = edited.cardMode === 'player'
        ? ('Oyuncu kartı kaydedildi ve SillyTavern aktif {{user}} yapıldı!' + (res.clothedRefAssetFile ? ' (Paylaşımlı Krea 2 referansı bağlandı)' : ''))
        : (res.portraitGenerated
            ? 'Krea 2 giyinik görseliyle SillyTavern kartı kaydedildi (ilk turda tekrar çizilmeyecek)!'
            : 'SillyTavern karakter kartı kaydedildi ve Lorebook bağlandı!');
      toast(edited.cardMode === 'player' ? ('Aktif Oyuncu ({{user}}): ' + (res.saved?.name || '')) : ('ST Karakter Kartı hazır: ' + (res.saved?.name || '')));
    } catch (err) {
      state.cardStatus = 'Kaydetme hatası: ' + err.message;
      toast('Kaydetme hatası: ' + err.message, 6000);
    } finally {
      state.cardBusy = false;
      renderLore();
    }
  });
  document.getElementById('btnCardExportJson')?.addEventListener('click', () => {
    const targetBook = library.find((x) => x.id === state.cardBookId) || library[0];
    const edited = readCardFormDraft();
    state.cardDraft = edited;
    const bName = targetBook ? getBookName(targetBook) : '';
    const v2 = {
      name: edited.name,
      description: edited.description,
      personality: edited.personality,
      scenario: edited.scenario,
      first_mes: edited.first_mes,
      mes_example: edited.mes_example,
      spec: 'chara_card_v2',
      spec_version: '2.0',
      data: {
        ...edited,
        extensions: { world: bName },
      },
    };
    downloadJsonFile((edited.name || 'karakter_karti') + '.json', v2);
  });

  document.getElementById('btnImportLoreJson')?.addEventListener('click', () => document.getElementById('inImportLoreJson')?.click());
  document.getElementById('inImportLoreJson')?.addEventListener('change', async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const parsed = JSON.parse(await file.text());
      const bookName = file.name.replace(/\\.json$/i, '');
      await api('/v1/lore/library', { method: 'POST', body: JSON.stringify({ bookName, stJson: parsed }) });
      await loadLoreData();
      toast('İçe aktarıldı: ' + bookName);
      renderLore();
    } catch (err) { toast('JSON okuma hatası: ' + err.message, 5000); }
  });

  // ---- GUIDE EVENTS ----
  const activeGuide = guides.find((g) => g.id === state.loreGuideId) || guides[0] || null;
  document.getElementById('selLoreGuide')?.addEventListener('change', (e) => {
    state.loreGuideId = e.target.value;
    renderLore();
  });
  document.getElementById('btnSaveGuide')?.addEventListener('click', async () => {
    if (!activeGuide) return;
    const name = document.getElementById('inGuideName')?.value.trim() || activeGuide.name;
    const systemPrompt = document.getElementById('txtGuideContent')?.value || '';
    await api('/v1/lore/guides', { method: 'POST', body: JSON.stringify({ id: activeGuide.id, name, systemPrompt }) });
    await loadLoreData();
    toast('Sistem rehberi kaydedildi.');
    renderLore();
  });
  document.getElementById('btnSaveGuideAsNew')?.addEventListener('click', async () => {
    const name = (document.getElementById('inGuideName')?.value.trim() || 'Özel Rehber') + ' (Kopya)';
    const systemPrompt = document.getElementById('txtGuideContent')?.value || '';
    const res = await api('/v1/lore/guides', { method: 'POST', body: JSON.stringify({ name, systemPrompt }) });
    await loadLoreData();
    if (res.guide?.id) state.loreGuideId = res.guide.id;
    toast('Yeni rehber şablonu oluşturuldu.');
    renderLore();
  });
  document.getElementById('btnResetDefaultGuide')?.addEventListener('click', async () => {
    await api('/v1/lore/guides', { method: 'POST', body: JSON.stringify({ resetDefault: true }) });
    await loadLoreData();
    state.loreGuideId = 'default_omnibus_v1';
    toast('Varsayılan Omnibus Lore Rehberi geri yüklendi.');
    renderLore();
  });
  document.getElementById('btnDelGuide')?.addEventListener('click', async () => {
    if (!activeGuide || activeGuide.isDefault) return;
    await api('/v1/lore/guides/' + encodeURIComponent(activeGuide.id), { method: 'DELETE' });
    state.loreGuideId = 'default_omnibus_v1';
    await loadLoreData();
    toast('Şablon silindi.');
    renderLore();
  });
  document.getElementById('btnImportGuideTxt')?.addEventListener('click', () => document.getElementById('inImportGuideTxt')?.click());
  document.getElementById('inImportGuideTxt')?.addEventListener('change', async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const txt = await file.text();
    const ta = document.getElementById('txtGuideContent');
    if (ta) ta.value = txt;
    toast('Dosya yüklendi — kaydetmek için "Rehberi Kaydet" butonuna basın.');
  });
}

document.querySelectorAll('.tab').forEach((btn) => btn.addEventListener('click', () => {
  document.querySelectorAll('.tab').forEach((b) => b.classList.remove('active'));
  btn.classList.add('active');
  state.tab = btn.dataset.tab;
  renderActiveTab();
}));

document.getElementById('chatSelect').addEventListener('change', (e) => {
  state.chatId = e.target.value;
  renderActiveTab();
});

document.getElementById('btnRefreshAll').addEventListener('click', () => loadAll());

document.getElementById('btnQuickImgToggle')?.addEventListener('click', async () => {
  const nextVal = !(state.config?.imageGenerationEnabled !== false);
  const subtabPatch = state.tab === 'settings' && typeof collectCurrentSubtabPatch === 'function' ? collectCurrentSubtabPatch() : {};
  try {
    const res = await api('/v1/config', { method: 'PUT', body: JSON.stringify({ imageGenerationEnabled: nextVal }) });
    state.config = { ...(res.config || state.config || {}), ...subtabPatch, imageGenerationEnabled: nextVal };
    updateQuickImgToggleUi();
    if (state.tab === 'settings' && state.settingsSubtab === 'engine') {
      const cb = document.getElementById('cfgImageGenEnabled');
      if (cb) cb.checked = nextVal;
    }
    toast(nextVal ? 'Otomatik görsel üretimi AÇILDI.' : 'Görsel üretimi KAPATILDI — Sadece LLM modu aktif.');
  } catch (e) {
    toast('Ayar güncellenemedi: ' + e.message, 5000);
  }
});

setInterval(async () => {
  try {
    const st = await api('/v1/status');
    if (typeof st.imageGenerationEnabled === 'boolean' && state.config) {
      if ((state.config.imageGenerationEnabled !== false) !== st.imageGenerationEnabled) {
        state.config.imageGenerationEnabled = st.imageGenerationEnabled;
        updateQuickImgToggleUi();
        if (state.tab === 'settings' && state.settingsSubtab === 'engine') {
          const cb = document.getElementById('cfgImageGenEnabled');
          if (cb) cb.checked = st.imageGenerationEnabled;
        }
      }
    }
    const el = document.getElementById('hdrJob');
    if (st.busy && (st.stepLabel || st.message)) {
      el.textContent = st.stepLabel || st.message;
      el.className = 'tag warn';
    } else {
      el.textContent = 'Hazır';
      el.className = 'tag ok';
    }
  } catch {}
}, 2000);

loadAll();
</script>
</body>
</html>`;
}
