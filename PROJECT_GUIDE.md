# Webtoon RPG Studio — Hızlı Proje Rehberi & Geliştirici Optimizasyonu

Bu belge, projede yapılacak her düzeltme ve güncellemenin tek seferde, minimum dosya okumasıyla ve sıfır regresyonla tamamlanması için hazırlanmıştır.

---

## 1. Dosya Haritası ve Sorumluluklar

| Dosya | Sorumluluk | Kritik Bölümler |
|---|---|---|
| `public/st-package/sidecar-server.mjs` | Yerel Sidecar (:3847), VRAM mutex, Pass 2 LLM, Yönetmen & Sahne Prompt Derleyicisi, ComfyUI Graph Builder | `DEFAULT_CONFIG`, `PASS2_EXTRACTION_SCHEMA`, `DIRECTOR_JSON_SCHEMA`, `applyPass2Delta`, `buildCurrentStateInjection`, `buildBodySheetPrompt`, `buildOutfitSheetPrompt`, `compileScenePrompt`, `buildWorkflow`, `synthesizeUserCharacterIfNeeded` |
| `public/st-package/RPG.json` | SillyTavern OpenAI/Chat Completion ön-ayarı (LM Studio `gemma 4 26b-a4b`) | `prompts` (`main`, `nsfw`, `jailbreak` / Post-History Instructions), `prompt_order` |
| `public/st-package/index.js` | SillyTavern Third-Party Eklentisi (`state-img-injector`) | `syncContextInjection` (`/v1/context-block`), `processAssistantMessageAt` (`/v1/turn/process`), `runStoryDirector`, `/vault`, `/body`, `/gardrop`, `/redraw` |
| `public/st-package/launcher.mjs` | Unified Masaüstü Başlatıcı (:3848) & GitHub Güncelleyici | `DEFAULT_COMFY_DIR`, `DEFAULT_REPO_OWNER/NAME`, `parseComfyBatLaunch`, `startService`, `checkGithubUpdate`, `applyGithubUpdate` |
| `public/st-package/version.json` | Paket sürümü ve varsayılan GitHub repo (`kaygulugelmis-dev/RPGWEBTOON`) | `version`, `defaultRepoOwner`, `defaultRepoName`, `defaultBranch`, `notes` |
| `public/st-package/tek_tikla_kurulum.cmd` | Windows tek tıkla kurulum & eski süreç kapatma & `.exe` derleme | Eski Launcher/Sidecar kapatma, dosya kopyalama, `merge-st-settings.mjs` çalıştırma |
| `public/st-package/merge-st-settings.mjs` | Hasarsız SillyTavern ayar yaması | `settings.json` koruma, `RPG.json`, `Default.json`, `anima.json` kopyalama |
| `src/shared/rpgEngine.ts` & `src/App.tsx` | Web önizleme simülatörü ve paket indirme arayüzü | `SceneDescriptor`, `compileScenePrompt`, `PACKAGE_FILES` |
| `server.ts` | Express API & `/api/package.zip` ZIP paketleyici | `packageFileNames`, `OKU_BENI.txt` |

---

## 2. Değişmez Proje Kuralları (Invariants)

1. **Zorunlu Sürüm Artışı (Her Değişiklikte)**:
   - `public/st-package/` veya paket davranışını etkileyen **her düzenlemeden sonra** `public/st-package/version.json` içindeki `version` mutlaka artırılmalıdır (örn. `6.1.0` -> `6.1.1`).
   - `launcher.mjs` hem `version.json` semver farkını hem de uzak GitHub commit SHA farkını kontrol eder.
2. **Tam Sansürsüz Akış (Metin + Görsel)**:
   - `RPG.json` (`nsfw` + `jailbreak`), `sidecar-server.mjs` (`DEFAULT_CONFIG.safetyMode = 'explicit'`/`'auto'`, `runPass2Extraction`, `buildBodySheetPrompt`, `compileScenePrompt`) hiçbir romantik, erotik, çıplak veya karanlık fantezi sahnesini yumuşatmaz / örtmece kullanmaz.
