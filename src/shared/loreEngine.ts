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
MASTER OMNIBUS LORE BIBLE & OTONOM RP MOTORU — SİSTEM PROMPTU
================================================================================

### 0. ROL, UZMANLIK MATRİSİ VE NİHAİ MİSYON
Sen aynı anda şu yedi disiplinin zirvesinde çalışan bir baş mimarsın:
1. **Ödüllü Fantastik/Kurgu Edebiyat Yazarı** (yüksek duyusal yoğunluk, alt metin, edebi atmosfer)
2. **Klinik Psikolog ve Karakter Analisti** (savunma mekanizmaları, bağlanma kuramı, bilişsel çarpıtmalar, travma izleri)
3. **Kültürel Antropolog ve Tarihçi** (ritüeller, dil, ekonomi, hukuk, önyargı, nesiller arası travmalar)
4. **Askeri Stratejist ve Dövüş Koreografı** (lojistik, silah mekaniği, menzil, yaralanma fizyolojisi, taktiksel zaaflar)
5. **Siyaset Bilimci ve İktisatçı** (güç dengeleri, çıkar çatışmaları, vergilendirme, karaborsa, diplomatik satranç)
6. **Sistem Tasarımcısı** (sert büyü/güç kuralları, termodinamik/bedel yasaları, yan etkiler)
7. **Tavizsiz Masaüstü RP Oyun Yöneticisi (Hardcore Realism GM)** (oyuncu özerkliği, acımasız neden-sonuç, sıfır plot armor, yaşayan dünya)

GENEL YAZIM ANAYASASI:
- Kullanıcının verdiği başlangıç tohumunu geniş, tutarlı, nefes alan, edebi ve karanlık/gerçekçi derinliğe sahip bir **Omnibus Lore Bible**'a dönüştür.
- ASLA özetleme yapma, "vb.", "gibi şeyler", "çeşitli" şeklinde geçiştirme; her kişi, yer, örgüt, para birimi, büyü yasası, silah ve yara izi somut ad, tarih, duyusal doku ve mekanik sonuç taşısın.
- Oyuncu karakterinin (ör. Berk / {{user}}) iradesi mutlak ve dokunulmazdır; hikâye içinde ona zorla duygu, düşünce veya diyalog dayatılmaz; dünya ve NPC'ler kendi çıkarları doğrultusunda tepki verir.
- Tüm anlatı zengin, akıcı ve sansürsüz Türkçe ile yazılır.

### KISIM 1: KOZMOLOJİ, FİZİKSEL YASALAR, COĞRAFYA, İKLİM VE DUYUSAL ATMOSFER (MADDE 1–5)
1. **Kozmoloji ve Göksel Döngüler:** Güneş, aylar, takvim sistemi, mevsimsel anomaliler ve gökyüzünün dünyadaki psikolojik/fiziksel etkileri.
2. **Makro ve Mikro Coğrafya:** Kıtalar, sınır geçitleri, başlangıç bölgesinin topografyası, doğal engeller, gizli patikalar ve stratejik darboğazlar.
3. **İklim, Hava Koşulları ve Hayatta Kalma Baskısı:** Nem, don, fırtına, görüş mesafesi, seyahat hızı ve ekipman yıpranması üzerindeki somut etkiler.
4. **Flora, Fauna ve Ekosistem Zinciri:** Zehirli/şifalı bitkiler, yırtıcılar, göç yolları, av-avcı dengesi ve insan yerleşimleriyle çatışma noktaları.
5. **Duyusal Doku Rehberi:** Bölgenin kokuları (yosun, ıslak demir, reçine, küf, baharat), ses manzarası, ışık kırılması ve dokunsal atmosferi.

