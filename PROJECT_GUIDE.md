# Webtoon RPG Studio v7.0.0 — Saf Krea 2 Görsel Motoru & Referans Mimarisi

Bu proje, **SillyTavern**, **LM Studio** ve **ComfyUI Krea 2** arasında çalışan tam otomatik bir Webtoon RPG Orkestratörüdür. Tüm eski görsel modeller tamamen kaldırılmış; prompt derleme, karakter referans sayfaları, sanal giydirme ve çoklu karakter sahne üretimi sıfırdan **Krea 2** mimarisine göre kurulmuştur.

## Zorunlu Krea 2 Model Dosyaları

| Bileşen | ComfyUI Klasörü | Dosya Adı | Düğüm |
| :--- | :--- | :--- | :--- |
| **Diffusion Model** | `ComfyUI\models\diffusion_models\` (veya `unet\`) | `krea2_turbo_fp8_scaled.safetensors` | `UNETLoader` |
| **Text Encoder (Zorunlu BF16)** | `ComfyUI\models\text_encoders\` | `qwen3vl_4b_bf16.safetensors` | `CLIPLoader` (`type: "krea2"`) |
| **VAE** | `ComfyUI\models\vae\` | `qwen_image_vae.safetensors` | `VAELoader` |
| **Identity Edit LoRA** | `ComfyUI\models\loras\` | `krea2_identity_edit_v2.safetensors` | `LoraLoaderModelOnly` (`strength: 1.0`) |

> **KRİTİK UYARI (BF16):** Text Encoder olarak `qwen3vl_4b` modelinin mutlaka **BF16** sürümü kullanılmalıdır. FP8 sürümü vision tower'ı bozduğu için referans görsellerde kimlik kaybına ve bozuk çıktılara yol açar.

## Gerekli ComfyUI Özel Düğümü

Karakter referanslarının (`character1`..`character4`) yerel olarak bağlanması için aşağıdaki düğüm paketini `ComfyUI\custom_nodes\` içine kurun:

```bash
git clone https://github.com/KonokoAz/ComfyUI-Krea2-Reference.git
```

## Karakter Tutarlılığı Akışı

1. **Vücut Referans Sayfası (`768×1152`)**: Yeni karakter için temiz stüdyo tam boy vücut referansı üretilir.
2. **Sanal Giydirme / Gardırop Kartı (`768×1152`)**: Karakterin vücut sayfası `character1` referans yuvasına bağlanır; Krea 2 aynı yüz ve vücut yapısını koruyarak karakteri yeni kıyafetle çizer.
3. **Çoklu Karakter Sahne Üretimi**: Sahnedeki en fazla 4 karakter (`character1`..`character4`) `TextEncodeKrea2Reference` düğümüne aktif kıyafet veya vücut referanslarıyla bağlanır ve doğal İngilizce Krea 2 promptu ile 8 adımda (`CFG 1.0`, `euler`, `simple`, `ConditioningZeroOut`) çizilir.

## Hızlı Kurulum ve Başlatma

1. Web Studio'dan **Tek ZIP Olarak İndir** ile paketi indirin ve boş bir klasöre çıkartın.
2. `tek_tikla_kurulum.cmd` dosyasına çift tıklayın (SillyTavern ayarlarınız yedeklenerek hasarsız yamalanır ve masaüstüne `Webtoon RPG Studio` kısayolu eklenir).
3. Masaüstündeki `Webtoon RPG Studio` kısayolundan **Unified Launcher (:3848)** panelini açarak LM Studio, ComfyUI, Sidecar (:3847) ve SillyTavern servislerini tek tıkla yönetin.