3. **Sinematik Yönetmen & Maksimum Poz Özgürlüğü**:
   - `PASS2_EXTRACTION_SCHEMA` ve `DIRECTOR_JSON_SCHEMA` sahne başına `camera_angle`, `gaze_direction` ve `interaction_mode` (`separate` | `unified_contact`) üretir.
   - `reg.last_camera_angle` her turda kaydedilir; bir sonraki turda aynı kamera açısının tekrar edilmemesi için yönetmene bildirilir.
   - `interaction_mode === 'unified_contact'` (kucağa alma, omuza çıkma, sarılma, duvara yaslama, yakın temas) olduğunda `on the left / on the right` zorlaması **devre dışıdır**; bunun yerine iki karakter tek bir birleşik poz cümlesinde tarif edilir.
   - Sahne promptunun en başında **Kamera Açısı + Mekan/Atmosfer + Stüdyo Arka Planını Tamamen Silme** yönergesi yer alır; düz beyaz/gri stüdyo duvarı sızıntısını önlemek için `background_details` boş kalamaz (`reg.loc` + `world` yedekli).
4. **Oyuncu Karakteri (`{{user}}`) Varsayılanları**:
   - Kullanıcı/Persona aksi açıkça belirtmedikçe `{{user}}` varsayılan olarak **erkektir (`1boy`)**.
   - İlk tur `/v1/context-block` enjeksiyonu ve `RPG.json` `{{user}}` için boş şablon yazılmasını yasaklar; eksikse `synthesizeUserCharacterIfNeeded` erkek görünüm & kıyafeti tamamlar.
5. **Windows ComfyUI & Paket Yolu**:
   - Varsayılan ComfyUI: `E:\AIMODEL\ComfyUI_windows_portable` · `advanced\run_nvidia_gpu_fast_fp16_accumulation.bat`.
   - Launcher `.bat` içindeki Python komutunu doğrudan çalıştırır; `cmd.exe` yedeğinde `windowsVerbatimArguments: true` kullanılır.
   - GitHub güncellemesi sonrası `launcher.mjs` (`scheduleSelfRestart`) kendini detached yardımcı süreçle yeniler ve arayüz `/health` PID değişimini izleyip otomatik bağlanır.
6. **Kalite, Hız & Prompt Zamanlama (v6.2.0+)**:
   - Varsayılan Qwen-Image-2.1 modu: **Standart 35 adım / Ref 30 adım / CFG 5.0 (`useTurboLora: false`)** — böylece negatif prompt tam çalışır; tek seferlik DB migrasyonları diske kalıcı yazılır.
   - `unloadLmStudioModels` önce hızlı HTTP kontrolü/boşaltma yapar, yalnızca başarısızlık/kalıntıda `lms` CLI çalıştırır; `detectComfyCapabilities` 60sn TTL önbellekli çalışır (`/v1/diagnostics` her zaman canlı tarar).
   - `index.js` prompt enjeksiyonunu `GENERATE_BEFORE_COMBINE_PROMPTS` + `GENERATION_STARTED` üzerinde `await` eder, swipe sırasında hedef mesaj öncesindeki kesin snapshot'ı okur (`allowMetadataFallback: false`).
7. **Yerel Ağ (Telefon) Erişimi & Ayakkabı/Çorap Bütünlüğü (v6.2.1+)**:
   - `sidecar-server.mjs` (:3847) ve `launcher.mjs` (:3848) varsayılan olarak `0.0.0.0` üzerinde dinler; `index.js` ise `SIDECAR_URL` adresini `window.location.hostname` üzerinden dinamik çözer (telefondan `http://192.168.x.x:8000` ile girildiğinde Sidecar `http://192.168.x.x:3847` olarak hedeflenir).
   - `RPG.json`, `buildCurrentStateInjection`, Pass 2, Director, `ensureCompleteFootwear`, `buildOutfitSheetPrompt` ve `compileScenePrompt` tüm giyinik karakterlerde ayakkabı ve uygun çorap/jartiyer detaylarını korur/tamamlar; lore veya sahne açıkça çıplak ayak (banyo/yatak/sahil/ayakkabı çıkarma) gerektirmediği sürece çıplak ayak çizilmesini engeller.
