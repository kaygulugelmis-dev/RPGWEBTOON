/**
 * Sidecar Canlı Vücut, Gardırop Kasası & Krea 2 Motor Paneli (http://127.0.0.1:3847/vault)
 * v7.0.0 — Saf Krea 2 Görsel Motoru & Yerel Referans Sistemi
 */
export function renderSidecarHtml() {
  return `<!doctype html>
<html lang="tr">
<head>
<meta charset="utf-8" />
<meta name="viewport" content="width=device-width,initial-scale=1" />
<title>Webtoon RPG Studio — Krea 2 Kasa &amp; Motor Paneli</title>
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
  details summary { cursor: pointer; color: var(--accent); font-weight: 600; font-size: 12px; }
</style>
</head>
<body>
<header>
  <div class="brand">
    <h1>Webtoon RPG Studio · Krea 2</h1>
    <span class="tag ok" id="hdrVersion">v7.0.0</span>
    <span class="tag" id="hdrJob">Hazır</span>
  </div>
  <div class="row">
    <select id="chatSelect" style="width:auto;min-width:170px;"></select>
    <button type="button" id="btnRefreshAll">Yenile</button>
  </div>
</header>

<div class="tabs">
  <button type="button" class="tab active" data-tab="vault">Karakter &amp; Gardırop Kasası</button>
  <button type="button" class="tab" data-tab="memory">Hafıza &amp; Olaylar</button>
  <button type="button" class="tab" data-tab="settings">Krea 2 Motor &amp; LoRA</button>
</div>

<main>
  <section id="tab-vault"></section>
  <section id="tab-memory" style="display:none;"></section>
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
  tab: 'vault',
  settingsSubtab: 'engine',
  chats: {},
  chatId: '',
  config: null,
  diag: null,
  loras: [],
  busy: false,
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

async function loadAll() {
  const [health, chatsRes, cfgRes, diagRes, loraRes] = await Promise.all([
    api('/health').catch(() => ({ version: '7.0.0' })),
    api('/v1/chats').catch(() => ({ chats: {} })),
    api('/v1/config').catch(() => ({ config: {} })),
    api('/v1/diagnostics').catch(() => null),
    api('/v1/loras').catch(() => ({ loras: [] })),
  ]);
  if (health?.version) document.getElementById('hdrVersion').textContent = 'v' + health.version + ' · Krea 2';
  state.chats = chatsRes.chats || {};
  const ids = Object.keys(state.chats);
  if (!state.chatId || !state.chats[state.chatId]) state.chatId = ids[0] || '';
  state.config = cfgRes.config || {};
  state.diag = diagRes;
  state.loras = loraRes.loras || diagRes?.availableLoras || [];
  renderChatSelect();
  renderActiveTab();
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
  document.getElementById('tab-settings').style.display = state.tab === 'settings' ? 'block' : 'none';
  if (state.tab === 'vault') renderVault();
  else if (state.tab === 'memory') renderMemory();
  else renderSettings();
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
    for (const ch of chars) {
      const bs = ch.body_sheet || {};
      const bodyUrl = bs.image_file ? '/v1/assets/' + encodeURIComponent(bs.image_file) + '?v=' + (bs.version || 0) : '';
      const outfits = Object.values(ch.wardrobe || {});
      html += '<div class="card">' +
        '<div class="row" style="justify-content:space-between;">' +
          '<div><strong>' + esc(ch.name) + '</strong> <span class="tag">' + esc(ch.gender_tag || '') + '</span> ' +
          (ch.is_nude ? '<span class="tag warn">Çıplak Mod</span>' : '<span class="tag ok">Giyinik</span>') + '</div>' +
          '<button type="button" class="btnNude" data-char="' + esc(ch.name) + '">Çıplak Mod</button>' +
        '</div>' +
        '<div class="muted">' + esc(ch.base_tags || '') + '</div>' +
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
  document.getElementById('btnAddChar')?.addEventListener('click', async () => {
    const charName = document.getElementById('newCharName').value.trim();
    if (!charName) return toast('Karakter adı girin.');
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
  });

  document.querySelectorAll('.btnRegenBody').forEach((btn) => btn.addEventListener('click', async () => {
    try {
      toast(btn.dataset.char + ' vücut sayfası Krea 2 ile yenileniyor...');
      await api('/v1/character/regen-body', { method: 'POST', body: JSON.stringify({ chatId: cid, charName: btn.dataset.char }) });
      toast('Vücut sayfası yenilendi.');
      await loadAll();
    } catch (e) { toast('Hata: ' + e.message, 5000); }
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
    try {
      toast('Kıyafet kartı Krea 2 ile yenileniyor...');
      await api('/v1/character/regen-outfit', { method: 'POST', body: JSON.stringify({ chatId: cid, charName: btn.dataset.char, outfitId: btn.dataset.outfit }) });
      toast('Kıyafet kartı güncellendi.');
      await loadAll();
    } catch (e) { toast('Hata: ' + e.message, 5000); }
  }));

  document.querySelectorAll('.btnRevertOutfit').forEach((btn) => btn.addEventListener('click', async () => {
    try {
      toast('Kıyafet temiz haline döndürülüyor...');
      await api('/v1/character/regen-outfit', { method: 'POST', body: JSON.stringify({ chatId: cid, charName: btn.dataset.char, outfitId: btn.dataset.outfit, revertToOriginal: true }) });
      toast('Kıyafet orijinale döndürüldü.');
      await loadAll();
    } catch (e) { toast('Hata: ' + e.message, 5000); }
  }));

  document.querySelectorAll('.btnCreateOutfit').forEach((btn) => btn.addEventListener('click', async () => {
    const ch = btn.dataset.char;
    const label = document.querySelector('.inOutfitLabel[data-char="' + CSS.escape(ch) + '"]')?.value.trim() || '';
    const pieces = document.querySelector('.inOutfitPieces[data-char="' + CSS.escape(ch) + '"]')?.value.trim() || '';
    if (!pieces) return toast('En az bir kıyafet parçası girin.');
    try {
      toast('Yeni kıyafet kartı üretiliyor...');
      await api('/v1/character/create-outfit', { method: 'POST', body: JSON.stringify({ chatId: cid, charName: ch, label, pieces, generateNow: true }) });
      toast('Kıyafet eklendi.');
      await loadAll();
    } catch (e) { toast('Hata: ' + e.message, 5000); }
  }));
}

function renderMemory() {
  const root = document.getElementById('tab-memory');
  const reg = state.chats[state.chatId];
  if (!reg) {
    root.innerHTML = '<div class="panel muted">Henüz aktif sohbet hafızası bulunamadı.</div>';
    return;
  }
  const rels = Object.entries(reg.relationships || {});
  const events = reg.events || [];
  root.innerHTML =
    '<div class="panel">' +
      '<div class="row" style="justify-content:space-between;margin-bottom:8px;">' +
        '<strong>' + esc(reg.world?.title || state.chatId) + '</strong>' +
        '<span class="tag">Tur #' + esc(reg.turn_count || 0) + ' · ' + esc(reg.loc || 'Belirsiz') + '</span>' +
      '</div>' +
      '<div class="muted">' + esc(reg.world?.lore || 'Evren özeti henüz oluşmadı.') + '</div>' +
    '</div>' +
    '<div class="grid2">' +
      '<div class="panel"><strong>Son Olaylar (' + events.length + ')</strong>' +
        (events.length ? '<ul style="padding-left:18px;margin:8px 0 0;">' + events.slice(-15).reverse().map((e) => '<li style="margin-bottom:4px;">' + esc(e) + '</li>').join('') + '</ul>' : '<div class="muted" style="margin-top:6px;">Olay kaydı yok.</div>') +
      '</div>' +
      '<div class="panel"><strong>İlişkiler (' + rels.length + ')</strong>' +
        (rels.length ? '<ul style="padding-left:18px;margin:8px 0 0;">' + rels.map(([k, v]) => '<li style="margin-bottom:4px;"><span class="mono">' + esc(k) + '</span>: ' + esc(v) + '</li>').join('') + '</ul>' : '<div class="muted" style="margin-top:6px;">İlişki kaydı yok.</div>') +
      '</div>' +
    '</div>';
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
      badge(d.lmStudioReachable, 'LM Studio :1234') +
    '</div>' +
    (!d.hasKrea2RefEncoder && d.comfyReachable ? '<div class="alert" style="margin-top:10px;margin-bottom:0;"><strong>ComfyUI-Krea2-Reference eksik:</strong> Karakter referansları için <span class="mono">ComfyUI&#92;custom_nodes</span> içine kurun: <span class="mono">git clone https://github.com/KonokoAz/ComfyUI-Krea2-Reference.git</span></div>' : '') +
    (fp8Risk ? '<div class="alert" style="margin-top:10px;margin-bottom:0;"><strong>KRİTİK BF16 UYARISI:</strong> Text Encoder dosyası FP8 görünüyor (<span class="mono">' + esc(clipVal) + '</span>). Qwen3-VL 4B FP8 sürümü vision tower&#39;ı bozar; mutlaka <strong>bf16</strong> (<span class="mono">qwen3vl_4b_bf16.safetensors</span>) kullanın!</div>' : '') +
  '</div>';

  html += '<div class="subtabs">' +
    '<button type="button" class="subtab ' + (state.settingsSubtab === 'engine' ? 'active' : '') + '" data-sub="engine">Krea 2 Motor &amp; Modeller</button>' +
    '<button type="button" class="subtab ' + (state.settingsSubtab === 'style' ? 'active' : '') + '" data-sub="style">Stil &amp; Prompt</button>' +
    '<button type="button" class="subtab ' + (state.settingsSubtab === 'loras' ? 'active' : '') + '" data-sub="loras">LoRA Yöneticisi (' + (cfg.activeLoras || []).length + ')</button>' +
    '<button type="button" class="subtab ' + (state.settingsSubtab === 'qc' ? 'active' : '') + '" data-sub="qc">Görsel Kalite Kontrolü (QC)</button>' +
  '</div>';

  if (state.settingsSubtab === 'engine') {
    const dl = (id, arr) => '<datalist id="' + id + '">' + (arr || []).map((x) => '<option value="' + esc(x) + '"></option>').join('') + '</datalist>';
    html += dl('dlUnets', d.availableUnets) + dl('dlClips', d.availableClips) + dl('dlVaes', d.availableVaes) + dl('dlLoras', state.loras);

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
          ['low','normal','high','max'].map((v) => '<option value="' + v + '"' + ((cfg.refImageDetail || 'high') === v ? ' selected' : '') + '>' + v + '</option>').join('') +
        '</select></div>' +
        '<div><label>Layout Split (0.0 önerilir)</label><input id="cfgLayoutSplit" type="number" step="0.05" min="0" max="1" value="' + esc(cfg.refLayoutSplit ?? 0.0) + '" /></div>' +
        '<div><label>Sahne Adımı (Turbo=8, Raw=28)</label><input id="cfgSteps" type="number" min="4" max="60" value="' + esc(cfg.steps ?? 8) + '" /></div>' +
        '<div><label>Referans Kart Adımı (Vücut/Kıyafet)</label><input id="cfgRefSteps" type="number" min="4" max="50" value="' + esc(cfg.refSheetSteps ?? 8) + '" /></div>' +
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
      '</div>' +
    '</div>' +
    '<div class="panel"><div class="grid2">' +
      '<div><label>ComfyUI URL</label><input id="cfgComfyUrl" type="text" value="' + esc(cfg.comfyUrl || 'http://127.0.0.1:8188') + '" /></div>' +
      '<div><label>LM Studio URL</label><input id="cfgLmUrl" type="text" value="' + esc(cfg.lmStudioUrl || 'http://127.0.0.1:1234') + '" /></div>' +
      '<div><label>LM Studio Model</label><input id="cfgLmModel" type="text" value="' + esc(cfg.lmModel || 'local-model') + '" /></div>' +
    '</div></div>';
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
        '<strong>Ek Stil / Karakter LoRA Yöneticisi</strong>' +
        '<button type="button" id="btnRefreshLoras">ComfyUI LoRA Listesini Yenile</button>' +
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
          '<label style="margin:0;">Model <input type="number" step="0.05" min="-2" max="2" class="loraSm" data-idx="' + idx + '" value="' + esc(l.strengthModel ?? 0.7) + '" style="width:68px;" /></label>' +
          '<label style="margin:0;">CLIP <input type="number" step="0.05" min="-2" max="2" class="loraSc" data-idx="' + idx + '" value="' + esc(l.strengthClip ?? 0.7) + '" style="width:68px;" /></label>' +
          '<input type="text" class="loraTw" data-idx="' + idx + '" value="' + esc(l.triggerWords || '') + '" placeholder="Tetikleyici kelime..." style="width:160px;" />' +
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
    patch.comfyUrl = document.getElementById('cfgComfyUrl').value.trim();
    patch.lmStudioUrl = document.getElementById('cfgLmUrl').value.trim();
    patch.lmModel = document.getElementById('cfgLmModel').value.trim();
  } else if (state.settingsSubtab === 'style') {
    patch.stylePrefix = document.getElementById('cfgStylePrefix').value;
    patch.negativePrompt = document.getElementById('cfgNegPrompt').value;
  } else if (state.settingsSubtab === 'loras') {
    const list = (state.config.activeLoras || []).map((l, idx) => ({
      ...l,
      enabled: document.querySelector('.loraEn[data-idx="' + idx + '"]')?.checked ?? true,
      strengthModel: Number(document.querySelector('.loraSm[data-idx="' + idx + '"]')?.value ?? 0.7),
      strengthClip: Number(document.querySelector('.loraSc[data-idx="' + idx + '"]')?.value ?? 0.7),
      triggerWords: document.querySelector('.loraTw[data-idx="' + idx + '"]')?.value.trim() || '',
    }));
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
    document.getElementById('cfgRefSteps').value = '8';
    document.getElementById('cfgCfg').value = '1.0';
    document.getElementById('cfgSampler').value = 'euler';
    document.getElementById('cfgScheduler').value = 'simple';
    toast('Krea 2 Turbo (8 Adım · CFG 1.0) değerleri dolduruldu — kaydetmeyi unutmayın.');
  });

  document.getElementById('btnPresetRaw')?.addEventListener('click', () => {
    document.getElementById('cfgSteps').value = '28';
    document.getElementById('cfgRefSteps').value = '20';
    document.getElementById('cfgCfg').value = '4.0';
    document.getElementById('cfgSampler').value = 'euler';
    document.getElementById('cfgScheduler').value = 'simple';
    toast('Krea 2 Raw (28 Adım · CFG 4.0) değerleri dolduruldu — kaydetmeyi unutmayın.');
  });

  document.querySelectorAll('.btnApplyPreset').forEach((btn) => btn.addEventListener('click', () => {
    const all = [...STYLE_PRESETS, ...(state.config.customStylePresets || [])];
    const p = all.find((x) => x.id === btn.dataset.id);
    if (!p) return;
    document.getElementById('cfgStylePrefix').value = p.prefix || p.stylePrefix || '';
    document.getElementById('cfgNegPrompt').value = p.negative || p.negativePrompt || '';
    toast('Stil preseti uygulandı: ' + (p.name || p.label || p.id));
  }));

  document.getElementById('btnRefreshLoras')?.addEventListener('click', async () => {
    const r = await api('/v1/loras?refresh=1');
    state.loras = r.loras || [];
    renderSettings();
    toast(state.loras.length + ' LoRA listelendi.');
  });

  document.getElementById('btnAddLora')?.addEventListener('click', () => {
    const name = document.getElementById('selAddLora').value;
    if (!name) return;
    const list = Array.isArray(state.config.activeLoras) ? [...state.config.activeLoras] : [];
    if (!list.some((x) => x.name === name)) {
      list.push({ id: 'lora_' + Date.now(), name, enabled: true, strengthModel: 0.7, strengthClip: 0.7, triggerWords: '', applyTo: 'all' });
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
      state.diag = await api('/v1/diagnostics').catch(() => state.diag);
      renderSettings();
      toast('Krea 2 ayarları kaydedildi.');
    } catch (e) { toast('Kaydetme hatası: ' + e.message, 5000); }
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

setInterval(async () => {
  try {
    const st = await api('/v1/status');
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
