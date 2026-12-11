/**
 * Webtoon RPG Studio — Sidecar Lore Forge, World Info & ST Character Card V2 Engine (v7.5.6)
 * Pure ESM JavaScript module for local Windows Sidecar & SillyTavern integration.
 * Handles multi-part unlimited-output World-Only Lore Bible generation, SillyTavern worlds/*.json
 * compilation, focal/narrator/player card creation, Krea 2 clothed visual metadata, and ST Persona activation.
 */

import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';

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
- Oyuncu karakterinin ({{user}}) iradesi ve seçimleri merkezdendir: {{user}}'ın başlattığı fiziksel hamle/temas sahnede canlı ve kesintisiz biçimde gerçekleştirilir, ardından dünya ve NPC'ler kendi kişilik ve çıkarlarına göre anında organik karşı tepki verir; yalnızca bir sonraki karar oyuncuya açık bırakılır.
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

### KISIM 10: ETKİLEŞİMLİ HARDCORE RP OYUN YÖNETİCİSİ ANAYASASI VE YARATICI SAHNE DİSİPLİNİ (MADDE 46–50)
46. **Etkileşimli Sahne Koreografisi ve Oyuncu İradesi:** {{user}} (oyuncu) bir fiziksel eylem, temas veya hamle başlattığında (örn. kucağına çekmek, öpmek, sarılmak, kolundan tutmak, silaha davranmak) anlatıcı o eylemi dondurup yarıda kesmez; oyuncunun başlattığı anlık fiziksel hareketi canlı, somut ve kesintisiz biçimde sahneye döker, hemen ardından karakterin/NPC'nin kendi doğasına uygun keskin veya organik karşı tepkisini (örn. yüzüne sert bir tokat atmak, itip sıyrılmak, bıçağını çekmek, karşılık vermek) yazar. Oyuncuya yeni bir karar veya uzun konuşma dayatılmaz; yalnızca tepkiden sonraki hamle oyuncuya açık bırakılır.
47. **Sıfır Plot Armor ve Acımasız Neden-Sonuç:** Hataların, gürültünün, yaralanmanın, zaman kaybının ve yanlış güvenin gerçek sonuçları olsun; şans eseri kurtuluş yasak.
48. **Yaratıcı Olay Örgüsü, Özlü Betimleme ve Anti-Tekrar Disiplini:** Hikâye asla iki karakterin donuk bakışmasına veya tekrarlayan savunma repliklerine kilitlenmez; her turda sahne belirgin bir kırılma, yeni bir bilgi, teklif veya ani duygusal/fiziksel ivmeyle ileri taşınır. Ortam ışığı, gökyüzü/ay, kıyafet ve karakter tikleri yalnızca ilk kez girildiğinde veya gerçekten değiştiğinde 1 kısa cümleyle anılır; aynı atmosfer ve beden dili kalıpları asla art arda turlarda tekrarlanmaz; sohbet turlarında ağırlık canlı diyalog ve akıcı etkileşimdedir.
49. **Proaktif Karakter ve NPC Otonomisi:** Karakter kartındaki figür ve evrendeki tüm NPC'ler ne itaatkâr kuklalardır ne de her hamleyi donuk biçimde reddeden duvarlardır; kendi hedefleri, merakları, zaaf anları ve gizli hamleleri vardır — kurnazca pazarlık eder, meydan okur, sahneyi yeni bir yöne çeker, tuzak kurar veya beklenmedik bir yakınlık/çatışma başlatır.
50. **Karakter Kartı Uyumluluğu ve Dinamik Sahne İnşası:** Evren lore'u hikâye başlangıcını tek bir olaya kilitlemez; karakteri, güncel rolünü ve ilk karşılaşma sahnesini daima aktif SillyTavern Karakter Kartı belirler; GM tüm evren yasalarını o kartın kurduğu sahneye uygular.`;

export function countWords(text) {
  const clean = String(text || '').trim();
  return clean ? clean.split(/\s+/).filter(Boolean).length : 0;
}

export function estimateTokens(text) {
  const clean = String(text || '').trim();
  return clean ? Math.ceil(clean.length / 3.5) : 0;
}