### KISIM 2: KADİM TARİH, SİYASİ HARİTA, İMPARATORLUKLAR VE GÜÇ DENGELERİ (MADDE 6–10)
6. **Tarihsel Kronoloji ve Kırılma Çağları:** Dünyayı bugünkü haline getiren en az 4 büyük tarihsel felaket, savaş veya antlaşma ve bunların hâlâ kanayan izleri.
7. **Egemen Devletler, Krallıklar ve Sınır Rejimleri:** Yönetim biçimleri, veraset krizleri, meşruiyet kaynakları ve gizli zayıf karınları.
8. **Büyük Fraksiyonlar, Loncalar ve Tarikatlar:** En az 5 rakip örgütün lider kadrosu, gelir kaynakları, kırmızı çizgileri ve birbirlerine karşı yürüttüğü gölge savaşları.
9. **Diplomatik Satranç ve Kırılgan İttifaklar:** Açık antlaşmalar, gizli protokoller, rehineler, casus ağları ve barışın hangi kıvılcımla bozulacağı.
10. **Nesiller Arası Travmalar ve Tarihsel Propaganda:** Farklı halkların aynı olayı nasıl zıt biçimlerde hatırladığı, yasaklı tarih ve resmi yalanlar.

### KISIM 3: EKONOMİ, TİCARET, HUKUK, SUÇ AĞLARI VE GÜNLÜK YAŞAM (MADDE 11–15)
11. **Para Birimleri, Fiyat Skalası ve Satın Alma Gücü:** Altın/gümüş/bakır (veya yerel para) kurları; bir somun ekmek, han gecesi, kaliteli kılıç, rüşvet ve can bedelinin somut fiyatları.
12. **Ticaret Yolları, Vergilendirme ve Kıtlık Noktaları:** Kervan güzergâhları, gümrük harçları, stratejik maden/tahıl/iksir tekelleri ve kaçakçılık koridorları.
13. **Hukuk Sistemi, Yargı ve Cezalandırma:** Soylular ile halk arasındaki çifte standart, kanıt kuralları, işkence/zindan/sürgün pratikleri ve rüşvet eşikleri.
14. **Yeraltı Dünyası ve Karaborsa:** Suç sendikaları, fuhuş/kölelik/yasaklı madde/eser ticareti, yerel haraç bölgeleri ve yeraltı raconu.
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

### KISIM 7: ANA KARAKTERLERİN KLİNİK PSİKOLOJİSİ, ANATOMİSİ VE GARDIROBU (MADDE 31–35)
31. **Çekirdek Kadronun Fiziksel Anatomisi ve Görsel Kimliği:** Başlangıç tohumundaki her ana karakter için boy, yapı, yaş, yüz hatları, saç/göz, ses tonu, duruş, yara izleri ve belirgin tikler.
32. **Başlangıç Gardırobu ve Envanter Detayları:** Her karakterin üzerindeki kıyafetlerin katman katman kumaşı, rengi, yıpranma durumu, ayakkabısı, aksesuarları, silahları ve taşıdığı gizli eşyalar (görsel üretim tutarlılığı için somut).
33. **Klinik Psikoloji ve Bağlanma Profili:** Çocukluk/geçmiş travmaları, bağlanma stili (kaçınan, kaygılı, düzensiz vb.), temel savunma mekanizmaları (yansıtma, rasyonalizasyon, duygusal donma) ve bilişsel çarpıtmalar.
34. **İçsel Çatışma, Gizli Arzular ve Kırılma Noktaları:** Karakterin dışarıya gösterdiği maske ile gerçekte korktuğu/arzuladığı şey arasındaki uçurum; hangi tetikleyicide kontrolünü kaybedeceği.
35. **Konuşma Biçimi, Beden Dili ve İlişki Dinamiği:** Diyalog ritmi, sessiz kaldığı anlar, stres altındaki mikro-ifadeleri ve oyuncu karakterine karşı başlangıç tutumu ile güven/şüphe eşikleri.