8. **Prompt Bütçesi & Temiz Kesme Koruması (v6.2.2+)**:
   - Qwen-Image-2.1 (Qwen3-VL 8B metin kodlayıcı) sahne promptu limiti `4500` karakter, gövde/kıyafet referansları `3200` karakter, Anima sahne promptu `2800` karakterdir; sert `.slice()` yerine `trimPromptCleanly` kullanılır ve Qwen sahne promptu sonundaki `CRITICAL OVERRIDE` (stüdyo duvarı/dik duruş engelleme) kuyruğu her zaman korunur.
9. **Atomik Motor Ayarları Kaydı (v6.2.3+)**:
   - `sidecar-server.mjs` tüm yapılandırma yazımlarını `saveConfigUpdate`, sohbet yazımlarını `saveChatState` / `deleteChatState` üzerinden atomik (`.tmp` + `rename`) yapar ve `withGpuMutex` içinde güncel `readDb().config` okur; böylece uzun süren GPU turları kaydedilen motor ayarlarını asla ezmez.
   - `userCustomizedConfig: true` kaydedildikten sonra `readDb()` eski stil/negatif prompt migrasyonlarıyla kullanıcının seçtiği `stylePrefix` (ör. Anime / Manhwa) veya `negativePrompt` değerlerini asla geri çevirmez.
10. **Saç Rengi Sadakati, Anatomi Uyumlu Kamera, Tek-Kare Poz Kilidi & Cinsel Sahne Koreografisi (v6.2.4–v6.2.5+)**:
   - `extractTurkishOrEnglishHairFromContext` / `enrichBaseTagsWithContextHair` Lore metnindeki Türkçe/İngilizce saç rengini yakalar; `buildBodySheetPrompt`, `buildOutfitSheetPrompt` ve `compileScenePrompt` saç rengini öne alır ve siyah saçlı olmayan karakterlerde karşıt siyah saç negatifleri (`black hair, jet black hair, raven hair...`) ekler. Kasa'dan `base_tags` düzenlendiğinde `skip_prev_ref` ile eski siyah saçlı görsele çıpa atmadan sıfırdan yeniden üretilir.
   - `reconcileSingleFramePose` aynı karakter için `spatial_layout` ve `action_expression` arasında çelişen çoklu poz ifadelerini (ör. hem `lying on the sacks` hem `sitting up`) tek bir donmuş kare pozuna indirger; `Cast Count Lock` `<image1>`/`<image2>` bağlantısını sahne başında belirsiz `a woman/a man` tamlaması olmadan kurar; `buildSceneCountNegativeTags` ise sahnedeki cinsiyet sayısına göre `2girls, two women, two blondes, 2boys, 3people, double torso, two torsos, two heads, extra head, three legs, conjoined twins, siamese twins` negatiflerini otomatik enjekte ederek siyam ikizi / çift gövde oluşumunu engeller.
   - `resolveSceneCameraAngle` çelişkili kamera-poz kombinasyonlarını otomatik düzeltir (`from-behind` + yüz ifadesi -> `three-quarter-side`, tek karakterde `over-the-shoulder` -> `three-quarter-side`, temas/taşıma/cinsel sahnelerde okunaklı `three-quarter-side`/`eye-level-profile`/`high-angle`) ve `isExplicitIntimateScene` açık cinsel sahnelerde `1152×896` yatay kadraj + çıplak `body_sheet` referansı kullanır.

