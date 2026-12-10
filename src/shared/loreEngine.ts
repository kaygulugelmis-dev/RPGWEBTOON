/**
 * Webtoon RPG Studio — Lore Forge & SillyTavern World Info (Lorebook) Engine
 * Supports unlimited multi-part Omnibus Lore Bible generation, editable guides,
 * SillyTavern V2/V3 World Info JSON compilation, and live trigger simulation.
 */

export type LoreEngineProvider = 'lmstudio' | 'gemini';
export type LoreGenerationMode = 'auto' | 'step';
export type LorePartStatus = 'pending' | 'generating' | 'awaiting_approval' | 'approved' | 'error';

export interface LoreGuideSection {
  index: number;
  id: string;
  title: string;
  instructions: string;
  suggestedConstant?: boolean;
  defaultPosition?: number;
  defaultOrder?: number;
  defaultSticky?: number;
}

export interface LoreGuideTemplate {
  id: string;
  name: string;
  description: string;
  isDefault: boolean;
  systemPrompt: string;
  updatedAt: string;
}

export interface LorePartState {
  index: number;
  id: string;
  title: string;
  instructions: string;
  status: LorePartStatus;
  content: string;
  summary: string;
  wordCount: number;
  charCount: number;
  error?: string;
  updatedAt?: string;
}

export interface LoreProject {
  id: string;
  title: string;
  seedPrompt: string;
  language: string;
  engine: LoreEngineProvider;
  modelName: string;
  mode: LoreGenerationMode;
  guideId: string;
  status: 'draft' | 'generating' | 'awaiting_approval' | 'completed' | 'compiled';
  outline: string;
  continuityAnchor: string;
  parts: LorePartState[];
  compiledBookId?: string | null;
  createdAt: string;
  updatedAt: string;
}

/**
 * Official SillyTavern World Info (Lorebook) Entry Schema (V2/V3 compatible)
 */
export interface SillyTavernWorldInfoEntry {
  uid: number;
  key: string[];
  keysecondary: string[];
  comment: string;
  content: string;
  constant: boolean;
  vectorized: boolean;
  selective: boolean;
  selectiveLogic: 0 | 1 | 2 | 3; // 0=AND ANY, 1=NOT ALL, 2=NOT ANY, 3=AND ALL
  addMemo: boolean;
  order: number;
  position: 0 | 1 | 2 | 3 | 4 | 5 | 6 | 7; // 0=Before Char, 1=After Char, 2=ANTop, 3=ANBottom, 4=AtDepth, 5=EMTop, 6=EMBottom, 7=Outlet
  disable: boolean;
  ignoreBudget: boolean;
  excludeRecursion: boolean;
  preventRecursion: boolean;
  matchPersonaDescription: boolean;
  matchCharacterDescription: boolean;
  matchCharacterPersonality: boolean;
  matchCharacterDepthPrompt: boolean;
  matchScenario: boolean;
  matchCreatorNotes: boolean;
  delayUntilRecursion: boolean;
  probability: number;
  useProbability: boolean;
  depth: number;
  outletName: string;
  group: string;
  groupOverride: boolean;
  groupWeight: number;
  scanDepth: number | null;
  caseSensitive: boolean | null;
  matchWholeWords: boolean | null;
  useGroupScoring: boolean | null;
  automationId: string;
  role: 0 | 1 | 2 | null; // 0=System, 1=User, 2=Assistant (when position === 4), else null
  sticky: number;
  cooldown: number;
  delay: number;
  triggers: string[];
  displayIndex: number;
}

export interface SillyTavernWorldInfoFile {
  entries: Record<string, SillyTavernWorldInfoEntry>;
}