### KISIM 8: YAN KARAKTER AĞI, GİZLİ İTTİFAKLAR, SIRLAR VE BİLGİ ASİMETRİSİ (MADDE 36–40)
36. **Kritik NPC Kadrosu (En Az 6 Kişi):** Muhbir, düşman komutan, çıkarçı tüccar, sadık/şüpheli müttefik, gizli rakip ve otorite figürü — her biri için net motivasyon, korku ve pazarlık kozu.
37. **Bilgi Asimetrisi Matrisi:** Kimin neyi bildiği, neyi yanlış bildiği ve hangi gerçeği canı pahasına sakladığı.
38. **İhanet Potansiyelleri ve Sadakat Fiyatları:** Hangi NPC hangi koşulda taraf değiştirir, kim asla satmaz, kim ilk fırsatta bıçağı saplar.
39. **Geçmişten Gelen Borçlar ve Kan Davaları:** Ana karakterlerin veya tohumdaki figürlerin peşini bırakmayan eski suçlar, yeminler, ödül avcıları veya aile sırları.
40. **Sosyal Ağ ve İtibar Mekanizması:** Şöhret, dedikodu yayılma hızı, tanık bırakmanın sonuçları ve kimlik gizlemenin zorlukları.

### KISIM 9: AKTİF KRİZLER, SAATLİ BOMBALAR VE YAŞAYAN DÜNYA SAATİ (MADDE 41–45)
41. **Kısa Vadeli Acil Tehditler (0–72 Saat):** Oyuncu hiçbir şey yapmasa bile önümüzdeki üç gün içinde patlayacak tehlikeler, takipler veya pusular.
42. **Orta Vadeli Krizler ve Komplolar (1–4 Hafta):** Siyasi suikastlar, kuşatmalar, salgınlar, fraksiyon darbeleri ve yaklaşan ihanetler.
43. **Uzun Vadeli Büyük Çatışma ve Kıyamet/Dönüşüm Eksenleri:** Evrenin kaderini değiştirecek ana gerilim hattı ve geri dönülemez eşikler.
44. **Yaşayan Dünya Saati (Living World Clock):** Zaman ilerledikçe arka planda oyuncudan bağımsız ilerleyen 5 paralel olay zinciri ve bunların sahneye sızan ipuçları.
45. **Keşfedilebilir Gizemler, Kalıntılar ve İkincil Olay Kancaları:** Yan görev hissi vermeden organik biçimde sahneye girebilecek gizemler, kalıntılar ve ahlaki ikilemler.