11. **1–4 Karakter Senkronu, Boy Hiyerarşisi, Sıkı Referans Kilidi & Kompakt Prompt Derleyicisi (v6.2.6+)**:
   - `PASS2_EXTRACTION_SCHEMA` ve `DIRECTOR_JSON_SCHEMA` sahne başına `1..4` karakter (`characters.maxItems: 4`) destekler; `resolveSceneActiveCharacters` ise `spatial_layout`, `action_expression` ve `gaze_direction` içinde adı geçen tüm bilinen karakterleri otomatik olarak `activeNames` listesine dahil eder ve `<image1>..<image4>` referanslarını ComfyUI'ye yükler. Böylece 3+ karakterli sahnelerde bir karakterin referanssız kalıp başka bir karakterin klonu olarak çizilmesi ve yanlış `2girls`/`3people` negatifleri engellenir.
   - `applyPass2Delta` mevcut `body_sheet.image_file` oluştuğunda normal hikaye turlarında `body_sheet.needs_regen` bayrağını asla tetiklemez; `isValidStructuralGarmentCondition` ve `STORY_EXPLICIT_OUTFIT_CHANGE_RE` / `STORY_EXPLICIT_OUTFIT_DAMAGE_RE` korumaları ise hikayede gerçek bir kıyafet değişimi veya yırtılma/ıslanma yokken LLM'in geçici durumları (`sweat-soaked skin`, `disheveled hair`, `magic sparks`) kıyafet değişimi sanıp referans kartlarını yeniden üretmesini engeller.
   - `getCharacterHeightProfile` ve `buildRelativeHeightClause` karakterlerin Türkçe/İngilizce boy verilerini (`cm`, `1.90 boyunda`, `uzun boylu/tall`, `minyon/petite/small stature`) hem referans portre kadrajına (`refFramingHint`) hem de sahne promptuna (`Height & Body Scale Hierarchy`) işler; `describeCompactCharacterAnchor` ve `cleanLocationTitle` ise `<imageN>` varken gereksiz tekrarı budayarak Qwen-Image-2.1 cross-attention bütçesini poz, karakter sayısı ve boy farkına odaklar.

12. **Anında Referans Kaydı, Çok Satırlı Lore Saç Kilidi, Anatomi/Uzuv Sanitizasyonu, Model Maksimum Prompt Limiti & Özel Stil Kalıpları (v6.3.0+)**:
   - `compileScenePrompt` içindeki `rawLoc` değişken hatası (`cleanLoc`) giderildi; `ensureAssetsForTurn` üretilen her `body_sheet` ve `outfit_sheet` PNG dosyasının hemen ardından `saveChatState` çağırır ve yarım kalan turlarda diskte (`refs/`) mevcut olan referans dosyalarını otomatik kurtararak gereksiz yeniden üretimi engeller.
   - `extractCharacterContextSnippets` çok satırlı Markdown Lore profillerini (`**Ad:**\n* **Görünüm:** ...`) ve cümle bazlı satır içi tanımları tarar; `getHairColorFamily` ve `enrichBaseTagsWithContextHair` Lore'daki saç rengini her türlü yanlış LLM rengine karşı zorunlu kılar ve `HAIR COLOR LOCK` ile taslak referanslara işler.
   - `sanitizeAnatomyAndLimbConflicts` ve `detectContactParticipantSet` arkası dönükken kafanın 180° geriye dönmesi (`looking back over shoulder`), kolların sırt arkasına ters uzanması (`hands reaching backward`) ve 3–4 kişilik sahnelerde temas eden çift ile izleyici karakterlerin mekan çakışmalarını deterministik olarak düzeltir.
   - Yapay alt alan kırpmaları kaldırıldı; LM Studio JSON çağrıları `max_tokens: 8192`, Qwen-Image-2.1 prompt limiti model maksimumu olan `16000` karakter (`Anima` için `4500` karakter) olarak ayarlandı ve `<imageN>` referansı varken kıyafet tekrarı tamamen kaldırıldı.
   - Sidecar (`sidecar-ui.mjs`) ve Web (`src/App.tsx`) Motor Ayarlarına `customStylePresets` desteği eklendi; kullanıcılar istedikleri kadar özel görsel prompt kalıbı oluşturup kaydedebilir, tek tıkla seçebilir veya silebilir.

---

## 3. Hızlı Doğrulama Komutları

Değişikliklerden sonra tek seferde çalıştırılacak kontroller:
- JSON & Sözdizimi: `node -e "JSON.parse(require('fs').readFileSync('public/st-package/RPG.json','utf8')); JSON.parse(require('fs').readFileSync('public/st-package/version.json','utf8'));" && node --check public/st-package/sidecar-server.mjs && node --check public/st-package/launcher.mjs && node --check public/st-package/index.js`
- Web Derleme & Tip Kontrolü: `compile_applet` + `lint_applet` paralel çalıştırılır, ardından `restart_dev_server`.
