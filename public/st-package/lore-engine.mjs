/**
 * Webtoon RPG Studio — Sidecar Lore Forge & SillyTavern World Info Engine (v7.4.0)
 * Pure ESM JavaScript module for local Windows Sidecar & SillyTavern integration.
 * Handles multi-part unlimited-output Lore Bible generation, SillyTavern worlds/*.json
 * compilation, settings.json globalSelect activation, and trigger simulation.
 */

import fs from 'node:fs';
import path from 'node:path';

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
    name: 'Master Omnibus Lore Bible (10 Kısım · 50 Madde)',
    description: '7 disiplinli, klinik psikoloji, siyasi iktisat, sert büyü/dövüş mekaniği ve hardcore RP anayasası içeren tam kapsamlı Omnibus rehberi.',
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
    if (/^#{1,4}\s+/.test(trimmed) && /(?:KISIM|BÖLÜM|BOLUM|PART|CHAPTER|SECTION|FAZ|AŞAMA)\s*\d+/i.test(trimmed)) {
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
      if (/^(?:KISIM|BÖLÜM|BOLUM|PART|CHAPTER|SECTION)\s*\d+/i.test(trimmed)) headingIndices.push(i);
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
    const isConstitution = /anayasa|rp motor|oyun yöneticisi|özerklik|kurallar|constitution|gm rule/i.test(lower);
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

export function buildOutlineMessages({ worldTitle, seedPrompt, guideText, language = 'Türkçe' }) {
  const { preamble, sections } = parseGuideStructure(guideText);
  const sectionList = sections.map((s, i) => `${i + 1}. ${s.title}`).join('\n');
  return [
    {
      role: 'system',
      content: [
        preamble || 'Sen ödüllü bir dünya inşası baş mimarı ve hardcore RP oyun yöneticisisin.',
        '',
        'GÖREV: Aşağıdaki başlangıç tohumundan yola çıkarak tüm kısımlar boyunca %100 kanon tutarlılığı sağlayacak "EVREN İSKELETİ VE SÜREKLİLİK ÇIPASI (CONTINUITY ANCHOR)" belgesini oluştur.',
        `DİL: ${language}.`,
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
        `EVREN / LOREBOOK BAŞLIĞI: ${worldTitle || '(Otomatik çarpıcı bir başlık öner)'}`,
        'BAŞLANGIÇ TOHUMU (SEED PROMPT):',
        seedPrompt,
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
    '- Bu kısım altındaki TÜM maddeleri eksiksiz, ayrıntılı, edebi yoğunluğu yüksek, somut isimler, sayılar, psikolojik alt metinler ve duyusal detaylarla yaz.',
    '- ASLA özetleme yapma, ASLA madde atlama, ASLA "diğer kısımlarda anlatıldığı gibi" veya "vb." diyerek geçiştirme.',
    '- Süreklilik Çıpasındaki özel isimler, tarihler, fiziksel tanımlar ve kıyafetlerle %100 uyumlu kal.',
    `- Yazım dili: ${language}. Yalnızca saf, zengin lore içeriğini yaz; giriş/kapanış sohbeti veya düşünme bloğu ekleme.`,
  ].join('\n');

  const userLines = [
    `EVREN: ${worldTitle}`,
    `BAŞLANGIÇ TOHUMU: ${seedPrompt}`,
    '',
    '=== SÜREKLİLİK ÇIPASI (KANON SÖZLÜĞÜ) ===',
    continuityAnchor || '(Çıpa henüz oluşturulmadı — başlangıç tohumuna sadık kal.)',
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
      'GÖREV: Yukarıdaki taslaktaki hiçbir detayı silmeden her maddeye daha fazla somut örnek, duyusal detay, psikolojik/politik alt metin, somut isim/mekanik ve RP sırasında kullanılabilir diyalog/sahne kancası ekleyerek yeniden ve eksiksiz yaz.'
    );
  } else {
    userLines.push(
      '',
      'GÖREV: Bu kısmın her maddesini kendi alt başlığıyla uzun, derin, akıcı ve RP oynanışına doğrudan hizmet edecek somut detaylarla eksiksiz yaz.'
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
        'Sen bir Lore Kanon Editörüsün. Verilen kısımdan 2 bölüm çıkar: (1) "ÖZET:" altında 6-8 maddelik yoğun kanon özeti, (2) "YENİ KANON EKLERİ:" altında bu kısımda yeni tanıtılan özel isimler, kurallar, fiyatlar, fraksiyonlar, NPC isimleri ve sırların kısa listesi. Sadece bu iki başlığı Türkçe yaz.',
    },
    {
      role: 'user',
      content: `MEVCUT ÇIPA:\n${String(currentAnchor || '').slice(0, 3000)}\n\nYENİ TAMAMLANAN KISIM (${partTitle}):\n${String(partContent || '').slice(0, 14000)}`,
    },
  ];
}

export function normalizeSillyTavernEntry(raw = {}, uidFallback = 0) {
  const uid = Number.isFinite(Number(raw.uid)) ? Math.max(0, Math.floor(Number(raw.uid))) : uidFallback;
  const parseKeys = (val) => {
    if (Array.isArray(val)) return val.map((k) => String(k || '').trim()).filter(Boolean);
    if (typeof val === 'string') return val.split(/[,;\n]/).map((k) => k.trim()).filter(Boolean);
    return [];
  };
  const key = parseKeys(raw.key ?? raw.keys);
  const keysecondary = parseKeys(raw.keysecondary ?? raw.secondary_keys);
  const posNum = Number(raw.position);
  const position = Number.isFinite(posNum) && posNum >= 0 && posNum <= 7 ? Math.floor(posNum) : 1;
  const logicNum = Number(raw.selectiveLogic);
  const selectiveLogic = Number.isFinite(logicNum) && logicNum >= 0 && logicNum <= 3 ? Math.floor(logicNum) : 0;
  const roleNum = Number(raw.role);
  const parsedRole = Number.isFinite(roleNum) && roleNum >= 0 && roleNum <= 2 ? Math.floor(roleNum) : 0;
  const role = position === 4 ? parsedRole : (raw.role === null || raw.role === undefined ? null : parsedRole);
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
  const fenced = text.match(/```(?:json)?\s*([\s\S]*?)```/i);
  const candidate = fenced ? fenced[1].trim() : text;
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
    const clean = tok.replace(/[^a-zA-ZçğıöşüÇĞİÖŞÜ0-9'-]/g, '').trim();
    if (clean.length < 3) return;
    const low = clean.toLocaleLowerCase('tr-TR');
    if (TR_STOPWORDS.has(low)) return;
    keys.add(low);
  };
  for (const w of String(title || '').split(/\s+/)) addToken(w);
  const properMatches = String(content || '').match(/(?<=\s)[A-ZÇĞİÖŞÜ][a-zçğıöşü]{2,}/g) || [];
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
        role: 0,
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
  if (!stRoot) return { found: false, stRoot: null, userDir: null, worldsDir: null, settingsPath: null };
  const userDir = path.join(stRoot, 'data', 'default-user');
  const worldsDir = path.join(userDir, 'worlds');
  const settingsPath = path.join(userDir, 'settings.json');
  return { found: true, stRoot, userDir, worldsDir, settingsPath };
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