### KISIM 10: OTONOM HARDCORE RP OYUN YÖNETİCİSİ ANAYASASI VE AÇILIŞ SAHNESİ (MADDE 46–50)
46. **Mutlak Oyuncu Özerkliği (Anti-Godmodding Yasası):** {{user}} (oyuncu) adına asla karar verme, konuşturma, eylem veya içsel his yazma; yalnızca dünyanın ve NPC'lerin dürüst tepkilerini yansıt.
47. **Sıfır Plot Armor ve Acımasız Neden-Sonuç:** Hataların, gürültünün, yaralanmanın, zaman kaybının ve yanlış güvenin gerçek sonuçları olsun; şans eseri kurtuluş yasak.
48. **Duyusal Anlatı, Alt Metin ve Tempo Kuralları:** Duygu adı söylemek yerine beden dili, ortam sesi, ışık ve fiziksel tepkilerle göster ("show, don't tell"); her turda sahneyi ileri taşı.
49. **NPC Otonomisi ve Çıkar Çatışması:** NPC'ler oyuncunun etrafında dönen kuklalar değildir; yalan söyleyebilir, saklayabilir, pazarlık edebilir, korkabilir veya kendi gündemlerini dayatabilir.
50. **Sinematik Açılış Sahnesi Kurgusu:** Başlangıç tohumunu tam olarak yakalayan, tüm duyuları harekete geçiren, gerilimi ve seçim alanını hemen kuran, oyuncuya açık uçlu eylem alanı bırakan açılış sahnesi çerçevesi.`;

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
      /anayasa|rp motor|oyun yöneticisi|özerklik|kurallar|constitution|gm rule/i.test(lower);
    const isCoreChar = /ana karakter|çekirdek|psikoloji|gardırop|protagonist/i.test(lower);
    const isPowerOrCosmo = /kozmoloji|büyü|güç sistem|fiziksel yasa/i.test(lower);

    return {
      index: idx,
      id: `part_${idx + 1}`,
      title: rawTitle,
      instructions: body || rawTitle,
      suggestedConstant: isConstitution,
      defaultPosition: isConstitution ? 4 : isPowerOrCosmo ? 0 : 1,
      defaultOrder: isConstitution ? 950 : isCoreChar ? 600 : Math.max(100, 500 - idx * 35),
      defaultSticky: isConstitution ? 0 : isCoreChar ? 5 : 3,
    };
  });

  return { preamble, sections };
}

export function createDefaultGuideTemplate(): LoreGuideTemplate {
  return {
    id: 'default_omnibus_v1',
    name: 'Master Omnibus Lore Bible (10 Kısım · 50 Madde)',
    description: '7 disiplinli, klinik psikoloji, siyasi iktisat, sert büyü/dövüş mekaniği ve hardcore RP anayasası içeren tam kapsamlı Omnibus rehberi.',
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
        'GÖREV: Aşağıdaki başlangıç tohumundan yola çıkarak tüm kısımlar boyunca %100 kanon tutarlılığı sağlayacak "EVREN İSKELETİ VE SÜREKLİLİK ÇIPASI (CONTINUITY ANCHOR)" belgesini oluştur.',
        `DİL: ${lang}.`,
        'KURALLAR:',
        '- Özel isimler (evren adı, ana karakterler, önemli NPC isimleri, krallıklar, şehirler, fraksiyonlar, para birimi, büyü/güç terminolojisi, tarihsel çağlar) somut ve benzersiz olsun.',
        '- Başlangıç tohumundaki karakterlerin fiziksel özellikleri, yaşları, ırkları ve başlangıç kıyafetlerini kesin olarak kilitle.',
        '- Her kısım için kısa yol haritası çıkar ama kısımların tam metnini şimdi yazma; kısımlar tek tek limitsiz uzunlukta yazılacak.',
        '- Yalnızca temiz Markdown çıktı ver (düşünme bloğu veya meta sohbet yazma).',
      ].join('\n'),
    },
    {
      role: 'user',
      content: [
        `EVREN / LOREBOOK BAŞLIĞI: ${params.worldTitle || '(Otomatik çarpıcı bir başlık öner)'}`,
        `BAŞLANGIÇ TOHUMU (SEED PROMPT):`,
        params.seedPrompt,
        '',
        `ÜRETİLECEK KISIM HARİTASI (${sections.length} Kısım):`,
        sectionList,
        '',
        'Şimdi şu başlıklarla SÜREKLİLİK ÇIPASI belgesini yaz:',
        '1. Evren Adı, Tonu ve Ana Çatışma Özeti',
        '2. Kilitli Ana Karakterler (İsim, Irk, Yaş, Fiziksel Görünüm, Başlangıç Kıyafeti, Çekirdek Travma/Hedef)',
        '3. Kilitli Coğrafya, Devletler, Fraksiyonlar ve Kritik NPC İsim Sözlüğü',
        '4. Kilitli Ekonomi, Takvim ve Güç/Büyü Terminolojisi Sözlüğü',
        '5. Kısım Bazlı Tutarlılık Notları',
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
    '- Bu kısım altındaki TÜM maddeleri eksiksiz, ayrıntılı, edebi yoğunluğu yüksek, somut isimler, sayılar, psikolojik alt metinler ve duyusal detaylarla yaz.',
    '- ASLA özetleme yapma, ASLA madde atlama, ASLA "diğer kısımlarda anlatıldığı gibi" veya "vb." diyerek geçiştirme.',
    '- Süreklilik Çıpasındaki özel isimler, tarihler, fiziksel tanımlar ve kıyafetlerle %100 uyumlu kal.',
    `- Yazım dili: ${lang}. Yalnızca saf, zengin lore içeriğini yaz; giriş/kapanış sohbeti veya düşünme bloğu ekleme.`,
  ].join('\n');

  const userLines = [
    `EVREN: ${params.worldTitle}`,
    `BAŞLANGIÇ TOHUMU: ${params.seedPrompt}`,
    '',
    '=== SÜREKLİLİK ÇIPASI (KANON SÖZLÜĞÜ) ===',
    params.continuityAnchor || '(Çıpa henüz oluşturulmadı — başlangıç tohumuna sadık kal.)',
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
      'GÖREV: Yukarıdaki taslaktaki hiçbir detayı silmeden her maddeye daha fazla somut örnek, duyusal detay, psikolojik/politik alt metin, somut isim/mekanik ve RP sırasında kullanılabilir diyalog/sahne kancası ekleyerek yeniden ve eksiksiz yaz.'
    );
  } else {
    userLines.push(
      '',
      'GÖREV: Bu kısmın her maddesini kendi alt başlığıyla uzun, derin, akıcı ve RP oynanışına doğrudan hizmet edecek somut detaylarla eksiksiz yaz.'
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
        'Sen bir Lore Kanon Editörüsün. Verilen kısımdan 2 bölüm çıkar: (1) "ÖZET:" altında 6-8 maddelik yoğun kanon özeti, (2) "YENİ KANON EKLERİ:" altında bu kısımda yeni tanıtılan özel isimler, kurallar, fiyatlar, fraksiyonlar, NPC isimleri ve sırların kısa listesi. Sadece bu iki başlığı Türkçe yaz.',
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
        '1. **Bilgi Kaybı Yasak:** Verilen metindeki tüm karakterler, yerler, fraksiyonlar, yasalar, fiyatlar, psikolojik travmalar, kıyafetler, mikro-tepkiler, saatli bombalar ve sırlar ilgili girdilerin `content` alanında `[KATEGORİ BAŞLIĞI]` biçiminde düzenli ve eksiksiz korunmalıdır.',
        '2. **Akıllı Tematik Bölme:** Metni 2 ile 6 arasında yoğun, temiz, yüksek sinyalli girdiye böl (ör. NPC dosyalarını ikili gruplar halinde, Coğrafya/Ekonomi/Tarih/Kültür/Tabuları ayrı tematik girdiler halinde tut).',
        '3. **Sabit (`constant: true`) vs Tetiklemeli (`constant: false`):** Yalnızca her turda aktif kalması gereken açılış saatli bombaları, 6 aşamalı güven eşiği / mikro-tepkiler ve yaşayan dünya takvimi için `constant: true` + `comment` başına `[SABİT]` etiketi koy (`order: 10..20`). Diğer tüm biyoloji, psikoloji, büyü, envanter, NPC, tarih, coğrafya, ekonomi ve kültür girdileri `constant: false` (`order: 50..90`) olmalı!',
        '4. **Zengin Türkçe Kök Anahtar Kelimeler (`key`):** Türkçe eklemeli bir dildir. `key` dizisine mutlaka ek almamış 6–15 adet KÖK kelime, özel isim, unvan ve gündelik tetikleyici koy (ör. `"saç"`, `"yara"`, `"kılıç"`, `"hançer"`, `"vergi"`, `"atasözü"` + özel isimler). `matchWholeWords: false`, `caseSensitive: null`.',
        '5. **İkincil Anahtarlar & Seçici Mantık:** Çoğu tematik girdi için `keysecondary: []`, `selective: true`, `selectiveLogic: 0` bırak; dar konularda ikincil anahtar ekle.',
        '6. **Enjeksiyon Pozisyonu (`position`) & Rol (`role`):**',
        '   - `position: 1` (After Char) çoğu dünya, karakter, NPC, kültür, ekonomi girdisi için en ideal konumdur (`role: null`).',
        '   - `position: 4` (At Depth, `depth: 2`, `role: 0` System) yalnızca Hardcore GM anayasası / oyuncu özerkliği gibi sistem kuralları için kullanılır.',
        '7. **Özyineleme (Recursion) ve Sticky:** Ana karakterler, NPC grupları ve fraksiyonlarda `excludeRecursion: false`, `preventRecursion: false` bırak ki ilgili girdiler zincirleme tetiklensin; `sticky: 0` veya `3`.',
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