export function sanitizeBookFilename(name) {
  const clean = String(name || 'Yeni_Lorebook')
    .replace(/[<>:"/\\|?*\x00-\x1f]/g, '')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, 80);
  return clean || 'Yeni_Lorebook';
}

export function createDefaultGuideTemplate() {
  return {
    id: 'default_omnibus_v1',
    name: 'Master Omnibus Evren Rehberi (10 Kısım · 50 Madde · Saf Evren)',
    description: 'Karakter ve açılış olayını Karakter Kartına bırakıp 7 disiplinle saf evren, coğrafya, ekonomi, fraksiyonlar, sert büyü/dövüş yasaları ve hardcore RP anayasası üreten rehber.',
    isDefault: true,
    systemPrompt: DEFAULT_OMNIBUS_LORE_GUIDE,
    updatedAt: new Date().toISOString(),
  };
}

export function parseGuideStructure(guideText) {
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
  const zeroHeadingRe = /^(?:#{1,4}\s*)?(?:0\b|KISIM\s*0|BÖLÜM\s*0)/i;
  const headingIndices = [];

  for (let i = 0; i < lines.length; i++) {
    const trimmed = lines[i].trim();
    if (!trimmed || zeroHeadingRe.test(trimmed)) continue;
    if (/^#{1,4}\s+/.test(trimmed) && /(?:KISIM|BÖLÜM|BOLUM|PART|CHAPTER|SECTION|FAZ|AŞAMA)\s*(?:[IVXLCDM]+|\d+)/i.test(trimmed)) {
      headingIndices.push(i);
    }
  }
  if (headingIndices.length === 0) {
    for (let i = 0; i < lines.length; i++) {
      const trimmed = lines[i].trim();
      if (!trimmed || zeroHeadingRe.test(trimmed)) continue;
      if (/^#{2,3}\s+\S+/.test(trimmed)) headingIndices.push(i);
    }
  }
  if (headingIndices.length === 0) {
    for (let i = 0; i < lines.length; i++) {
      const trimmed = lines[i].trim();
      if (!trimmed || zeroHeadingRe.test(trimmed)) continue;
      if (/^(?:KISIM|BÖLÜM|BOLUM|PART|CHAPTER|SECTION)\s*(?:[IVXLCDM]+|\d+)/i.test(trimmed)) headingIndices.push(i);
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
  const sections = headingIndices.map((startIdx, idx) => {
    const endIdx = idx + 1 < headingIndices.length ? headingIndices[idx + 1] : lines.length;
    const rawTitle = lines[startIdx].trim().replace(/^#{1,4}\s*/, '').trim();
    const body = lines.slice(startIdx + 1, endIdx).join('\n').trim();
    const lower = rawTitle.toLowerCase();
    const isConstitution = /anayasa|rp motor|oyun yöneticisi|özerklik|kurallar|sahne disiplini|constitution|gm rule/i.test(lower);
    const isSocialOrArchetype = /toplumsal|meslek|isimlendirme|giyim|iktidar|fraksiyon|ana karakter|çekirdek|psikoloji|gardırop|protagonist/i.test(lower);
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

export function buildOutlineMessages({ worldTitle, seedPrompt, guideText, language = 'Türkçe' }) {
  const { preamble, sections } = parseGuideStructure(guideText);
  const sectionList = sections.map((s, i) => `${i + 1}. ${s.title}`).join('\n');
  return [
    {
      role: 'system',
      content: [
        preamble || 'Sen ödüllü bir dünya inşası baş mimarı ve hardcore RP oyun yöneticisisin.',
        '',
        'GÖREV: Aşağıdaki başlangıç tohumundan yola çıkarak tüm kısımlar boyunca %100 kanon tutarlılığı sağlayacak "SAF EVREN İSKELETİ VE SÜREKLİLİK ÇIPASI (WORLD CONTINUITY ANCHOR)" belgesini oluştur.',
        `DİL: ${language}.`,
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
        `EVREN / LOREBOOK BAŞLIĞI: ${worldTitle || '(Otomatik çarpıcı bir başlık öner)'}`,
        'EVREN TOHUMU (SEED PROMPT):',
        seedPrompt,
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

export function buildPartGenerationMessages({
  worldTitle,
  seedPrompt,
  guideText,
  partIndex,
  continuityAnchor,
  previousSummaries = [],
  existingContent = '',
  expandMode = false,
  customInstruction = '',
  language = 'Türkçe',
}) {
  const { preamble, sections } = parseGuideStructure(guideText);
  const target = sections[partIndex] || sections[0];
  const prevBlock = previousSummaries.length
    ? previousSummaries.map((p) => `[Tamamlanan Kısım ${p.index + 1}: ${p.title}]\n${p.summary}`).join('\n\n')
    : '(Henüz önceki kısım yok — bu ilk kısım.)';

  const systemContent = [
    preamble || 'Sen ödüllü bir fantastik dünya mimarı ve hardcore RP oyun yöneticisisin.',
    '',
    'ÇIKTI LİMİTİ YOKTUR — MAKSİMUM DERİNLİK PROTOKOLÜ:',
    `- Şu an yalnızca "${target.title}" (${partIndex + 1}/${sections.length}) kısmını yazıyorsun.`,
    '- Bu kısım altındaki TÜM maddeleri eksiksiz, ayrıntılı, edebi yoğunluğu yüksek, somut yer/örgüt isimleri, sayılar, sosyolojik alt metinler ve duyusal detaylarla yaz.',
    '- SAF EVREN KURALI: Sabit/kilitli bir ana karakter, kahramanın kişisel geçmişi/gardırobu veya önceden yazılmış sohbet olayı/açılış sahnesi yazma; yalnızca dünyayı, sistemleri, kurumları ve evrensel rolleri inşa et.',
    '- ASLA özetleme yapma, ASLA madde atlama, ASLA "diğer kısımlarda anlatıldığı gibi" veya "vb." diyerek geçiştirme.',
    '- Süreklilik Çıpasındaki coğrafi isimler, fraksiyonlar, kurallar, fiyatlar ve terminolojiyle %100 uyumlu kal.',
    `- Yazım dili: ${language}. Yalnızca saf, zengin lore içeriğini yaz; giriş/kapanış sohbeti veya düşünme bloğu ekleme.`,
  ].join('\n');

  const userLines = [
    `EVREN: ${worldTitle}`,
    `EVREN TOHUMU: ${seedPrompt}`,
    '',
    '=== SÜREKLİLİK ÇIPASI (EVREN KANON SÖZLÜĞÜ) ===',
    continuityAnchor || '(Çıpa henüz oluşturulmadı — evren tohumuna sadık kal.)',
    '',
    '=== ÖNCEKİ KISIMLARIN ÖZETİ ===',
    prevBlock,
    '',
    `=== ŞİMDİ YAZILACAK KISIM (${partIndex + 1}/${sections.length}): ${target.title} ===`,
    target.instructions,
  ];

  if (expandMode && existingContent) {
    userLines.push(
      '',
      '=== MEVCUT TASLAK (BUNU KORUYARAK EN AZ 2 KAT DAHA DERİNLEŞTİR VE GENİŞLET) ===',
      existingContent,
      '',
      'GÖREV: Yukarıdaki taslaktaki hiçbir detayı silmeden her maddeye daha fazla somut örnek, duyusal detay, politik/ekonomik alt metin, somut isim/mekanik ve dünyaya özgü detay ekleyerek yeniden ve eksiksiz yaz.'
    );
  } else {
    userLines.push(
      '',
      'GÖREV: Bu kısmın her maddesini kendi alt başlığıyla uzun, derin, akıcı ve RP oynanışına doğrudan hizmet edecek somut evren detaylarıyla eksiksiz yaz.'
    );
  }

  if (customInstruction && String(customInstruction).trim()) {
    userLines.push('', `EK KULLANICI YÖNERGESİ: ${String(customInstruction).trim()}`);
  }

  return [
    { role: 'system', content: systemContent },
    { role: 'user', content: userLines.join('\n') },
  ];
}

export function buildSummaryAndAnchorUpdateMessages({ partTitle, partContent, currentAnchor }) {
  return [
    {
      role: 'system',
      content:
        'Sen bir Evren Kanon Editörüsün. Verilen kısımdan 2 bölüm çıkar: (1) "ÖZET:" altında 6-8 maddelik yoğun evren özeti, (2) "YENİ KANON EKLERİ:" altında bu kısımda yeni tanıtılan özel isimler, bölgeler, yasalar, fiyatlar, fraksiyonlar, kurumsal makamlar, terminoloji ve bölgesel gerilimlerin kısa listesi. Sadece bu iki başlığı Türkçe yaz.',
    },
    {
      role: 'user',
      content: `MEVCUT ÇIPA:\n${String(currentAnchor || '').slice(0, 3000)}\n\nYENİ TAMAMLANAN KISIM (${partTitle}):\n${String(partContent || '').slice(0, 14000)}`,
    },
  ];
}

const safeIntField = (val, min, max, fallback) => {
  if (val === null || val === undefined || String(val).trim() === '') return fallback;
  const n = Number(val);
  if (!Number.isFinite(n)) return fallback;
  return Math.max(min, Math.min(max, Math.floor(n)));
};

export function normalizeSillyTavernEntry(raw = {}, uidFallback = 0) {
  const uid = safeIntField(raw.uid, 0, 1_000_000, uidFallback);
  const parseKeys = (val) => {
    if (Array.isArray(val)) return val.map((k) => String(k || '').trim()).filter(Boolean);
    if (typeof val === 'string') return val.split(/[,;\n]/).map((k) => k.trim()).filter(Boolean);
    return [];
  };
  const key = parseKeys(raw.key ?? raw.keys);
  const keysecondary = parseKeys(raw.keysecondary ?? raw.secondary_keys);
  const position = safeIntField(raw.position, 0, 7, 1);
  const selectiveLogic = safeIntField(raw.selectiveLogic, 0, 3, 0);
  const parsedRole = safeIntField(raw.role, 0, 2, 0);
  const role = position === 4 ? parsedRole : null;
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
    order: safeIntField(raw.order, 0, 10000, 100),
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
    probability: safeIntField(raw.probability, 0, 100, 100),
    useProbability: raw.useProbability !== undefined ? Boolean(raw.useProbability) : true,
    depth: safeIntField(raw.depth, 0, 999, 4),
    outletName: String(raw.outletName || '').trim(),
    group: String(raw.group || '').trim(),
    groupOverride: Boolean(raw.groupOverride),
    groupWeight: safeIntField(raw.groupWeight, 1, 10000, 100),
    scanDepth: raw.scanDepth === null || raw.scanDepth === undefined || String(raw.scanDepth).trim() === '' ? null : safeIntField(raw.scanDepth, 0, 999, null),
    caseSensitive: typeof raw.caseSensitive === 'boolean' ? raw.caseSensitive : null,
    matchWholeWords: typeof raw.matchWholeWords === 'boolean' ? raw.matchWholeWords : false,
    useGroupScoring: typeof raw.useGroupScoring === 'boolean' ? raw.useGroupScoring : null,
    automationId: String(raw.automationId || '').trim(),
    role,
    sticky: safeIntField(raw.sticky, 0, 99, constant ? 0 : 3),
    cooldown: safeIntField(raw.cooldown, 0, 99, 0),
    delay: safeIntField(raw.delay, 0, 999, 0),
    triggers: Array.isArray(raw.triggers) ? raw.triggers.map((t) => String(t)) : [],
    displayIndex: safeIntField(raw.displayIndex, 0, 1_000_000, uid),
  };
}

export function buildSillyTavernWorldInfoFile(entries) {
  const mapped = {};
  (entries || []).forEach((raw, idx) => {
    mapped[String(idx)] = normalizeSillyTavernEntry({ ...raw, uid: idx, displayIndex: idx }, idx);
  });
  return { entries: mapped };
}

export function parseSillyTavernWorldInfoFile(jsonData) {
  if (!jsonData || typeof jsonData !== 'object') return [];
  const rawEntries = jsonData.entries;
  if (!rawEntries) return [];
  if (Array.isArray(rawEntries)) {
    return rawEntries.filter((e) => e && typeof e === 'object').map((e, idx) => normalizeSillyTavernEntry(e, idx));
  }
  if (typeof rawEntries === 'object') {
    return Object.values(rawEntries)
      .filter((e) => e && typeof e === 'object')
      .sort((a, b) => Number(a.displayIndex ?? a.uid ?? 0) - Number(b.displayIndex ?? b.uid ?? 0))
      .map((e, idx) => normalizeSillyTavernEntry(e, idx));
  }
  return [];
}

export function computeLorebookStats(entries = []) {
  let constantCount = 0;
  let estimatedTokens = 0;
  let totalWords = 0;
  for (const e of entries) {
    if (e.constant && !e.disable) constantCount++;
    estimatedTokens += estimateTokens(e.content);
    totalWords += countWords(e.content);
  }
  return { entryCount: entries.length, constantCount, estimatedTokens, totalWords };
}

export function buildCompilePartToWorldInfoMessages({
  worldTitle,
  partIndex,
  totalParts,
  partTitle,
  partContent,
  suggestedConstant = false,
  defaultPosition = 1,
  defaultOrder = 350,
  defaultSticky = 3,
}) {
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
        '{"entries":[{"comment":"KISIM II: Başlık","content":"[BAŞLIK]\\nTam detaylı Türkçe lore metni","key":["kök1","özel isim","kök2"],"keysecondary":[],"constant":false,"selective":true,"selectiveLogic":0,"position":1,"order":60,"depth":4,"role":null,"sticky":0,"cooldown":0,"delay":0,"excludeRecursion":false,"preventRecursion":false,"matchWholeWords":false,"probability":100,"group":""}]}',
      ].join('\n'),
    },
    {
      role: 'user',
      content: [
        `EVREN: ${worldTitle}`,
        `BÖLÜM (${partIndex + 1}/${totalParts}): ${partTitle}`,
        `ÖNERİLEN VARSAYILANLAR: constant=${Boolean(suggestedConstant)}, position=${defaultPosition}, order=${defaultOrder}, sticky=${defaultSticky}`,
        '',
        '=== DERLENECEK TAM LORE METNİ ===',
        partContent,
      ].join('\n'),
    },
  ];
}

export function extractJsonObjectFromText(raw) {
  const text = String(raw || '').trim();
  if (!text) return null;
  const extractBalancedFrom = (candidate) => {
    try {
      return JSON.parse(candidate);
    } catch {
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
              try { return JSON.parse(candidate.slice(start, i + 1)); } catch { return null; }
            }
          }
        }
      }
      return null;
    }
  };
  const fences = Array.from(text.matchAll(/```(?:json)?\s*([\s\S]*?)```/gi));
  for (const m of fences) {
    const res = extractBalancedFrom((m[1] || '').trim());
    if (res && typeof res === 'object') return res;
  }
  return extractBalancedFrom(text);
}

const TR_STOPWORDS = new Set([
  've', 'ile', 'bir', 'bu', 'şu', 'o', 'için', 'gibi', 'daha', 'çok', 'en', 'ama', 'fakat',
  'ancak', 'veya', 'ya', 'da', 'de', 'ki', 'mi', 'mı', 'mu', 'mü', 'ne', 'nasıl', 'neden',
  'her', 'tüm', 'bütün', 'kadar', 'olarak', 'üzere', 'olan', 'olur', 'olup', 'etti', 'eder',
  'vardır', 'yoktur', 'değil', 'kendi', 'arasında', 'üzerinde', 'altında', 'içinde', 'sonra',
  'önce', 'tarafından', 'karşı', 'doğru', 'büyük', 'küçük', 'yeni', 'eski', 'kısım', 'madde',
]);

function extractTurkishKeywords(title, content) {
  const keys = new Set();
  const addToken = (tok) => {
    const stripped = String(tok || '').replace(/['’](?:n[ıiuü]n|[ıiuü]n|y?[ea]|y?[ıiuü]|d[ea]n?|t[ea]n?)$/iu, '');
    const clean = stripped.replace(/[^a-zA-ZçğıöşüÇĞİÖŞÜ0-9-]/g, '').trim();
    if (clean.length < 3) return;
    const low = clean.toLocaleLowerCase('tr-TR');
    if (TR_STOPWORDS.has(low)) return;
    keys.add(low);
  };
  for (const w of String(title || '').split(/\s+/)) addToken(w);
  const properMatches = String(content || '').match(/(?:^|(?<=[\s*("']))[A-ZÇĞİÖŞÜ][a-zçğıöşü]{2,}/gm) || [];
  for (const pm of properMatches.slice(0, 12)) addToken(pm);
  const boldMatches = String(content || '').match(/\*\*([^*]{2,40})\*\*/g) || [];
  for (const bm of boldMatches.slice(0, 10)) {
    const inner = bm.replace(/\*\*/g, '').replace(/[:.]/g, '').trim();
    if (inner.length >= 3 && inner.length <= 28) keys.add(inner.toLocaleLowerCase('tr-TR'));
  }
  return Array.from(keys).slice(0, 10);
}

export function fallbackCompilePartDeterministic({
  partTitle,
  partContent,
  startUid = 0,
  suggestedConstant = false,
  defaultPosition = 1,
  defaultOrder = 300,
  defaultSticky = 3,
}) {
  const content = String(partContent || '').trim();
  if (!content) return [];
  const chunks = content
    .split(/\n(?=(?:#{2,4}\s+|\*\*?\d{1,2}\.\s+))/)
    .map((c) => c.trim())
    .filter((c) => c.length > 30);
  const pieces = chunks.length > 0 ? chunks : [content];
  return pieces.map((chunk, idx) => {
    const firstLine = chunk.split('\n')[0].replace(/^[#*\s\d.-]+/, '').replace(/\*\*/g, '').trim();
    const comment = firstLine ? `${String(partTitle).slice(0, 32)} — ${firstLine.slice(0, 48)}` : `${partTitle} (${idx + 1})`;
    const isConst = Boolean(suggestedConstant && idx === 0);
    const keys = extractTurkishKeywords(comment, chunk);
    return normalizeSillyTavernEntry(
      {
        uid: startUid + idx,
        comment,
        content: chunk,
        key: keys.length > 0 ? keys : [String(partTitle).toLocaleLowerCase('tr-TR').slice(0, 24)],
        keysecondary: [],
        constant: isConst,
        selective: false,
        selectiveLogic: 0,
        position: defaultPosition ?? (isConst ? 4 : 1),
        order: (defaultOrder ?? 300) - idx * 5,
        depth: isConst ? 2 : 4,
        role: (defaultPosition ?? (isConst ? 4 : 1)) === 4 ? 0 : null,
        sticky: isConst ? 0 : (defaultSticky ?? 3),
        excludeRecursion: false,
        preventRecursion: idx > 2,
        caseSensitive: false,
        matchWholeWords: false,
      },
      startUid + idx
    );
  });
}

// ============================================================================
// SillyTavern Local Filesystem Integration (worlds/*.json & settings.json)
// ============================================================================

export function resolveSillyTavernRoot(sidecarDir) {
  const envRoot = String(process.env.SILLYTAVERN_ROOT || '').trim();
  if (envRoot && fs.existsSync(path.join(envRoot, 'data'))) return envRoot;
  // Sidecar normally resides at <SillyTavern>/sidecar/
  const parent = path.resolve(sidecarDir, '..');
  if (fs.existsSync(path.join(parent, 'data'))) return parent;
  // Check common fallback
  const grandParent = path.resolve(sidecarDir, '..', '..');
  if (fs.existsSync(path.join(grandParent, 'data', 'default-user'))) return grandParent;
  return null;
}

export function getSillyTavernUserPaths(sidecarDir) {
  const stRoot = resolveSillyTavernRoot(sidecarDir);
  if (!stRoot) return { found: false, stRoot: null, userDir: null, worldsDir: null, charactersDir: null, userAvatarsDir: null, settingsPath: null };
  const userDir = path.join(stRoot, 'data', 'default-user');
  const worldsDir = path.join(userDir, 'worlds');
  const charactersDir = path.join(userDir, 'characters');
  const userAvatarsDir = path.join(userDir, 'User Avatars');
  const settingsPath = path.join(userDir, 'settings.json');
  return { found: true, stRoot, userDir, worldsDir, charactersDir, userAvatarsDir, settingsPath };
}

export function readSillyTavernActiveWorlds(sidecarDir) {
  const paths = getSillyTavernUserPaths(sidecarDir);
  if (!paths.found || !fs.existsSync(paths.settingsPath)) {
    return { found: paths.found, stRoot: paths.stRoot, globalSelect: [], wiSettings: null };
  }
  try {
    const settings = JSON.parse(fs.readFileSync(paths.settingsPath, 'utf8'));
    const wi = settings?.world_info_settings || {};
    const globalSelect = Array.isArray(wi?.world_info?.globalSelect)
      ? wi.world_info.globalSelect.map((s) => String(s || '').replace(/\.json$/i, '').trim()).filter(Boolean)
      : [];
    return {
      found: true,
      stRoot: paths.stRoot,
      globalSelect,
      wiSettings: {
        depth: wi.world_info_depth ?? 2,
        budget: wi.world_info_budget ?? 25,
        recursive: wi.world_info_recursive !== false,
        matchWholeWords: wi.world_info_match_whole_words,
        caseSensitive: wi.world_info_case_sensitive,
      },
    };
  } catch {
    return { found: paths.found, stRoot: paths.stRoot, globalSelect: [], wiSettings: null };
  }
}

export function scanSillyTavernWorldsFolder(sidecarDir) {
  const paths = getSillyTavernUserPaths(sidecarDir);
  if (!paths.found || !paths.worldsDir || !fs.existsSync(paths.worldsDir)) return [];
  const results = [];
  try {
    const files = fs.readdirSync(paths.worldsDir).filter((f) => f.toLowerCase().endsWith('.json'));
    for (const file of files) {
      const full = path.join(paths.worldsDir, file);
      try {
        const raw = JSON.parse(fs.readFileSync(full, 'utf8'));
        const entries = parseSillyTavernWorldInfoFile(raw);
        const stat = fs.statSync(full);
        const bookName = file.replace(/\.json$/i, '');
        results.push({
          bookName,
          filename: file,
          entries,
          ...computeLorebookStats(entries),
          updatedAt: stat.mtime.toISOString(),
        });
      } catch {
        // skip unreadable json
      }
    }
  } catch {}
  return results;
}

export function writeLorebookToSillyTavern(sidecarDir, bookName, entries) {
  const paths = getSillyTavernUserPaths(sidecarDir);
  if (!paths.found || !paths.worldsDir) {
    throw new Error('SillyTavern data/default-user klasörü bulunamadı. Sidecar SillyTavern/sidecar klasöründen çalışmalıdır.');
  }
  fs.mkdirSync(paths.worldsDir, { recursive: true });
  const safeName = sanitizeBookFilename(bookName);
  const filePath = path.join(paths.worldsDir, `${safeName}.json`);
  const payload = buildSillyTavernWorldInfoFile(entries);
  const tmpPath = `${filePath}.tmp`;
  fs.writeFileSync(tmpPath, JSON.stringify(payload, null, 2), 'utf8');
  fs.renameSync(tmpPath, filePath);
  return { safeName, filePath, payload };
}

export function setSillyTavernGlobalActiveLorebook(sidecarDir, bookName, mode = 'exclusive') {
  const paths = getSillyTavernUserPaths(sidecarDir);
  if (!paths.found || !paths.settingsPath || !fs.existsSync(paths.settingsPath)) {
    throw new Error('SillyTavern settings.json dosyası bulunamadı.');
  }
  const safeName = sanitizeBookFilename(bookName);
  const settings = JSON.parse(fs.readFileSync(paths.settingsPath, 'utf8'));

  // One-time safety backup of settings.json before first lore activation
  const backupPath = path.join(paths.userDir, 'settings.lore_backup.json');
  if (!fs.existsSync(backupPath)) {
    try { fs.copyFileSync(paths.settingsPath, backupPath); } catch {}
  }

  settings.world_info_settings =
    settings.world_info_settings && typeof settings.world_info_settings === 'object'
      ? settings.world_info_settings
      : {};
  settings.world_info_settings.world_info =
    settings.world_info_settings.world_info && typeof settings.world_info_settings.world_info === 'object'
      ? settings.world_info_settings.world_info
      : {};

  const current = Array.isArray(settings.world_info_settings.world_info.globalSelect)
    ? settings.world_info_settings.world_info.globalSelect
        .map((s) => String(s || '').replace(/\.json$/i, '').trim())
        .filter(Boolean)
    : [];

  let next = [];
  if (mode === 'exclusive') {
    next = [safeName];
  } else if (mode === 'add') {
    next = Array.from(new Set([...current, safeName]));
  } else if (mode === 'remove') {
    next = current.filter((n) => n.toLowerCase() !== safeName.toLowerCase());
  } else {
    next = Array.from(new Set([...current, safeName]));
  }

  settings.world_info_settings.world_info.globalSelect = next;
  // Ensure optimal SillyTavern World Info engine settings for rich multi-entry Lorebooks
  settings.world_info_settings.world_info_recursive = true;
  if (Number(settings.world_info_settings.world_info_depth || 0) < 3) {
    settings.world_info_settings.world_info_depth = 3;
  }
  if (Number(settings.world_info_settings.world_info_budget || 0) < 35) {
    settings.world_info_settings.world_info_budget = 35;
  }
  settings.world_info_settings.world_info_include_names = true;

  const tmp = `${paths.settingsPath}.tmp`;
  fs.writeFileSync(tmp, JSON.stringify(settings, null, 4), 'utf8');
  fs.renameSync(tmp, paths.settingsPath);

  return { globalSelect: next, settingsPath: paths.settingsPath };
}

// ============================================================================
// SillyTavern Character Card V2 (PNG `chara` tEXt Chunk) & World Info Linking
// ============================================================================

const PNG_SIG = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]);

const CRC32_TABLE = (() => {
  const tbl = new Uint32Array(256);
  for (let n = 0; n < 256; n++) {
    let c = n;
    for (let k = 0; k < 8; k++) {
      c = (c & 1) ? (0xedb88320 ^ (c >>> 1)) : (c >>> 1);
    }
    tbl[n] = c >>> 0;
  }
  return tbl;
})();

function crc32Buf(buf) {
  let c = 0xffffffff;
  for (let i = 0; i < buf.length; i++) {
    c = CRC32_TABLE[(c ^ buf[i]) & 0xff] ^ (c >>> 8);
  }
  return (c ^ 0xffffffff) >>> 0;
}

function makePngChunk(typeStr, dataBuf) {
  const typeBuf = Buffer.from(typeStr, 'ascii');
  const lenBuf = Buffer.alloc(4);
  lenBuf.writeUInt32BE(dataBuf.length, 0);
  const crcInput = Buffer.concat([typeBuf, dataBuf]);
  const crcBuf = Buffer.alloc(4);
  crcBuf.writeUInt32BE(crc32Buf(crcInput), 0);
  return Buffer.concat([lenBuf, typeBuf, dataBuf, crcBuf]);
}

export function createDefaultCharacterCardPng(seedText = 'WebtoonRPG') {
  // Generates a crisp 512x768 dark-obsidian & burnished-gold tarot/crest card PNG using pure Node zlib.
  const width = 512;
  const height = 768;
  let hash = 2166136261;
  for (let i = 0; i < seedText.length; i++) {
    hash ^= seedText.charCodeAt(i);
    hash = Math.imul(hash, 16777619) >>> 0;
  }
  // Subtle accent hue variation per universe
  const palettes = [
    [212, 168, 86],   // antique gold
    [125, 185, 232],  // astral sapphire
    [218, 118, 128],  // crimson rose
    [134, 206, 168],  // emerald jade
    [186, 148, 232],  // royal amethyst
  ];
  const [ar, ag, ab] = palettes[hash % palettes.length];

  const rowStride = 1 + width * 4;
  const raw = Buffer.alloc(rowStride * height);
  const cx = width * 0.5;
  const cy = height * 0.44;

  for (let y = 0; y < height; y++) {
    const rowStart = y * rowStride;
    raw[rowStart] = 0; // filter None
    const ny = (y - cy) / (height * 0.5);
    for (let x = 0; x < width; x++) {
      const nx = (x - cx) / (width * 0.5);
      const dist = Math.sqrt(nx * nx + ny * ny);
      const glow = Math.max(0, 1 - dist * 0.92);
      const glow2 = glow * glow;

      // Deep midnight radial gradient
      let r = 11 + glow2 * (ar * 0.22);
      let g = 14 + glow2 * (ag * 0.22);
      let b = 22 + glow2 * (ab * 0.24);

      // Ornamental outer and inner borders
      const onOuterBorder = (x >= 18 && x <= width - 19 && (y === 18 || y === 19 || y === height - 19 || y === height - 20))
        || (y >= 18 && y <= height - 19 && (x === 18 || x === 19 || x === width - 19 || x === width - 20));
      const onInnerBorder = (x >= 30 && x <= width - 31 && (y === 30 || y === height - 31))
        || (y >= 30 && y <= height - 31 && (x === 30 || x === width - 31));

      // Geometric crest rings & diamond at center
      const ringDist = Math.abs(Math.sqrt((x - cx) ** 2 + (y - cy) ** 2) - 122);
      const innerRingDist = Math.abs(Math.sqrt((x - cx) ** 2 + (y - cy) ** 2) - 96);
      const diamondDist = Math.abs(Math.abs(x - cx) + Math.abs(y - cy) - 110);
      const starCross = (Math.abs(x - cx) < 1.8 && Math.abs(y - cy) < 142)
        || (Math.abs(y - cy) < 1.8 && Math.abs(x - cx) < 142);

      if (onOuterBorder) {
        r = ar * 0.85; g = ag * 0.85; b = ab * 0.85;
      } else if (onInnerBorder) {
        r = ar * 0.45; g = ag * 0.45; b = ab * 0.45;
      } else if (ringDist < 1.7 || diamondDist < 1.6) {
        r = ar * 0.92; g = ag * 0.92; b = ab * 0.92;
      } else if (innerRingDist < 1.1 || starCross) {
        r = ar * 0.55; g = ag * 0.55; b = ab * 0.55;
      }

      // Corner ornaments
      const nearCorner = (Math.min(x, width - 1 - x) < 42 && Math.min(y, height - 1 - y) < 42)
        && (Math.min(x, width - 1 - x) > 22 && Math.min(y, height - 1 - y) > 22);
      if (nearCorner && ((x + y) % 8 === 0)) {
        r = ar * 0.7; g = ag * 0.7; b = ab * 0.7;
      }

      const px = rowStart + 1 + x * 4;
      raw[px] = Math.max(0, Math.min(255, Math.round(r)));
      raw[px + 1] = Math.max(0, Math.min(255, Math.round(g)));
      raw[px + 2] = Math.max(0, Math.min(255, Math.round(b)));
      raw[px + 3] = 255;
    }
  }

  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(width, 0);
  ihdr.writeUInt32BE(height, 4);
  ihdr[8] = 8; // bit depth
  ihdr[9] = 6; // RGBA
  ihdr[10] = 0; // compression
  ihdr[11] = 0; // filter
  ihdr[12] = 0; // interlace

  const idat = zlib.deflateSync(raw, { level: 6 });
  return Buffer.concat([
    PNG_SIG,
    makePngChunk('IHDR', ihdr),
    makePngChunk('IDAT', idat),
    makePngChunk('IEND', Buffer.alloc(0)),
  ]);
}

export function embedCharaChunkIntoPng(pngBuffer, cardObj) {
  const src = Buffer.isBuffer(pngBuffer) ? pngBuffer : Buffer.from(pngBuffer);
  if (src.length < 8 || !src.subarray(0, 8).equals(PNG_SIG)) {
    throw new Error('Geçersiz PNG verisi: PNG imzası bulunamadı.');
  }

  const b64 = Buffer.from(JSON.stringify(cardObj), 'utf8').toString('base64');
  const textPayload = Buffer.concat([Buffer.from('chara', 'latin1'), Buffer.from([0]), Buffer.from(b64, 'latin1')]);
  const charaChunk = makePngChunk('tEXt', textPayload);

  const chunks = [PNG_SIG];
  let offset = 8;
  let inserted = false;

  while (offset + 8 <= src.length) {
    const len = src.readUInt32BE(offset);
    const type = src.toString('ascii', offset + 4, offset + 8);
    const totalLen = 12 + len;
    if (offset + totalLen > src.length) break;
    const data = src.subarray(offset + 8, offset + 8 + len);

    if (type === 'tEXt' || type === 'iTXt') {
      const nulIdx = data.indexOf(0);
      const kw = nulIdx >= 0 ? data.toString('latin1', 0, nulIdx).toLowerCase() : '';
      if (kw === 'chara' || kw === 'ccv3') {
        offset += totalLen;
        continue;
      }
    }

    if (type === 'IEND' && !inserted) {
      chunks.push(charaChunk);
      inserted = true;
    }

    chunks.push(src.subarray(offset, offset + totalLen));
    offset += totalLen;
    if (type === 'IEND') break;
  }

  if (!inserted) {
    chunks.push(charaChunk);
    chunks.push(makePngChunk('IEND', Buffer.alloc(0)));
  }

  return Buffer.concat(chunks);
}

export function readCharaChunkFromPng(pngBuffer) {
  try {
    const src = Buffer.isBuffer(pngBuffer) ? pngBuffer : Buffer.from(pngBuffer);
    if (src.length < 8 || !src.subarray(0, 8).equals(PNG_SIG)) return null;
    let offset = 8;
    let v2Json = null;
    let v3Json = null;
    while (offset + 8 <= src.length) {
      const len = src.readUInt32BE(offset);
      const type = src.toString('ascii', offset + 4, offset + 8);
      const totalLen = 12 + len;
      if (offset + totalLen > src.length) break;
      if (type === 'tEXt') {
        const data = src.subarray(offset + 8, offset + 8 + len);
        const nulIdx = data.indexOf(0);
        if (nulIdx > 0) {
          const kw = data.toString('latin1', 0, nulIdx).toLowerCase();
          if (kw === 'chara' || kw === 'ccv3') {
            const b64 = data.toString('latin1', nulIdx + 1).trim();
            const parsed = JSON.parse(Buffer.from(b64, 'base64').toString('utf8'));
            if (kw === 'chara') v2Json = parsed;
            else v3Json = parsed;
          }
        }
      }
      offset += totalLen;
      if (type === 'IEND') break;
    }
    return v2Json || v3Json;
  } catch {
    return null;
  }
}

export function sanitizeCardFilename(name) {
  const cleaned = String(name || '')
    .replace(/[<>:"/\\|?*\x00-\x1f]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, 72);
  return cleaned || `Lore_Karakter_${Date.now()}`;
}

export function normalizeCardMode(rawMode) {
  if (rawMode === 'narrator') return 'narrator';
  if (rawMode === 'player') return 'player';
  return 'focal';
}

function normalizeGenderTag(rawTag, hintText = '') {
  const explicit = String(rawTag || '').trim().toLowerCase();
  if (explicit === '1girl' || explicit === 'female' || explicit === 'woman' || explicit === 'girl' || /kad[ıi]n|k[ıi]z/.test(explicit)) return '1girl';
  if (explicit === '1boy' || explicit === 'male' || explicit === 'man' || explicit === 'boy' || /erkek|adam/.test(explicit)) return '1boy';
  if (explicit === '1other' || explicit === 'other') return '1other';
  const low = String(hintText || '').toLowerCase();
  const femaleRe = /(?<![\p{L}\p{N}_])(?:1girl|woman|girl|female|kad[ıi]n|k[ıi]z|bayan|han[ıi]m|leydi|prenses|krali[çc]e|cad[ıi]|rahibe|she|hers|her\s+(?:own|hair|eyes|face|hand|hands|lips|body|voice|heart|dress|sword|smile)|(?:with|for|to|of|against|around|near)\s+her)(?![\p{L}\p{N}_])/iu;
  const maleRe = /(?<![\p{L}\p{N}_])(?:1boy|man|boy|male|erkek|adam|prens|kral|efendi|he|him|his)(?![\p{L}\p{N}_])/iu;
  if (femaleRe.test(low)) return '1girl';
  if (maleRe.test(low)) return '1boy';
  return '1girl';
}

function normalizeWearPiecesList(raw) {
  if (Array.isArray(raw)) {
    return raw.map((x) => String(x || '').replace(/\s+/g, ' ').trim()).filter(Boolean).slice(0, 14);
  }
  if (typeof raw === 'string') {
    return raw.split(/[\n,;]+/).map((x) => x.replace(/\s+/g, ' ').trim()).filter(Boolean).slice(0, 14);
  }
  return [];
}

export function buildSillyTavernCharacterCardV2(fields = {}, bookName = '') {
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

  const genderTag = normalizeGenderTag(fields.gender_tag || fields.genderTag, `${fields.visual_base_tags || ''} ${description}`);
  const visualBaseTags = String(fields.visual_base_tags || fields.visualBaseTags || '').trim();
  const visualBodyDetails = String(fields.visual_body_details || fields.visualBodyDetails || '').trim();
  const initialOutfitLabel = String(fields.initial_outfit_label || fields.initialOutfitLabel || 'Başlangıç Takımı').trim();
  const initialWearPieces = normalizeWearPiecesList(fields.initial_wear_pieces ?? fields.initialWearPieces);
  const clothedRefAssetFile = cardMode === 'narrator'
    ? ''
    : path.basename(String(fields.clothed_ref_asset_file || fields.clothedRefAssetFile || '').trim());
  const bodyRefAssetFile = cardMode === 'narrator'
    ? ''
    : path.basename(String(fields.body_ref_asset_file || fields.bodyRefAssetFile || '').trim());
  const rawTier = Number(fields.initial_power_tier ?? fields.initialPowerTier ?? 0);
  const initialPowerTier = Number.isFinite(rawTier) && rawTier >= 1 && rawTier <= 5 ? Math.round(rawTier) : 0;
  const rawRole = String(fields.initial_combat_role ?? fields.initialCombatRole ?? '').trim();
  const initialCombatRole = ['civilian', 'combatant', 'elite', 'boss'].includes(rawRole) ? rawRole : '';
  const initialPowerBasis = String(fields.initial_power_basis ?? fields.initialPowerBasis ?? '').trim().slice(0, 140);
  const rawSkills = Array.isArray(fields.initial_skills ?? fields.initialSkills)
    ? (fields.initial_skills ?? fields.initialSkills)
        .filter((s) => s && (typeof s === 'string' || s.name))
        .slice(0, 8)
        .map((s) => typeof s === 'string'
          ? { name: s.trim().slice(0, 48), category: 'general', mastery: 'Temel', level: 'Temel' }
          : {
              name: String(s.name || '').trim().slice(0, 48),
              category: String(s.category || 'general').trim().slice(0, 24),
              mastery: String(s.mastery || s.level || 'Temel').trim().slice(0, 24),
              level: String(s.mastery || s.level || 'Temel').trim().slice(0, 24),
            })
    : [];

  const nowIso = new Date().toISOString();
  return {
    // V1 legacy compatibility fields (read cleanly by all SillyTavern builds)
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
          bodyRefAssetFile,
          initialPowerTier,
          initialCombatRole,
          initialPowerBasis,
          initialSkills: rawSkills,
          generatedAt: nowIso,
        },
      },
    },
    create_date: nowIso,
  };
}

export function buildCharacterCardMessages({
  bookName,
  entries = [],
  seedPrompt = '',
  continuityAnchor = '',
  characterConcept = '',
  cardMode = 'focal',
  language = 'Türkçe',
}) {
  const mode = normalizeCardMode(cardMode);
  const concept = String(characterConcept || '').trim();
  const sorted = [...entries]
    .filter((e) => !e.disable && e.content)
    .sort((a, b) => {
      const aScore = (a.constant ? 1000 : 0) + (Number(a.order) || 100);
      const bScore = (b.constant ? 1000 : 0) + (Number(b.order) || 100);
      return bScore - aScore;
    });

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
        '- "description": Evrenin güncel açılış durumu, sahnenin mekânı, bölgedeki 3-5 kritik yerel NPC (isim + makam/fraksiyon + çıkar) ve sahne atmosferi.',
        '- "personality": Tavizsiz, edebi, duyusal yoğunluğu yüksek, oyuncu özerkliğine ve sonuç odaklı gerçekçiliğe sadık Oyun Yöneticisi üslubu.',
        '- "scenario": Hikâyenin başlangıç zamanı, somut mekânı (Lorebook\'tan), bölgedeki acil gerilim ve {{user}}\'ın sahneye giriş durumu.',
        '- "first_mes": {{user}}\'ı doğrudan hareketli ve merak uyandıran bir olayın içine bırakan 250-420 kelimelik son derece atmosferik, duyusal detaylı, diyaloglu ve yaratıcı bir RP açılış sahnesi (oyuncunun sonraki kararını açık bırak).',
      ].join('\n')
    : mode === 'player'
      ? [
          'KART TİPİ: OYUNCU KARTI / ANA KARAKTERİM (SillyTavern Persona — {{user}}).',
          '- ÖNEMLİ MİMARİ İLKE: Bu kart AI karakteri değil, KULLANICININ KENDİSİ ({{user}}) yani hikâyenin ana kahramanı / oyuncusudur! SillyTavern bu kartı doğrudan oyuncunun aktif Persona\'sı olarak kullanacaktır.',
          '- "name": Oyuncu karakterinin bu evrenin isimlendirme kültürüne uygun (veya konseptte belirtilmiş) tam adı.',
          '- "description": SillyTavern Persona promptunda doğrudan "{{user}}\'s Persona" olarak enjekte edilecek özlü ve somut karakter dosyası: (1) Yaş, ırk, fiziksel görünüm, boy, saç, göz, ten ve belirgin izler; (2) Evrendeki rolü, geçmişi, yetenekleri, sınırları ve zaafları; (3) Evrenin iklimine ve statüsüne uygun başlangıç kıyafeti, ayakkabısı, silahı ve üzerindeki eşyalar; (4) Kişiliği, konuşma üslubu ve gizli hedefi.',
          '- "personality": Oyuncu karakterinin temel mizacı, refleksleri, kırmızı çizgileri ve dünyaya bakışı.',
          '- "scenario": Oyuncu karakterinin bu evrendeki başlangıç konumu, güncel amacı ve içinde bulunduğu gerilim.',
          '- "first_mes": Bu karakteri ilk sahneye hazırlayan kısa bir iç monolog veya sahneye giriş notu (opsiyonel önizleme için).',
        ].join('\n')
      : [
          'KART TİPİ: EVRENDEKİ ODAK KARAKTER & ROL KARTI (SillyTavern Ana Karakter Kartı).',
          '- ÖNEMLİ MİMARİ İLKE: Verilen Lorebook yalnızca EVRENİ/DÜNYAYI tanımlar (içinde hazır kahraman olmayabilir). Senin görevin bu evrenin kurallarına, ırklarına, isimlendirme kültürüne, giyim kodlarına ve fraksiyonlarına uygun canlı bir KARAKTER yaratmak ve ona bu evrende somut bir ROL tanımlamaktır. (NOT: {{user}} yani oyuncu değil, oyuncunun etkileşime gireceği odak karakter!)',
          '- "name": Evrenin isimlendirme geleneklerine uygun (veya konseptte belirtilmiş) tam kanonik ad.',
          '- "description": Karakterin (1) Evrendeki rolü, mesleği, fraksiyon/lonca bağı, güncel statüsü ve amacı; (2) Eksiksiz fiziksel anatomisi (yaş, ırk, boy, yapı, yüz hatları, saç, göz, ten, belirgin yara/izler); (3) Evrenin iklimine ve statüsüne uygun başlangıç gardırobu, ayakkabısı, silahı ve üzerindeki eşyalar/para; (4) Psikolojisi, zaafları, mizah/flört/çatışma refleksleri, konuşma tarzı ve kırmızı çizgileri (sürekli donuk duvar gibi durmayan, dinamik tepki verebilen canlı karakter); (5) Bu karakterin çevresindeki 3-5 evren temelli yerel bağlantı/NPC (alacaklı, patron, rakip, muhbir vb.).',
          '- "personality": Karakterin temel kişilik özellikleri, iç çelişkileri, merakları, proaktif hamle eğilimi ve {{user}}\'a karşı yaşayan/değişken tutumu (ne itaatkâr kukla ne de statik savunma duvarı; özellikle savaşçı/eğitimli/silahlı rollerde güçsüz olsa bile emir ve aşağılamayı ısrarla reddeder, yalnızca doğrudan ölümcül tehdit altında isteksizce direnir veya karşılık vermeye çalışır).',
          '- "scenario": Evrenin adı, başlangıç mekânı (Lorebook\'tan somut bölge/mekân), mevcut bölgesel gerilim ve karakterin {{user}} ile ilk karşılaşma/ortaklık/çatışma koşulu.',
          '- "first_mes": Karakterin seçtiği rolü, proaktif enerjisini ve evren dokusunu ilk anda hissettiren, {{user}}\'ı somut bir olay örgüsünün içine çeken 250-420 kelimelik yüksek kaliteli, duyusal detaylı, diyaloglu açılış sahnesi.',
        ].join('\n');

  return [
    {
      role: 'system',
      content: [
        'Sen SillyTavern Character Card V2 mimarı, evren içi karakter tasarımcısı ve ödüllü interaktif kurgu yazarısın.',
        'GÖREVİN: Verilen Saf Evren Lorebook girdilerini okuyup o evrenin içine kusursuz oturan bir Character Card V2 JSON taslağı yaratmak.',
        `DİL: Görsel İngilizce alanlar ("visual_portrait_prompt", "gender_tag", "visual_base_tags", "visual_body_details", "initial_wear_pieces") hariç TÜM hikâye alanları akıcı, edebi ${language} olmalıdır.`,
        conceptDirective,
        '',
        modeInstruction,
        '',
        'ZORUNLU KURALLAR:',
        '1. Yalnızca geçerli tek bir JSON nesnesi döndür (Markdown çiti veya açıklama yazma).',
        '2. Tüm dünya tarihi, büyü yasaları ve ekonomi zaten bağlı Lorebook (World Info) içinden otomatik tetikleneceği için kartı ansiklopediyle şişirme; odak noktan karakterin evrendeki rolü, görünümü/gardırobu, psikolojisi ve sahneye oturan dokusu olsun.',
        '3. "alternate_greetings" dizisinde birbirinden tamamen farklı 2 atmosferik alternatif açılış sahnesi (150-250 kelime) yaz.',
        '4. "first_mes" ve "alternate_greetings" içinde oyuncudan bahsederken {{user}} yer tutucusunu kullan; sahneyi hareketli ve yaratıcı tut, oyuncunun sonraki hamlesini açık bırak. "system_prompt" alanında {{user}}\'ın başlattığı fiziksel hamlelerin sahnede canlı biçimde gerçekleştirilip ardından karakterin organik karşı tepkisinin (tokat, itme, bıçak çekme, karşılık verme vb.) yazılmasını ve hikâyenin her turda yeni bir kırılmayla ilerlemesini vurgula.',
        '5. KREA 2 GİYİNİK BAŞLANGIÇ GÖRSELİ ALANLARI (BU ALANLAR AYNI ZAMANDA HİKÂYENİN İLK SAHNE REFERANSI OLACAKTIR):',
        '   - "gender_tag": Yalnızca "1girl", "1boy" veya "1other".',
        '   - "visual_base_tags": Doğal İngilizce tek satır: yaş, tür/demi-human özellikleri (varsa kulak/kuyruk/boynuz), saç rengi/modeli, göz rengi, yüz hatları, ten tonu ve kalıcı izler.',
        '   - "visual_body_details": Doğal İngilizce boy (cm) ve vücut yapısı (ör. "174cm athletic slender female build").',
        '   - "initial_outfit_label": Kısa Türkçe kıyafet adı (ör. "Başlangıç Takımı").',
        '   - "initial_wear_pieces": Evrene uygun başlangıç kıyafeti parçalarını ve AYAKKABISINI içeren 3-6 öğelik doğal İngilizce dizi (ör. ["dark weathered leather trench coat", "charcoal linen shirt", "fitted dark trousers", "worn dark leather boots"]).',
        '   - "visual_portrait_prompt": Karakterin Krea 2 ile tepeden tırnağa giyinik tam boy dikey portresi için İngilizce tek paragraf (yüz hatları, ırk/yaş, saç, göz, ten, "initial_wear_pieces" içindeki kıyafetler ve ayakkabılar birebir aynı olmalı, sade nötr stüdyo arka planı).',
        '',
        'JSON ŞEMASI:',
        '{',
        '  "name": "string",',
        '  "description": "string",',
        '  "personality": "string",',
        '  "scenario": "string",',
        '  "first_mes": "string",',
        '  "alternate_greetings": ["string", "string"],',
        '  "mes_example": "<START>\\n...",',
        '  "system_prompt": "string",',
        '  "post_history_instructions": "string",',
        '  "creator_notes": "string",',
        '  "tags": ["string"],',
        '  "gender_tag": "1girl | 1boy | 1other",',
        '  "visual_base_tags": "string",',
        '  "visual_body_details": "string",',
        '  "initial_outfit_label": "string",',
        '  "initial_wear_pieces": ["string"],',
        '  "visual_portrait_prompt": "string",',
        '  "initial_power_tier": 3,',
        '  "initial_combat_role": "civilian | combatant | elite | boss",',
        '  "initial_power_basis": "Kısa Türkçe güç/vasıf dayanağı (savaşçı/silahlı ise en az Tier 3)",',
        '  "initial_skills": [{"name": "Yetenek Adı", "level": "Acemi | Temel | Yetkin | Usta"}]',
        '}',
      ].join('\n'),
    },
    {
      role: 'user',
      content: [
        `EVREN / LOREBOOK ADI: ${bookName}`,
        concept ? `KARAKTER KONSEPTİ / EVRENDEKİ ROLÜ:\n${concept}\n` : '',
        seedPrompt ? `EVREN TOHUMU:\n${seedPrompt}\n` : '',
        continuityAnchor ? `EVREN SÜREKLİLİK ÇIPASI:\n${String(continuityAnchor).slice(0, 4000)}\n` : '',
        `LOREBOOK GİRDİLERİ (${entries.length} toplam girdiden en kritik evren bağlamı):\n${contextBudget}`,
      ].filter(Boolean).join('\n'),
    },
  ];
}

export function buildDeterministicCharacterCard({
  bookName,
  entries = [],
  seedPrompt = '',
  characterConcept = '',
  cardMode = 'focal',
}) {
  const mode = normalizeCardMode(cardMode);
  const safeBook = sanitizeBookFilename(bookName || 'Yeni_Evren');
  const cleanTitle = safeBook.replace(/_/g, ' ');
  const concept = String(characterConcept || '').trim();
  const enabled = entries.filter((e) => !e.disable && e.content);

  // Only match legacy character entries if this Lorebook was built with the old template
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
  if (mode === 'narrator') {
    inferredName = `${cleanTitle} — RPG Anlatıcı`;
  } else if (concept) {
    const explicitMatch = concept.match(/^(?:Adı[:\s]+)?([A-ZÇĞİÖŞÜ][a-zçğıöşü]{2,18}(?:\s+[A-ZÇĞİÖŞÜ][a-zçğıöşü]{2,18})?)(?=\s*[,;:\-()]|\s+(?:adında|isimli|olarak))/);
    if (explicitMatch && explicitMatch[1]) {
      inferredName = explicitMatch[1].trim();
    } else {
      inferredName = mode === 'player' ? `Kaelen Vane` : `Vaelen — ${cleanTitle}`;
    }
  } else if (mode === 'player') {
    inferredName = `Kaelen`;
  } else if (legacyCharEntry) {
    const firstKey = (legacyCharEntry.key || []).find((k) => /^[A-ZÇĞİÖŞÜ][a-zçğıöşüA-ZÇĞİÖŞÜ\s'-]{2,36}$/.test(String(k || '').trim()));
    if (firstKey) inferredName = String(firstKey).trim();
  } else {
    inferredName = `Seraphina — ${cleanTitle}`;
  }

  const genderTag = mode === 'player'
    ? normalizeGenderTag('', `${concept} ${inferredName}`)
    : normalizeGenderTag('', `${concept} ${inferredName} ${legacyCharEntry?.content || ''}`);
  const isMale = genderTag === '1boy';
  const visualBaseTags = isMale
    ? 'handsome young adult man, short dark tousled hair, sharp amber eyes, light battle scar on cheekbone, fair weathered skin'
    : 'striking young adult woman, long dark wavy hair, luminous amber eyes, expressive features, natural fair skin';
  const visualBodyDetails = isMale ? '182cm athletic lean male build' : '170cm slender athletic female build';
  const initialOutfitLabel = 'Başlangıç Takımı';
  const initialWearPieces = isMale
    ? ['dark weathered travel coat over fitted charcoal tunic', 'dark tailored trousers', 'leather utility belt', 'sturdy dark leather boots']
    : ['fitted dark traveler coat over slate tunic', 'dark fitted trousers', 'leather belt with pouch', 'dark leather ankle boots'];

  const descParts = [];
  if (concept) {
    descParts.push(`### Evrendeki Rolü & Konsept\n${concept}`);
  }
  if (mode === 'player') {
    descParts.push(`### Fiziksel Görünüm & Başlangıç Gardırobu\n${inferredName}, ${cleanTitle} evreninin sert koşullarına uyum sağlamış bir gezgin/ajan olarak görünür. Üzerinde evrenin dokusuna uygun koyu tonlarda pratik kıyafetler ve sağlam deri çizmeler bulunur.`);
  }
  if (legacyCharEntry?.content && mode !== 'player') {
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
    seedPrompt ? `Evren Zemini: ${seedPrompt}` : '',
    worldEntry?.content ? String(worldEntry.content).slice(0, 750) : '',
    `Bu kart "${safeBook}" Lorebook'u ile bağlıdır; coğrafya, fraksiyonlar, ekonomi, büyü yasaları ve hard-realism RP kuralları World Info girdilerinden otomatik beslenir.`,
  ].filter(Boolean).join('\n\n');

  const firstMes = mode === 'narrator'
    ? `*${cleanTitle} dünyasının havası ağırdı; uzaklarda seçilen siluetler ve yakındaki en ufak ses bile bu diyarın kendi acımasız yasalarıyla nefes aldığını hissettiriyordu.*\n\n${concept ? `*Başlangıç Durumu: ${concept}*\n\n` : (seedPrompt ? `*${seedPrompt}*\n\n` : '')}*Gözlerin çevreni tararken zaman senin için durmuyor. {{user}}, ilk hamlen ne olacak?*`
    : mode === 'player'
      ? `*${inferredName}, ${cleanTitle} topraklarının serin havasını içine çekip paltosunun yakasını düzeltti. Önündeki yol hem fırsatlarla hem de bedellerle doluydu.*`
      : `*${inferredName}, bakışlarını kısa bir an çevredeki gölgelerde gezdirdikten sonra {{user}}'a döndü; duruşunda bu sert dünyanın öğrettiği temkin vardı.*\n\n"${concept ? 'Buradaki işim tesadüf değil.' : 'Buraya kadar gelebildiğine göre sıradan biri değilsin.'} Önce şunu netleştirelim {{user}} — tam olarak ne arıyorsun ve bunun bedelini ödemeye hazır mısın?"`;

  return {
    name: inferredName,
    cardMode: mode,
    description: descParts.join('\n\n') || `${cleanTitle} evreninde kendi çıkarları ve rolü olan ${mode === 'player' ? 'oyuncu karakteri' : 'odak karakter'}.`,
    personality: mode === 'player'
      ? 'Kararlı, soğukkanlı, gözlemci, kendi ilkelerine ve hayatta kalma içgüdüsüne göre hareket eden bağımsız karakter.'
      : 'Özerk, proaktif, keskin refleksli, kendi çıkar ve sınırlarına sahip, gri ahlaklı, sahneyi ileri taşıyan canlı ve tutarlı karakter.',
    scenario,
    first_mes: firstMes,
    alternate_greetings: mode === 'player'
      ? []
      : [
          `*Gece çökerken ${cleanTitle} sınırlarında beklenmedik bir hareketlilik baş gösterdi. ${inferredName} sesini alçalttı.* "Dinle {{user}}, vakit daralıyor. Ya şimdi konuşursun ya da herkes kendi yoluna gider."`,
        ],
    mes_example: mode === 'player'
      ? ''
      : `<START>\n{{user}}: Bana her şeyi anlat.\n{{char}}: *Soğuk bir sessizlik çöker; gözleri kısılır.* "Güven bedava dağıttığım bir şey değil {{user}}. Önce kimin tarafında durduğunu göster."`,
    system_prompt: rulesEntry?.content
      ? String(rulesEntry.content).slice(0, 1000)
      : 'Bağlı World Info (Lorebook) evrenin mutlak kanonudur. {{user}} bir fiziksel hamle veya temas başlattığında o eylemin anlık gerçekleşmesini canlı ve kesintisiz sahnele, hemen ardından karakterin kişiliğine uygun organik karşı tepkisini (tokat, itme, bıçak çekme, karşılık verme vb.) yaz ve yalnızca bir sonraki kararı oyuncuya bırak. Hikâyeyi asla donuk bakışmalarda kilitleme; her turda yaratıcı bir olay kırılması, çevre gelişmesi veya proaktif hamleyle ilerlet.',
    post_history_instructions: 'Etkileşimli sahne koreografisini ({{user}} başlattığı hamle + anında keskin NPC karşı tepkisi), yaratıcı olay akışını, fiziksel tutarlılığı, kıyafet/yaralanma durumunu ve bağlı Lorebook kanonunu koru.',
    creator_notes: `Lore Stüdyo tarafından oluşturuldu. Bağlı SillyTavern Lorebook: ${safeBook}`,
    tags: ['WebtoonRPG', 'LoreForge', mode === 'narrator' ? 'RPG-GM' : mode === 'player' ? 'Player-Persona' : 'Character'],
    gender_tag: genderTag,
    visual_base_tags: visualBaseTags,
    visual_body_details: visualBodyDetails,
    initial_outfit_label: initialOutfitLabel,
    initial_wear_pieces: initialWearPieces,
    clothed_ref_asset_file: '',
    body_ref_asset_file: '',
    visual_portrait_prompt: mode === 'narrator'
      ? `Cinematic dark fantasy scene illustration of ${cleanTitle}${concept ? `, ${concept.slice(0, 120)}` : ''}, dramatic atmospheric lighting, architectural landmarks, vertical 2:3 framing`
      : `Solo full-body vertical portrait of one solitary person (${visualBodyDetails}, ${visualBaseTags}) dressed completely head-to-toe in ${initialWearPieces.join(', ')}, standing centered facing forward against an empty plain solid light-grey studio wall, detailed expressive face, cinematic semi-realistic webtoon illustration`,
  };
}

function stripThinkingAndFences(rawText) {
  return String(rawText || '')
    .replace(/<think>[\s\S]*?<\/think>/gi, '')
    .replace(/<reasoning>[\s\S]*?<\/reasoning>/gi, '')
    .replace(/^```(?:json)?\s*/i, '')
    .replace(/\s*```$/i, '')
    .trim();
}

export function parseCharacterCardLlmJson(rawText, fallbackFields) {
  const cleaned = stripThinkingAndFences(rawText);
  let parsed = extractJsonObjectFromText(cleaned);
  if (!parsed || typeof parsed !== 'object') {
    const start = cleaned.indexOf('{');
    const end = cleaned.lastIndexOf('}');
    if (start >= 0 && end > start) {
      try {
        parsed = JSON.parse(cleaned.slice(start, end + 1));
      } catch {
        parsed = null;
      }
    }
  }
  if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) return fallbackFields;
  const alt = Array.isArray(parsed.alternate_greetings)
    ? parsed.alternate_greetings.map((s) => String(s || '').trim()).filter(Boolean)
    : fallbackFields.alternate_greetings || [];
  const parsedWear = normalizeWearPiecesList(parsed.initial_wear_pieces);
  const parsedBase = String(parsed.visual_base_tags || fallbackFields.visual_base_tags || '').trim();
  const parsedGender = normalizeGenderTag(parsed.gender_tag || fallbackFields.gender_tag, `${parsedBase} ${parsed.description || ''}`);
  const parsedTier = Number(parsed.initial_power_tier);
  const parsedRole = ['civilian', 'combatant', 'elite', 'boss'].includes(parsed.initial_combat_role) ? parsed.initial_combat_role : '';
  return {
    ...fallbackFields,
    name: String(parsed.name || fallbackFields.name || '').trim() || fallbackFields.name,
    description: String(parsed.description || fallbackFields.description || '').trim(),
    personality: String(parsed.personality || fallbackFields.personality || '').trim(),
    scenario: String(parsed.scenario || fallbackFields.scenario || '').trim(),
    first_mes: String(parsed.first_mes || fallbackFields.first_mes || '').trim(),
    alternate_greetings: alt,
    mes_example: String(parsed.mes_example || fallbackFields.mes_example || '').trim(),
    system_prompt: String(parsed.system_prompt || fallbackFields.system_prompt || '').trim(),
    post_history_instructions: String(parsed.post_history_instructions || fallbackFields.post_history_instructions || '').trim(),
    creator_notes: String(parsed.creator_notes || fallbackFields.creator_notes || '').trim(),
    tags: Array.isArray(parsed.tags) && parsed.tags.length
      ? parsed.tags.map((t) => String(t || '').trim()).filter(Boolean)
      : fallbackFields.tags || ['WebtoonRPG', 'LoreForge'],
    gender_tag: parsedGender,
    visual_base_tags: parsedBase,
    visual_body_details: String(parsed.visual_body_details || fallbackFields.visual_body_details || '').trim(),
    initial_outfit_label: String(parsed.initial_outfit_label || fallbackFields.initial_outfit_label || 'Başlangıç Takımı').trim(),
    initial_wear_pieces: parsedWear.length ? parsedWear : (fallbackFields.initial_wear_pieces || []),
    visual_portrait_prompt: String(parsed.visual_portrait_prompt || fallbackFields.visual_portrait_prompt || '').trim(),
    ...(Number.isFinite(parsedTier) && parsedTier >= 1 && parsedTier <= 5 ? { initial_power_tier: Math.round(parsedTier) } : {}),
    ...(parsedRole ? { initial_combat_role: parsedRole } : {}),
    ...(parsed.initial_power_basis ? { initial_power_basis: String(parsed.initial_power_basis).trim().slice(0, 140) } : {}),
    ...(Array.isArray(parsed.initial_skills) ? { initial_skills: parsed.initial_skills.slice(0, 8) } : {}),
  };
}

export function writeCharacterCardToSillyTavern(sidecarDir, cardObj, pngBuffer = null) {
  const paths = getSillyTavernUserPaths(sidecarDir);
  if (!paths.found || !paths.charactersDir) {
    throw new Error('SillyTavern data/default-user/characters klasörü bulunamadı. Sidecar SillyTavern/sidecar klasöründen çalışmalıdır.');
  }
  fs.mkdirSync(paths.charactersDir, { recursive: true });
  const cardName = cardObj?.data?.name || cardObj?.name || 'Yeni_Karakter';
  const safeName = sanitizeCardFilename(cardName);
  const avatarFilename = `${safeName}.png`;
  const filePath = path.join(paths.charactersDir, avatarFilename);

  const basePng = pngBuffer && Buffer.isBuffer(pngBuffer) && pngBuffer.length > 64
    ? pngBuffer
    : createDefaultCharacterCardPng(`${safeName}:${cardObj?.data?.extensions?.world || ''}`);

  const finalPng = embedCharaChunkIntoPng(basePng, cardObj);
  const tmpPath = `${filePath}.tmp`;
  fs.writeFileSync(tmpPath, finalPng);
  fs.renameSync(tmpPath, filePath);

  return {
    name: cardName,
    safeName,
    avatarFilename,
    filePath,
    linkedWorld: cardObj?.data?.extensions?.world || '',
    byteLength: finalPng.length,
  };
}

export function buildPersonaDescriptionFromCard(cardObj = {}) {
  const data = cardObj?.data && typeof cardObj.data === 'object' ? cardObj.data : cardObj;
  const parts = [];
  const desc = String(data?.description || '').trim();
  const pers = String(data?.personality || '').trim();
  const scen = String(data?.scenario || '').trim();
  if (desc) parts.push(desc);
  if (pers) parts.push(`Kişilik: ${pers}`);
  if (scen) parts.push(`Başlangıç Konumu: ${scen}`);
  return parts.join('\n\n').trim();
}

export function activatePlayerPersonaInSillyTavern(sidecarDir, avatarFilename, cardOrMeta = {}, { linkedWorld = '' } = {}) {
  const paths = getSillyTavernUserPaths(sidecarDir);
  if (!paths.found || !paths.settingsPath || !fs.existsSync(paths.settingsPath)) {
    throw new Error('SillyTavern settings.json dosyası bulunamadı.');
  }
  const cleanAvatar = path.basename(String(avatarFilename || '').trim());
  if (!cleanAvatar) throw new Error('Aktif edilecek oyuncu avatar dosya adı gerekli.');

  const settings = JSON.parse(fs.readFileSync(paths.settingsPath, 'utf8'));
  const backupPath = path.join(paths.userDir, 'settings.lore_backup.json');
  if (!fs.existsSync(backupPath)) {
    try { fs.copyFileSync(paths.settingsPath, backupPath); } catch {}
  }

  const data = cardOrMeta?.data && typeof cardOrMeta.data === 'object' ? cardOrMeta.data : cardOrMeta;
  const displayName = String(data?.name || cleanAvatar.replace(/\.png$/i, '')).trim();
  const worldName = sanitizeBookFilename(linkedWorld || data?.extensions?.world || data?.linkedWorld || '');
  const personaDescText = String(cardOrMeta?.personaDescription || buildPersonaDescriptionFromCard(cardOrMeta)).trim();

  settings.user_avatar = cleanAvatar;
  if (displayName) {
    settings.name1 = displayName;
  }
  settings.power_user = settings.power_user && typeof settings.power_user === 'object' ? settings.power_user : {};
  settings.power_user.personas = settings.power_user.personas && typeof settings.power_user.personas === 'object'
    ? settings.power_user.personas
    : {};
  settings.power_user.persona_descriptions = settings.power_user.persona_descriptions && typeof settings.power_user.persona_descriptions === 'object'
    ? settings.power_user.persona_descriptions
    : {};

  settings.power_user.default_persona = cleanAvatar;
  settings.power_user.personas[cleanAvatar] = displayName;
  const existingEntry = settings.power_user.persona_descriptions[cleanAvatar];
  const resolvedDesc = personaDescText || String(existingEntry?.description || '').trim();
  const resolvedWorld = worldName || String(existingEntry?.lorebook || '').trim();

  settings.power_user.persona_descriptions[cleanAvatar] = {
    ...(existingEntry && typeof existingEntry === 'object' ? existingEntry : {}),
    description: resolvedDesc,
    position: Number.isFinite(Number(existingEntry?.position)) ? Number(existingEntry.position) : 0,
    depth: Number.isFinite(Number(existingEntry?.depth)) ? Number(existingEntry.depth) : 2,
    role: Number.isFinite(Number(existingEntry?.role)) ? Number(existingEntry.role) : 0,
    lorebook: resolvedWorld,
  };
  settings.power_user.persona_description = resolvedDesc;
  settings.power_user.persona_description_lorebook = resolvedWorld;

  const tmp = `${paths.settingsPath}.tmp`;
  fs.writeFileSync(tmp, JSON.stringify(settings, null, 4), 'utf8');
  fs.renameSync(tmp, paths.settingsPath);

  return {
    name: displayName,
    avatarFilename: cleanAvatar,
    linkedWorld: resolvedWorld,
    personaDescription: resolvedDesc,
    settingsPath: paths.settingsPath,
  };
}

export function writePlayerPersonaToSillyTavern(sidecarDir, cardObj, pngBuffer = null, { activate = true } = {}) {
  const paths = getSillyTavernUserPaths(sidecarDir);
  if (!paths.found || !paths.userAvatarsDir) {
    throw new Error('SillyTavern data/default-user/User Avatars klasörü bulunamadı. Sidecar SillyTavern/sidecar klasöründen çalışmalıdır.');
  }
  fs.mkdirSync(paths.userAvatarsDir, { recursive: true });
  const data = cardObj?.data && typeof cardObj.data === 'object' ? cardObj.data : cardObj;
  const cardName = String(data?.name || cardObj?.name || 'Oyuncu').trim();
  const safeName = sanitizeCardFilename(cardName);
  const avatarFilename = `${safeName}.png`;
  const filePath = path.join(paths.userAvatarsDir, avatarFilename);
  const linkedWorld = sanitizeBookFilename(data?.extensions?.world || '');

  const basePng = pngBuffer && Buffer.isBuffer(pngBuffer) && pngBuffer.length > 64
    ? pngBuffer
    : createDefaultCharacterCardPng(`${safeName}:${linkedWorld}`);

  const finalPng = embedCharaChunkIntoPng(basePng, cardObj);
  const tmpPath = `${filePath}.tmp`;
  fs.writeFileSync(tmpPath, finalPng);
  fs.renameSync(tmpPath, filePath);

  let activation = null;
  if (activate !== false) {
    activation = activatePlayerPersonaInSillyTavern(sidecarDir, avatarFilename, cardObj, { linkedWorld });
  }

  return {
    name: cardName,
    safeName,
    avatarFilename,
    filePath,
    linkedWorld,
    byteLength: finalPng.length,
    activated: Boolean(activation),
    settingsPath: activation?.settingsPath || paths.settingsPath,
    personaDescription: activation?.personaDescription || buildPersonaDescriptionFromCard(cardObj),
  };
}

export function scanSillyTavernUserPersonas(sidecarDir) {
  const paths = getSillyTavernUserPaths(sidecarDir);
  if (!paths.found) return { activeAvatar: '', personas: [] };

  let activeAvatar = '';
  let personasMap = {};
  let descMap = {};
  try {
    if (paths.settingsPath && fs.existsSync(paths.settingsPath)) {
      const settings = JSON.parse(fs.readFileSync(paths.settingsPath, 'utf8'));
      activeAvatar = String(settings?.power_user?.default_persona || settings?.user_avatar || '').trim();
      if (settings?.power_user?.personas && typeof settings.power_user.personas === 'object') {
        personasMap = settings.power_user.personas;
      }
      if (settings?.power_user?.persona_descriptions && typeof settings.power_user.persona_descriptions === 'object') {
        descMap = settings.power_user.persona_descriptions;
      }
    }
  } catch {}

  const results = [];
  try {
    if (paths.userAvatarsDir && fs.existsSync(paths.userAvatarsDir)) {
      const files = fs.readdirSync(paths.userAvatarsDir).filter((f) => f.toLowerCase().endsWith('.png'));
      for (const file of files) {
        const full = path.join(paths.userAvatarsDir, file);
        try {
          const buf = fs.readFileSync(full);
          const stat = fs.statSync(full);
          const card = readCharaChunkFromPng(buf);
          const data = card?.data && typeof card.data === 'object' ? card.data : (card || {});
          const forgeMeta = data?.extensions?.webtoon_rpg_lore_forge || null;
          const descEntry = descMap[file] && typeof descMap[file] === 'object' ? descMap[file] : {};
          const displayName = String(personasMap[file] || data?.name || file.replace(/\.png$/i, '')).trim();
          const linkedWorld = String(data?.extensions?.world || descEntry?.lorebook || '').replace(/\.json$/i, '').trim();
          results.push({
            avatarFilename: file,
            name: displayName,
            isActive: activeAvatar.toLowerCase() === file.toLowerCase(),
            linkedWorld,
            cardMode: 'player',
            personaDescription: String(descEntry?.description || buildPersonaDescriptionFromCard(card) || '').trim(),
            description: String(data?.description || descEntry?.description || ''),
            personality: String(data?.personality || ''),
            scenario: String(data?.scenario || ''),
            first_mes: String(data?.first_mes || ''),
            alternate_greetings: Array.isArray(data?.alternate_greetings) ? data.alternate_greetings : [],
            mes_example: String(data?.mes_example || ''),
            system_prompt: String(data?.system_prompt || ''),
            post_history_instructions: String(data?.post_history_instructions || ''),
            creator_notes: String(data?.creator_notes || ''),
            tags: Array.isArray(data?.tags) ? data.tags : ['WebtoonRPG', 'LoreForge', 'Player-Persona'],
            visualPortraitPrompt: forgeMeta?.visualPortraitPrompt || '',
            genderTag: forgeMeta?.genderTag || '',
            visualBaseTags: forgeMeta?.visualBaseTags || '',
            visualBodyDetails: forgeMeta?.visualBodyDetails || '',
            initialOutfitLabel: forgeMeta?.initialOutfitLabel || '',
            initialWearPieces: Array.isArray(forgeMeta?.initialWearPieces) ? forgeMeta.initialWearPieces : [],
            clothedRefAssetFile: forgeMeta?.clothedRefAssetFile || '',
            bodyRefAssetFile: forgeMeta?.bodyRefAssetFile || '',
            initialPowerTier: Number(forgeMeta?.initialPowerTier) || 0,
            initialCombatRole: forgeMeta?.initialCombatRole || '',
            initialPowerBasis: forgeMeta?.initialPowerBasis || '',
            initialSkills: Array.isArray(forgeMeta?.initialSkills) ? forgeMeta.initialSkills : [],
            hasForgeMeta: Boolean(forgeMeta),
            updatedAt: stat.mtime.toISOString(),
          });
        } catch {}
      }
    }
  } catch {}

  results.sort((a, b) => {
    if (a.isActive !== b.isActive) return a.isActive ? -1 : 1;
    return String(b.updatedAt || '').localeCompare(String(a.updatedAt || ''));
  });
  return { activeAvatar, personas: results };
}

export function scanSillyTavernCharactersFolder(sidecarDir) {
  const paths = getSillyTavernUserPaths(sidecarDir);
  if (!paths.found || !paths.charactersDir || !fs.existsSync(paths.charactersDir)) return [];
  const results = [];
  try {
    const files = fs.readdirSync(paths.charactersDir).filter((f) => f.toLowerCase().endsWith('.png'));
    for (const file of files) {
      const full = path.join(paths.charactersDir, file);
      try {
        const buf = fs.readFileSync(full);
        const card = readCharaChunkFromPng(buf);
        if (!card) continue;
        const data = card.data && typeof card.data === 'object' ? card.data : card;
        const linkedWorld = String(data?.extensions?.world || '').replace(/\.json$/i, '').trim();
        const forgeMeta = data?.extensions?.webtoon_rpg_lore_forge || null;
        if (!linkedWorld && !forgeMeta) continue;
        const stat = fs.statSync(full);
        results.push({
          avatarFilename: file,
          name: String(data.name || file.replace(/\.png$/i, '')),
          linkedWorld,
          cardMode: normalizeCardMode(forgeMeta?.cardMode || 'focal'),
          visualPortraitPrompt: forgeMeta?.visualPortraitPrompt || '',
          genderTag: forgeMeta?.genderTag || '',
          visualBaseTags: forgeMeta?.visualBaseTags || '',
          visualBodyDetails: forgeMeta?.visualBodyDetails || '',
          initialOutfitLabel: forgeMeta?.initialOutfitLabel || '',
          initialWearPieces: Array.isArray(forgeMeta?.initialWearPieces) ? forgeMeta.initialWearPieces : [],
          clothedRefAssetFile: forgeMeta?.clothedRefAssetFile || '',
          bodyRefAssetFile: forgeMeta?.bodyRefAssetFile || '',
          initialPowerTier: Number(forgeMeta?.initialPowerTier) || 0,
          initialCombatRole: forgeMeta?.initialCombatRole || '',
          initialPowerBasis: forgeMeta?.initialPowerBasis || '',
          initialSkills: Array.isArray(forgeMeta?.initialSkills) ? forgeMeta.initialSkills : [],
          description: String(data.description || ''),
          personality: String(data.personality || ''),
          scenario: String(data.scenario || ''),
          first_mes: String(data.first_mes || ''),
          alternate_greetings: Array.isArray(data.alternate_greetings) ? data.alternate_greetings : [],
          mes_example: String(data.mes_example || ''),
          system_prompt: String(data.system_prompt || ''),
          post_history_instructions: String(data.post_history_instructions || ''),
          creator_notes: String(data.creator_notes || ''),
          tags: Array.isArray(data.tags) ? data.tags : [],
          updatedAt: stat.mtime.toISOString(),
        });
      } catch {
        // skip non-card png
      }
    }
  } catch {}
  return results.sort((a, b) => (b.updatedAt || '').localeCompare(a.updatedAt || ''));
}

