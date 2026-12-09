export function renderSidecarHtml() {
  return `<!DOCTYPE html>
<html lang="tr">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>Webtoon RPG · Canlı Vücut & Gardırop Kasası</title>
  <link rel="preconnect" href="https://fonts.googleapis.com" />
  <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin />
  <link href="https://fonts.googleapis.com/css2?family=JetBrains+Mono:wght@400;500;600&family=Plus+Jakarta+Sans:wght@400;500;600;700&display=swap" rel="stylesheet" />
  <style>
    :root {
      --bg: #0b0e14;
      --surface: #111620;
      --surface-alt: #0d111a;
      --border: #1e293b;
      --border-strong: #334155;
      --text: #f1f5f9;
      --muted: #94a3b8;
      --dim: #64748b;
      --accent: #0ea5e9;
      --accent-hover: #38bdf8;
      --ok: #34d399;
      --warn: #fbbf24;
      --err: #fb7185;
      --font-sans: 'Plus Jakarta Sans', -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif;
      --font-mono: 'JetBrains Mono', ui-monospace, SFMono-Regular, Menlo, monospace;
    }
    * { box-sizing: border-box; }
    body {
      margin: 0;
      background: var(--bg);
      color: var(--text);
      font-family: var(--font-sans);
      font-size: 14px;
      line-height: 1.5;
      letter-spacing: 0.01em;
    }
    a { color: inherit; text-decoration: none; }
    button, input, select, textarea { font-family: inherit; }
    .mono { font-family: var(--font-mono); font-variant-numeric: tabular-nums; }
    .topbar {
      position: sticky;
      top: 0;
      z-index: 20;
      background: rgba(11, 14, 20, 0.94);
      backdrop-filter: blur(8px);
      border-bottom: 1px solid var(--border);
    }
    .topbar-inner {
      max-width: 1200px;
      margin: 0 auto;
      padding: 14px 24px;
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 32px;
    }
    .brand {
      font-size: 16px;
      font-weight: 700;
      color: #fff;
      white-space: nowrap;
      flex-shrink: 0;
      letter-spacing: -0.01em;
    }
    .nav {
      display: flex;
      align-items: center;
      gap: 24px;
      overflow-x: auto;
    }
    .nav-btn {
      background: none;
      border: none;
      color: var(--muted);
      font-size: 13px;
      font-weight: 500;
      padding: 4px 0;
      cursor: pointer;
      white-space: nowrap;
      flex-shrink: 0;
      border-bottom: 2px solid transparent;
      transition: color 0.15s ease, border-color 0.15s ease;
    }
    .nav-btn:hover { color: #fff; }
    .nav-btn.active { color: #fff; border-bottom-color: var(--accent); }
    .primary-btn {
      background: var(--accent);
      color: #090d14;
      border: none;
      border-radius: 8px;
      padding: 8px 16px;
      font-size: 13px;
      font-weight: 600;
      cursor: pointer;
      white-space: nowrap;
      flex-shrink: 0;
      transition: background 0.15s ease;
    }
    .primary-btn:hover { background: var(--accent-hover); }
    .primary-btn:disabled { opacity: 0.55; cursor: not-allowed; }
    .btn {
      background: var(--surface);
      color: var(--text);
      border: 1px solid var(--border-strong);
      border-radius: 7px;
      padding: 6px 12px;
      font-size: 12px;
      font-weight: 500;
      cursor: pointer;
      white-space: nowrap;
      transition: background 0.15s ease;
    }
    .btn:hover { background: #1a2232; }
    .btn:disabled { opacity: 0.5; cursor: not-allowed; }
    .btn-sky {
      border-color: rgba(14, 165, 233, 0.55);
      background: rgba(14, 165, 233, 0.12);
      color: #7dd3fc;
    }
    .btn-sky:hover { background: rgba(14, 165, 233, 0.22); }
    .btn-amber {
      border-color: rgba(251, 191, 36, 0.45);
      background: rgba(251, 191, 36, 0.08);
      color: var(--warn);
    }
    .wrap {
      max-width: 1200px;
      margin: 0 auto;
      padding: 28px 24px 64px;
      display: flex;
      flex-direction: column;
      gap: 24px;
    }
    .card {
      background: var(--surface);
      border: 1px solid var(--border);
      border-radius: 12px;
      padding: 20px;
    }
    .progress-strip {
      background: var(--surface);
      border: 1px solid rgba(14, 165, 233, 0.45);
      border-radius: 10px;
      padding: 12px 16px;
      display: none;
      flex-direction: column;
      gap: 8px;
    }
    .progress-strip.visible { display: flex; }
    .progress-track {
      height: 5px;
      border-radius: 999px;
      background: var(--bg);
      overflow: hidden;
    }
    .progress-fill {
      height: 100%;
      background: var(--accent);
      width: 20%;
      transition: width 0.25s ease;
    }
    .toolbar {
      display: flex;
      flex-wrap: wrap;
      align-items: center;
      justify-content: space-between;
      gap: 14px;
    }
    .input, select.input, textarea.input {
      background: var(--bg);
      border: 1px solid var(--border-strong);
      border-radius: 8px;
      color: var(--text);
      padding: 7px 10px;
      font-size: 12px;
      outline: none;
    }
    .input:focus { border-color: var(--accent); }
    .char-grid {
      display: grid;
      grid-template-columns: minmax(0, 5fr) minmax(0, 7fr);
      gap: 24px;
      align-items: start;
    }
    @media (max-width: 920px) {
      .char-grid { grid-template-columns: 1fr; }
    }
    .outfit-grid {
      display: grid;
      grid-template-columns: repeat(auto-fill, minmax(220px, 1fr));
      gap: 14px;
    }
    .asset-frame {
      position: relative;
      width: 100%;
      border-radius: 8px;
      border: 1px solid var(--border);
      background: var(--bg);
      overflow: hidden;
    }
    .asset-3-2 { aspect-ratio: 3 / 2; }
    .asset-3-4 { aspect-ratio: 3 / 4; }
    .asset-frame img {
      width: 100%;
      height: 100%;
      object-fit: cover;
      display: block;
      transition: filter 0.2s ease, transform 0.2s ease;
    }
    .asset-frame img.blurred {
      filter: blur(18px);
      transform: scale(1.06);
    }
    .asset-fallback {
      width: 100%;
      height: 100%;
      display: flex;
      flex-direction: column;
      align-items: center;
      justify-content: center;
      gap: 6px;
      padding: 16px;
      text-align: center;
      color: var(--dim);
      font-size: 12px;
    }
    .meta-line {
      font-size: 12px;
      color: var(--muted);
    }
    .diag-grid {
      display: grid;
      grid-template-columns: repeat(auto-fit, minmax(240px, 1fr));
      gap: 14px;
    }
    .diag-item {
      background: var(--surface-alt);
      border: 1px solid var(--border);
      border-radius: 10px;
      padding: 14px;
    }
    .status-ok { color: var(--ok); }
    .status-warn { color: var(--warn); }
    .status-err { color: var(--err); }
    .hidden { display: none !important; }
    .toast {
      position: fixed;
      bottom: 20px;
      right: 20px;
      background: var(--surface);
      border: 1px solid var(--border-strong);
      border-radius: 8px;
      padding: 10px 14px;
      font-size: 12px;
      color: #fff;
      z-index: 50;
      box-shadow: 0 12px 28px rgba(0,0,0,0.45);
      display: none;
    }
    .subtab-bar {
      display: inline-flex;
      align-items: center;
      gap: 4px;
      background: var(--bg);
      border: 1px solid var(--border);
      border-radius: 9px;
      padding: 4px;
    }
    .subtab-btn {
      background: transparent;
      color: var(--muted);
      border: 1px solid transparent;
      border-radius: 6px;
      padding: 6px 14px;
      font-size: 12px;
      font-weight: 600;
      cursor: pointer;
      white-space: nowrap;
      flex-shrink: 0;
      transition: all 0.15s ease;
    }
    .subtab-btn:hover { color: #fff; }
    .subtab-btn.active {
      background: var(--surface);
      color: #fff;
      border-color: var(--border-strong);
    }
    .lora-stack-row {
      background: var(--bg);
      border: 1px solid var(--border);
      border-radius: 10px;
      padding: 14px;
      display: flex;
      flex-direction: column;
      gap: 12px;
    }
    .lora-lib-row {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 14px;
      padding: 10px 14px;
      border-bottom: 1px solid var(--border);
    }
    .lora-lib-row:last-child { border-bottom: none; }
    .lora-lib-row:hover { background: rgba(255, 255, 255, 0.02); }
    .lora-range {
      width: 100%;
      accent-color: var(--accent);
      cursor: pointer;
    }
  </style>
</head>
<body>
  <header class="topbar">
    <div class="topbar-inner">
      <div class="brand">Webtoon RPG · Canlı Kasa</div>
      <nav class="nav">
        <button type="button" class="nav-btn active" data-tab="vault">Karakter &amp; Gardırop</button>
        <button type="button" class="nav-btn" data-tab="diag">Sistem Tanısı</button>
        <button type="button" class="nav-btn" data-tab="settings">Motor Ayarları</button>
        <a id="launcher-console-link" href="http://127.0.0.1:3848" target="_blank" rel="noopener noreferrer" class="nav-btn">Başlatıcı Konsolu</a>
      </nav>
      <button type="button" id="refresh-all-btn" class="primary-btn">Verileri Yenile</button>
    </div>
  </header>

  <main class="wrap">
    <section id="progress-strip" class="progress-strip">
      <div class="toolbar">
        <strong id="progress-title" style="font-size:13px;color:#fff;">İşlem Yürütülüyor</strong>
        <span id="progress-counter" class="mono" style="font-size:12px;color:#7dd3fc;">0 / 0</span>
      </div>
      <div class="progress-track"><div id="progress-fill" class="progress-fill"></div></div>
    </section>

    <section id="tab-vault" style="display:flex;flex-direction:column;gap:20px;">
      <div class="card toolbar">
        <div style="display:flex;flex-wrap:wrap;align-items:center;gap:12px;">
          <label for="chat-select" style="font-size:12px;color:var(--muted);">Sohbet Oturumu</label>
          <select id="chat-select" class="input" style="min-width:220px;"></select>
          <span id="chat-meta" class="meta-line mono"></span>
        </div>
        <div style="display:flex;align-items:center;gap:10px;flex-wrap:wrap;">
          <button type="button" id="toggle-add-char-btn" class="btn btn-sky">+ Karakter Tanımla / Ekle</button>
          <button type="button" id="toggle-blur-btn" class="btn">Vücut Önizlemelerini Göster</button>
        </div>
      </div>
      <form id="add-char-form" class="card hidden" style="display:flex;flex-direction:column;gap:12px;border-color:rgba(14,165,233,0.45);">
        <div class="toolbar">
          <strong style="font-size:14px;color:#fff;">Yeni Karakter veya Oyuncu Karakteri Tanımla</strong>
          <span class="meta-line">Tanımlayınca otomatik Vücut Referansı + Gardırop Kartı üretilir</span>
        </div>
        <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(200px,1fr));gap:10px;">
          <input name="charName" class="input" required placeholder="Adı (ör. Berk)" />
          <select name="genderTag" class="input">
            <option value="1boy">Erkek (1boy)</option>
            <option value="1girl">Kadın (1girl)</option>
            <option value="1other">Diğer (1other)</option>
          </select>
          <input name="outfitLabel" class="input" placeholder="Başlangıç Kıyafeti Adı (ör. Gece Pelerini)" />
        </div>
        <input name="baseTags" class="input mono" required placeholder="Yüz/Saç/Göz (İngilizce, ör. handsome young man, short messy black hair, sharp dark brown eyes, light stubble, fair skin)" />
        <input name="bodyTags" class="input mono" placeholder="Vücut Yapısı (İngilizce, ör. tall lean athletic muscular build, broad shoulders, toned torso)" />
        <input name="wearPieces" class="input mono" placeholder="Kıyafet Parçaları (İngilizce virgülle, ör. dark charcoal wool coat, black collared shirt, dark trousers, leather boots)" />
        <div style="display:flex;gap:8px;justify-content:flex-end;">
          <button type="button" id="cancel-add-char-btn" class="btn">İptal</button>
          <button type="submit" class="primary-btn">Kaydet ve Görselleri Üret</button>
        </div>
      </form>
      <div id="vault-characters" style="display:flex;flex-direction:column;gap:20px;"></div>
    </section>

    <section id="tab-diag" class="hidden" style="display:flex;flex-direction:column;gap:18px;">
      <div class="card toolbar">
        <div>
          <h2 style="margin:0;font-size:16px;color:#fff;">ComfyUI Düğüm, Model &amp; Servis Tanısı</h2>
          <p style="margin:4px 0 0;font-size:12px;color:var(--muted);">
            WAI-Illustrious-SDXL v17 (CheckpointLoaderSimple, CLIPSkip -2, IP-Adapter Plus, CLIP-ViT-H), Qwen-Image-2.1 Omni veya Anima v1.1 + LM Studio doğrulaması.
          </p>
        </div>
        <button type="button" id="run-diag-btn" class="btn btn-sky">Tanıyı Yeniden Çalıştır</button>
      </div>
      <div id="diag-warnings" class="hidden card" style="border-color:rgba(251,191,36,0.45);"></div>
      <div id="diag-grid" class="diag-grid"></div>
    </section>

    <section id="tab-settings" class="hidden">
      <form id="settings-form" novalidate class="card" style="display:flex;flex-direction:column;gap:18px;">
        <div class="toolbar" style="border-bottom:1px solid var(--border);padding-bottom:14px;">
          <div>
            <h2 style="margin:0;font-size:16px;color:#fff;">Görsel Motor &amp; Referans Ayarları</h2>
            <p style="margin:4px 0 0;font-size:12px;color:var(--muted);">Değişiklikler doğrudan yerel sidecar-db.json dosyasına yazılır. Yalnızca seçili görsel motorun ayarları gösterilir ve her motorun profili ayrı saklanır.</p>
          </div>
          <div style="display:flex;flex-wrap:wrap;gap:8px;align-items:center;">
            <button type="button" class="btn btn-sky preset-engine" data-preset="wai_v17">WAI-Illustrious v17 (Varsayılan · IP-Adapter)</button>
            <button type="button" class="btn preset-engine" data-preset="qwen_fp8">Qwen 2.1 · FP8</button>
            <button type="button" class="btn preset-engine" data-preset="qwen_nvfp4">Qwen 2.1 · NVFP4</button>
            <button type="button" class="btn preset-engine" data-preset="qwen_gguf">Qwen 2.1 · Q5_K_M (GGUF)</button>
            <button type="button" class="btn preset-engine" data-preset="anima">Anima v1.1 (Eski)</button>
            <button type="submit" class="primary-btn settings-save-btn">Ayarları Kaydet</button>
          </div>
        </div>
        <div id="settings-save-status" class="hidden mono" style="padding:8px 12px;border-radius:8px;font-size:12px;border:1px solid rgba(52,211,153,0.4);background:rgba(52,211,153,0.1);color:var(--ok);"></div>

        <div class="toolbar">
          <div class="subtab-bar" role="tablist" aria-label="Motor Ayarları Alt Sekmeleri">
            <button type="button" class="subtab-btn active" data-settings-subtab="general">Genel &amp; Motor</button>
            <button type="button" class="subtab-btn" data-settings-subtab="lora">LoRA Yöneticisi <span id="lora-subtab-count" class="mono" style="color:#7dd3fc;margin-left:4px;">(0 Aktif)</span></button>
          </div>
          <span id="lora-engine-scope-hint" class="meta-line">Aktif profil: WAI-Illustrious v17 · Her motor kendi ayarlarını ve LoRA zincirini ayrı saklar.</span>
        </div>

        <div id="settings-subtab-general" style="display:flex;flex-direction:column;gap:18px;">
          <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(220px,1fr));gap:14px;">
            <label style="display:flex;flex-direction:column;gap:5px;font-size:12px;color:var(--muted);">
              Görsel Motoru
              <select name="engineMode" class="input">
                <option value="wai_illustrious_v17">WAI-Illustrious-SDXL v17 + IP-Adapter (Varsayılan)</option>
                <option value="qwen21_omni">Qwen-Image-2.1 Uncensored Omni</option>
                <option value="anima">Anima v1.1 + RefAdapter (Eski)</option>
              </select>
            </label>
            <label style="display:flex;flex-direction:column;gap:5px;font-size:12px;color:var(--muted);">
              LM Studio URL
              <input name="lmStudioUrl" class="input mono" />
            </label>
            <label style="display:flex;flex-direction:column;gap:5px;font-size:12px;color:var(--muted);">
              LM Studio Model Adı
              <input name="lmModel" class="input mono" />
            </label>
            <label style="display:flex;flex-direction:column;gap:5px;font-size:12px;color:var(--muted);">
              ComfyUI URL
              <input name="comfyUrl" class="input mono" />
            </label>
            <label style="display:flex;flex-direction:column;gap:5px;font-size:12px;color:var(--muted);">
              Sahne Steps
              <input type="number" step="1" name="steps" class="input mono" />
            </label>
            <label style="display:flex;flex-direction:column;gap:5px;font-size:12px;color:var(--muted);">
              Vücut/Kıyafet Kartı Steps
              <input type="number" step="1" name="refSheetSteps" class="input mono" />
            </label>
            <label style="display:flex;flex-direction:column;gap:5px;font-size:12px;color:var(--muted);">
              <span id="cfg-label-text">CFG Ölçeği (WAI Önerilen: 5.5)</span>
              <input type="number" step="any" name="cfg" class="input mono" />
            </label>
            <label style="display:flex;flex-direction:column;gap:5px;font-size:12px;color:var(--muted);">
              Sampler / Scheduler
              <div style="display:flex;gap:6px;">
                <input name="samplerName" class="input mono" style="flex:1;min-width:0;" />
                <input name="scheduler" class="input mono" style="flex:1;min-width:0;" />
              </div>
            </label>
            <label style="display:flex;flex-direction:column;gap:5px;font-size:12px;color:var(--muted);">
              Kadraj Oranı
              <select name="aspectMode" class="input">
                <option value="vertical_webtoon">Dikey Webtoon (Önerilen · Yükseklik &gt; Genişlik)</option>
                <option value="portrait_3_4">Portre 3:4</option>
                <option value="portrait_2_3">Portre 2:3</option>
                <option value="landscape_16_9">Yatay Sinematik (16:9)</option>
              </select>
            </label>
            <label style="display:flex;flex-direction:column;gap:5px;font-size:12px;color:var(--muted);">
              Derecelendirme Modu
              <select name="safetyMode" class="input">
                <option value="auto">Otomatik (Sahneye Göre)</option>
                <option value="off">Etiket Kapalı (Tamamen Serbest)</option>
                <option value="nsfw">NSFW</option>
                <option value="explicit">Explicit</option>
                <option value="sensitive">Sensitive</option>
                <option value="safe">Safe</option>
              </select>
            </label>
          </div>

          <div id="wai-settings-panel" style="background:var(--surface-alt);border:1px solid rgba(16,185,129,0.35);border-radius:10px;padding:14px;display:flex;flex-direction:column;gap:12px;">
            <div class="toolbar">
              <div>
                <strong style="font-size:13px;color:#fff;">WAI-Illustrious-SDXL v17 &amp; IP-Adapter Plus (Karakter Tutarlılığı)</strong>
                <p style="margin:3px 0 0;font-size:11px;color:var(--muted);">
                  <code>models/checkpoints/waiIllustriousSDXL_v170.safetensors</code> + <code>ComfyUI_IPAdapter_plus</code> (ViT-H) kullanarak 1–4 karakterin yüz, saç, kıyafet ve yarı-insan detaylarını bölgesel maske ile kilitler.
                </p>
              </div>
              <label style="display:inline-flex;align-items:center;gap:8px;font-size:12px;font-weight:600;color:#6ee7b7;cursor:pointer;background:rgba(16,185,129,0.12);border:1px solid rgba(16,185,129,0.45);padding:6px 12px;border-radius:8px;">
                <input type="checkbox" name="useIpAdapter" />
                <span>IP-Adapter Tutarlılığı Aktif</span>
              </label>
            </div>
            <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(210px,1fr));gap:12px;">
              <label style="display:flex;flex-direction:column;gap:5px;font-size:12px;color:var(--muted);">
                WAI Checkpoint (models/checkpoints)
                <input name="checkpointName" class="input mono" />
              </label>
              <label style="display:flex;flex-direction:column;gap:5px;font-size:12px;color:var(--muted);">
                Özel SDXL VAE (Boş = Checkpoint Yerleşik)
                <input name="sdxlVaeName" class="input mono" placeholder="Boş bırakılabilir (WAI v17 VAE yerleşiktir)" />
              </label>
              <label style="display:flex;flex-direction:column;gap:5px;font-size:12px;color:var(--muted);">
                CLIP Skip (WAI v17 için -2)
                <input type="number" step="1" min="-12" max="-1" name="clipSkip" class="input mono" />
              </label>
              <label style="display:flex;flex-direction:column;gap:5px;font-size:12px;color:var(--muted);">
                IP-Adapter Modeli (models/ipadapter)
                <input name="ipAdapterName" class="input mono" />
              </label>
              <label style="display:flex;flex-direction:column;gap:5px;font-size:12px;color:var(--muted);">
                CLIP Vision Encoder (models/clip_vision)
                <input name="clipVisionName" class="input mono" />
              </label>
              <label style="display:flex;flex-direction:column;gap:5px;font-size:12px;color:var(--muted);">
                Kart / Sahne IP-Adapter Ağırlığı
                <div style="display:flex;gap:6px;">
                  <input type="number" step="0.05" name="ipAdapterWeight" title="Kart Ağırlığı (0.78)" class="input mono" style="flex:1;min-width:0;" />
                  <input type="number" step="0.05" name="ipAdapterWeightScene" title="Sahne Ağırlığı (0.68)" class="input mono" style="flex:1;min-width:0;" />
                </div>
              </label>
              <label style="display:flex;flex-direction:column;gap:5px;font-size:12px;color:var(--muted);">
                IP-Adapter Weight Type
                <select name="ipAdapterWeightType" class="input">
                  <option value="weak input">weak input (Önerilen · Yüz/Kıyafet + Serbest Poz)</option>
                  <option value="ease in">ease in (Güçlü Yüz/Kıyafet)</option>
                  <option value="ease in-out">ease in-out</option>
                  <option value="linear">linear</option>
                  <option value="ease out">ease out (Poz Kopyalar)</option>
                  <option value="style transfer">style transfer</option>
                  <option value="composition">composition</option>
                </select>
              </label>
              <label style="display:flex;flex-direction:column;gap:5px;font-size:12px;color:var(--muted);">
                IP-Adapter End At (0.80 – 0.90)
                <input type="number" step="0.05" name="ipAdapterEndAt" class="input mono" />
              </label>
            </div>
            <label style="display:inline-flex;align-items:center;gap:8px;font-size:12px;font-weight:600;color:#7dd3fc;cursor:pointer;background:rgba(14,165,233,0.10);border:1px solid rgba(14,165,233,0.35);padding:8px 12px;border-radius:8px;align-self:flex-start;">
              <input type="checkbox" name="autoHybridQwen" />
              <span>Hibrit Qwen 2.1 Otomatik Yönlendirme (Kuruluysa Kartlar &amp; 3+ Karakter Sahneleri)</span>
            </label>
          </div>

          <div id="unet-engine-settings-panel" class="hidden" style="background:var(--surface-alt);border:1px solid rgba(14,165,233,0.35);border-radius:10px;padding:14px;display:flex;flex-direction:column;gap:12px;">
            <div class="toolbar">
              <div>
                <strong id="unet-panel-title" style="font-size:13px;color:#fff;">Qwen-Image-2.1 Uncensored Omni Model &amp; Turbo LoRA Ayarları</strong>
                <p id="unet-panel-desc" style="margin:3px 0 0;font-size:11px;color:var(--muted);">
                  <code>models/diffusion_models/</code> + <code>Qwen3-VL 8B CLIP</code> + <code>2.1 VAE</code> kullanarak doğal dil ve yerel çoklu referans (&lt;image1&gt;..&lt;image4&gt;) ile sahne üretir.
                </p>
              </div>
              <label id="qwen-turbo-toggle-wrap" style="display:inline-flex;align-items:center;gap:8px;font-size:12px;font-weight:600;color:#7dd3fc;cursor:pointer;background:rgba(14,165,233,0.12);border:1px solid rgba(14,165,233,0.45);padding:6px 12px;border-radius:8px;">
                <input type="checkbox" name="useTurboLora" />
                <span>8-Step Turbo LoRA (Hız modu · Negatif prompt kapalı)</span>
              </label>
            </div>
            <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(210px,1fr));gap:12px;">
              <label style="display:flex;flex-direction:column;gap:5px;font-size:12px;color:var(--muted);">
                <span id="unet-input-label">Diffusion Model (UNet / GGUF)</span>
                <input name="unetName" class="input mono" />
              </label>
              <label style="display:flex;flex-direction:column;gap:5px;font-size:12px;color:var(--muted);">
                <span id="clip-input-label">Text Encoder (CLIP / Qwen3-VL 8B)</span>
                <input name="clipName" class="input mono" />
              </label>
              <label style="display:flex;flex-direction:column;gap:5px;font-size:12px;color:var(--muted);">
                VAE Dosyası (models/vae)
                <input name="vaeName" class="input mono" />
              </label>
              <label id="qwen-turbo-lora-field" style="display:flex;flex-direction:column;gap:5px;font-size:12px;color:var(--muted);">
                8-Step Turbo LoRA Dosyası (Qwen 2.1)
                <input name="turboLoraName" class="input mono" />
              </label>
              <label id="qwen-auraflow-field" style="display:flex;flex-direction:column;gap:5px;font-size:12px;color:var(--muted);">
                AuraFlow Shift (Qwen 2.1 Önerilen: 3.0)
                <input type="number" step="any" name="auraFlowShift" class="input mono" />
              </label>
              <label id="anima-ref-lora-field" class="hidden" style="display:flex;flex-direction:column;gap:5px;font-size:12px;color:var(--muted);">
                Anima Ref Adapter LoRA (models/loras)
                <input name="refAdapterLora" class="input mono" />
              </label>
              <label id="anima-ref-guidance-field" class="hidden" style="display:flex;flex-direction:column;gap:5px;font-size:12px;color:var(--muted);">
                Normal / Hasarlı Ref Guidance
                <div style="display:flex;gap:6px;">
                  <input type="number" step="0.1" name="refGuidanceIntact" title="Normal Ref Guidance (3.5)" class="input mono" style="flex:1;min-width:0;" />
                  <input type="number" step="0.1" name="refGuidanceModified" title="Hasarlı Ref Guidance (2.4)" class="input mono" style="flex:1;min-width:0;" />
                </div>
              </label>
              <label id="anima-ref-strength-field" class="hidden" style="display:flex;flex-direction:column;gap:5px;font-size:12px;color:var(--muted);">
                Normal / Hasarlı Strength &amp; Ref End
                <div style="display:flex;gap:6px;">
                  <input type="number" step="0.05" name="refStrengthIntact" title="Normal Ref Strength (0.72)" class="input mono" style="flex:1;min-width:0;" />
                  <input type="number" step="0.05" name="refStrengthModified" title="Hasarlı Ref Strength (0.60)" class="input mono" style="flex:1;min-width:0;" />
                  <input type="number" step="0.05" name="refEnd" title="Ref End Eşiği (0.60)" class="input mono" style="flex:1;min-width:0;" />
                </div>
              </label>
            </div>
          </div>

          <div style="background:var(--surface-alt);border:1px solid rgba(14,165,233,0.35);border-radius:10px;padding:14px;display:flex;flex-direction:column;gap:12px;">
            <div class="toolbar">
              <div>
                <strong style="font-size:13px;color:#fff;">Otomatik Görsel Kalite Kontrol (QC) Motoru</strong>
                <p style="margin:3px 0 0;font-size:11px;color:var(--muted);">
                  Sahne görseli üretildiğinde yerel LM Studio Vision (VLM) modeliyle uzuv/anatomi, karakter sayısı, klonlama ve saç rengi kontrolü yapar. WAI-Illustrious v17 modunda ince hataları SDXL Img2Img ile, yapısal/klon hatalarını ise temiz yeniden çizimle düzeltir; Qwen 2.1 modunda yerinde düzenler.
                </p>
              </div>
              <label style="display:inline-flex;align-items:center;gap:8px;font-size:12px;font-weight:600;color:#7dd3fc;cursor:pointer;background:rgba(14,165,233,0.14);border:1px solid rgba(14,165,233,0.45);padding:6px 12px;border-radius:8px;">
                <input type="checkbox" name="qcEnabled" />
                <span>Kalite Kontrol Motoru Aktif</span>
              </label>
            </div>
            <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(210px,1fr));gap:12px;">
              <label style="display:flex;flex-direction:column;gap:5px;font-size:12px;color:var(--muted);">
                Kontrol Sertlik Seviyesi
                <select name="qcStrictness" class="input">
                  <option value="low">Düşük · Esnek (Eşik: 60/100 · Ufak hatalara onay verir)</option>
                  <option value="medium">Orta · Dengeli (Eşik: 75/100 · Önerilen)</option>
                  <option value="high">Yüksek · Titiz (Eşik: 88/100 · El/parmak dahil sıkı kontrol)</option>
                </select>
              </label>
              <label style="display:flex;flex-direction:column;gap:5px;font-size:12px;color:var(--muted);">
                Maksimum Yeniden Üretim Hakkı
                <select name="qcMaxRetries" class="input mono">
                  <option value="1">1 Tekrar (En Hızlı · Maks. 2 Deneme)</option>
                  <option value="2">2 Tekrar (Önerilen · Maks. 3 Deneme)</option>
                  <option value="3">3 Tekrar (Maksimum Kalite · Maks. 4 Deneme)</option>
                </select>
              </label>
              <label style="display:flex;flex-direction:column;gap:5px;font-size:12px;color:var(--muted);">
                Özel Vision (VLM) Model Adı (İsteğe Bağlı)
                <input name="qcVisionModel" class="input mono" placeholder="Boşsa LM Studio'daki gerçek VLM otomatik seçilir (ör. qwen2.5-vl-7b)" />
                <span style="font-size:11px;color:#94a3b8;">Not: mmproj/Vision desteği olmayan metin modelleri görsel okuyamaz.</span>
              </label>
            </div>
          </div>

          <div style="display:flex;flex-direction:column;gap:8px;">
            <div class="toolbar">
              <span style="font-size:12px;color:var(--muted);">Stil Ön Eki (Style Prefix) &amp; Özel Prompt Kalıpları</span>
              <div style="display:flex;flex-wrap:wrap;gap:6px;align-items:center;">
                <button type="button" class="btn btn-sky preset-style style-btn-wai" data-style="wai_anime">WAI · Illustrious Anime</button>
                <button type="button" class="btn preset-style style-btn-wai" data-style="wai_semi_real">WAI · Yarı-Gerçekçi</button>
                <button type="button" class="btn preset-style style-btn-wai" data-style="wai_dark_fantasy">WAI · Karanlık Fantezi</button>
                <button type="button" class="btn preset-style style-btn-qwen hidden" data-style="semi_real">Qwen · Yarı-Gerçekçi</button>
                <button type="button" class="btn preset-style style-btn-qwen hidden" data-style="cinematic_photo">Qwen · Sinematik</button>
                <button type="button" class="btn preset-style style-btn-qwen hidden" data-style="webtoon">Webtoon / Manhwa</button>
                <button type="button" id="toggle-custom-preset-btn" class="btn btn-sky">+ Özel Kalıp Oluştur</button>
              </div>
            </div>
            <div id="custom-style-presets-bar" style="display:flex;flex-wrap:wrap;gap:6px;align-items:center;"></div>
            <div id="custom-preset-creator" class="hidden" style="background:var(--surface-alt);border:1px solid rgba(14,165,233,0.45);border-radius:10px;padding:12px;display:flex;flex-direction:column;gap:10px;">
              <div class="toolbar">
                <strong style="font-size:12px;color:#fff;">Yeni Özel Görsel Prompt Kalıbı Oluştur</strong>
                <span class="meta-line">Çeşitli stil kalıpları oluşturup istediğiniz zaman tek tıkla seçebilirsiniz</span>
              </div>
              <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(220px,1fr));gap:8px;">
                <input type="text" id="custom-preset-name" class="input" placeholder="Kalıp Adı (ör. Gotik Karanlık Anime, Retro Manhwa)" />
                <input type="text" id="custom-preset-prefix" class="input mono" placeholder="Stil Ön Eki (boş bırakılırsa aşağıdaki Stil Ön Eki alanı kullanılır)" />
              </div>
              <input type="text" id="custom-preset-negative" class="input mono" placeholder="İsteğe Bağlı Özel Negatif Prompt (boş bırakılırsa aşağıdaki Negatif Prompt alanı kullanılır)" />
              <div style="display:flex;gap:8px;justify-content:flex-end;flex-wrap:wrap;">
                <button type="button" id="use-current-for-preset-btn" class="btn">Mevcut Stil Alanlarını Kopyala</button>
                <button type="button" id="cancel-custom-preset-btn" class="btn">Kapat</button>
                <button type="button" id="save-custom-preset-btn" class="primary-btn">Kalıbı Kaydet &amp; Uygula</button>
              </div>
            </div>
            <textarea name="stylePrefix" rows="2" class="input mono"></textarea>
          </div>

          <label style="display:flex;flex-direction:column;gap:5px;font-size:12px;color:var(--muted);">
            Negatif Prompt
            <textarea name="negativePrompt" rows="2" class="input mono"></textarea>
          </label>
          <div style="display:flex;justify-content:flex-end;border-top:1px solid var(--border);padding-top:14px;">
            <button type="submit" class="primary-btn settings-save-btn">Ayarları Kaydet</button>
          </div>
        </div>

        <div id="settings-subtab-lora" class="hidden" style="display:flex;flex-direction:column;gap:18px;">
          <div style="background:var(--surface-alt);border:1px solid var(--border);border-radius:10px;padding:16px;display:flex;flex-direction:column;gap:14px;">
            <div class="toolbar">
              <div>
                <strong style="font-size:14px;color:#fff;">Çoklu LoRA Yöneticisi &amp; Sıralı Zincir</strong>
                <p id="lora-scan-status" style="margin:3px 0 0;font-size:12px;color:var(--muted);">
                  ComfyUI <code>models/loras/</code> klasöründeki LoRA dosyalarını tarar. Birden fazla LoRA aynı anda sıralı zincir (Node #100+) olarak çalıştırılabilir.
                </p>
              </div>
              <div style="display:flex;flex-wrap:wrap;gap:8px;align-items:center;">
                <button type="button" id="scan-loras-btn" class="btn btn-sky">ComfyUI'dan Tara</button>
                <button type="button" id="disable-all-loras-btn" class="btn">Tümünü Kapat</button>
              </div>
            </div>

            <div class="toolbar">
              <div style="display:flex;flex-wrap:wrap;gap:8px;align-items:center;flex:1;min-width:240px;">
                <input type="text" id="lora-search-input" class="input mono" placeholder="LoRA dosya adı veya alt klasör ara..." style="flex:1;min-width:200px;" />
                <div class="subtab-bar">
                  <button type="button" id="lora-filter-all" class="subtab-btn active" style="padding:4px 10px;">Tümü</button>
                  <button type="button" id="lora-filter-active" class="subtab-btn" style="padding:4px 10px;">Yalnızca Aktifler</button>
                </div>
              </div>
              <div style="display:flex;gap:8px;align-items:center;flex-wrap:wrap;">
                <input type="text" id="manual-lora-name" class="input mono" placeholder="Manuel dosya (ör. detail_tweaker.safetensors)" style="min-width:240px;" />
                <button type="button" id="add-manual-lora-btn" class="btn">+ Manuel Ekle</button>
              </div>
            </div>
          </div>

          <div style="background:var(--surface-alt);border:1px solid var(--border);border-radius:10px;padding:16px;display:flex;flex-direction:column;gap:12px;">
            <div class="toolbar">
              <div>
                <strong style="font-size:13px;color:#fff;">Aktif Çoklu LoRA Zinciri (Yukarıdan Aşağıya Sırayla Uygulanır)</strong>
                <p style="margin:2px 0 0;font-size:11px;color:var(--muted);">
                  Model Gücü (UNet) ve CLIP Gücü <code>-2.0</code> ile <code>2.0</code> arasında ayarlanabilir. Trigger Words doluysa pozitif prompta otomatik eklenir.
                </p>
              </div>
              <span id="active-lora-summary" class="mono meta-line">0 aktif · 0 zincirde</span>
            </div>
            <div id="active-loras-list" style="display:flex;flex-direction:column;gap:10px;"></div>
          </div>

          <div style="background:var(--surface-alt);border:1px solid var(--border);border-radius:10px;overflow:hidden;display:flex;flex-direction:column;">
            <div class="toolbar" style="padding:12px 16px;border-bottom:1px solid var(--border);">
              <div>
                <strong style="font-size:13px;color:#fff;">İndirilen LoRAlar (ComfyUI\models\loras\)</strong>
                <span class="meta-line" style="margin-left:8px;">İstediğiniz LoRAları tek tıkla zincire ekleyip aynı anda aktif edebilirsiniz</span>
              </div>
              <span id="library-lora-count" class="mono meta-line">0 dosya</span>
            </div>
            <div id="library-loras-list" style="max-height:380px;overflow-y:auto;"></div>
          </div>

          <div style="display:flex;justify-content:flex-end;border-top:1px solid var(--border);padding-top:14px;">
            <button type="submit" class="primary-btn settings-save-btn">LoRA &amp; Motor Ayarlarını Kaydet</button>
          </div>
        </div>
      </form>
    </section>
  </main>

  <div id="toast" class="toast"></div>

  <script>
    (function () {
      let state = {
        chats: {},
        activeChat: '',
        blurNude: true,
        config: null,
        diag: null,
        settingsSubTab: 'general',
        availableLoras: [],
        loraLoading: false,
        hasLoraLoader: true,
        hasLoraLoaderModelOnly: true,
        comfyReachableForLoras: false,
        loraSearch: '',
        loraFilter: 'all',
        activeLorasDraft: [],
        editingEngineMode: 'wai_illustrious_v17'
      };

      const esc = (v) => String(v || '')
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;');

      function showToast(msg) {
        const el = document.getElementById('toast');
        el.textContent = msg;
        el.style.display = 'block';
        clearTimeout(el._t);
        el._t = setTimeout(() => { el.style.display = 'none'; }, 3000);
      }

      const launcherLink = document.getElementById('launcher-console-link');
      if (launcherLink && window.location && window.location.hostname) {
        launcherLink.href = 'http://' + window.location.hostname + ':3848';
      }

      async function api(url, opts) {
        const res = await fetch(url, Object.assign({ cache: 'no-store' }, opts || {}));
        const data = await res.json().catch(() => ({}));
        if (!res.ok) throw new Error(data.error || ('HTTP ' + res.status));
        return data;
      }

      function renderProgress(status) {
        const strip = document.getElementById('progress-strip');
        if (!status || status.phase === 'idle') {
          strip.classList.remove('visible');
          return;
        }
        strip.classList.add('visible');
        document.getElementById('progress-title').textContent = status.stepLabel || 'İşlem sürüyor...';
        const cur = Number(status.currentStep || 0);
        const tot = Number(status.totalSteps || 0);
        document.getElementById('progress-counter').textContent = tot > 0 ? (cur + ' / ' + tot) : status.phase;
        const pct = tot > 0 ? Math.min(100, Math.max(8, Math.round((cur / tot) * 100))) : 35;
        document.getElementById('progress-fill').style.width = pct + '%';
      }

      async function pollStatusOnce() {
        try {
          const st = await api('/v1/status');
          renderProgress(st);
          if (st.phase !== 'idle') {
            setTimeout(pollStatusOnce, 900);
          }
        } catch {}
      }

      function renderVault() {
        const sel = document.getElementById('chat-select');
        const ids = Object.keys(state.chats || {});
        if (!ids.length) {
          sel.innerHTML = '<option value="">Henüz kayıtlı sohbet yok</option>';
          document.getElementById('chat-meta').textContent = '0 sohbet';
          document.getElementById('vault-characters').innerHTML =
            '<div class="card" style="text-align:center;padding:42px;color:var(--muted);">SillyTavern sohbetinde /story veya normal bir lore mesajı başlattığınızda tüm çıplak vücut sayfaları ve gardırop görselleri burada canlı görünecektir.</div>';
          return;
        }
        if (!state.activeChat || !state.chats[state.activeChat]) {
          state.activeChat = ids[0];
        }
        sel.innerHTML = ids.map((id) => '<option value="' + esc(id) + '"' + (id === state.activeChat ? ' selected' : '') + '>' + esc(id) + '</option>').join('');
        const reg = state.chats[state.activeChat];
        const chars = Object.values((reg && reg.characters) || {});
        document.getElementById('chat-meta').textContent = chars.length + ' karakter · Tur ' + (reg.turn_count || 0);

        if (!chars.length) {
          document.getElementById('vault-characters').innerHTML =
            '<div class="card" style="text-align:center;padding:36px;color:var(--muted);">Bu sohbette henüz karakter kaydı oluşmadı.</div>';
          return;
        }

        document.getElementById('vault-characters').innerHTML = chars.map((ch) => {
          const outfits = Object.values(ch.wardrobe || {});
          const bodyFile = ch.body_sheet && ch.body_sheet.image_file;
          const bodyVer = (ch.body_sheet && ch.body_sheet.version) || 0;
          const bodySrc = bodyFile ? ('/v1/assets/' + encodeURIComponent(bodyFile) + '?v=' + bodyVer) : '';
          const marks = ((ch.marks || []).length ? ch.marks.join(', ') : 'Yok');
          const accs = ((ch.accessories || []).length ? ch.accessories.join(', ') : 'Yok');

          const outfitHtml = outfits.length
            ? '<div class="outfit-grid">' + outfits.map((o) => {
                const active = !ch.is_nude && ch.active_outfit_id === o.id;
                const damaged = (o.condition_tags || []).length > 0;
                const oFile = o.current_image_file || o.base_image_file;
                const oSrc = oFile ? ('/v1/assets/' + encodeURIComponent(oFile) + '?v=' + (o.version || 0)) : '';
                return '<div style="background:var(--bg);border:1px solid ' + (active ? 'var(--accent)' : 'var(--border)') + ';border-radius:10px;padding:12px;display:flex;flex-direction:column;gap:10px;">' +
                  '<div class="toolbar">' +
                    '<div><div style="font-size:13px;font-weight:600;color:#fff;">' + esc(o.label) + '</div>' +
                    '<div class="mono meta-line">' + (active ? 'Aktif Kıyafet' : 'Gardırop') + ' · v' + (o.version || 0) + (damaged ? ' · Değişmiş' : '') + '</div></div>' +
                  '</div>' +
                  '<div class="asset-frame asset-3-4">' +
                    (oSrc
                      ? '<img src="' + oSrc + '" alt="' + esc(o.label) + '" referrerpolicy="no-referrer" onerror="this.style.display=\\'none\\';this.nextElementSibling.style.display=\\'flex\\';" /><div class="asset-fallback" style="display:none;">Görsel dosyası yüklenemedi</div>'
                      : '<div class="asset-fallback"><span>' + (state.config && state.config.engineMode === 'wai_illustrious_v17' ? '832×1216' : '768×1024') + '</span><span>Henüz üretilmedi</span></div>') +
                  '</div>' +
                  '<div class="mono" style="font-size:11px;color:var(--muted);">' + esc((o.pieces || []).join(', ') || 'none') + '</div>' +
                  (damaged ? '<div class="mono" style="font-size:11px;color:var(--warn);">Durum: ' + esc(o.condition_tags.join(', ')) + '</div>' : '') +
                  '<div style="display:flex;flex-wrap:wrap;gap:6px;">' +
                    (!active ? '<button type="button" class="btn btn-sky act-wear" data-char="' + esc(ch.name) + '" data-outfit="' + esc(o.id) + '">Aktif Giy</button>' : '') +
                    '<button type="button" class="btn act-regen-outfit" data-char="' + esc(ch.name) + '" data-outfit="' + esc(o.id) + '">Yeniden Üret</button>' +
                    (damaged ? '<button type="button" class="btn btn-amber act-revert-outfit" data-char="' + esc(ch.name) + '" data-outfit="' + esc(o.id) + '">Orijinaline Döndür</button>' : '') +
                  '</div>' +
                '</div>';
              }).join('') + '</div>'
            : '<div style="padding:20px;text-align:center;border:1px dashed var(--border);border-radius:8px;color:var(--dim);font-size:12px;">Kayıtlı kıyafet yok. Aşağıdan yeni kıyafet ekleyebilirsiniz.</div>';

          return '<section class="card" style="display:flex;flex-direction:column;gap:18px;">' +
            '<div class="toolbar" style="border-bottom:1px solid var(--border);padding-bottom:14px;">' +
              '<div>' +
                '<div style="display:flex;align-items:baseline;gap:12px;">' +
                  '<h2 style="margin:0;font-size:18px;color:#fff;">' + esc(ch.name) + '</h2>' +
                  '<span class="mono meta-line">' + esc(ch.gender_tag) + ' · ' + (ch.status === 'present' ? 'Sahnede' : 'Sahne Dışı') + ' · ' + (ch.is_nude ? 'Çıplak Mod' : ch.outfit_modified ? 'Hasarlı Kıyafet' : 'Giyili') + '</span>' +
                '</div>' +
                '<div class="mono" style="margin-top:4px;font-size:11px;color:var(--dim);">BASE: ' + esc(ch.base_tags || '-') + '</div>' +
              '</div>' +
              '<button type="button" class="btn ' + (ch.is_nude ? 'btn-amber' : '') + ' act-nude" data-char="' + esc(ch.name) + '">' + (ch.is_nude ? 'Çıplak Mod Aktif' : 'Çıplak Moda Geç') + '</button>' +
            '</div>' +
            '<div class="char-grid">' +
              '<div style="display:flex;flex-direction:column;gap:12px;">' +
                '<div class="toolbar">' +
                  '<strong style="font-size:13px;">Çıplak Tam Vücut Referansı</strong>' +
                  '<button type="button" class="btn act-regen-body" data-char="' + esc(ch.name) + '">Yeniden Üret</button>' +
                '</div>' +
                '<div class="asset-frame asset-3-4">' +
                  (bodySrc
                    ? '<img class="' + (state.blurNude ? 'blurred' : '') + '" src="' + bodySrc + '" alt="' + esc(ch.name) + ' vücut" referrerpolicy="no-referrer" onerror="this.style.display=\\'none\\';this.nextElementSibling.style.display=\\'flex\\';" /><div class="asset-fallback" style="display:none;">Vücut görseli yüklenemedi</div>'
                    : '<div class="asset-fallback"><span class="mono">' + (state.config && state.config.engineMode === 'wai_illustrious_v17' ? '832×1216' : '768×1024') + '</span><span>Vücut referansı henüz üretilmedi</span></div>') +
                '</div>' +
                '<div style="font-size:12px;display:flex;flex-direction:column;gap:6px;">' +
                  '<div><span style="color:var(--dim);">Vücut:</span> <span class="mono" style="color:var(--text);">' + esc((ch.body_sheet && ch.body_sheet.body_tags) || ch.base_tags || '-') + '</span></div>' +
                  '<div><span style="color:var(--dim);">İzler &amp; Yaralar:</span> <span class="mono" style="color:var(--warn);">' + esc(marks) + '</span></div>' +
                  '<div><span style="color:var(--dim);">Aksesuarlar:</span> <span class="mono" style="color:#a5b4fc;">' + esc(accs) + '</span></div>' +
                '</div>' +
                '<details style="border-top:1px solid var(--border);padding-top:8px;">' +
                  '<summary style="font-size:12px;color:#7dd3fc;cursor:pointer;">Görünüm / Vücut Etiketlerini Düzenle</summary>' +
                  '<form class="form-edit-profile" data-char="' + esc(ch.name) + '" style="display:flex;flex-direction:column;gap:8px;margin-top:8px;">' +
                    '<select name="genderTag" class="input">' +
                      '<option value="1boy"' + (ch.gender_tag === '1boy' ? ' selected' : '') + '>Erkek (1boy)</option>' +
                      '<option value="1girl"' + (ch.gender_tag === '1girl' ? ' selected' : '') + '>Kadın (1girl)</option>' +
                      '<option value="1other"' + (ch.gender_tag === '1other' ? ' selected' : '') + '>Diğer (1other)</option>' +
                    '</select>' +
                    '<input name="baseTags" class="input mono" value="' + esc(ch.base_tags || '') + '" placeholder="Yüz/Saç/Göz (İngilizce)" />' +
                    '<input name="bodyTags" class="input mono" value="' + esc((ch.body_sheet && ch.body_sheet.body_tags) || '') + '" placeholder="Vücut Yapısı (İngilizce)" />' +
                    '<button type="submit" class="btn btn-sky">Güncelle &amp; Vücudu Yeniden Üret</button>' +
                  '</form>' +
                '</details>' +
              '</div>' +
              '<div style="display:flex;flex-direction:column;gap:14px;">' +
                '<div class="toolbar">' +
                  '<strong style="font-size:13px;">Gardırop (' + outfits.length + ' Kıyafet)</strong>' +
                  '<span class="mono meta-line">Vücut Kilitli Sanal Giydirme · ' + (state.config && state.config.engineMode === 'wai_illustrious_v17' ? '832×1216' : '768×1024') + '</span>' +
                '</div>' +
                outfitHtml +
                '<form class="form-create-outfit" data-char="' + esc(ch.name) + '" style="display:flex;flex-wrap:wrap;gap:8px;padding-top:6px;">' +
                  '<input name="label" class="input" placeholder="Yeni kıyafet adı (ör. Zırh)" style="flex:1;min-width:140px;" />' +
                  '<input name="pieces" class="input mono" required placeholder="Parçalar (İngilizce, virgülle)" style="flex:2;min-width:210px;" />' +
                  '<button type="submit" class="btn btn-sky">Gardıroba Ekle</button>' +
                '</form>' +
              '</div>' +
            '</div>' +
          '</section>';
        }).join('');
      }

      function renderDiagnostics() {
        const d = state.diag;
        if (!d) return;
        const warnBox = document.getElementById('diag-warnings');
        const issues = [...(d.errors || []), ...(d.warnings || [])];
        if (issues.length) {
          warnBox.classList.remove('hidden');
          warnBox.innerHTML = '<strong style="color:var(--warn);font-size:13px;">Tespit Edilen Uyarı / Eksikler</strong><ul style="margin:8px 0 0;padding-left:18px;font-size:12px;color:var(--text);">' +
            issues.map((m) => '<li>' + esc(m) + '</li>').join('') + '</ul>';
        } else {
          warnBox.classList.add('hidden');
        }
        const engMode = d.engineMode || 'wai_illustrious_v17';
        const isWai = engMode === 'wai_illustrious_v17';
        const isQwen = engMode === 'qwen21_omni';
        const vlmList = Array.isArray(d.lmVlmModels) ? d.lmVlmModels : [];
        const vlmCard = {
          title: 'LM Studio Vision (Kalite Kontrol)',
          ok: Boolean(d.lmVisionReady),
          detail: d.lmVisionReady
            ? ('Görsel okuma hazır: ' + vlmList.slice(0, 3).join(', '))
            : (d.lmStudioReachable ? 'VLM / mmproj algılanamadı (mmproj-f16 eklediyseniz LM Studio içinde modeli yeniden yükleyin)' : 'LM Studio kapalı')
        };
        const items = isWai
          ? [
              { title: 'LM Studio (1234)', ok: d.lmStudioReachable, detail: d.lmStudioReachable ? ('Model listesi erişilebilir (' + (d.lmModelsCount || 0) + ' model)') : 'LM Studio sunucusu kapalı' },
              vlmCard,
              { title: 'ComfyUI (8188)', ok: d.comfyReachable, detail: d.comfyReachable ? 'ComfyUI API aktif' : 'ComfyUI erişilemiyor' },
              { title: 'WAI-Illustrious v17 Checkpoint', ok: Boolean(d.checkpointMatched), detail: d.checkpointMatched ? ('Eşleşti: ' + (d.resolvedCheckpoint || '') + ' (CLIPSkip ' + (d.clipSkip || -2) + ')') : 'Bulunamadı (ComfyUI/models/checkpoints/)' },
              { title: 'ComfyUI_IPAdapter_plus Düğümleri', ok: Boolean(d.hasIpAdapter && d.hasMaskNodes), detail: d.hasIpAdapter ? ('IPAdapterAdvanced + PrepImageForCLIPVision' + (d.hasMaskNodes ? ' + Bölgesel Maske hazır' : ' (Maske düğümü eksik)')) : 'Eksik: custom_nodes/ComfyUI_IPAdapter_plus kurulu değil' },
              { title: 'IP-Adapter SDXL & CLIP Vision', ok: Boolean(d.ipAdapterMatched && d.clipVisionMatched && d.ipAdapterVisionCompatible !== false), detail: 'IPA: ' + (d.ipAdapterMatched ? d.resolvedIpAdapter : 'Eksik') + ' · ViT: ' + (d.clipVisionMatched ? d.resolvedClipVision : 'Eksik') + (d.ipAdapterVisionCompatible === false ? ' (UYUMSUZ: ViT-H kullanın)' : '') },
              { title: 'SDXL VAE', ok: Boolean(d.sdxlVaeMatched || !d.resolvedSdxlVae), detail: d.resolvedSdxlVae ? ('Özel VAE: ' + d.resolvedSdxlVae) : 'Checkpoint yerleşik VAE (Sorunsuz)' }
            ]
          : isQwen
            ? [
                { title: 'LM Studio (1234)', ok: d.lmStudioReachable, detail: d.lmStudioReachable ? ('Model listesi erişilebilir (' + (d.lmModelsCount || 0) + ' model)') : 'LM Studio sunucusu kapalı' },
                vlmCard,
                { title: 'ComfyUI (8188)', ok: d.comfyReachable, detail: d.comfyReachable ? 'ComfyUI API aktif' : 'ComfyUI erişilemiyor' },
                { title: 'TextEncodeQwenImage21 Düğümü', ok: Boolean(d.hasQwen21Encoder || d.hasQwenEditPlus), detail: d.hasQwen21Encoder ? 'Yerel Qwen-Image-2.1 Omni düğümü aktif' : (d.hasQwenEditPlus ? 'Yedek TextEncodeQwenImageEditPlus aktif (ComfyUI güncellemeniz önerilir)' : 'Eksik: ComfyUI sürümünü güncelleyin') },
                { title: 'Qwen-Image-2.1 UNet', ok: d.unetMatched && !/\\.gguf$/i.test(d.resolvedUnet || ''), detail: d.unetMatched ? ('Eşleşti: ' + (d.resolvedUnet || '') + (/\\.gguf$/i.test(d.resolvedUnet || '') ? ' (UYARI: ComfyUI-GGUF qwen_image21 hatası verir — FP8-comfy.safetensors önerilir)' : '')) : 'Bulunamadı (models/diffusion_models/)' },
                { title: 'Qwen3-VL 8B CLIP & 2.1 VAE', ok: Boolean(d.clipMatched && d.vaeMatched), detail: 'CLIP: ' + (d.clipMatched ? d.resolvedClip : 'Eksik') + ' · VAE: ' + (d.vaeMatched ? d.resolvedVae : 'Eksik') },
                { title: '8-Step Turbo LoRA (İsteğe Bağlı)', ok: d.turboLoraMatched, detail: d.turboLoraMatched ? ('Aktif: ' + (d.resolvedTurboLora || '')) : 'Kurulu değil (otomatik 30 adım / CFG 3.6 standart kalite kullanılır)' }
              ]
            : [
                { title: 'LM Studio (1234)', ok: d.lmStudioReachable, detail: d.lmStudioReachable ? ('Model listesi erişilebilir (' + (d.lmModelsCount || 0) + ' model)') : 'LM Studio sunucusu kapalı' },
                vlmCard,
                { title: 'ComfyUI (8188)', ok: d.comfyReachable, detail: d.comfyReachable ? 'ComfyUI API aktif' : 'ComfyUI erişilemiyor' },
                { title: 'AnimaRefAdapter Düğümü', ok: d.hasRefAdapter, detail: d.hasRefAdapter ? 'Kurulu ve aktif' : 'Eksik: ArcAnima/ComfyUI-Anima-Ref-Adapter kurulu değil' },
                { title: 'ImageStitch Düğümü', ok: d.hasImageStitch, detail: d.hasImageStitch ? '4 karakterli sahne birleştirme hazır' : 'Eksik: ImageStitch düğümü ComfyUI içinde bulunamadı' },
                { title: 'Ref Adapter LoRA Dosyası', ok: d.refLoraMatched, detail: d.refLoraMatched ? ('Eşleşti: ' + (d.resolvedRefLora || '')) : ('Bulunamadı. Mevcut: ' + ((d.availableRefLoras || []).join(', ') || 'yok')) },
                { title: 'Anima UNet / Qwen3 CLIP / VAE', ok: Boolean(d.unetMatched && d.clipMatched && d.vaeMatched), detail: 'UNet: ' + (d.unetMatched ? 'Tamam' : 'Eksik') + ' · CLIP: ' + (d.clipMatched ? 'Tamam' : 'Eksik') + ' · VAE: ' + (d.vaeMatched ? 'Tamam' : 'Eksik') }
              ];
        document.getElementById('diag-grid').innerHTML = items.map((it) =>
          '<div class="diag-item">' +
            '<div style="font-size:12px;color:var(--muted);">' + esc(it.title) + '</div>' +
            '<div style="margin-top:6px;font-size:13px;font-weight:600;" class="' + (it.ok ? 'status-ok' : 'status-warn') + '">' + (it.ok ? 'Hazır' : 'Kontrol Gerekli') + '</div>' +
            '<div class="mono" style="margin-top:4px;font-size:11px;color:var(--muted);word-break:break-word;">' + esc(it.detail) + '</div>' +
          '</div>'
        ).join('');
      }

      function renderCustomStylePresets() {
        const bar = document.getElementById('custom-style-presets-bar');
        if (!bar) return;
        const list = (state.config && Array.isArray(state.config.customStylePresets))
          ? state.config.customStylePresets
          : [];
        if (!list.length) {
          bar.innerHTML = '<span class="meta-line" style="font-size:11px;color:var(--dim);">Henüz özel prompt kalıbınız yok. "+ Özel Kalıp Oluştur" ile kendi kalıplarınızı ekleyebilirsiniz.</span>';
          return;
        }
        const currentPrefix = (state.config && state.config.stylePrefix) || '';
        bar.innerHTML = '<span class="meta-line" style="font-size:11px;color:#7dd3fc;margin-right:4px;">Özel Kalıplarınız:</span>' +
          list.map((p) => {
            const isSelected = currentPrefix.trim() === String(p.stylePrefix || '').trim();
            return '<div style="display:inline-flex;align-items:center;border-radius:7px;overflow:hidden;border:1px solid ' + (isSelected ? 'var(--accent)' : 'rgba(14,165,233,0.45)') + ';background:' + (isSelected ? 'rgba(14,165,233,0.24)' : 'rgba(14,165,233,0.1)') + ';">' +
              '<button type="button" class="act-apply-custom-preset" data-id="' + esc(p.id) + '" title="' + esc(p.stylePrefix) + '" style="background:none;border:none;color:' + (isSelected ? '#fff' : '#7dd3fc') + ';padding:5px 10px;font-size:12px;font-weight:' + (isSelected ? '600' : '500') + ';cursor:pointer;">' +
                (isSelected ? '✓ ' : '') + esc(p.label) +
              '</button>' +
              '<button type="button" class="act-delete-custom-preset" data-id="' + esc(p.id) + '" title="Bu özel kalıbı sil" style="background:none;border:none;border-left:1px solid rgba(14,165,233,0.25);color:var(--muted);padding:5px 7px;font-size:11px;cursor:pointer;">×</button>' +
            '</div>';
          }).join('');
      }

      function clampStrength(val, fallback) {
        const n = Number(val);
        if (!Number.isFinite(n)) return fallback;
        return Math.round(Math.max(-2.0, Math.min(2.0, n)) * 100) / 100;
      }

      function normalizeLoraDraftList(list) {
        if (!Array.isArray(list)) return [];
        const seen = new Set();
        const out = [];
        for (let i = 0; i < list.length; i++) {
          const item = list[i];
          if (!item || typeof item !== 'object') continue;
          const name = String(item.name || item.loraName || '').trim();
          if (!name) continue;
          const key = name.toLowerCase();
          if (seen.has(key)) continue;
          seen.add(key);
          out.push({
            id: String(item.id || ('lora_' + (i + 1))).trim(),
            name,
            enabled: item.enabled !== false,
            strengthModel: clampStrength(item.strengthModel ?? item.strength_model, 0.8),
            strengthClip: clampStrength(item.strengthClip ?? item.strength_clip, 0.8),
            triggerWords: String(item.triggerWords ?? item.trigger_words ?? '').trim(),
            applyTo: item.applyTo === 'scenes_only' ? 'scenes_only' : 'all'
          });
        }
        return out;
      }

      function syncEngineFieldsVisibility(engineMode) {
        const mode = engineMode === 'qwen21_omni' || engineMode === 'anima' ? engineMode : 'wai_illustrious_v17';
        const isWai = mode === 'wai_illustrious_v17';
        const isQwen = mode === 'qwen21_omni';
        const isAnima = mode === 'anima';

        document.getElementById('wai-settings-panel')?.classList.toggle('hidden', !isWai);
        document.getElementById('unet-engine-settings-panel')?.classList.toggle('hidden', isWai);

        document.getElementById('qwen-turbo-toggle-wrap')?.classList.toggle('hidden', !isQwen);
        document.getElementById('qwen-turbo-lora-field')?.classList.toggle('hidden', !isQwen);
        document.getElementById('qwen-auraflow-field')?.classList.toggle('hidden', !isQwen);

        document.getElementById('anima-ref-lora-field')?.classList.toggle('hidden', !isAnima);
        document.getElementById('anima-ref-guidance-field')?.classList.toggle('hidden', !isAnima);
        document.getElementById('anima-ref-strength-field')?.classList.toggle('hidden', !isAnima);

        const unetTitle = document.getElementById('unet-panel-title');
        const unetDesc = document.getElementById('unet-panel-desc');
        const unetLabel = document.getElementById('unet-input-label');
        const clipLabel = document.getElementById('clip-input-label');
        const cfgLabel = document.getElementById('cfg-label-text');

        if (isWai) {
          if (cfgLabel) cfgLabel.textContent = 'CFG Ölçeği (WAI Önerilen: 5.5)';
        } else if (isQwen) {
          if (cfgLabel) cfgLabel.textContent = 'CFG Ölçeği (Qwen Standart: 3.6 · Turbo: 1.0)';
          if (unetTitle) unetTitle.textContent = 'Qwen-Image-2.1 Uncensored Omni Model & Turbo LoRA Ayarları';
          if (unetDesc) unetDesc.innerHTML = '<code>models/diffusion_models/</code> + <code>Qwen3-VL 8B CLIP</code> + <code>2.1 VAE</code> kullanarak doğal dil ve yerel çoklu referans (&lt;image1&gt;..&lt;image4&gt;) ile sahne üretir.';
          if (unetLabel) unetLabel.textContent = 'Diffusion Model (UNet / GGUF)';
          if (clipLabel) clipLabel.textContent = 'Text Encoder (CLIP / Qwen3-VL 8B)';
        } else {
          if (cfgLabel) cfgLabel.textContent = 'CFG Ölçeği (Anima Önerilen: 4.0)';
          if (unetTitle) unetTitle.textContent = 'Anima v1.1 Model & AnimaRefAdapter Ayarları';
          if (unetDesc) unetDesc.innerHTML = '<code>models/diffusion_models/</code> + <code>Qwen3 0.6B Base CLIP</code> + <code>AnimaRefAdapter</code> ile referans karakter kilitli sahne üretir.';
          if (unetLabel) unetLabel.textContent = 'Anima Diffusion Model (UNet)';
          if (clipLabel) clipLabel.textContent = 'Anima Text Encoder (Qwen3 0.6B CLIP)';
        }

        document.querySelectorAll('.style-btn-wai').forEach((btn) => btn.classList.toggle('hidden', !isWai));
        document.querySelectorAll('.style-btn-qwen').forEach((btn) => btn.classList.toggle('hidden', isWai));

        const form = document.getElementById('settings-form');
        const currentUnet = String(form?.elements?.unetName?.value || '');
        document.querySelectorAll('.preset-engine').forEach((btn) => {
          const p = btn.getAttribute('data-preset');
          let isActive = false;
          if (p === 'wai_v17' && isWai) isActive = true;
          else if (p === 'anima' && isAnima) isActive = true;
          else if (isQwen) {
            if (p === 'qwen_nvfp4' && /nvfp4/i.test(currentUnet)) isActive = true;
            else if (p === 'qwen_gguf' && /\\.gguf$/i.test(currentUnet)) isActive = true;
            else if (p === 'qwen_fp8' && !/nvfp4/i.test(currentUnet) && !/\\.gguf$/i.test(currentUnet)) isActive = true;
          }
          btn.classList.toggle('btn-sky', isActive);
        });
      }

      function renderLoraManager() {
        const activeListEl = document.getElementById('active-loras-list');
        const libraryListEl = document.getElementById('library-loras-list');
        const subtabCountEl = document.getElementById('lora-subtab-count');
        const summaryEl = document.getElementById('active-lora-summary');
        const libCountEl = document.getElementById('library-lora-count');
        const scanStatusEl = document.getElementById('lora-scan-status');
        const scopeHintEl = document.getElementById('lora-engine-scope-hint');

        const draft = Array.isArray(state.activeLorasDraft) ? state.activeLorasDraft : [];
        const enabledCount = draft.filter((l) => l.enabled !== false).length;
        if (subtabCountEl) subtabCountEl.textContent = '(' + enabledCount + ' Aktif)';
        if (summaryEl) summaryEl.textContent = enabledCount + ' aktif · ' + draft.length + ' zincirde';
        if (scopeHintEl) {
          const modeName = state.editingEngineMode === 'wai_illustrious_v17'
            ? 'WAI-Illustrious v17'
            : state.editingEngineMode === 'qwen21_omni'
              ? 'Qwen-Image-2.1 Omni'
              : 'Anima v1.1';
          scopeHintEl.textContent = 'Aktif profil: ' + modeName + ' · Her motor kendi ayarlarını ve LoRA zincirini ayrı saklar.';
        }
        if (scanStatusEl) {
          if (state.loraLoading) {
            scanStatusEl.textContent = 'ComfyUI LoRA listesi taranıyor...';
          } else if (state.comfyReachableForLoras) {
            const nodeNote = state.hasLoraLoader
              ? 'LoraLoader (Model + CLIP)'
              : state.hasLoraLoaderModelOnly
                ? 'LoraLoaderModelOnly (Yalnızca Model)'
                : 'LoraLoader düğümü bulunamadı';
            scanStatusEl.textContent = 'ComfyUI bağlı · ' + state.availableLoras.length + ' LoRA bulundu · ' + nodeNote;
          } else {
            scanStatusEl.textContent = 'ComfyUI çevrimdışı (port 8188). İsterseniz dosya adını aşağıdan manuel ekleyebilirsiniz.';
          }
        }

        if (activeListEl) {
          if (!draft.length) {
            activeListEl.innerHTML = '<div style="padding:18px;text-align:center;border:1px dashed var(--border);border-radius:8px;color:var(--dim);font-size:12px;">Henüz aktif LoRA yok. Aşağıdaki ComfyUI kütüphanesinden bir veya birden fazla LoRA seçip aynı anda çalıştırabilirsiniz.</div>';
          } else {
            activeListEl.innerHTML = draft.map((item, idx) => {
              const itemName = String(item.name || item.loraName || '');
              const shortName = itemName.split(/[\\\\/]/).pop() || itemName;
              const folderPart = itemName.includes('/') || itemName.includes('\\\\')
                ? itemName.slice(0, itemName.length - shortName.length).replace(/[\\\\/]+$/, '')
                : 'models/loras';
              return '<div class="lora-stack-row" data-lora-idx="' + idx + '" style="opacity:' + (item.enabled !== false ? '1' : '0.68') + ';">' +
                '<div class="toolbar">' +
                  '<div style="display:flex;align-items:center;gap:10px;min-width:0;">' +
                    '<input type="checkbox" class="act-lora-enabled" data-idx="' + idx + '" ' + (item.enabled !== false ? 'checked' : '') + ' title="Etkinleştir / Devre Dışı Bırak" />' +
                    '<span class="mono" style="font-size:12px;color:#7dd3fc;font-weight:600;">#' + (idx + 1) + '</span>' +
                    '<div style="min-width:0;">' +
                      '<div class="mono" style="font-size:13px;font-weight:600;color:#fff;word-break:break-word;">' + esc(shortName) + '</div>' +
                      '<div class="mono meta-line" style="font-size:11px;">' + esc(folderPart) + ' · ' + (item.enabled !== false ? 'Aktif' : 'Pasif') + '</div>' +
                    '</div>' +
                  '</div>' +
                  '<div style="display:flex;align-items:center;gap:6px;flex-wrap:wrap;">' +
                    '<select class="input act-lora-scope" data-idx="' + idx + '" style="padding:5px 8px;font-size:11px;">' +
                      '<option value="all"' + (item.applyTo !== 'scenes_only' ? ' selected' : '') + '>Sahneler + Kartlar</option>' +
                      '<option value="scenes_only"' + (item.applyTo === 'scenes_only' ? ' selected' : '') + '>Yalnızca Sahneler</option>' +
                    '</select>' +
                    '<button type="button" class="btn act-lora-up" data-idx="' + idx + '"' + (idx === 0 ? ' disabled' : '') + ' title="Yukarı Taşı">↑</button>' +
                    '<button type="button" class="btn act-lora-down" data-idx="' + idx + '"' + (idx === draft.length - 1 ? ' disabled' : '') + ' title="Aşağı Taşı">↓</button>' +
                    '<button type="button" class="btn act-lora-remove" data-idx="' + idx + '" style="color:var(--err);">Kaldır</button>' +
                  '</div>' +
                '</div>' +
                '<div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(210px,1fr));gap:12px;align-items:end;">' +
                  '<div style="display:flex;flex-direction:column;gap:5px;">' +
                    '<div class="toolbar" style="font-size:11px;color:var(--muted);"><span>Model Gücü (UNet)</span><span class="mono act-lora-model-readout" style="color:#fff;">' + item.strengthModel.toFixed(2) + '</span></div>' +
                    '<div style="display:flex;align-items:center;gap:8px;">' +
                      '<input type="range" min="-2" max="2" step="0.05" value="' + item.strengthModel + '" class="lora-range act-lora-model-range" data-idx="' + idx + '" />' +
                      '<input type="number" min="-2" max="2" step="0.05" value="' + item.strengthModel + '" class="input mono act-lora-model-num" data-idx="' + idx + '" style="width:70px;" />' +
                    '</div>' +
                  '</div>' +
                  '<div style="display:flex;flex-direction:column;gap:5px;">' +
                    '<div class="toolbar" style="font-size:11px;color:var(--muted);"><span>CLIP Gücü</span><span class="mono act-lora-clip-readout" style="color:#fff;">' + item.strengthClip.toFixed(2) + '</span></div>' +
                    '<div style="display:flex;align-items:center;gap:8px;">' +
                      '<input type="range" min="-2" max="2" step="0.05" value="' + item.strengthClip + '" class="lora-range act-lora-clip-range" data-idx="' + idx + '" />' +
                      '<input type="number" min="-2" max="2" step="0.05" value="' + item.strengthClip + '" class="input mono act-lora-clip-num" data-idx="' + idx + '" style="width:70px;" />' +
                    '</div>' +
                  '</div>' +
                  '<label style="display:flex;flex-direction:column;gap:5px;font-size:11px;color:var(--muted);">' +
                    'Trigger Words (Otomatik Prompt Eki)' +
                    '<input type="text" value="' + esc(item.triggerWords || '') + '" data-idx="' + idx + '" class="input mono act-lora-triggers" placeholder="ör. anime style, detailed eyes" />' +
                  '</label>' +
                '</div>' +
              '</div>';
            }).join('');
          }
        }

        if (libraryListEl) {
          const query = String(state.loraSearch || '').trim().toLowerCase();
          const allLib = Array.from(new Set([
            ...(Array.isArray(state.availableLoras) ? state.availableLoras : []),
            ...draft.map((d) => String(d.name || d.loraName || '')).filter(Boolean)
          ])).sort((a, b) => a.localeCompare(b, 'en', { sensitivity: 'base' }));

          const filtered = allLib.filter((name) => {
            if (query && !name.toLowerCase().includes(query)) return false;
            if (state.loraFilter === 'active') {
              return draft.some((d) => String(d.name || d.loraName || '').toLowerCase() === name.toLowerCase() && d.enabled !== false);
            }
            return true;
          });

          if (libCountEl) libCountEl.textContent = filtered.length + ' / ' + allLib.length + ' dosya';

          if (!filtered.length) {
            libraryListEl.innerHTML = '<div style="padding:24px;text-align:center;color:var(--dim);font-size:12px;">' +
              (allLib.length ? 'Arama veya filtreyle eşleşen LoRA bulunamadı.' : 'ComfyUI üzerinde LoRA bulunamadı veya bağlantı kurulamadı. Yukarıdan "ComfyUI\\\'dan Tara" veya "Manuel Ekle" kullanın.') +
              '</div>';
          } else {
            libraryListEl.innerHTML = filtered.map((name) => {
              const stackIdx = draft.findIndex((d) => String(d.name || d.loraName || '').toLowerCase() === name.toLowerCase());
              const isAdded = stackIdx >= 0;
              const isActive = isAdded && draft[stackIdx].enabled !== false;
              const shortName = String(name).split(/[\\\\/]/).pop() || name;
              const folderPart = name.includes('/') || name.includes('\\\\')
                ? name.slice(0, name.length - shortName.length).replace(/[\\\\/]+$/, '')
                : 'Kök dizin';
              return '<div class="lora-lib-row">' +
                '<div style="min-width:0;flex:1;">' +
                  '<div class="mono" style="font-size:12px;font-weight:500;color:' + (isActive ? '#fff' : 'var(--text)') + ';word-break:break-word;">' + esc(shortName) + '</div>' +
                  '<div class="mono meta-line" style="font-size:11px;">' + esc(folderPart) + (isActive ? ' · Zincirde #' + (stackIdx + 1) + ' (' + draft[stackIdx].strengthModel.toFixed(2) + ')' : isAdded ? ' · Zincirde (Pasif)' : '') + '</div>' +
                '</div>' +
                '<button type="button" class="btn ' + (isActive ? 'btn-sky' : '') + ' act-toggle-library-lora" data-lora="' + esc(name) + '">' +
                  (isActive ? 'Aktif (#' + (stackIdx + 1) + ') · Kapat' : isAdded ? 'Etkinleştir' : 'Aktif Et') +
                '</button>' +
              '</div>';
            }).join('');
          }
        }
      }

      async function scanLoras(forceRefresh) {
        state.loraLoading = true;
        renderLoraManager();
        try {
          const data = await api('/v1/loras' + (forceRefresh ? '?refresh=1' : ''));
          state.availableLoras = Array.isArray(data.loras) ? data.loras : [];
          state.hasLoraLoader = data.hasLoraLoader !== false;
          state.hasLoraLoaderModelOnly = data.hasLoraLoaderModelOnly !== false;
          state.comfyReachableForLoras = Boolean(data.comfyReachable);
          if (forceRefresh) {
            showToast(state.comfyReachableForLoras
              ? (state.availableLoras.length + ' LoRA tarandı')
              : 'ComfyUI çevrimdışı (port 8188)');
          }
        } catch (err) {
          state.comfyReachableForLoras = false;
          if (forceRefresh) showToast('LoRA tarama hatası: ' + err.message);
        } finally {
          state.loraLoading = false;
          renderLoraManager();
        }
      }

      function fillSettingsForm() {
        if (!state.config) return;
        const form = document.getElementById('settings-form');
        for (const [k, v] of Object.entries(state.config)) {
          const el = form.elements.namedItem(k);
          if (!el) continue;
          if (el.type === 'checkbox') el.checked = Boolean(v);
          else if (typeof el.value !== 'undefined') el.value = v ?? '';
        }
        state.editingEngineMode = state.config.engineMode || 'wai_illustrious_v17';
        state.activeLorasDraft = normalizeLoraDraftList(state.config.activeLoras);
        syncEngineFieldsVisibility(state.editingEngineMode);
        renderCustomStylePresets();
        renderLoraManager();
      }

      async function loadAll() {
        const [chatsRes, cfgRes, diagRes, stRes, lorasRes] = await Promise.all([
          api('/v1/chats'),
          api('/v1/config'),
          api('/v1/diagnostics').catch(() => null),
          api('/v1/status').catch(() => null),
          api('/v1/loras').catch(() => null)
        ]);
        state.chats = chatsRes.chats || {};
        state.config = cfgRes.config;
        if (diagRes) state.diag = diagRes;
        if (lorasRes) {
          state.availableLoras = Array.isArray(lorasRes.loras) ? lorasRes.loras : [];
          state.hasLoraLoader = lorasRes.hasLoraLoader !== false;
          state.hasLoraLoaderModelOnly = lorasRes.hasLoraLoaderModelOnly !== false;
          state.comfyReachableForLoras = Boolean(lorasRes.comfyReachable);
        }
        renderProgress(stRes);
        if (stRes && stRes.phase !== 'idle') setTimeout(pollStatusOnce, 900);
        renderVault();
        renderDiagnostics();
        fillSettingsForm();
      }

      document.querySelectorAll('.nav-btn[data-tab]').forEach((btn) => {
        btn.addEventListener('click', () => {
          document.querySelectorAll('.nav-btn[data-tab]').forEach((b) => b.classList.remove('active'));
          btn.classList.add('active');
          const t = btn.getAttribute('data-tab');
          ['vault', 'diag', 'settings'].forEach((id) => {
            document.getElementById('tab-' + id).classList.toggle('hidden', id !== t);
          });
          if (t === 'settings' && !state.availableLoras.length) {
            scanLoras(false);
          }
        });
      });

      document.querySelectorAll('[data-settings-subtab]').forEach((btn) => {
        btn.addEventListener('click', () => {
          const sub = btn.getAttribute('data-settings-subtab');
          state.settingsSubTab = sub;
          document.querySelectorAll('[data-settings-subtab]').forEach((b) => {
            b.classList.toggle('active', b.getAttribute('data-settings-subtab') === sub);
          });
          document.getElementById('settings-subtab-general')?.classList.toggle('hidden', sub !== 'general');
          document.getElementById('settings-subtab-lora')?.classList.toggle('hidden', sub !== 'lora');
          if (sub === 'lora' && !state.availableLoras.length) {
            scanLoras(false);
          }
        });
      });

      document.getElementById('chat-select').addEventListener('change', (e) => {
        state.activeChat = e.target.value;
        renderVault();
      });

      document.getElementById('toggle-blur-btn').addEventListener('click', (e) => {
        state.blurNude = !state.blurNude;
        e.target.textContent = state.blurNude ? 'Vücut Önizlemelerini Göster' : 'Vücut Önizlemelerini Gizle';
        renderVault();
      });

      document.getElementById('refresh-all-btn').addEventListener('click', () => {
        loadAll().then(() => showToast('Veriler yenilendi')).catch((err) => showToast(err.message));
      });

      document.getElementById('run-diag-btn').addEventListener('click', async () => {
        try {
          state.diag = await api('/v1/diagnostics');
          renderDiagnostics();
          showToast('Sistem tanısı güncellendi');
        } catch (err) {
          showToast(err.message);
        }
      });

      const STYLE_PRESETS = {
        wai_anime: 'masterpiece, best quality, amazing quality, very aesthetic, absurdres, newest, highres, detailed eyes, rich shading, crisp lineart',
        wai_semi_real: 'masterpiece, best quality, amazing quality, semi-realistic, detailed skin, detailed eyes, cinematic lighting, depth of field, highres, absurdres',
        wai_dark_fantasy: 'masterpiece, best quality, dark fantasy, dramatic shadows, volumetric lighting, painterly, intricate armor, absurdres, highres',
        semi_real: 'cinematic semi-realistic digital illustration, rich natural skin texture, finely detailed eyes and hair strands, realistic fabric folds and material shading, dramatic cinematic lighting, crisp focus, high aesthetic quality',
        cinematic_photo: 'photorealistic cinematic film still, shot on 35mm lens, natural realistic skin pores and lighting, authentic clothing fabric textures, atmospheric depth of field, high detail',
        dark_fantasy: 'dark fantasy painterly oil and digital concept art, moody chiaroscuro lighting, intricate armor and fabric textures, dramatic shadows, expressive faces, high aesthetic quality',
        webtoon: 'semi-realistic anime illustration, korean webtoon coloring, glossy painterly shading, delicate thin lineart, luminous detailed eyes, dramatic rim lighting, rich environmental textures'
      };

      document.querySelectorAll('.preset-style').forEach((btn) => {
        btn.addEventListener('click', () => {
          const key = btn.getAttribute('data-style');
          const form = document.getElementById('settings-form');
          if (STYLE_PRESETS[key] && form.elements.stylePrefix) {
            form.elements.stylePrefix.value = STYLE_PRESETS[key];
            showToast('Stil ön eki uygulandı (Kaydetmeyi unutmayın)');
          }
        });
      });

      const toggleCustomPresetBtn = document.getElementById('toggle-custom-preset-btn');
      const customPresetCreator = document.getElementById('custom-preset-creator');
      if (toggleCustomPresetBtn && customPresetCreator) {
        toggleCustomPresetBtn.addEventListener('click', () => {
          const isHidden = customPresetCreator.classList.contains('hidden');
          customPresetCreator.classList.toggle('hidden', !isHidden);
          if (isHidden) {
            const form = document.getElementById('settings-form');
            const prefixInput = document.getElementById('custom-preset-prefix');
            const negInput = document.getElementById('custom-preset-negative');
            if (prefixInput && !prefixInput.value.trim() && form?.elements?.stylePrefix) {
              prefixInput.value = form.elements.stylePrefix.value || '';
            }
            if (negInput && !negInput.value.trim() && form?.elements?.negativePrompt) {
              negInput.value = form.elements.negativePrompt.value || '';
            }
            document.getElementById('custom-preset-name')?.focus();
          }
        });
      }

      document.getElementById('cancel-custom-preset-btn')?.addEventListener('click', () => {
        customPresetCreator?.classList.add('hidden');
      });

      document.getElementById('use-current-for-preset-btn')?.addEventListener('click', () => {
        const form = document.getElementById('settings-form');
        const prefixInput = document.getElementById('custom-preset-prefix');
        const negInput = document.getElementById('custom-preset-negative');
        if (prefixInput && form?.elements?.stylePrefix) prefixInput.value = form.elements.stylePrefix.value || '';
        if (negInput && form?.elements?.negativePrompt) negInput.value = form.elements.negativePrompt.value || '';
        showToast('Mevcut Stil Ön Eki ve Negatif Prompt kalıp alanlarına kopyalandı');
      });

      document.getElementById('save-custom-preset-btn')?.addEventListener('click', async () => {
        const form = document.getElementById('settings-form');
        const nameEl = document.getElementById('custom-preset-name');
        const prefixEl = document.getElementById('custom-preset-prefix');
        const negEl = document.getElementById('custom-preset-negative');
        const label = String(nameEl?.value || '').trim();
        const stylePrefix = String(prefixEl?.value || form?.elements?.stylePrefix?.value || '').trim();
        const negativePrompt = String(negEl?.value || form?.elements?.negativePrompt?.value || '').trim();
        if (!label) {
          showToast('Lütfen özel kalıp için bir ad girin');
          nameEl?.focus();
          return;
        }
        if (!stylePrefix) {
          showToast('Lütfen kalıp için bir Stil Ön Eki girin');
          prefixEl?.focus();
          return;
        }
        const existingList = Array.isArray(state.config?.customStylePresets) ? [...state.config.customStylePresets] : [];
        const existingIdx = existingList.findIndex((p) => p.label.toLowerCase() === label.toLowerCase());
        const presetObj = {
          id: existingIdx >= 0 ? existingList[existingIdx].id : ('custom_' + Date.now()),
          label,
          stylePrefix,
          negativePrompt
        };
        if (existingIdx >= 0) {
          existingList[existingIdx] = presetObj;
        } else {
          existingList.push(presetObj);
        }
        if (form?.elements?.stylePrefix) form.elements.stylePrefix.value = stylePrefix;
        if (negativePrompt && form?.elements?.negativePrompt) form.elements.negativePrompt.value = negativePrompt;
        try {
          const res = await api('/v1/config', {
            method: 'PUT',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              stylePrefix,
              negativePrompt: form?.elements?.negativePrompt?.value || negativePrompt,
              customStylePresets: existingList
            })
          });
          state.config = res.config;
          fillSettingsForm();
          if (nameEl) nameEl.value = '';
          if (prefixEl) prefixEl.value = '';
          if (negEl) negEl.value = '';
          customPresetCreator?.classList.add('hidden');
          showToast('"' + label + '" özel kalıbı kaydedildi ve aktif edildi');
        } catch (err) {
          showToast('Kalıp kaydetme hatası: ' + err.message);
        }
      });

      document.getElementById('custom-style-presets-bar')?.addEventListener('click', async (e) => {
        const applyBtn = e.target.closest('.act-apply-custom-preset');
        const delBtn = e.target.closest('.act-delete-custom-preset');
        const list = Array.isArray(state.config?.customStylePresets) ? [...state.config.customStylePresets] : [];
        const form = document.getElementById('settings-form');

        if (applyBtn) {
          const id = applyBtn.getAttribute('data-id');
          const found = list.find((p) => p.id === id);
          if (!found) return;
          if (form?.elements?.stylePrefix) form.elements.stylePrefix.value = found.stylePrefix;
          if (found.negativePrompt && form?.elements?.negativePrompt) {
            form.elements.negativePrompt.value = found.negativePrompt;
          }
          try {
            const res = await api('/v1/config', {
              method: 'PUT',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({
                stylePrefix: found.stylePrefix,
                negativePrompt: found.negativePrompt || (form?.elements?.negativePrompt?.value || ''),
                customStylePresets: list
              })
            });
            state.config = res.config;
            fillSettingsForm();
            showToast('"' + found.label + '" kalıbı seçildi ve kaydedildi');
          } catch (err) {
            showToast('Kalıp uygulama hatası: ' + err.message);
          }
          return;
        }

        if (delBtn) {
          const id = delBtn.getAttribute('data-id');
          const found = list.find((p) => p.id === id);
          const nextList = list.filter((p) => p.id !== id);
          try {
            const res = await api('/v1/config', {
              method: 'PUT',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({ customStylePresets: nextList })
            });
            state.config = res.config;
            renderCustomStylePresets();
            showToast((found ? '"' + found.label + '" ' : '') + 'kalıbı silindi');
          } catch (err) {
            showToast('Silme hatası: ' + err.message);
          }
        }
      });

      const WAI_DEFAULT_NEG = 'worst quality, low quality, bad quality, lowres, sketch, jpeg artifacts, scan artifacts, bad anatomy, extra arms, extra legs, extra limbs, extra digits, fewer digits, bad hands, mutated hands, fused torso, double torso, cloned character, duplicate person, blurry, watermark, text, signature, username, logo, censored, mosaic censoring, bar censor';
      const QWEN_DEFAULT_NEG = 'deformed anatomy, double torso, extra head, extra arms, extra legs, extra limbs, extra fingers, missing fingers, bad hands, fused limbs, twisted neck, backwards head, duplicate person, cloned character, blurry, low quality, watermark, text, signature, collage, split screen';

      function applyEngineDefaultsToForm(targetMode, isTurbo) {
        const form = document.getElementById('settings-form');
        if (!form) return;
        if (state.config) {
          if (!state.config.engineProfiles || typeof state.config.engineProfiles !== 'object') {
            state.config.engineProfiles = {};
          }
          const prevMode = state.editingEngineMode || state.config.engineMode || 'wai_illustrious_v17';
          state.config.engineProfiles[prevMode] = Object.assign(
            {},
            state.config.engineProfiles[prevMode] || {},
            { activeLoras: normalizeLoraDraftList(state.activeLorasDraft) }
          );
        }
        state.editingEngineMode = targetMode;
        const prof = state.config && state.config.engineProfiles && state.config.engineProfiles[targetMode];
        state.activeLorasDraft = normalizeLoraDraftList(
          prof && Array.isArray(prof.activeLoras)
            ? prof.activeLoras
            : (state.config && state.config.engineMode === targetMode ? state.config.activeLoras : [])
        );

        if (targetMode === 'wai_illustrious_v17') {
          if (form.elements.useTurboLora) form.elements.useTurboLora.checked = false;
          form.elements.steps.value = (prof && prof.steps) || 28;
          form.elements.refSheetSteps.value = (prof && prof.refSheetSteps) || 28;
          form.elements.cfg.value = (prof && prof.cfg) || 5.5;
          form.elements.samplerName.value = (prof && prof.samplerName) || 'euler_ancestral';
          form.elements.scheduler.value = (prof && prof.scheduler) || 'normal';
          form.elements.stylePrefix.value = (prof && prof.stylePrefix) || STYLE_PRESETS.wai_anime;
          form.elements.negativePrompt.value = (prof && prof.negativePrompt) || WAI_DEFAULT_NEG;
        } else if (targetMode === 'qwen21_omni') {
          const effectiveTurbo = typeof isTurbo === 'boolean' ? isTurbo : Boolean(prof && prof.useTurboLora);
          if (form.elements.useTurboLora) form.elements.useTurboLora.checked = effectiveTurbo;
          form.elements.steps.value = effectiveTurbo ? 8 : ((prof && prof.steps) || 30);
          form.elements.refSheetSteps.value = effectiveTurbo ? 8 : ((prof && prof.refSheetSteps) || 26);
          form.elements.cfg.value = effectiveTurbo ? 1.0 : ((prof && prof.cfg) || 3.6);
          form.elements.samplerName.value = (prof && prof.samplerName) || 'euler';
          form.elements.scheduler.value = (prof && prof.scheduler) || 'simple';
          form.elements.stylePrefix.value = (prof && prof.stylePrefix) || STYLE_PRESETS.semi_real;
          form.elements.negativePrompt.value = (prof && prof.negativePrompt) || QWEN_DEFAULT_NEG;
        } else if (targetMode === 'anima') {
          if (form.elements.useTurboLora) form.elements.useTurboLora.checked = false;
          form.elements.steps.value = (prof && prof.steps) || 28;
          form.elements.refSheetSteps.value = (prof && prof.refSheetSteps) || 22;
          form.elements.cfg.value = (prof && prof.cfg) || 4.0;
          form.elements.samplerName.value = (prof && prof.samplerName) || 'dpmpp_2m';
          form.elements.scheduler.value = (prof && prof.scheduler) || 'beta';
          form.elements.stylePrefix.value = (prof && prof.stylePrefix) || STYLE_PRESETS.semi_real;
          form.elements.negativePrompt.value = (prof && prof.negativePrompt) || QWEN_DEFAULT_NEG;
        }
        syncEngineFieldsVisibility(targetMode);
        renderLoraManager();
      }

      document.getElementById('scan-loras-btn')?.addEventListener('click', () => {
        scanLoras(true);
      });

      document.getElementById('disable-all-loras-btn')?.addEventListener('click', () => {
        state.activeLorasDraft = state.activeLorasDraft.map((item) => Object.assign({}, item, { enabled: false }));
        renderLoraManager();
      });

      document.getElementById('lora-search-input')?.addEventListener('input', (e) => {
        state.loraSearch = String(e.target.value || '');
        renderLoraManager();
      });

      document.getElementById('lora-filter-all')?.addEventListener('click', () => {
        state.loraFilter = 'all';
        document.getElementById('lora-filter-all')?.classList.add('active');
        document.getElementById('lora-filter-active')?.classList.remove('active');
        renderLoraManager();
      });

      document.getElementById('lora-filter-active')?.addEventListener('click', () => {
        state.loraFilter = 'active';
        document.getElementById('lora-filter-active')?.classList.add('active');
        document.getElementById('lora-filter-all')?.classList.remove('active');
        renderLoraManager();
      });

      function addOrEnableLoraByName(name) {
        const clean = String(name || '').trim();
        if (!clean) return;
        const existingIdx = state.activeLorasDraft.findIndex((d) => String(d.name || d.loraName || '').toLowerCase() === clean.toLowerCase());
        if (existingIdx >= 0) {
          state.activeLorasDraft[existingIdx].enabled = true;
        } else {
          state.activeLorasDraft.push({
            id: 'lora_' + Date.now() + '_' + Math.random().toString(36).slice(2, 6),
            name: clean,
            enabled: true,
            strengthModel: 0.8,
            strengthClip: 0.8,
            triggerWords: '',
            applyTo: 'all'
          });
        }
        renderLoraManager();
      }

      document.getElementById('add-manual-lora-btn')?.addEventListener('click', () => {
        const input = document.getElementById('manual-lora-name');
        const val = String(input?.value || '').trim();
        if (!val) {
          showToast('Lütfen LoRA dosya adını yazın (ör. style.safetensors)');
          input?.focus();
          return;
        }
        addOrEnableLoraByName(val);
        if (!state.availableLoras.some((l) => l.toLowerCase() === val.toLowerCase())) {
          state.availableLoras = [...state.availableLoras, val].sort((a, b) => a.localeCompare(b, 'en', { sensitivity: 'base' }));
        }
        if (input) input.value = '';
        renderLoraManager();
        showToast('LoRA zincire eklendi (Kaydetmeyi unutmayın)');
      });

      document.getElementById('library-loras-list')?.addEventListener('click', (e) => {
        const btn = e.target.closest('.act-toggle-library-lora');
        if (!btn) return;
        const name = btn.getAttribute('data-lora');
        if (!name) return;
        const idx = state.activeLorasDraft.findIndex((d) => String(d.name || d.loraName || '').toLowerCase() === name.toLowerCase());
        if (idx >= 0) {
          state.activeLorasDraft[idx].enabled = !(state.activeLorasDraft[idx].enabled !== false);
          renderLoraManager();
        } else {
          addOrEnableLoraByName(name);
        }
      });

      const activeLorasListEl = document.getElementById('active-loras-list');
      activeLorasListEl?.addEventListener('click', (e) => {
        const upBtn = e.target.closest('.act-lora-up');
        const downBtn = e.target.closest('.act-lora-down');
        const removeBtn = e.target.closest('.act-lora-remove');
        if (upBtn) {
          const idx = Number(upBtn.getAttribute('data-idx'));
          if (idx > 0 && idx < state.activeLorasDraft.length) {
            const copy = [...state.activeLorasDraft];
            const tmp = copy[idx - 1];
            copy[idx - 1] = copy[idx];
            copy[idx] = tmp;
            state.activeLorasDraft = copy;
            renderLoraManager();
          }
        } else if (downBtn) {
          const idx = Number(downBtn.getAttribute('data-idx'));
          if (idx >= 0 && idx < state.activeLorasDraft.length - 1) {
            const copy = [...state.activeLorasDraft];
            const tmp = copy[idx + 1];
            copy[idx + 1] = copy[idx];
            copy[idx] = tmp;
            state.activeLorasDraft = copy;
            renderLoraManager();
          }
        } else if (removeBtn) {
          const idx = Number(removeBtn.getAttribute('data-idx'));
          if (idx >= 0 && idx < state.activeLorasDraft.length) {
            state.activeLorasDraft = state.activeLorasDraft.filter((_, i) => i !== idx);
            renderLoraManager();
          }
        }
      });

      activeLorasListEl?.addEventListener('change', (e) => {
        const target = e.target;
        const idx = Number(target.getAttribute('data-idx'));
        if (!Number.isInteger(idx) || !state.activeLorasDraft[idx]) return;
        if (target.classList.contains('act-lora-enabled')) {
          state.activeLorasDraft[idx].enabled = Boolean(target.checked);
          renderLoraManager();
        } else if (target.classList.contains('act-lora-scope')) {
          state.activeLorasDraft[idx].applyTo = target.value === 'scenes_only' ? 'scenes_only' : 'all';
        } else if (target.classList.contains('act-lora-model-num')) {
          state.activeLorasDraft[idx].strengthModel = clampStrength(target.value, 0.8);
          renderLoraManager();
        } else if (target.classList.contains('act-lora-clip-num')) {
          state.activeLorasDraft[idx].strengthClip = clampStrength(target.value, 0.8);
          renderLoraManager();
        }
      });

      activeLorasListEl?.addEventListener('input', (e) => {
        const target = e.target;
        const idx = Number(target.getAttribute('data-idx'));
        if (!Number.isInteger(idx) || !state.activeLorasDraft[idx]) return;
        const row = target.closest('.lora-stack-row');
        if (target.classList.contains('act-lora-model-range')) {
          const val = clampStrength(target.value, 0.8);
          state.activeLorasDraft[idx].strengthModel = val;
          const numEl = row?.querySelector('.act-lora-model-num');
          const rdEl = row?.querySelector('.act-lora-model-readout');
          if (numEl) numEl.value = val;
          if (rdEl) rdEl.textContent = val.toFixed(2);
        } else if (target.classList.contains('act-lora-clip-range')) {
          const val = clampStrength(target.value, 0.8);
          state.activeLorasDraft[idx].strengthClip = val;
          const numEl = row?.querySelector('.act-lora-clip-num');
          const rdEl = row?.querySelector('.act-lora-clip-readout');
          if (numEl) numEl.value = val;
          if (rdEl) rdEl.textContent = val.toFixed(2);
        } else if (target.classList.contains('act-lora-triggers')) {
          state.activeLorasDraft[idx].triggerWords = String(target.value || '');
        }
      });

      document.querySelector('#settings-form select[name="engineMode"]')?.addEventListener('change', (e) => {
        const nextMode = e.target.value;
        const form = document.getElementById('settings-form');
        if (nextMode === 'qwen21_omni' && form?.elements?.unetName && /anima/i.test(form.elements.unetName.value)) {
          form.elements.unetName.value = 'qwen-image-2.1-step90000-FP8-comfy.safetensors';
          form.elements.clipName.value = 'qwen3vl_8b_fp8_scaled.safetensors';
          form.elements.vaeName.value = 'qwen_image_2.1_vae_bf16.safetensors';
        } else if (nextMode === 'anima' && form?.elements?.unetName && /qwen-image-2\.1/i.test(form.elements.unetName.value)) {
          form.elements.unetName.value = 'anima-aesthetic-v1.1.safetensors';
          form.elements.clipName.value = 'qwen_3_06b_base.safetensors';
          form.elements.vaeName.value = 'qwen_image_vae.safetensors';
        }
        applyEngineDefaultsToForm(nextMode, undefined);
        showToast('Motor profili yüklendi — "Ayarları Kaydet" ile uygulayın');
      });

      document.querySelectorAll('.preset-engine').forEach((btn) => {
        btn.addEventListener('click', () => {
          const key = btn.getAttribute('data-preset');
          const form = document.getElementById('settings-form');
          if (key === 'wai_v17') {
            form.elements.engineMode.value = 'wai_illustrious_v17';
            if (form.elements.checkpointName && !form.elements.checkpointName.value) form.elements.checkpointName.value = 'waiIllustriousSDXL_v170.safetensors';
            if (form.elements.clipSkip) form.elements.clipSkip.value = -2;
            if (form.elements.useIpAdapter) form.elements.useIpAdapter.checked = true;
            if (form.elements.ipAdapterName && !form.elements.ipAdapterName.value) form.elements.ipAdapterName.value = 'ip-adapter-plus_sdxl_vit-h.safetensors';
            if (form.elements.clipVisionName && !form.elements.clipVisionName.value) form.elements.clipVisionName.value = 'CLIP-ViT-H-14-laion2B-s32B-b79K.safetensors';
            applyEngineDefaultsToForm('wai_illustrious_v17', false);
          } else if (key === 'qwen_nvfp4' || key === 'qwen_fp8' || key === 'qwen_gguf') {
            form.elements.engineMode.value = 'qwen21_omni';
            form.elements.unetName.value = key === 'qwen_nvfp4'
              ? 'qwen-image-2.1-step90000-NVFP4-comfy.safetensors'
              : key === 'qwen_gguf'
                ? 'qwen-image-2.1-step90000-Q5_K_M.gguf'
                : 'qwen-image-2.1-step90000-FP8-comfy.safetensors';
            form.elements.clipName.value = key === 'qwen_nvfp4'
              ? 'qwen3vl_8b_int8_convrot.safetensors'
              : 'qwen3vl_8b_fp8_scaled.safetensors';
            form.elements.vaeName.value = 'qwen_image_2.1_vae_bf16.safetensors';
            form.elements.turboLoraName.value = 'chatrlabs-omni-turbo-8step-fp32.safetensors';
            const isTurbo = key === 'qwen_nvfp4';
            form.elements.useTurboLora.checked = isTurbo;
            applyEngineDefaultsToForm('qwen21_omni', isTurbo);
          } else if (key === 'anima') {
            form.elements.engineMode.value = 'anima';
            form.elements.unetName.value = 'anima-aesthetic-v1.1.safetensors';
            form.elements.clipName.value = 'qwen_3_06b_base.safetensors';
            form.elements.vaeName.value = 'qwen_image_vae.safetensors';
            form.elements.useTurboLora.checked = false;
            applyEngineDefaultsToForm('anima', false);
            if (form.elements.refGuidanceIntact) form.elements.refGuidanceIntact.value = 3.5;
            if (form.elements.refGuidanceModified) form.elements.refGuidanceModified.value = 2.5;
            if (form.elements.refStrengthIntact) form.elements.refStrengthIntact.value = 0.72;
            if (form.elements.refStrengthModified) form.elements.refStrengthModified.value = 0.58;
            if (form.elements.refEnd) form.elements.refEnd.value = 0.60;
          }
          showToast('Motor şablonu dolduruldu — "Ayarları Kaydet" butonuna basın');
        });
      });

      const turboCheckbox = document.querySelector('#settings-form input[name="useTurboLora"]');
      if (turboCheckbox) {
        turboCheckbox.addEventListener('change', () => {
          const form = document.getElementById('settings-form');
          if (!form || form.elements.engineMode.value !== 'qwen21_omni') return;
          const on = Boolean(turboCheckbox.checked);
          form.elements.steps.value = on ? 8 : 30;
          form.elements.refSheetSteps.value = on ? 8 : 26;
          form.elements.cfg.value = on ? 1.0 : 3.6;
          showToast(on ? 'Turbo 8 adım / CFG 1.0 seçildi — Kaydetmeyi unutmayın' : 'Standart 30 adım / CFG 3.6 (anti-klon dengeli) seçildi — Kaydetmeyi unutmayın');
        });
      }

      document.getElementById('settings-form').addEventListener('submit', async (e) => {
        e.preventDefault();
        const form = e.target;
        const saveBtns = Array.from(form.querySelectorAll('.settings-save-btn'));
        const statusEl = document.getElementById('settings-save-status');
        const fd = new FormData(form);
        const numericKeys = ['steps', 'refSheetSteps', 'cfg', 'auraFlowShift', 'refEnd', 'refStrengthIntact', 'refStrengthModified', 'refGuidanceIntact', 'refGuidanceModified', 'qcMaxRetries', 'clipSkip', 'ipAdapterWeight', 'ipAdapterWeightScene', 'ipAdapterEndAt'];
        const payload = {
          useTurboLora: Boolean(form.elements.useTurboLora && form.elements.useTurboLora.checked),
          useIpAdapter: Boolean(form.elements.useIpAdapter && form.elements.useIpAdapter.checked),
          autoHybridQwen: Boolean(form.elements.autoHybridQwen && form.elements.autoHybridQwen.checked),
          qcEnabled: Boolean(form.elements.qcEnabled && form.elements.qcEnabled.checked),
          customStylePresets: Array.isArray(state.config && state.config.customStylePresets) ? state.config.customStylePresets : [],
          activeLoras: normalizeLoraDraftList(state.activeLorasDraft)
        };
        fd.forEach((val, key) => {
          if (key === 'useTurboLora' || key === 'useIpAdapter' || key === 'autoHybridQwen' || key === 'qcEnabled') return;
          if (numericKeys.includes(key)) {
            const parsed = Number(String(val ?? '').trim().replace(',', '.'));
            if (Number.isFinite(parsed)) payload[key] = parsed;
          } else {
            payload[key] = String(val ?? '');
          }
        });
        saveBtns.forEach((b) => { b.disabled = true; b.textContent = 'Kaydediliyor...'; });
        try {
          const res = await api('/v1/config', {
            method: 'PUT',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(payload)
          });
          state.config = res.config;
          fillSettingsForm();
          if (statusEl) {
            statusEl.textContent = 'Ayarlar sidecar-db.json dosyasına kaydedildi (' + new Date().toLocaleTimeString('tr-TR') + ').';
            statusEl.style.borderColor = 'rgba(52,211,153,0.4)';
            statusEl.style.background = 'rgba(52,211,153,0.1)';
            statusEl.style.color = 'var(--ok)';
            statusEl.classList.remove('hidden');
          }
          showToast('Motor ve LoRA ayarları kaydedildi');
          state.diag = await api('/v1/diagnostics').catch(() => state.diag);
          renderDiagnostics();
        } catch (err) {
          if (statusEl) {
            statusEl.textContent = 'Kaydetme hatası: ' + err.message;
            statusEl.style.borderColor = 'rgba(251,113,133,0.45)';
            statusEl.style.background = 'rgba(251,113,133,0.1)';
            statusEl.style.color = 'var(--err)';
            statusEl.classList.remove('hidden');
          }
          showToast('Kaydetme hatası: ' + err.message);
        } finally {
          saveBtns.forEach((b, idx) => { b.disabled = false; b.textContent = idx === 2 ? 'LoRA & Motor Ayarlarını Kaydet' : 'Ayarları Kaydet'; });
        }
      });

      document.getElementById('vault-characters').addEventListener('click', async (e) => {
        const btn = e.target.closest('button');
        if (!btn) return;
        const charName = btn.getAttribute('data-char');
        const outfitId = btn.getAttribute('data-outfit');
        if (!charName || !state.activeChat) return;

        try {
          btn.disabled = true;
          setTimeout(pollStatusOnce, 300);
          if (btn.classList.contains('act-regen-body')) {
            await api('/v1/character/regen-body', {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({ chatId: state.activeChat, charName })
            });
            showToast(charName + ' vücut sayfası yenilendi');
          } else if (btn.classList.contains('act-nude')) {
            await api('/v1/character/select-outfit', {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({ chatId: state.activeChat, charName, isNude: true })
            });
            showToast(charName + ' çıplak moda alındı');
          } else if (btn.classList.contains('act-wear')) {
            await api('/v1/character/select-outfit', {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({ chatId: state.activeChat, charName, outfitId, isNude: false })
            });
            showToast(charName + ' kıyafeti değiştirildi');
          } else if (btn.classList.contains('act-regen-outfit')) {
            await api('/v1/character/regen-outfit', {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({ chatId: state.activeChat, charName, outfitId, revertToOriginal: false })
            });
            showToast('Kıyafet görseli yenilendi');
          } else if (btn.classList.contains('act-revert-outfit')) {
            await api('/v1/character/regen-outfit', {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({ chatId: state.activeChat, charName, outfitId, revertToOriginal: true })
            });
            showToast('Kıyafet orijinaline döndürüldü');
          }
          await loadAll();
        } catch (err) {
          showToast('Hata: ' + err.message);
        } finally {
          btn.disabled = false;
        }
      });

      document.getElementById('toggle-add-char-btn').addEventListener('click', () => {
        document.getElementById('add-char-form').classList.toggle('hidden');
      });
      document.getElementById('cancel-add-char-btn').addEventListener('click', () => {
        document.getElementById('add-char-form').classList.add('hidden');
      });

      document.getElementById('add-char-form').addEventListener('submit', async (e) => {
        e.preventDefault();
        const form = e.target;
        const chatId = state.activeChat || 'default';
        const charName = form.elements.charName.value.trim();
        if (!charName) return;
        try {
          setTimeout(pollStatusOnce, 300);
          await api('/v1/character/upsert-profile', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              chatId,
              charName,
              genderTag: form.elements.genderTag.value,
              baseTags: form.elements.baseTags.value.trim(),
              bodyTags: form.elements.bodyTags.value.trim(),
              outfitLabel: form.elements.outfitLabel.value.trim() || 'Varsayılan Kıyafet',
              wearPieces: form.elements.wearPieces.value.trim(),
              regenerateBody: true,
              generateNow: true
            })
          });
          form.reset();
          form.classList.add('hidden');
          if (!state.activeChat) state.activeChat = chatId;
          showToast(charName + ' oluşturuldu ve görselleri üretildi');
          await loadAll();
        } catch (err) {
          showToast('Hata: ' + err.message);
        }
      });

      document.getElementById('vault-characters').addEventListener('submit', async (e) => {
        const editForm = e.target.closest('.form-edit-profile');
        if (editForm) {
          e.preventDefault();
          const charName = editForm.getAttribute('data-char');
          if (!charName || !state.activeChat) return;
          try {
            setTimeout(pollStatusOnce, 300);
            await api('/v1/character/upsert-profile', {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({
                chatId: state.activeChat,
                charName,
                genderTag: editForm.elements.genderTag.value,
                baseTags: editForm.elements.baseTags.value.trim(),
                bodyTags: editForm.elements.bodyTags.value.trim(),
                regenerateBody: true,
                generateNow: true
              })
            });
            showToast(charName + ' görünümü güncellendi');
            await loadAll();
          } catch (err) {
            showToast('Hata: ' + err.message);
          }
          return;
        }

        const form = e.target.closest('.form-create-outfit');
        if (!form) return;
        e.preventDefault();
        const charName = form.getAttribute('data-char');
        const label = form.elements.label.value.trim() || 'Yeni Kıyafet';
        const pieces = form.elements.pieces.value.trim();
        if (!charName || !pieces || !state.activeChat) return;
        try {
          setTimeout(pollStatusOnce, 300);
          await api('/v1/character/create-outfit', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ chatId: state.activeChat, charName, label, pieces })
          });
          showToast(label + ' gardıroba eklendi');
          await loadAll();
        } catch (err) {
          showToast('Hata: ' + err.message);
        }
      });

      loadAll().catch((err) => showToast('Başlatma hatası: ' + err.message));
    })();
  </script>
</body>
</html>`;
}