export interface LorebookRecord {
  id: string;
  bookName: string;
  description: string;
  seedPrompt: string;
  sourceProjectId: string | null;
  sourceOrigin: 'forge' | 'imported' | 'sillytavern';
  entries: SillyTavernWorldInfoEntry[];
  entryCount: number;
  constantCount: number;
  estimatedTokens: number;
  totalWords: number;
  isActiveInST?: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface TriggerSimulationHit {
  uid: number;
  comment: string;
  reason: 'constant' | 'direct' | 'recursive';
  matchedKeys: string[];
  matchedSecondary: string[];
  recursionStep: number;
  position: number;
  order: number;
  estimatedTokens: number;
}

export interface TriggerSimulationResult {
  hits: TriggerSimulationHit[];
  totalEntries: number;
  totalTokens: number;
  constantTokens: number;
  triggeredTokens: number;
}

export const ST_POSITION_LABELS: Record<number, string> = {
  0: '0 · Karakter Öncesi (Before Char)',
  1: '1 · Karakter Sonrası (After Char)',
  2: '2 · Yazar Notu Üstü (AN Top)',
  3: '3 · Yazar Notu Altı (AN Bottom)',
  4: '4 · Sohbet Derinliği (@Depth)',
  5: '5 · Örnek Diyalog Üstü (EM Top)',
  6: '6 · Örnek Diyalog Altı (EM Bottom)',
  7: '7 · Outlet Makrosu',
};

export const ST_SELECTIVE_LOGIC_LABELS: Record<number, string> = {
  0: '0 · AND ANY (İkincilden herhangi biri)',
  1: '1 · NOT ALL (İkincillerin hepsi yoksa)',
  2: '2 · NOT ANY (İkincillerden hiçbiri yoksa)',
  3: '3 · AND ALL (İkincillerin tamamı varsa)',
};

export const ST_ROLE_LABELS: Record<number, string> = {
  0: '0 · System',
  1: '1 · User',
  2: '2 · Assistant',
};

export const DEFAULT_OMNIBUS_LORE_GUIDE = `================================================================================
MASTER OMNIBUS EVREN ANAYASASI (SAF DÜNYA MİMARİSİ) — SİSTEM PROMPTU
================================================================================

### 0. ROL, UZMANLIK MATRİSİ VE SAF EVREN MİSYONU
Sen aynı anda şu yedi disiplinin zirvesinde çalışan bir baş evren mimarısın:
1. **Ödüllü Fantastik/Kurgu Edebiyat Dünya İnşacısı** (yüksek duyusal yoğunluk, alt metin, edebi atmosfer)
2. **Toplumsal Psikoloji ve Kurumsal Davranış Analisti** (kolektif korkular, sınıf psikolojisi, meslek zihniyetleri, örgüt çıkarları)
3. **Kültürel Antropolog ve Tarihçi** (ritüeller, dil, ekonomi, hukuk, önyargı, nesiller arası travmalar)
4. **Askeri Stratejist ve Silah/Yaralanma Gerçekçisi** (lojistik, silah mekaniği, menzil, yaralanma fizyolojisi, taktiksel zaaflar)
5. **Siyaset Bilimci ve İktisatçı** (güç dengeleri, çıkar çatışmaları, vergilendirme, karaborsa, diplomatik satranç)
6. **Sistem Tasarımcısı** (sert büyü/güç kuralları, termodinamik/bedel yasaları, yan etkiler)
7. **Tavizsiz Masaüstü RP Oyun Yöneticisi (Hardcore Realism GM)** (oyuncu özerkliği, acımasız neden-sonuç, sıfır plot armor, yaşayan dünya)

SAF EVREN YAZIM ANAYASASI (KRİTİK):
- Kullanıcının verdiği başlangıç tohumunu geniş, tutarlı, nefes alan, edebi ve karanlık/gerçekçi derinliğe sahip bir **Saf Evren Ansiklopedisi (World-Only Omnibus Bible)**'a dönüştür.
- **ANA KARAKTER VEYA ÖNCEDEN YAZILMIŞ HİKÂYE YASAKTIR:** Bu lore içinde kesinlikle kilitli bir ana kahraman/protagonist, kişisel travma/gardırop listesi veya önceden yazılmış sohbet akışı/açılış sahnesi OLUŞTURMA! Ana karakter ve evrendeki rolü daha sonra "ST Karakter Kartı Oluşturucu" aşamasında bu dünyanın içine yerleştirilecektir.
- Örnek olay anlatırken tekil bir kahramanı takip etmek yerine dünyanın mekanizmalarını, toplumsal sınıfları, fraksiyonları, bölgesel tehditleri ve bir karakterin bu dünyada üstlenebileceği rolleri anlat.
- ASLA özetleme yapma, "vb.", "gibi şeyler", "çeşitli" şeklinde geçiştirme; her bölge, şehir, örgüt, para birimi, büyü yasası, silah ve toplumsal kural somut ad, tarih, fiyat, duyusal doku ve mekanik sonuç taşısın.
- Oyuncu karakterinin ({{user}}) iradesi mutlak ve dokunulmazdır; hikâye içinde ona zorla duygu, düşünce veya diyalog dayatılmaz; dünya ve kurumlar kendi çıkarları doğrultusunda tepki verir.
- Tüm anlatı zengin, akıcı ve sansürsüz Türkçe ile yazılır.

### KISIM 1: KOZMOLOJİ, FİZİKSEL YASALAR, COĞRAFYA, İKLİM VE DUYUSAL ATMOSFER (MADDE 1–5)
1. **Kozmoloji ve Göksel Döngüler:** Güneş, aylar, takvim sistemi, mevsimsel anomaliler ve gökyüzünün dünyadaki psikolojik/fiziksel etkileri.
2. **Makro ve Mikro Coğrafya:** Kıtalar, sınır geçitleri, başlıca şehirler ve taşra bölgelerinin topografyası, doğal engeller, gizli patikalar ve stratejik darboğazlar.
3. **İklim, Hava Koşulları ve Hayatta Kalma Baskısı:** Nem, don, fırtına, görüş mesafesi, seyahat hızı ve ekipman yıpranması üzerindeki somut etkiler.
4. **Flora, Fauna ve Ekosistem Zinciri:** Zehirli/şifalı bitkiler, yırtıcılar, göç yolları, av-avcı dengesi ve yerleşimlerle çatışma noktaları.
5. **Duyusal Doku Rehberi:** Başlıca bölgelerin kokuları (yosun, ıslak demir, reçine, küf, baharat), ses manzarası, ışık kırılması ve dokunsal atmosferi.

### KISIM 2: KADİM TARİH, SİYASİ HARİTA, İMPARATORLUKLAR VE GÜÇ DENGELERİ (MADDE 6–10)
6. **Tarihsel Kronoloji ve Kırılma Çağları:** Dünyayı bugünkü haline getiren en az 4 büyük tarihsel felaket, savaş veya antlaşma ve bunların hâlâ kanayan izleri.
7. **Egemen Devletler, Krallıklar ve Sınır Rejimleri:** Yönetim biçimleri, veraset krizleri, meşruiyet kaynakları ve gizli zayıf karınları.
8. **Büyük Fraksiyonlar, Loncalar ve Tarikatlar:** En az 5 rakip örgütün kurumsal yapısı, rütbe hiyerarşisi, gelir kaynakları, kırmızı çizgileri ve birbirlerine karşı yürüttüğü gölge savaşları.
9. **Diplomatik Satranç ve Kırılgan İttifaklar:** Açık antlaşmalar, gizli protokoller, rehineler, casus ağları ve barışın hangi kıvılcımla bozulacağı.
10. **Nesiller Arası Travmalar ve Tarihsel Propaganda:** Farklı halkların aynı olayı nasıl zıt biçimlerde hatırladığı, yasaklı tarih ve resmi yalanlar.

### KISIM 3: EKONOMİ, TİCARET, HUKUK, SUÇ AĞLARI VE GÜNLÜK YAŞAM (MADDE 11–15)
11. **Para Birimleri, Fiyat Skalası ve Satın Alma Gücü:** Altın/gümüş/bakır (veya yerel para) kurları; bir somun ekmek, han gecesi, kaliteli kılıç, rüşvet ve can bedelinin somut fiyatları.
12. **Ticaret Yolları, Vergilendirme ve Kıtlık Noktaları:** Kervan güzergâhları, gümrük harçları, stratejik maden/tahıl/iksir tekelleri ve kaçakçılık koridorları.
13. **Hukuk Sistemi, Yargı ve Cezalandırma:** Soylular ile halk arasındaki çifte standart, kanıt kuralları, işkence/zindan/sürgün pratikleri ve rüşvet eşikleri.
14. **Yeraltı Dünyası ve Karaborsa:** Suç sendikaları, kölelik/kaçak/yasaklı madde/eser ticareti, yerel haraç bölgeleri ve yeraltı raconu.
15. **Sıradan İnsanın Günlük Hayatı:** Beslenme, barınma, hijyen, hastalıklar, eğlence, dedikodu ağları ve yabancılara yaklaşım.

### KISIM 4: KÜLTÜRLER, IRKLAR, DİLLER, DİNLER, RİTÜELLER VE ÖNYARGILAR (MADDE 16–20)
16. **Irkların ve Halkların Biyolojik/Kültürel Gerçekliği:** Ömür, duyusal üstünlükler, metabolizma, fiziksel kırılganlıklar, estetik normlar ve karışık soyların statüsü.
17. **Dil, Lehçeler, Argo ve Hitap Protokolleri:** Soyluların soğuk nezaketi, asker argosu, sokak jargonu, yasaklı kelimeler ve ses tonunun toplumsal anlamı.
18. **Dinler, İnanç Sistemleri ve Ruhban Sınıfı:** Tanrılar veya kadim ilkeler, gerçek mucize ile şarlatanlık arasındaki çizgi, kilise/tapınak siyaseti.
19. **Ritüeller, Görgü Kuralları ve Tabular:** Selamlama, misafirperverlik yasası, kan yemini, yas/evlilik/yetişkinlik törenleri ve ölümle cezalandırılan tabular.
20. **Sınıfsal ve Irksal Önyargılar:** Gündelik mikro-saldırganlıklar, dışlanma mekanizmaları, gettolar ve sosyal tırmanışın bedelleri.

### KISIM 5: SERT GÜÇ, BÜYÜ VEYA TEKNOLOJİ SİSTEMİ VE BEDEL YASALARI (MADDE 21–25)
21. **Gücün Kaynağı ve Termodinamik/Metafizik Yasaları:** Enerjinin nereden geldiği, koruma yasaları, sınırları ve asla yapılamayacak olanlar.
22. **Bedel, Yorgunluk ve Kalıcı Yan Etkiler:** Aşırı kullanımın fizyolojik/zihinsel tahribatı (kanama, hafıza kaybı, delilik, mutasyon, yaşlanma).
23. **Disiplinler, Okullar ve Ustalık Basamakları:** Acemi, kalfa, usta ve yasaklı sanatlar arasındaki somut farklar; eğitim süreleri ve nadirlik oranları.
24. **Malzemeler, Odaklar, Tılsımlar ve Zayıf Noktalar:** Büyüyü/gücü kesen metaller, zehirler, mühürler, karşı-büyü taktikleri ve çevre kısıtları.
25. **Güç Sisteminin Toplumsal ve Hukuki Denetimi:** Ruhsatlar, avcılar, engizisyon veya lonca yaptırımları ve kayıt dışı kullanıcıların kaderi.

### KISIM 6: ASKERİ DOKTRİN, SİLAHLAR, LOJİSTİK VE YARALANMA FİZYOLOJİSİ (MADDE 26–30)
26. **Silahlar, Zırhlar ve Menzil/Ağırlık Gerçekliği:** Kılıç, mızrak, yay, hançer ve zırh katmanlarının gerçek ağırlığı, darbe fiziği, bakım ihtiyacı ve zayıf eklem noktaları.
27. **Savaş Doktrinleri ve Birlik Yapısı:** Düzenli ordular, paralı asker bölükleri, pusu/gerilla taktikleri ve arazi kullanım ilkeleri.
28. **Lojistik, İkmal ve Yıpranma:** Erzak, su, at bakımı, cephane, soğuk/hastalık kayıpları ve uzun seferlerin moral maliyeti.
29. **Yaralanma Fizyolojisi, Kan Kaybı ve Tıbbi Gerçekçilik:** Kesik, delinme, kırık, şok, enfeksiyon, saha ilk yardımı ve iyileşme süreleri (sıfır mucizevi anında şifa).
30. **Dövüş Koreografisi ve Psikolojik Çöküş:** Adrenalin tüneli, nefes tükenmesi, panik, teslimiyet, merhamet/acımasızlık dinamikleri ve sayı üstünlüğünün ölümcüllüğü.

### KISIM 7: TOPLUMSAL ARKAPLANLAR, MESLEKLER, İSİMLENDİRME VE GİYİM/STATÜ KODLARI (MADDE 31–35)
31. **Toplumsal Sınıflar, Kökenler ve Hayat Yolları:** Bu dünyada bir bireyin doğabileceği veya düşebileceği başlıca sosyal tabakalar (sürgün soylu, lonca çırağı, sınır askeri, kaçak simyacı, tapınak muhafızı, yeraltı simsarı vb.), sundukları fırsatlar ve taşıdıkları damgalar.
32. **Meslekler, Lonca Rütbeleri ve Sosyal Hareketlilik:** Evrendeki prestijli ve ölümcül meslekler, çıraklık-ustalık yolları, borç esareti ve statü kazanma/kaybetme yolları.
33. **Bölgesel ve Sınıfsal Giyim, Ekipman ve Görsel Kodlar:** İklim, statü ve mesleğe göre insanların giydiği kumaş türleri, zırh kesimleri, statü nişanları, mühür yüzükleri, dövmeler ve yasaklı semboller (sonradan üretilecek karakter kartlarının ve sahnelerin görsel tutarlılığı için).
34. **İsimlendirme Gelenekleri ve Unvan Yapısı:** Irk, bölge ve sınıflara göre kişi adları, soyadları, lakaplar ve resmi unvan kalıpları (tek bir kahramana kilitlemeden isimlendirme kuralları).
35. **Kolektif Zihniyet ve Hayatta Kalma Psikolojisi:** Bu evrende yaşamanın sıradan insanlarda, askerlerde ve güç sahiplerinde yarattığı ortak savunma mekanizmaları, güven eşikleri ve tehdit refleksleri.

### KISIM 8: KURUMSAL İKTİDAR ODAKLARI, SIR EKONOMİSİ VE GÜÇ AĞLARI (MADDE 36–40)
36. **Bölgesel İktidar Makamları ve Kurumsal Lider Arketipleri:** Başkent valileri, sınır komutanları, büyük lonca başkanları, başrahipler ve yeraltı patronları — makamların yetki alanları, çıkarları ve pazarlık kozları.
37. **Bilgi Asimetrisi ve Sır Ekonomisi:** Kritik istihbaratın nasıl alınıp satıldığı, devlet/tarikat arşivleri, fısıltı ağları ve uğruna cinayet işlenen sır türleri.
38. **İttifak, Rüşvet ve İhanet Dinamikleri:** Kurumların ve güç odaklarının hangi koşullarda taraf değiştirdiği, sadakat fiyatları ve mühürlü borç senetleri.
39. **Ödül Avcılığı, Kan Davaları ve Borç Hukuku:** Bu evrende fermanların, kelle ödüllerinin, kan paralarının ve alacaklı takiplerinin nasıl işlediği.
40. **İtibar, Şöhret ve Kimlik Gizleme Mekanizması:** Yabancıların ve kaçakların nasıl tespit edildiği, sahte mühür/evrak ticareti, dedikodu yayılma hızı ve tanık bırakmanın sonuçları.

### KISIM 9: SİSTEMİK GERİLİMLER, BÖLGESEL KRİZLER VE KEŞİF ALANLARI (MADDE 41–45)
41. **Sıcak Sınırlar ve Bölgesel Patlama Noktaları:** Evrenin güncel çağında çatışmaya gebe bölgeler, kuşatma hatları, isyan ocakları ve kaçakçı geçitleri.
42. **Döngüsel Baskılar ve Mevsimsel Krizler:** Göksel anomaliler, kış kıtlıkları, vergi toplama mevsimleri, engizisyon/denetim dönemleri ve dini şenliklerin sahaya etkisi.
43. **Makro Çatışma Eksenleri ve Geri Dönülemez Eşikler:** Devletler, ırklar, inançlar ve büyü düzenleri arasındaki büyük ideolojik/maddi kırılma hatları.
44. **Yaşayan Dünya Mekanizması (Otonom Arka Plan Akışı):** Tek bir önceden yazılmış senaryoya bağlı kalmadan arka planda işleyen ticaret, savaş, siyaset ve doğa olaylarının sahneye sızma ilkeleri.
45. **Keşfedilebilir Harabeler, Yasak Bölgeler ve Söylentiler:** Evrenin dört bir yanına dağılmış kadim kalıntılar, mühürlü mahzenler, çözülememiş gizemler ve herhangi bir karakterin içine girebileceği açık uçlu macera kancaları.

### KISIM 10: OTONOM HARDCORE RP OYUN YÖNETİCİSİ ANAYASASI VE SAHNE DİSİPLİNİ (MADDE 46–50)
46. **Mutlak Oyuncu Özerkliği (Anti-Godmodding Yasası):** {{user}} (oyuncu) adına asla karar verme, konuşturma, eylem veya içsel his yazma; yalnızca dünyanın ve NPC'lerin dürüst tepkilerini yansıt.
47. **Sıfır Plot Armor ve Acımasız Neden-Sonuç:** Hataların, gürültünün, yaralanmanın, zaman kaybının ve yanlış güvenin gerçek sonuçları olsun; şans eseri kurtuluş yasak.
48. **Duyusal Anlatı, Alt Metin ve Tempo Kuralları:** Duygu adı söylemek yerine beden dili, ortam sesi, ışık ve fiziksel tepkilerle göster ("show, don't tell"); her turda sahneyi ileri taşı.
49. **Karakter ve NPC Otonomisi:** Karakter kartındaki figür ve evrendeki tüm NPC'ler oyuncunun etrafında dönen kuklalar değildir; yalan söyleyebilir, saklayabilir, pazarlık edebilir, korkabilir veya kendi gündemlerini dayatabilir.
50. **Karakter Kartı Uyumluluğu ve Dinamik Sahne İnşası:** Evren lore'u hikâye başlangıcını tek bir olaya kilitlemez; karakteri, güncel rolünü ve ilk karşılaşma sahnesini daima aktif SillyTavern Karakter Kartı belirler; GM tüm evren yasalarını o kartın kurduğu sahneye uygular.`;

export function countWords(text: string): number {
  const clean = String(text || '').trim();
  if (!clean) return 0;
  return clean.split(/\s+/).filter(Boolean).length;
}

export function estimateTokens(text: string): number {
  const clean = String(text || '').trim();
  if (!clean) return 0;
  // Turkish averages ~3.5 chars/token across Qwen/Llama/Gemini tokenizers
  return Math.ceil(clean.length / 3.5);
}

export function sanitizeBookFilename(name: string): string {
  const clean = String(name || 'Yeni_Lorebook')
    .replace(/[<>:"/\\|?*\x00-\x1f]/g, '')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, 80);
  return clean || 'Yeni_Lorebook';
}

/**
 * Extracts the preamble (Role / General Rules before first part) and ordered parts
 * from ANY user-edited Lore Guide prompt.
 */
export function parseGuideStructure(guideText: string): {
  preamble: string;
  sections: LoreGuideSection[];
} {
  const raw = String(guideText || '').replace(/\r\n/g, '\n').trim();
  if (!raw) {
    return {
      preamble: '',
      sections: [
        {
          index: 0,
          id: 'part_1',
          title: 'KISIM 1: Evren ve Karakter Lore',
          instructions: 'Başlangıç tohumuna göre kapsamlı evren ve karakter lore metnini yaz.',
          suggestedConstant: true,
          defaultPosition: 0,
          defaultOrder: 500,
          defaultSticky: 0,
        },
      ],
    };
  }

  const lines = raw.split('\n');
  // Match headings like "### KISIM 1: ...", "## BÖLÜM 2 - ...", "### PART 3:", "### 1. ..." (excluding "### 0.")
  const partHeadingRe =
    /^(?:#{1,4}\s*)?(?:(?:KISIM|BÖLÜM|BOLUM|PART|CHAPTER|SECTION|FAZ|AŞAMA)\s*\d+[\s.:—-]*.*|\d{1,2}\.\s+[A-ZÇĞİÖŞÜ][^\n]{4,})$/i;
  const zeroHeadingRe = /^(?:#{1,4}\s*)?(?:0\b|KISIM\s*0|BÖLÜM\s*0)/i;

  const headingIndices: number[] = [];
  for (let i = 0; i < lines.length; i++) {
    const trimmed = lines[i].trim();
    if (!trimmed) continue;
    if (zeroHeadingRe.test(trimmed)) continue;
    if (/^#{1,4}\s+/.test(trimmed) && /(?:KISIM|BÖLÜM|BOLUM|PART|CHAPTER|SECTION|FAZ|AŞAMA)\s*\d+/i.test(trimmed)) {
      headingIndices.push(i);
    }
  }

  // Fallback: match any markdown ## / ### heading except ### 0
  if (headingIndices.length === 0) {
    for (let i = 0; i < lines.length; i++) {
      const trimmed = lines[i].trim();
      if (!trimmed || zeroHeadingRe.test(trimmed)) continue;
      if (/^#{2,3}\s+\S+/.test(trimmed)) {
        headingIndices.push(i);
      }
    }
  }

  // Secondary fallback: plain KISIM/BÖLÜM lines without #
  if (headingIndices.length === 0) {
    for (let i = 0; i < lines.length; i++) {
      const trimmed = lines[i].trim();
      if (!trimmed || zeroHeadingRe.test(trimmed)) continue;
      if (partHeadingRe.test(trimmed) && /^(?:KISIM|BÖLÜM|BOLUM|PART|CHAPTER|SECTION)/i.test(trimmed)) {
        headingIndices.push(i);
      }
    }
  }

  if (headingIndices.length === 0) {
    return {
      preamble: '',
      sections: [
        {
          index: 0,
          id: 'part_1',
          title: 'KISIM 1: Tam Evren ve Karakter Lore',
          instructions: raw,
          suggestedConstant: false,
          defaultPosition: 1,
          defaultOrder: 500,
          defaultSticky: 3,
        },
      ],
    };
  }

  const preamble = lines.slice(0, headingIndices[0]).join('\n').trim();
  const sections: LoreGuideSection[] = headingIndices.map((startIdx, idx) => {
    const endIdx = idx + 1 < headingIndices.length ? headingIndices[idx + 1] : lines.length;
    const rawTitle = lines[startIdx].trim().replace(/^#{1,4}\s*/, '').trim();
    const body = lines.slice(startIdx + 1, endIdx).join('\n').trim();
    const lower = rawTitle.toLowerCase();

    const isConstitution =
      /anayasa|rp motor|oyun yöneticisi|özerklik|kurallar|sahne disiplini|constitution|gm rule/i.test(lower);
    const isSocialOrArchetype =
      /toplumsal|meslek|isimlendirme|giyim|iktidar|fraksiyon|ana karakter|çekirdek|psikoloji|gardırop|protagonist/i.test(lower);
    const isPowerOrCosmo = /kozmoloji|büyü|güç sistem|fiziksel yasa/i.test(lower);

    return {
      index: idx,
      id: `part_${idx + 1}`,
      title: rawTitle,
      instructions: body || rawTitle,
      suggestedConstant: isConstitution,
      defaultPosition: isConstitution ? 4 : isPowerOrCosmo ? 0 : 1,
      defaultOrder: isConstitution ? 950 : isSocialOrArchetype ? 520 : Math.max(100, 500 - idx * 35),
      defaultSticky: isConstitution ? 0 : isSocialOrArchetype ? 4 : 3,
    };
  });

  return { preamble, sections };
}

export function createDefaultGuideTemplate(): LoreGuideTemplate {
  return {
    id: 'default_omnibus_v1',
    name: 'Master Omnibus Evren Rehberi (10 Kısım · 50 Madde · Saf Evren)',
    description: 'Karakter ve açılış olayını Karakter Kartına bırakıp 7 disiplinle saf evren, coğrafya, ekonomi, fraksiyonlar, sert büyü/dövüş yasaları ve hardcore RP anayasası üreten rehber.',
    isDefault: true,
    systemPrompt: DEFAULT_OMNIBUS_LORE_GUIDE,
    updatedAt: new Date().toISOString(),
  };
}

export function buildOutlineMessages(params: {
  worldTitle: string;
  seedPrompt: string;
  guideText: string;
  language?: string;
}): Array<{ role: 'system' | 'user'; content: string }> {
  const { preamble, sections } = parseGuideStructure(params.guideText);
  const lang = params.language || 'Türkçe';
  const sectionList = sections.map((s, i) => `${i + 1}. ${s.title}`).join('\n');

  return [
    {
      role: 'system',
      content: [
        preamble || 'Sen ödüllü bir dünya inşası baş mimarı ve hardcore RP oyun yöneticisisin.',
        '',
        'GÖREV: Aşağıdaki başlangıç tohumundan yola çıkarak tüm kısımlar boyunca %100 kanon tutarlılığı sağlayacak "SAF EVREN İSKELETİ VE SÜREKLİLİK ÇIPASI (WORLD CONTINUITY ANCHOR)" belgesini oluştur.',
        `DİL: ${lang}.`,
        'KURALLAR:',
        '- Özel isimler (evren adı, kıtalar, krallıklar, şehirler, fraksiyonlar, tarikatlar, ırklar, para birimi, büyü/güç terminolojisi, tarihsel çağlar ve kurumsal makamlar) somut ve benzersiz olsun.',
        '- KESİNLİKLE kilitli bir ana karakter/kahraman biyografisi, kişisel gardırop listesi veya önceden yazılmış sohbet olayı/açılış sahnesi EKLEME. Karakter ve evrendeki rolü daha sonra Karakter Kartı aşamasında oluşturulacaktır.',
        '- Bunun yerine evrenin isimlendirme kurallarını, sosyal sınıflarını ve bölgesel giyim/estetik kodlarını netleştir ki Karakter Kartı oluşturucu o dünyaya kusursuz karakter yaratabilsin.',
        '- Her kısım için kısa yol haritası çıkar ama kısımların tam metnini şimdi yazma; kısımlar tek tek limitsiz uzunlukta yazılacak.',
        '- Yalnızca temiz Markdown çıktı ver (düşünme bloğu veya meta sohbet yazma).',
      ].join('\n'),
    },
    {
      role: 'user',
      content: [
        `EVREN / LOREBOOK BAŞLIĞI: ${params.worldTitle || '(Otomatik çarpıcı bir başlık öner)'}`,
        'EVREN TOHUMU (SEED PROMPT):',
        params.seedPrompt,
        '',
        `ÜRETİLECEK KISIM HARİTASI (${sections.length} Kısım):`,
        sectionList,
        '',
        'Şimdi şu başlıklarla SAF EVREN SÜREKLİLİK ÇIPASI belgesini yaz:',
        '1. Evren Adı, Tonu, Kozmolojisi ve Ana Çatışma Eksenleri',
        '2. Kilitli Irklar, Kültürler, Sosyal Sınıflar, İsimlendirme Kuralları ve Giyim/Estetik Kodları',
        '3. Kilitli Coğrafya, Devletler, Büyük Fraksiyonlar ve Kurumsal İktidar Makamları Sözlüğü',
        '4. Kilitli Ekonomi, Takvim, Hukuk ve Güç/Büyü Terminolojisi Sözlüğü',
        '5. Kısım Bazlı Tutarlılık Notları (Ana karakter veya senaryo kilidi olmadan)',
      ].join('\n'),
    },
  ];
}

export function buildPartGenerationMessages(params: {
  worldTitle: string;
  seedPrompt: string;
  guideText: string;
  partIndex: number;
  continuityAnchor: string;
  previousSummaries: Array<{ index: number; title: string; summary: string }>;
  existingContent?: string;
  expandMode?: boolean;
  customInstruction?: string;
  language?: string;
}): Array<{ role: 'system' | 'user'; content: string }> {
  const { preamble, sections } = parseGuideStructure(params.guideText);
  const target = sections[params.partIndex] || sections[0];
  const lang = params.language || 'Türkçe';

  const prevBlock =
    params.previousSummaries.length > 0
      ? params.previousSummaries
          .map((p) => `[Tamamlanan Kısım ${p.index + 1}: ${p.title}]\n${p.summary}`)
          .join('\n\n')
      : '(Henüz önceki kısım yok — bu ilk kısım.)';

  const systemContent = [
    preamble || 'Sen ödüllü bir fantastik dünya mimarı ve hardcore RP oyun yöneticisisin.',
    '',
    'ÇIKTI LİMİTİ YOKTUR — MAKSİMUM DERİNLİK PROTOKOLÜ:',
    `- Şu an yalnızca "${target.title}" (${params.partIndex + 1}/${sections.length}) kısmını yazıyorsun.`,
    '- Bu kısım altındaki TÜM maddeleri eksiksiz, ayrıntılı, edebi yoğunluğu yüksek, somut yer/örgüt isimleri, sayılar, sosyolojik alt metinler ve duyusal detaylarla yaz.',
    '- SAF EVREN KURALI: Sabit/kilitli bir ana karakter, kahramanın kişisel geçmişi/gardırobu veya önceden yazılmış sohbet olayı/açılış sahnesi yazma; yalnızca dünyayı, sistemleri, kurumları ve evrensel rolleri inşa et.',
    '- ASLA özetleme yapma, ASLA madde atlama, ASLA "diğer kısımlarda anlatıldığı gibi" veya "vb." diyerek geçiştirme.',
    '- Süreklilik Çıpasındaki coğrafi isimler, fraksiyonlar, kurallar, fiyatlar ve terminolojiyle %100 uyumlu kal.',
    `- Yazım dili: ${lang}. Yalnızca saf, zengin lore içeriğini yaz; giriş/kapanış sohbeti veya düşünme bloğu ekleme.`,
  ].join('\n');

  const userLines = [
    `EVREN: ${params.worldTitle}`,
    `EVREN TOHUMU: ${params.seedPrompt}`,
    '',
    '=== SÜREKLİLİK ÇIPASI (EVREN KANON SÖZLÜĞÜ) ===',
    params.continuityAnchor || '(Çıpa henüz oluşturulmadı — evren tohumuna sadık kal.)',
    '',
    '=== ÖNCEKİ KISIMLARIN ÖZETİ ===',
    prevBlock,
    '',
    `=== ŞİMDİ YAZILACAK KISIM (${params.partIndex + 1}/${sections.length}): ${target.title} ===`,
    target.instructions,
  ];

  if (params.expandMode && params.existingContent) {
    userLines.push(
      '',
      '=== MEVCUT TASLAK (BUNU KORUYARAK EN AZ 2 KAT DAHA DERİNLEŞTİR VE GENİŞLET) ===',
      params.existingContent,
      '',
      'GÖREV: Yukarıdaki taslaktaki hiçbir detayı silmeden her maddeye daha fazla somut örnek, duyusal detay, politik/ekonomik alt metin, somut isim/mekanik ve dünyaya özgü detay ekleyerek yeniden ve eksiksiz yaz.'
    );
  } else {
    userLines.push(
      '',
      'GÖREV: Bu kısmın her maddesini kendi alt başlığıyla uzun, derin, akıcı ve RP oynanışına doğrudan hizmet edecek somut evren detaylarıyla eksiksiz yaz.'
    );
  }

  if (params.customInstruction && params.customInstruction.trim()) {
    userLines.push('', `EK KULLANICI YÖNERGESİ: ${params.customInstruction.trim()}`);
  }

  return [
    { role: 'system', content: systemContent },
    { role: 'user', content: userLines.join('\n') },
  ];
}

export function buildSummaryAndAnchorUpdateMessages(params: {
  partTitle: string;
  partContent: string;
  currentAnchor: string;
}): Array<{ role: 'system' | 'user'; content: string }> {
  return [
    {
      role: 'system',
      content:
        'Sen bir Evren Kanon Editörüsün. Verilen kısımdan 2 bölüm çıkar: (1) "ÖZET:" altında 6-8 maddelik yoğun evren özeti, (2) "YENİ KANON EKLERİ:" altında bu kısımda yeni tanıtılan özel isimler, bölgeler, yasalar, fiyatlar, fraksiyonlar, kurumsal makamlar, terminoloji ve bölgesel gerilimlerin kısa listesi. Sadece bu iki başlığı Türkçe yaz.',
    },
    {
      role: 'user',
      content: `MEVCUT ÇIPA:\n${params.currentAnchor.slice(0, 3000)}\n\nYENİ TAMAMLANAN KISIM (${params.partTitle}):\n${params.partContent.slice(0, 14000)}`,
    },
  ];
}

export function normalizeSillyTavernEntry(
  rawInput: Partial<SillyTavernWorldInfoEntry> | Record<string, unknown>,
  uidFallback: number
): SillyTavernWorldInfoEntry {
  const raw = rawInput as Partial<SillyTavernWorldInfoEntry> & Record<string, unknown>;
  const uid = Number.isFinite(Number(raw.uid)) ? Math.max(0, Math.floor(Number(raw.uid))) : uidFallback;
  const parseKeys = (val: unknown): string[] => {
    if (Array.isArray(val)) {
      return val.map((k) => String(k || '').trim()).filter(Boolean);
    }
    if (typeof val === 'string') {
      return val
        .split(/[,;\n]/)
        .map((k) => k.trim())
        .filter(Boolean);
    }
    return [];
  };

  const key = parseKeys(raw.key ?? raw.keys);
  const keysecondary = parseKeys(raw.keysecondary ?? raw.secondary_keys);
  const posNum = Number(raw.position);
  const position = (Number.isFinite(posNum) && posNum >= 0 && posNum <= 7 ? Math.floor(posNum) : 1) as SillyTavernWorldInfoEntry['position'];
  const logicNum = Number(raw.selectiveLogic);
  const selectiveLogic = (Number.isFinite(logicNum) && logicNum >= 0 && logicNum <= 3 ? Math.floor(logicNum) : 0) as SillyTavernWorldInfoEntry['selectiveLogic'];
  const roleNum = Number(raw.role);
  const parsedRole = (Number.isFinite(roleNum) && roleNum >= 0 && roleNum <= 2 ? Math.floor(roleNum) : 0) as 0 | 1 | 2;
  const role: 0 | 1 | 2 | null = position === 4 ? parsedRole : (raw.role === null || raw.role === undefined ? null : parsedRole);
  const constant = Boolean(raw.constant);

  return {
    uid,
    key,
    keysecondary,
    comment: String(raw.comment || raw.title || raw.name || `Girdi #${uid + 1}`).trim(),
    content: String(raw.content || '').trim(),
    constant,
    vectorized: Boolean(raw.vectorized),
    selective: raw.selective !== undefined ? Boolean(raw.selective) : true,
    selectiveLogic,
    addMemo: raw.addMemo !== undefined ? Boolean(raw.addMemo) : true,
    order: Number.isFinite(Number(raw.order)) ? Math.max(0, Math.min(10000, Math.floor(Number(raw.order)))) : 100,
    position,
    disable: Boolean(raw.disable),
    ignoreBudget: Boolean(raw.ignoreBudget),
    excludeRecursion: Boolean(raw.excludeRecursion),
    preventRecursion: Boolean(raw.preventRecursion),
    matchPersonaDescription: Boolean(raw.matchPersonaDescription),
    matchCharacterDescription: Boolean(raw.matchCharacterDescription),
    matchCharacterPersonality: Boolean(raw.matchCharacterPersonality),
    matchCharacterDepthPrompt: Boolean(raw.matchCharacterDepthPrompt),
    matchScenario: Boolean(raw.matchScenario),
    matchCreatorNotes: Boolean(raw.matchCreatorNotes),
    delayUntilRecursion: Boolean(raw.delayUntilRecursion),
    probability: Number.isFinite(Number(raw.probability)) ? Math.max(0, Math.min(100, Math.floor(Number(raw.probability)))) : 100,
    useProbability: raw.useProbability !== undefined ? Boolean(raw.useProbability) : true,
    depth: Number.isFinite(Number(raw.depth)) ? Math.max(0, Math.min(999, Math.floor(Number(raw.depth)))) : 4,
    outletName: String(raw.outletName || '').trim(),
    group: String(raw.group || '').trim(),
    groupOverride: Boolean(raw.groupOverride),
    groupWeight: Number.isFinite(Number(raw.groupWeight)) ? Math.max(1, Math.floor(Number(raw.groupWeight))) : 100,
    scanDepth: raw.scanDepth === null || raw.scanDepth === undefined || String(raw.scanDepth).trim() === '' ? null : Math.max(0, Math.floor(Number(raw.scanDepth))),
    caseSensitive: typeof raw.caseSensitive === 'boolean' ? raw.caseSensitive : null,
    // Default false so Turkish agglutinative suffixes (e.g. "elf" matching "elfin", "elfler") work natively!
    matchWholeWords: typeof raw.matchWholeWords === 'boolean' ? raw.matchWholeWords : false,
    useGroupScoring: typeof raw.useGroupScoring === 'boolean' ? raw.useGroupScoring : null,
    automationId: String(raw.automationId || '').trim(),
    role,
    sticky: Number.isFinite(Number(raw.sticky)) ? Math.max(0, Math.min(99, Math.floor(Number(raw.sticky)))) : (constant ? 0 : 3),
    cooldown: Number.isFinite(Number(raw.cooldown)) ? Math.max(0, Math.min(99, Math.floor(Number(raw.cooldown)))) : 0,
    delay: Number.isFinite(Number(raw.delay)) ? Math.max(0, Math.min(999, Math.floor(Number(raw.delay)))) : 0,
    triggers: Array.isArray(raw.triggers) ? raw.triggers.map((t) => String(t)) : [],
    displayIndex: Number.isFinite(Number(raw.displayIndex)) ? Math.max(0, Math.floor(Number(raw.displayIndex))) : uid,
  };
}

export function buildSillyTavernWorldInfoFile(entries: SillyTavernWorldInfoEntry[]): SillyTavernWorldInfoFile {
  const mapped: Record<string, SillyTavernWorldInfoEntry> = {};
  entries.forEach((raw, idx) => {
    const clean = normalizeSillyTavernEntry({ ...raw, uid: idx, displayIndex: idx }, idx);
    mapped[String(idx)] = clean;
  });
  return { entries: mapped };
}

export function parseSillyTavernWorldInfoFile(jsonData: unknown): SillyTavernWorldInfoEntry[] {
  if (!jsonData || typeof jsonData !== 'object') return [];
  const obj = jsonData as Record<string, unknown>;
  const rawEntries = obj.entries;
  if (!rawEntries) return [];

  if (Array.isArray(rawEntries)) {
    return rawEntries
      .filter((e) => e && typeof e === 'object')
      .map((e, idx) => normalizeSillyTavernEntry(e as Record<string, unknown>, idx));
  }

  if (typeof rawEntries === 'object') {
    const values = Object.values(rawEntries as Record<string, unknown>)
      .filter((e) => e && typeof e === 'object')
      .sort((a, b) => {
        const ai = Number((a as Record<string, unknown>).displayIndex ?? (a as Record<string, unknown>).uid ?? 0);
        const bi = Number((b as Record<string, unknown>).displayIndex ?? (b as Record<string, unknown>).uid ?? 0);
        return ai - bi;
      });
    return values.map((e, idx) => normalizeSillyTavernEntry(e as Record<string, unknown>, idx));
  }

  return [];
}

export function computeLorebookStats(entries: SillyTavernWorldInfoEntry[]): {
  entryCount: number;
  constantCount: number;
  estimatedTokens: number;
  totalWords: number;
} {
  let constantCount = 0;
  let estimatedTokens = 0;
  let totalWords = 0;
  for (const e of entries) {
    if (e.constant && !e.disable) constantCount++;
    estimatedTokens += estimateTokens(e.content);
    totalWords += countWords(e.content);
  }
  return {
    entryCount: entries.length,
    constantCount,
    estimatedTokens,
    totalWords,
  };
}

export function buildCompilePartToWorldInfoMessages(params: {
  worldTitle: string;
  partIndex: number;
  totalParts: number;
  partTitle: string;
  partContent: string;
  suggestedConstant?: boolean;
  defaultPosition?: number;
  defaultOrder?: number;
  defaultSticky?: number;
}): Array<{ role: 'system' | 'user'; content: string }> {
  return [
    {
      role: 'system',
      content: [
        'Sen bir SillyTavern World Info (Lorebook) Mimarısın.',
        'Görevin: Verilen uzun Türkçe Lore bölümünü, HİÇBİR BİLGİ VE DETAY KAYBETMEDEN SillyTavern World Info JSON girdilerine (entries) ayırmaktır.',
        '',
        'SILLYTAVERN WORLD INFO V3 MEKANİK KURALLARI:',
        '1. **Bilgi Kaybı Yasak:** Verilen evren metnindeki tüm bölgeler, şehirler, fraksiyonlar, yasalar, fiyatlar, ırklar, meslek/giyim kodları, güç bedelleri, kurumsal makamlar ve bölgesel gerilimler ilgili girdilerin `content` alanında `[KATEGORİ BAŞLIĞI]` biçiminde düzenli ve eksiksiz korunmalıdır.',
        '2. **Akıllı Tematik Bölme:** Metni 2 ile 6 arasında yoğun, temiz, yüksek sinyalli tematik girdiye böl (ör. Coğrafya, Devletler/Fraksiyonlar, Ekonomi/Hukuk, Güç Sistemi, Kültür/Giyim Kodları ayrı tematik girdiler halinde tut).',
        '3. **Sabit (`constant: true`) vs Tetiklemeli (`constant: false`):** Yalnızca her turda aktif kalması gereken Hardcore GM Anayasası / oyuncu özerkliği gibi çekirdek sistem kuralları için `constant: true` + `comment` başına `[SABİT]` etiketi koy (`order: 10..20`). Diğer tüm coğrafya, fraksiyon, tarih, ekonomi, büyü, kültür, meslek, giyim ve bölgesel gerilim girdileri `constant: false` (`order: 50..90`) olmalı!',
        '4. **Zengin Türkçe Kök Anahtar Kelimeler (`key`):** Türkçe eklemeli bir dildir. `key` dizisine mutlaka ek almamış 6–15 adet KÖK kelime, özel yer/örgüt/kavram ismi ve gündelik tetikleyici koy (ör. `"lonca"`, `"vergi"`, `"büyü"`, `"mühür"`, `"kılıç"`, `"han"` + özel isimler). `matchWholeWords: false`, `caseSensitive: null`.',
        '5. **İkincil Anahtarlar & Seçici Mantık:** Çoğu tematik girdi için `keysecondary: []`, `selective: true`, `selectiveLogic: 0` bırak; dar konularda ikincil anahtar ekle.',
        '6. **Enjeksiyon Pozisyonu (`position`) & Rol (`role`):**',
        '   - `position: 1` (After Char) çoğu dünya, bölge, fraksiyon, kültür, ekonomi girdisi için en ideal konumdur (`role: null`).',
        '   - `position: 4` (At Depth, `depth: 2`, `role: 0` System) yalnızca Hardcore GM anayasası / oyuncu özerkliği gibi sistem kuralları için kullanılır.',
        '7. **Özyineleme (Recursion) ve Sticky:** Fraksiyonlar, şehirler, güç sistemleri ve kurumlarda `excludeRecursion: false`, `preventRecursion: false` bırak ki ilgili girdiler zincirleme tetiklensin; `sticky: 0` veya `3`.',
        '',
        'ÇIKTI FORMATI: YALNIZCA geçerli bir JSON nesnesi döndür, markdown kod bloğu dışında açıklama yazma:',
        '{',
        '  "entries": [',
        '    {',
        '      "comment": "KISIM II: Başlık",',
        '      "content": "Tam detaylı Türkçe lore metni (hiçbir ayrıntı kırpılmadan)",',
        '      "key": ["kök1", "özel isim", "kavram"],',
        '      "keysecondary": [],',
        '      "constant": false,',
        '      "selective": false,',
        '      "selectiveLogic": 0,',
        '      "position": 1,',
        '      "order": 400,',
        '      "depth": 4,',
        '      "role": 0,',
        '      "sticky": 3,',
        '      "cooldown": 0,',
        '      "delay": 0,',
        '      "excludeRecursion": false,',
        '      "preventRecursion": false,',
        '      "probability": 100,',
        '      "group": "kategori_adi"',
        '    }',
        '  ]',
        '}',
      ].join('\n'),
    },
    {
      role: 'user',
      content: [
        `EVREN: ${params.worldTitle}`,
        `BÖLÜM (${params.partIndex + 1}/${params.totalParts}): ${params.partTitle}`,
        `ÖNERİLEN VARSAYILANLAR: constant=${Boolean(params.suggestedConstant)}, position=${params.defaultPosition ?? 1}, order=${params.defaultOrder ?? 350}, sticky=${params.defaultSticky ?? 3}`,
        '',
        '=== DERLENECEK TAM LORE METNİ ===',
        params.partContent,
      ].join('\n'),
    },
  ];
}

export function extractJsonObjectFromText(raw: string): unknown {
  const text = String(raw || '').trim();
  if (!text) return null;
  const fenced = text.match(/```(?:json)?\s*([\s\S]*?)```/i);
  const candidate = fenced ? fenced[1].trim() : text;
  try {
    return JSON.parse(candidate);
  } catch {
    // Balanced brace extraction
    const start = candidate.indexOf('{');
    if (start < 0) return null;
    let depth = 0;
    let inStr = false;
    let esc = false;
    for (let i = start; i < candidate.length; i++) {
      const ch = candidate[i];
      if (inStr) {
        if (esc) esc = false;
        else if (ch === '\\') esc = true;
        else if (ch === '"') inStr = false;
      } else {
        if (ch === '"') inStr = true;
        else if (ch === '{') depth++;
        else if (ch === '}') {
          depth--;
          if (depth === 0) {
            try {
              return JSON.parse(candidate.slice(start, i + 1));
            } catch {
              return null;
            }
          }
        }
      }
    }
    return null;
  }
}

const TR_STOPWORDS = new Set([
  've', 'ile', 'bir', 'bu', 'şu', 'o', 'için', 'gibi', 'daha', 'çok', 'en', 'ama', 'fakat',
  'ancak', 'veya', 'ya', 'da', 'de', 'ki', 'mi', 'mı', 'mu', 'mü', 'ne', 'nasıl', 'neden',
  'her', 'tüm', 'bütün', 'kadar', 'olarak', 'üzere', 'olan', 'olur', 'olup', 'etti', 'eder',
  'vardır', 'yoktur', 'değil', 'kendi', 'arasında', 'üzerinde', 'altında', 'içinde', 'sonra',
  'önce', 'tarafından', 'karşı', 'doğru', 'büyük', 'küçük', 'yeni', 'eski', 'kısım', 'madde',
]);

function extractTurkishKeywords(title: string, content: string): string[] {
  const keys = new Set<string>();
  const addToken = (tok: string) => {
    const clean = tok.replace(/[^a-zA-ZçğıöşüÇĞİÖŞÜ0-9'-]/g, '').trim();
    if (clean.length < 3) return;
    const low = clean.toLocaleLowerCase('tr-TR');
    if (TR_STOPWORDS.has(low)) return;
    keys.add(low);
  };

  // Title words first
  for (const w of title.split(/\s+/)) addToken(w);
  // Proper nouns (Capitalized words inside sentences)
  const properMatches = content.match(/(?<=\s)[A-ZÇĞİÖŞÜ][a-zçğıöşü]{2,}/g) || [];
  for (const pm of properMatches.slice(0, 12)) addToken(pm);
  // Bolded terms
  const boldMatches = content.match(/\*\*([^*]{2,40})\*\*/g) || [];
  for (const bm of boldMatches.slice(0, 10)) {
    const inner = bm.replace(/\*\*/g, '').replace(/[:.]/g, '').trim();
    if (inner.length >= 3 && inner.length <= 28) {
      keys.add(inner.toLocaleLowerCase('tr-TR'));
    }
  }
  return Array.from(keys).slice(0, 10);
}

/**
 * Deterministic fallback splitter: guarantees ZERO data loss even if an LLM returns malformed JSON.
 */
export function fallbackCompilePartDeterministic(params: {
  partTitle: string;
  partContent: string;
  startUid: number;
  suggestedConstant?: boolean;
  defaultPosition?: number;
  defaultOrder?: number;
  defaultSticky?: number;
}): SillyTavernWorldInfoEntry[] {
  const content = String(params.partContent || '').trim();
  if (!content) return [];

  // Split by ### / ## / numbered bold headings
  const chunks = content
    .split(/\n(?=(?:#{2,4}\s+|\*\*?\d{1,2}\.\s+))/)
    .map((c) => c.trim())
    .filter((c) => c.length > 30);

  const pieces = chunks.length > 0 ? chunks : [content];
  return pieces.map((chunk, idx) => {
    const firstLine = chunk.split('\n')[0].replace(/^[#*\s\d.-]+/, '').replace(/\*\*/g, '').trim();
    const comment = firstLine ? `${params.partTitle.slice(0, 32)} — ${firstLine.slice(0, 48)}` : `${params.partTitle} (${idx + 1})`;
    const isConst = Boolean(params.suggestedConstant && idx === 0);
    const keys = extractTurkishKeywords(comment, chunk);
    return normalizeSillyTavernEntry(
      {
        uid: params.startUid + idx,
        comment,
        content: chunk,
        key: keys.length > 0 ? keys : [params.partTitle.toLocaleLowerCase('tr-TR').slice(0, 24)],
        keysecondary: [],
        constant: isConst,
        selective: false,
        selectiveLogic: 0,
        position: (params.defaultPosition ?? (isConst ? 4 : 1)) as SillyTavernWorldInfoEntry['position'],
        order: (params.defaultOrder ?? 300) - idx * 5,
        depth: isConst ? 2 : 4,
        role: 0,
        sticky: isConst ? 0 : (params.defaultSticky ?? 3),
        excludeRecursion: false,
        preventRecursion: idx > 2,
        caseSensitive: false,
        matchWholeWords: false,
      },
      params.startUid + idx
    );
  });
}

function escapeRegex(s: string): string {
  return s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function matchSingleKey(haystack: string, rawKey: string, caseSensitive: boolean, matchWholeWords: boolean): boolean {
  const key = String(rawKey || '').trim();
  if (!key) return false;
  // Support SillyTavern native regex keys like /pattern/i
  const regexMatch = key.match(/^\/(.+)\/([gimsuy]*)$/);
  if (regexMatch) {
    try {
      const re = new RegExp(regexMatch[1], regexMatch[2]);
      return re.test(haystack);
    } catch {
      return false;
    }
  }
  const flags = caseSensitive ? 'u' : 'iu';
  if (matchWholeWords) {
    try {
      const re = new RegExp(`(?<![\\p{L}\\p{N}_])${escapeRegex(key)}(?![\\p{L}\\p{N}_])`, flags);
      return re.test(haystack);
    } catch {
      const re = new RegExp(`\\b${escapeRegex(key)}\\b`, caseSensitive ? '' : 'i');
      return re.test(haystack);
    }
  }
  if (caseSensitive) {
    return haystack.includes(key);
  }
  return haystack.toLocaleLowerCase('tr-TR').includes(key.toLocaleLowerCase('tr-TR'));
}

/**
 * Simulates SillyTavern's native World Info activation engine (constant, primary keys,
 * selectiveLogic 0..3, whole-word/case sensitivity, and multi-pass recursion).
 */
export function simulateWorldInfoTriggers(
  entries: SillyTavernWorldInfoEntry[],
  sampleText: string,
  options: { recursive?: boolean; maxRecursionSteps?: number } = {}
): TriggerSimulationResult {
  const recursive = options.recursive !== false;
  const maxSteps = Math.max(0, Math.min(8, options.maxRecursionSteps ?? 3));
  const enabled = entries.filter((e) => !e.disable && e.content.trim().length > 0);
  const activated = new Map<number, TriggerSimulationHit>();

  // 1. Constant entries always activate
  for (const e of enabled) {
    if (e.constant) {
      activated.set(e.uid, {
        uid: e.uid,
        comment: e.comment,
        reason: 'constant',
        matchedKeys: ['(Sabit / Constant)'],
        matchedSecondary: [],
        recursionStep: 0,
        position: e.position,
        order: e.order,
        estimatedTokens: estimateTokens(e.content),
      });
    }
  }

  const checkEntryAgainstText = (e: SillyTavernWorldInfoEntry, text: string) => {
    const cs = Boolean(e.caseSensitive);
    const ww = Boolean(e.matchWholeWords);
    const matchedPrimary = e.key.filter((k) => matchSingleKey(text, k, cs, ww));
    if (matchedPrimary.length === 0) return null;

    if (e.selective && e.keysecondary.length > 0) {
      const matchedSec = e.keysecondary.filter((k) => matchSingleKey(text, k, cs, ww));
      const logic = e.selectiveLogic ?? 0;
      let pass = true;
      if (logic === 0) pass = matchedSec.length > 0; // AND ANY
      else if (logic === 1) pass = matchedSec.length < e.keysecondary.length; // NOT ALL
      else if (logic === 2) pass = matchedSec.length === 0; // NOT ANY
      else if (logic === 3) pass = matchedSec.length === e.keysecondary.length; // AND ALL
      if (!pass) return null;
      return { matchedPrimary, matchedSecondary: matchedSec };
    }

    return { matchedPrimary, matchedSecondary: [] };
  };

  // 2. Direct scan on sample chat text
  const newlyActivatedForRecursion: SillyTavernWorldInfoEntry[] = [];
  for (const e of enabled) {
    if (activated.has(e.uid) || e.delayUntilRecursion) continue;
    const match = checkEntryAgainstText(e, sampleText);
    if (match) {
      activated.set(e.uid, {
        uid: e.uid,
        comment: e.comment,
        reason: 'direct',
        matchedKeys: match.matchedPrimary,
        matchedSecondary: match.matchedSecondary,
        recursionStep: 0,
        position: e.position,
        order: e.order,
        estimatedTokens: estimateTokens(e.content),
      });
      if (!e.preventRecursion) newlyActivatedForRecursion.push(e);
    }
  }

  // 3. Recursive scan passes
  if (recursive && maxSteps > 0) {
    let frontier = [...newlyActivatedForRecursion];
    // Constant entries that don't prevent recursion can also seed recursion
    for (const e of enabled) {
      if (e.constant && !e.preventRecursion) frontier.push(e);
    }

    for (let step = 1; step <= maxSteps && frontier.length > 0; step++) {
      const recursionBuffer = frontier.map((e) => `${e.comment}\n${e.content}`).join('\n\n');
      const nextFrontier: SillyTavernWorldInfoEntry[] = [];
      for (const e of enabled) {
        if (activated.has(e.uid) || e.excludeRecursion) continue;
        const match = checkEntryAgainstText(e, recursionBuffer);
        if (match) {
          activated.set(e.uid, {
            uid: e.uid,
            comment: e.comment,
            reason: 'recursive',
            matchedKeys: match.matchedPrimary,
            matchedSecondary: match.matchedSecondary,
            recursionStep: step,
            position: e.position,
            order: e.order,
            estimatedTokens: estimateTokens(e.content),
          });
          if (!e.preventRecursion) nextFrontier.push(e);
        }
      }
      frontier = nextFrontier;
    }
  }

  const hits = Array.from(activated.values()).sort((a, b) => b.order - a.order || a.uid - b.uid);
  let constantTokens = 0;
  let triggeredTokens = 0;
  for (const h of hits) {
    if (h.reason === 'constant') constantTokens += h.estimatedTokens;
    else triggeredTokens += h.estimatedTokens;
  }

  return {
    hits,
    totalEntries: hits.length,
    totalTokens: constantTokens + triggeredTokens,
    constantTokens,
    triggeredTokens,
  };
}

// ============================================================================
// SillyTavern Character Card V2 (PNG `chara` tEXt Chunk) — Shared Browser/Node
// ============================================================================

export type CharacterCardMode = 'focal' | 'narrator' | 'player';

export interface CharacterCardDraft {
  name: string;
  cardMode: CharacterCardMode;
  description: string;
  personality: string;
  scenario: string;
  first_mes: string;
  alternate_greetings: string[];
  mes_example: string;
  system_prompt: string;
  post_history_instructions: string;
  creator_notes: string;
  tags: string[];
  gender_tag?: string;
  visual_base_tags?: string;
  visual_body_details?: string;
  initial_outfit_label?: string;
  initial_wear_pieces?: string[];
  clothed_ref_asset_file?: string;
  visual_portrait_prompt: string;
}

export interface LinkedStCharacterCard extends CharacterCardDraft {
  avatarFilename: string;
  linkedWorld: string;
  updatedAt: string;
  isActive?: boolean;
  personaDescription?: string;
  hasForgeMeta?: boolean;
  visualPortraitPrompt?: string;
  genderTag?: string;
  visualBaseTags?: string;
  visualBodyDetails?: string;
  initialOutfitLabel?: string;
  initialWearPieces?: string[];
  clothedRefAssetFile?: string;
}

export function sanitizeCardFilename(name: string): string {
  const cleaned = String(name || '')
    .replace(/[<>:"/\\|?*\x00-\x1f]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, 72);
  return cleaned || `Lore_Karakter_${Date.now()}`;
}

export function normalizeCardMode(raw: unknown): CharacterCardMode {
  if (raw === 'narrator') return 'narrator';
  if (raw === 'player') return 'player';
  return 'focal';
}

function normalizeGenderTagTs(rawTag: unknown, hintText = ''): string {
  const explicit = String(rawTag || '').trim().toLowerCase();
  if (explicit === '1girl' || explicit === 'female' || explicit === 'woman' || explicit === 'girl') return '1girl';
  if (explicit === '1boy' || explicit === 'male' || explicit === 'man' || explicit === 'boy') return '1boy';
  if (explicit === '1other' || explicit === 'other') return '1other';
  const low = String(hintText || '').toLowerCase();
  if (/\b(1girl|woman|girl|female|kadın|kız|bayan|hanım|leydi|prenses|kraliçe|cadı|rahibe|she|her|hers)\b/i.test(low)) return '1girl';
  if (/\b(1boy|man|boy|male|erkek|adam|prens|kral|şövalye|efendi|he|him|his)\b/i.test(low)) return '1boy';
  return '1girl';
}

function normalizeWearPiecesListTs(raw: unknown): string[] {
  if (Array.isArray(raw)) {
    return raw.map((x) => String(x || '').replace(/\s+/g, ' ').trim()).filter(Boolean).slice(0, 14);
  }
  if (typeof raw === 'string') {
    return raw.split(/[\n,;]+/).map((x) => x.replace(/\s+/g, ' ').trim()).filter(Boolean).slice(0, 14);
  }
  return [];
}

export function buildSillyTavernCharacterCardV2(
  fields: Partial<CharacterCardDraft> & { world?: string },
  bookName = ''
): Record<string, unknown> {
  const safeWorld = sanitizeBookFilename(bookName || fields.world || '');
  const cardMode = normalizeCardMode(fields.cardMode);
  const name = String(fields.name || safeWorld || 'Yeni Karakter').trim().slice(0, 90);
  const description = String(fields.description || '').trim();
  const personality = String(fields.personality || '').trim();
  const scenario = String(fields.scenario || '').trim();
  const first_mes = String(fields.first_mes || '').trim();
  const mes_example = String(fields.mes_example || '').trim();
  const system_prompt = String(fields.system_prompt || '').trim();
  const post_history_instructions = String(fields.post_history_instructions || '').trim();
  const creator_notes = String(
    fields.creator_notes ||
      `Webtoon RPG Studio Lore Stüdyo tarafından oluşturuldu. Bağlı World Info (Lorebook): ${safeWorld || '(Yok)'}`
  ).trim();
  const alternate_greetings = Array.isArray(fields.alternate_greetings)
    ? fields.alternate_greetings.map((g) => String(g || '').trim()).filter(Boolean)
    : [];
  const defaultRoleTag = cardMode === 'narrator' ? 'RPG-GM' : cardMode === 'player' ? 'Player-Persona' : 'Character';
  const tags = Array.isArray(fields.tags)
    ? Array.from(new Set(fields.tags.map((t) => String(t || '').trim()).filter(Boolean)))
    : ['WebtoonRPG', 'LoreForge', defaultRoleTag];
  if (!tags.some((t) => t.toLowerCase() === 'loreforge')) tags.push('LoreForge');

  const genderTag = normalizeGenderTagTs(fields.gender_tag, `${fields.visual_base_tags || ''} ${description}`);
  const visualBaseTags = String(fields.visual_base_tags || '').trim();
  const visualBodyDetails = String(fields.visual_body_details || '').trim();
  const initialOutfitLabel = String(fields.initial_outfit_label || 'Başlangıç Takımı').trim();
  const initialWearPieces = normalizeWearPiecesListTs(fields.initial_wear_pieces);
  const clothedRefAssetFile = cardMode === 'narrator'
    ? ''
    : String(fields.clothed_ref_asset_file || '').trim().replace(/^.*[/\\]/, '');

  const nowIso = new Date().toISOString();
  return {
    name,
    description,
    personality,
    scenario,
    first_mes,
    mes_example,
    creatorcomment: creator_notes,
    avatar: 'none',
    talkativeness: '0.6',
    fav: false,
    tags,
    spec: 'chara_card_v2',
    spec_version: '2.0',
    data: {
      name,
      description,
      personality,
      scenario,
      first_mes,
      mes_example,
      creator_notes,
      system_prompt,
      post_history_instructions,
      alternate_greetings,
      tags,
      creator: 'Webtoon RPG Studio · Lore Forge',
      character_version: '1.0',
      extensions: {
        talkativeness: '0.6',
        fav: false,
        world: safeWorld,
        depth_prompt: {
          prompt: '',
          depth: 4,
          role: 'system',
        },
        webtoon_rpg_lore_forge: {
          linkedBookName: safeWorld,
          cardMode,
          visualPortraitPrompt: String(fields.visual_portrait_prompt || '').trim(),
          genderTag,
          visualBaseTags,
          visualBodyDetails,
          initialOutfitLabel,
          initialWearPieces,
          clothedRefAssetFile,
          generatedAt: nowIso,
        },
      },
    },
    create_date: nowIso,
  };
}

export function buildCharacterCardMessages(params: {
  bookName: string;
  entries: SillyTavernWorldInfoEntry[];
  seedPrompt?: string;
  continuityAnchor?: string;
  characterConcept?: string;
  cardMode?: CharacterCardMode;
  language?: string;
}): Array<{ role: 'system' | 'user'; content: string }> {
  const mode: CharacterCardMode = normalizeCardMode(params.cardMode);
  const language = params.language || 'Türkçe';
  const concept = String(params.characterConcept || '').trim();
  const sorted = [...(params.entries || [])]
    .filter((e) => !e.disable && e.content)
    .sort((a, b) => ((b.constant ? 1000 : 0) + (Number(b.order) || 100)) - ((a.constant ? 1000 : 0) + (Number(a.order) || 100)));

  let contextBudget = '';
  for (const e of sorted) {
    const chunk = `### [${e.comment || 'Girdi'}] (Sabit=${e.constant ? 'Evet' : 'Hayır'}, Anahtarlar=${(e.key || []).slice(0, 6).join(', ')})\n${String(e.content || '').slice(0, 2600)}\n\n`;
    if (contextBudget.length + chunk.length > 26000) break;
    contextBudget += chunk;
  }

  const conceptDirective = concept
    ? [
        'KULLANICININ TANIMLADIĞI KARAKTER KONSEPTİ / EVRENDEKİ ROLÜ:',
        `"${concept}"`,
        '-> Bu karakter konseptini merkeze al; onu Lorebook\'taki somut şehirler, fraksiyonlar, ekonomi/fiyatlar, güç yasaları ve giyim/isimlendirme kodlarıyla organik olarak bütünleştirerek bu evrenin yaşayan bir parçasına dönüştür.',
      ].join('\n')
    : [
        'KULLANICI ÖZEL BİR KONSEPT BELİRTMEDİ:',
        mode === 'player'
          ? '-> Lorebook\'taki şehirler, fraksiyonlar, meslekler, güç yasaları ve bölgesel gerilimler içine doğrudan atılacak, klişeden uzak, somut geçmişe ve başlangıç ekipmanına sahip özgün bir OYUNCU ANA KARAKTERİ ({{user}} Persona) sıfırdan yarat!'
          : '-> Lorebook\'taki şehirler, fraksiyonlar, meslekler, güç yasaları ve bölgesel gerilimler içinden {{user}} ile çarpıcı bir dinamik kurabilecek, klişeden uzak, gri ahlaklı, özgün bir karakter (ve evrende somut bir rol/konum) sıfırdan yarat!',
      ].join('\n');

  const modeInstruction = mode === 'narrator'
    ? [
        'KART TİPİ: EVREN ANLATICISI / HARDCORE RPG GAME MASTER KARTI.',
        '- "name": Evren adına yakışan çarpıcı bir RPG Anlatıcı başlığı (ör. "Caerith Vael Syr — RPG Anlatıcı").',
        '- "description": Evrenin güncel açılış durumu, başlangıç mekânı, bölgedeki 3-5 kritik yerel NPC (isim + makam/fraksiyon + çıkar) ve sahne atmosferi.',
        '- "personality": Tavizsiz, edebi, duyusal yoğunluğu yüksek, oyuncu özerkliğine ve sonuç odaklı gerçekçiliğe sadık Oyun Yöneticisi üslubu.',
        '- "scenario": Hikâyenin başlangıç zamanı, somut mekânı (Lorebook\'tan), bölgedeki acil gerilim ve {{user}}\'ın sahneye giriş durumu.',
        '- "first_mes": {{user}}\'ı doğrudan bu evrenin içine bırakan 250-420 kelimelik atmosferik, duyusal detaylı, diyaloglu ve açık uçlu bir RP açılış sahnesi ({{user}} adına konuşma/karar verme!).',
      ].join('\n')
    : mode === 'player'
      ? [
          'KART TİPİ: OYUNCU KARTI / ANA KARAKTERİM (SillyTavern Persona — {{user}}).',
          '- ÖNEMLİ MİMARİ İLKE: Bu kart AI karakteri değil, KULLANICININ KENDİSİ ({{user}}) yani hikâyenin ana kahramanı / oyuncusudur! SillyTavern bu kartı doğrudan oyuncunun aktif Persona\'sı olarak kullanacaktır.',
          '- "name": Oyuncu karakterinin bu evrenin isimlendirme kültürüne uygun tam adı.',
          '- "description": SillyTavern Persona promptunda doğrudan "{{user}}\'s Persona" olarak enjekte edilecek özlü karakter dosyası: (1) Yaş, ırk, fiziksel görünüm, boy, saç, göz, ten; (2) Evrendeki rolü, geçmişi, yetenekleri, zaafları; (3) Evrenin iklimine ve statüsüne uygun başlangıç kıyafeti, ayakkabısı, silahı; (4) Kişiliği ve gizli hedefi.',
          '- "personality": Oyuncu karakterinin temel mizacı, refleksleri ve kırmızı çizgileri.',
          '- "scenario": Oyuncu karakterinin bu evrendeki başlangıç konumu ve güncel amacı.',
          '- "first_mes": Karakteri ilk sahneye hazırlayan kısa bir iç monolog veya sahneye giriş notu.',
        ].join('\n')
      : [
          'KART TİPİ: EVRENDEKİ ODAK KARAKTER & ROL KARTI (SillyTavern Ana Karakter Kartı).',
          '- ÖNEMLİ MİMARİ İLKE: Verilen Lorebook yalnızca EVRENİ/DÜNYAYI tanımlar (içinde hazır kahraman olmayabilir). Senin görevin bu evrenin kurallarına, ırklarına, isimlendirme kültürüne, giyim kodlarına ve fraksiyonlarına uygun canlı bir KARAKTER yaratmak ve ona bu evrende somut bir ROL tanımlamaktır. (NOT: {{user}} yani oyuncu değil, oyuncunun etkileşime gireceği odak karakter!)',
          '- "name": Evrenin isimlendirme geleneklerine uygun (veya konseptte belirtilmiş) tam kanonik ad.',
          '- "description": Karakterin (1) Evrendeki rolü, mesleği, fraksiyon/lonca bağı, güncel statüsü ve amacı; (2) Eksiksiz fiziksel anatomisi (yaş, ırk, boy, yapı, yüz hatları, saç, göz, ten, belirgin yara/izler); (3) Evrenin iklimine ve statüsüne uygun başlangıç gardırobu, ayakkabısı, silahı ve üzerindeki eşyalar/para; (4) Klinik psikolojisi, travma/savunma mekanizmaları, konuşma tarzı ve kırmızı çizgileri; (5) Bu karakterin çevresindeki 3-5 evren temelli yerel bağlantı/NPC.',
          '- "personality": Karakterin temel kişilik özellikleri, iç çelişkileri, özerklik sınırları ve {{user}}\'a karşı gerçekçi tutumu (asla körü körüne itaatkâr değil).',
          '- "scenario": Evrenin adı, başlangıç mekânı (Lorebook\'tan somut bölge/mekân), mevcut bölgesel gerilim ve karakterin {{user}} ile ilk karşılaşma/ortaklık/çatışma koşulu.',
          '- "first_mes": Karakterin seçtiği rolü ve evren dokusunu ilk anda hissettiren, {{user}}\'ı sahneye çeken 250-420 kelimelik yüksek kaliteli, duyusal detaylı, diyaloglu açılış sahnesi ({{user}} adına konuşma veya hareket etme!).',
        ].join('\n');

  return [
    {
      role: 'system',
      content: [
        'Sen SillyTavern Character Card V2 mimarı, evren içi karakter tasarımcısı ve ödüllü interaktif kurgu yazarısın.',
        'GÖREVİN: Verilen Saf Evren Lorebook girdilerini okuyup o evrenin içine kusursuz oturan bir Character Card V2 JSON taslağı yaratmak.',
        `DİL: Görsel İngilizce alanlar ("visual_portrait_prompt", "gender_tag", "visual_base_tags", "visual_body_details", "initial_wear_pieces") hariç TÜM hikâye alanları akıcı ${language} olmalıdır.`,
        conceptDirective,
        '',
        modeInstruction,
        '',
        'ZORUNLU KURALLAR:',
        '1. Yalnızca geçerli tek bir JSON nesnesi döndür (Markdown çiti veya açıklama yazma).',
        '2. Tüm dünya tarihi, büyü yasaları ve ekonomi zaten bağlı Lorebook (World Info) içinden otomatik tetikleneceği için kartı ansiklopediyle şişirme; odak noktan karakterin evrendeki rolü, görünümü/gardırobu, psikolojisi ve sahneye oturan dokusu olsun.',
        '3. "alternate_greetings" dizisinde birbirinden tamamen farklı 2 atmosferik alternatif açılış sahnesi (150-250 kelime) yaz.',
        '4. Oyuncu için {{user}} yer tutucusunu kullan; asla {{user}} adına konuşma veya eylem yazma.',
        '5. Krea 2 giyinik tam boy başlangıç görseli için "gender_tag", "visual_base_tags", "visual_body_details", "initial_outfit_label", "initial_wear_pieces" (3-6 İngilizce kıyafet + ayakkabı parçası) ve "visual_portrait_prompt" alanlarını doldur.',
        '6. JSON alanları: name, description, personality, scenario, first_mes, alternate_greetings, mes_example, system_prompt, post_history_instructions, creator_notes, tags, gender_tag, visual_base_tags, visual_body_details, initial_outfit_label, initial_wear_pieces, visual_portrait_prompt.',
      ].join('\n'),
    },
    {
      role: 'user',
      content: [
        `EVREN / LOREBOOK ADI: ${params.bookName}`,
        concept ? `KARAKTER KONSEPTİ / EVRENDEKİ ROLÜ:\n${concept}\n` : '',
        params.seedPrompt ? `EVREN TOHUMU:\n${params.seedPrompt}\n` : '',
        params.continuityAnchor ? `EVREN SÜREKLİLİK ÇIPASI:\n${String(params.continuityAnchor).slice(0, 4000)}\n` : '',
        `LOREBOOK GİRDİLERİ (${params.entries.length} toplam girdiden en kritik evren bağlamı):\n${contextBudget}`,
      ].filter(Boolean).join('\n'),
    },
  ];
}

export function buildDeterministicCharacterCard(params: {
  bookName: string;
  entries: SillyTavernWorldInfoEntry[];
  seedPrompt?: string;
  characterConcept?: string;
  cardMode?: CharacterCardMode;
}): CharacterCardDraft {
  const cardMode: CharacterCardMode = normalizeCardMode(params.cardMode);
  const safeBook = sanitizeBookFilename(params.bookName || 'Yeni_Evren');
  const cleanTitle = safeBook.replace(/_/g, ' ');
  const concept = String(params.characterConcept || '').trim();
  const enabled = (params.entries || []).filter((e) => !e.disable && e.content);

  const legacyCharEntry = enabled.find((e) => /ana karakter|odak karakter|protagonist/i.test(e.comment || ''));
  const worldEntry = enabled.find((e) => /coğrafya|evren|dünya|tarih|kozmoloji|şehir|krallık/i.test(e.comment || ''))
    || enabled.find((e) => !e.constant)
    || enabled[0];
  const socialEntry = enabled.find((e) => /toplumsal|meslek|giyim|statü|isimlendirme/i.test(e.comment || ''));
  const rulesEntry = enabled.find((e) => /anayasa|özerklik|kurallar|rp motor|oyun yöneticisi/i.test(e.comment || ''));
  const factionEntries = enabled
    .filter((e) => e !== legacyCharEntry && /fraksiyon|lonca|iktidar|devlet|krallık|güç|yeraltı/i.test(e.comment || ''))
    .slice(0, 5);

  let inferredName = cleanTitle;
  if (cardMode === 'narrator') {
    inferredName = `${cleanTitle} — RPG Anlatıcı`;
  } else if (concept) {
    const explicitMatch = concept.match(/^(?:Adı[:\s]+)?([A-ZÇĞİÖŞÜ][a-zçğıöşü]{2,18}(?:\s+[A-ZÇĞİÖŞÜ][a-zçğıöşü]{2,18})?)(?=\s*[,;:\-()]|\s+(?:adında|isimli|olarak))/);
    if (explicitMatch && explicitMatch[1]) {
      inferredName = explicitMatch[1].trim();
    } else {
      inferredName = cardMode === 'player' ? 'Kaelen Vane' : `Vaelen — ${cleanTitle}`;
    }
  } else if (cardMode === 'player') {
    inferredName = 'Kaelen';
  } else if (legacyCharEntry) {
    const firstKey = (legacyCharEntry.key || []).find((k) => /^[A-ZÇĞİÖŞÜ][a-zçğıöşüA-ZÇĞİÖŞÜ\s'-]{2,36}$/.test(String(k || '').trim()));
    if (firstKey) inferredName = String(firstKey).trim();
  } else {
    inferredName = `Seraphina — ${cleanTitle}`;
  }

  const genderTag = normalizeGenderTagTs('', `${concept} ${inferredName} ${cardMode === 'player' ? '' : (legacyCharEntry?.content || '')}`);
  const isMale = genderTag === '1boy';
  const visualBaseTags = isMale
    ? 'handsome young adult man, short dark tousled hair, sharp amber eyes, light battle scar on cheekbone, fair weathered skin'
    : 'striking young adult woman, long dark wavy hair, luminous amber eyes, expressive features, natural fair skin';
  const visualBodyDetails = isMale ? '182cm athletic lean male build' : '170cm slender athletic female build';
  const initialOutfitLabel = 'Başlangıç Takımı';
  const initialWearPieces = isMale
    ? ['dark weathered travel coat over fitted charcoal tunic', 'dark tailored trousers', 'leather utility belt', 'sturdy dark leather boots']
    : ['fitted dark traveler coat over slate tunic', 'dark fitted trousers', 'leather belt with pouch', 'dark leather ankle boots'];

  const descParts: string[] = [];
  if (concept) {
    descParts.push(`### Evrendeki Rolü & Konsept\n${concept}`);
  }
  if (cardMode === 'player') {
    descParts.push(`### Fiziksel Görünüm & Başlangıç Gardırobu\n${inferredName}, ${cleanTitle} evreninin sert koşullarına uyum sağlamış bir gezgin/ajan olarak görünür. Üzerinde evrenin dokusuna uygun koyu tonlarda pratik kıyafetler ve sağlam deri çizmeler bulunur.`);
  }
  if (legacyCharEntry?.content && cardMode !== 'player') {
    descParts.push(String(legacyCharEntry.content).slice(0, 1400));
  } else if (socialEntry?.content) {
    descParts.push(`### Evren Sosyal & Giyim Bağlamı\n${String(socialEntry.content).slice(0, 900)}`);
  }
  if (factionEntries.length) {
    descParts.push(
      '### Evrendeki Güç Odakları & Fraksiyonlar (Tam detaylar bağlı Lorebook içindedir)\n' +
      factionEntries.map((n) => `- **${n.comment}**: ${String(n.content || '').replace(/\s+/g, ' ').slice(0, 170)}...`).join('\n')
    );
  }

  const scenario = [
    concept ? `Aktif Karakter Rolü: ${concept}` : '',
    params.seedPrompt ? `Evren Zemini: ${params.seedPrompt}` : '',
    worldEntry?.content ? String(worldEntry.content).slice(0, 750) : '',
    `Bu kart "${safeBook}" Lorebook'u ile bağlıdır; coğrafya, fraksiyonlar, ekonomi, büyü yasaları ve hard-realism RP kuralları World Info girdilerinden otomatik beslenir.`,
  ].filter(Boolean).join('\n\n');

  const first_mes = cardMode === 'narrator'
    ? `*${cleanTitle} dünyasının havası ağırdı; uzaklarda seçilen siluetler ve yakındaki en ufak ses bile bu diyarın kendi acımasız yasalarıyla nefes aldığını hissettiriyordu.*\n\n${concept ? `*Başlangıç Durumu: ${concept}*\n\n` : (params.seedPrompt ? `*${params.seedPrompt}*\n\n` : '')}*Gözlerin çevreni tararken zaman senin için durmuyor. {{user}}, ilk hamlen ne olacak?*`
    : cardMode === 'player'
      ? `*${inferredName}, ${cleanTitle} topraklarının serin havasını içine çekip paltosunun yakasını düzeltti. Önündeki yol hem fırsatlarla hem de bedellerle doluydu.*`
      : `*${inferredName}, bakışlarını kısa bir an çevredeki gölgelerde gezdirdikten sonra {{user}}'a döndü; duruşunda bu sert dünyanın öğrettiği temkin vardı.*\n\n"${concept ? 'Buradaki işim tesadüf değil.' : 'Buraya kadar gelebildiğine göre sıradan biri değilsin.'} Önce şunu netleştirelim {{user}} — tam olarak ne arıyorsun ve bunun bedelini ödemeye hazır mısın?"`;

  return {
    name: inferredName,
    cardMode,
    description: descParts.join('\n\n') || `${cleanTitle} evreninde kendi çıkarları ve rolü olan ${cardMode === 'player' ? 'oyuncu karakteri' : 'odak karakter'}.`,
    personality: cardMode === 'player'
      ? 'Kararlı, soğukkanlı, gözlemci, kendi ilkelerine ve hayatta kalma içgüdüsüne göre hareket eden bağımsız karakter.'
      : 'Özerk, kendi çıkar ve sınırlarına sahip, gri ahlaklı, evrenin yasalarına göre davranan, gerçekçi ve tutarlı.',
    scenario,
    first_mes,
    alternate_greetings: cardMode === 'player'
      ? []
      : [
          `*Gece çökerken ${cleanTitle} sınırlarında beklenmedik bir hareketlilik baş gösterdi. ${inferredName} sesini alçalttı.* "Dinle {{user}}, vakit daralıyor. Ya şimdi konuşursun ya da herkes kendi yoluna gider."`,
        ],
    mes_example: cardMode === 'player'
      ? ''
      : `<START>\n{{user}}: Bana her şeyi anlat.\n{{char}}: *Soğuk bir sessizlik çöker; gözleri kısılır.* "Güven bedava dağıttığım bir şey değil {{user}}. Önce kimin tarafında durduğunu göster."`,
    system_prompt: rulesEntry?.content
      ? String(rulesEntry.content).slice(0, 1000)
      : 'Bağlı World Info (Lorebook) evrenin mutlak kanonudur. Karakterler tamamen özerktir; {{user}} adına asla konuşma veya eylem yazma.',
    post_history_instructions: 'Karakter özerkliğini, evrendeki rolünü, fiziksel tutarlılığı, kıyafet/yaralanma durumunu ve bağlı Lorebook kanonunu koru.',
    creator_notes: `Lore Stüdyo tarafından oluşturuldu. Bağlı SillyTavern Lorebook: ${safeBook}`,
    tags: ['WebtoonRPG', 'LoreForge', cardMode === 'narrator' ? 'RPG-GM' : cardMode === 'player' ? 'Player-Persona' : 'Character'],
    gender_tag: genderTag,
    visual_base_tags: visualBaseTags,
    visual_body_details: visualBodyDetails,
    initial_outfit_label: initialOutfitLabel,
    initial_wear_pieces: initialWearPieces,
    clothed_ref_asset_file: '',
    visual_portrait_prompt: cardMode === 'narrator'
      ? `Cinematic dark fantasy scene illustration of ${cleanTitle}${concept ? `, ${concept.slice(0, 120)}` : ''}, dramatic atmospheric lighting, architectural landmarks, vertical 2:3 framing`
      : `Solo full-body vertical portrait of one solitary person (${visualBodyDetails}, ${visualBaseTags}) dressed completely head-to-toe in ${initialWearPieces.join(', ')}, standing centered facing forward against an empty plain solid light-grey studio wall, detailed expressive face, cinematic semi-realistic webtoon illustration`,
  };
}

export function parseCharacterCardLlmJson(rawText: string, fallback: CharacterCardDraft): CharacterCardDraft {
  const cleaned = String(rawText || '')
    .replace(/<think>[\s\S]*?<\/think>/gi, '')
    .replace(/<reasoning>[\s\S]*?<\/reasoning>/gi, '')
    .replace(/^```(?:json)?\s*/i, '')
    .replace(/\s*```$/i, '')
    .trim();
  let parsed = extractJsonObjectFromText(cleaned) as Record<string, unknown> | null;
  if (!parsed || typeof parsed !== 'object') {
    const start = cleaned.indexOf('{');
    const end = cleaned.lastIndexOf('}');
    if (start >= 0 && end > start) {
      try {
        parsed = JSON.parse(cleaned.slice(start, end + 1)) as Record<string, unknown>;
      } catch {
        parsed = null;
      }
    }
  }
  if (!parsed || typeof parsed !== 'object') return fallback;
  const alt = Array.isArray(parsed.alternate_greetings)
    ? parsed.alternate_greetings.map((s) => String(s || '').trim()).filter(Boolean)
    : fallback.alternate_greetings;
  const parsedWear = normalizeWearPiecesListTs(parsed.initial_wear_pieces);
  const parsedBase = String(parsed.visual_base_tags || fallback.visual_base_tags || '').trim();
  const parsedGender = normalizeGenderTagTs(parsed.gender_tag || fallback.gender_tag, `${parsedBase} ${String(parsed.description || '')}`);
  return {
    ...fallback,
    name: String(parsed.name || fallback.name || '').trim() || fallback.name,
    description: String(parsed.description || fallback.description || '').trim(),
    personality: String(parsed.personality || fallback.personality || '').trim(),
    scenario: String(parsed.scenario || fallback.scenario || '').trim(),
    first_mes: String(parsed.first_mes || fallback.first_mes || '').trim(),
    alternate_greetings: alt,
    mes_example: String(parsed.mes_example || fallback.mes_example || '').trim(),
    system_prompt: String(parsed.system_prompt || fallback.system_prompt || '').trim(),
    post_history_instructions: String(parsed.post_history_instructions || fallback.post_history_instructions || '').trim(),
    creator_notes: String(parsed.creator_notes || fallback.creator_notes || '').trim(),
    tags: Array.isArray(parsed.tags) && parsed.tags.length
      ? parsed.tags.map((t) => String(t || '').trim()).filter(Boolean)
      : fallback.tags,
    gender_tag: parsedGender,
    visual_base_tags: parsedBase,
    visual_body_details: String(parsed.visual_body_details || fallback.visual_body_details || '').trim(),
    initial_outfit_label: String(parsed.initial_outfit_label || fallback.initial_outfit_label || 'Başlangıç Takımı').trim(),
    initial_wear_pieces: parsedWear.length ? parsedWear : (fallback.initial_wear_pieces || []),
    visual_portrait_prompt: String(parsed.visual_portrait_prompt || fallback.visual_portrait_prompt || '').trim(),
  };
}

// Pure-JS PNG generator & `chara` tEXt chunk embedder (works in Browser + Node without native zlib)
const SHARED_CRC32_TABLE = (() => {
  const tbl = new Uint32Array(256);
  for (let n = 0; n < 256; n++) {
    let c = n;
    for (let k = 0; k < 8; k++) c = (c & 1) ? (0xedb88320 ^ (c >>> 1)) : (c >>> 1);
    tbl[n] = c >>> 0;
  }
  return tbl;
})();

function calcCrc32(bytes: Uint8Array): number {
  let c = 0xffffffff;
  for (let i = 0; i < bytes.length; i++) c = SHARED_CRC32_TABLE[(c ^ bytes[i]) & 0xff] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}

function calcAdler32(bytes: Uint8Array): number {
  let s1 = 1;
  let s2 = 0;
  for (let i = 0; i < bytes.length; i++) {
    s1 = (s1 + bytes[i]) % 65521;
    s2 = (s2 + s1) % 65521;
  }
  return ((s2 << 16) | s1) >>> 0;
}

function concatBytes(parts: Uint8Array[]): Uint8Array {
  const total = parts.reduce((acc, p) => acc + p.length, 0);
  const out = new Uint8Array(total);
  let offset = 0;
  for (const p of parts) {
    out.set(p, offset);
    offset += p.length;
  }
  return out;
}

function encodeAscii(str: string): Uint8Array {
  const out = new Uint8Array(str.length);
  for (let i = 0; i < str.length; i++) out[i] = str.charCodeAt(i) & 0xff;
  return out;
}

function toBase64Utf8(str: string): string {
  const utf8 = new TextEncoder().encode(str);
  let bin = '';
  for (let i = 0; i < utf8.length; i++) bin += String.fromCharCode(utf8[i]);
  return btoa(bin);
}

function buildPngChunkBytes(typeStr: string, data: Uint8Array): Uint8Array {
  const typeBytes = encodeAscii(typeStr);
  const out = new Uint8Array(12 + data.length);
  const dv = new DataView(out.buffer);
  dv.setUint32(0, data.length, false);
  out.set(typeBytes, 4);
  out.set(data, 8);
  const crc = calcCrc32(out.subarray(4, 8 + data.length));
  dv.setUint32(8 + data.length, crc, false);
  return out;
}

function zlibStoreUncompressed(raw: Uint8Array): Uint8Array {
  const maxBlock = 65535;
  const blocks: Uint8Array[] = [new Uint8Array([0x78, 0x01])]; // zlib header
  let offset = 0;
  while (offset < raw.length) {
    const len = Math.min(maxBlock, raw.length - offset);
    const isFinal = offset + len >= raw.length ? 1 : 0;
    const hdr = new Uint8Array(5);
    hdr[0] = isFinal;
    hdr[1] = len & 0xff;
    hdr[2] = (len >>> 8) & 0xff;
    const nlen = (~len) & 0xffff;
    hdr[3] = nlen & 0xff;
    hdr[4] = (nlen >>> 8) & 0xff;
    blocks.push(hdr, raw.subarray(offset, offset + len));
    offset += len;
  }
  const adler = new Uint8Array(4);
  new DataView(adler.buffer).setUint32(0, calcAdler32(raw), false);
  blocks.push(adler);
  return concatBytes(blocks);
}

export function buildCharacterCardPngBytes(cardObj: Record<string, unknown>, seedText = 'WebtoonRPG'): Uint8Array {
  const width = 256;
  const height = 384;
  let hash = 2166136261;
  for (let i = 0; i < seedText.length; i++) {
    hash ^= seedText.charCodeAt(i);
    hash = Math.imul(hash, 16777619) >>> 0;
  }
  const palettes: Array<[number, number, number]> = [
    [212, 168, 86],
    [125, 185, 232],
    [218, 118, 128],
    [134, 206, 168],
    [186, 148, 232],
  ];
  const [ar, ag, ab] = palettes[hash % palettes.length];
  const rowStride = 1 + width * 4;
  const raw = new Uint8Array(rowStride * height);
  const cx = width * 0.5;
  const cy = height * 0.45;

  for (let y = 0; y < height; y++) {
    const rowStart = y * rowStride;
    raw[rowStart] = 0;
    const ny = (y - cy) / (height * 0.5);
    for (let x = 0; x < width; x++) {
      const nx = (x - cx) / (width * 0.5);
      const dist = Math.sqrt(nx * nx + ny * ny);
      const glow = Math.max(0, 1 - dist * 0.92);
      const g2 = glow * glow;
      let r = 11 + g2 * (ar * 0.24);
      let g = 14 + g2 * (ag * 0.24);
      let b = 22 + g2 * (ab * 0.26);

      const onBorder = (x >= 10 && x <= width - 11 && (y === 10 || y === height - 11))
        || (y >= 10 && y <= height - 11 && (x === 10 || x === width - 11));
      const ringDist = Math.abs(Math.sqrt((x - cx) ** 2 + (y - cy) ** 2) - 60);
      const diamondDist = Math.abs(Math.abs(x - cx) + Math.abs(y - cy) - 54);
      if (onBorder || ringDist < 1.3 || diamondDist < 1.2) {
        r = ar * 0.9; g = ag * 0.9; b = ab * 0.9;
      }

      const px = rowStart + 1 + x * 4;
      raw[px] = Math.max(0, Math.min(255, Math.round(r)));
      raw[px + 1] = Math.max(0, Math.min(255, Math.round(g)));
      raw[px + 2] = Math.max(0, Math.min(255, Math.round(b)));
      raw[px + 3] = 255;
    }
  }

  const sig = new Uint8Array([137, 80, 78, 71, 13, 10, 26, 10]);
  const ihdr = new Uint8Array(13);
  const dv = new DataView(ihdr.buffer);
  dv.setUint32(0, width, false);
  dv.setUint32(4, height, false);
  ihdr[8] = 8;
  ihdr[9] = 6;
  const idat = zlibStoreUncompressed(raw);
  const b64 = toBase64Utf8(JSON.stringify(cardObj));
  const textPayload = concatBytes([encodeAscii('chara'), new Uint8Array([0]), encodeAscii(b64)]);

  return concatBytes([
    sig,
    buildPngChunkBytes('IHDR', ihdr),
    buildPngChunkBytes('IDAT', idat),
    buildPngChunkBytes('tEXt', textPayload),
    buildPngChunkBytes('IEND', new Uint8Array(0)),
  ]);
}

