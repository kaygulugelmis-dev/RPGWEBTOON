import { normTxt, clampNum, escapeRegex, buildUnicodeWordRe, HONORIFIC_PREFIX_RE } from './utils.mjs';
import { ANY_GARMENT_RE, CHAR_NUDE_RE } from './garments.mjs';

export function inferGenderTag(baseTags, explicit = '') {
  if (explicit) {
    const g = String(explicit).trim().toLowerCase();
    if (['1girl', '1boy', '1other'].includes(g)) return g;
    if (/female|woman|girl|kad[ıi]n|k[ıi]z/.test(g)) return '1girl';
    if (/male|man|boy|erkek|adam/.test(g)) return '1boy';
  }
  const low = String(baseTags || '').toLowerCase();
  if (/(?<![\p{L}\p{N}_])(?:woman|girl|female|lady|maiden|queen|princess|witch|breasts|cleavage|kad[ıi]n|k[ıi]z|krali[çc]e|prenses|cad[ıi]|han[ıi]m)(?![\p{L}\p{N}_])/iu.test(low)) return '1girl';
  if (/(?<![\p{L}\p{N}_])(?:man|boy|male|gentleman|king|prince|beard|stubble|erkek|adam|kral|prens)(?![\p{L}\p{N}_])/iu.test(low)) return '1boy';
  return '1other';
}

export const inferNoun = (g, base = '') => {
  const s = (g || inferGenderTag(base)).toLowerCase();
  return s.includes('girl') ? 'woman' : s.includes('boy') ? 'man' : 'person';
};

export const XP_TIER_THRESHOLDS = { 1: 100, 2: 250, 3: 600, 4: 1200, 5: 0 };
export function getXpThresholdForTier(tier) {
  const t = Math.round(clampNum(tier, 1, 5, 2));
  return XP_TIER_THRESHOLDS[t] ?? 0;
}

export const VALID_SKILL_MASTERIES = ['Acemi', 'Temel', 'Yetkin', 'Usta'];
export function normalizeSkillsList(raw) {
  if (!Array.isArray(raw)) return [];
  const out = [];
  const seen = new Set();
  for (const it of raw) {
    if (!it) continue;
    const name = typeof it === 'string' ? normTxt(it).slice(0, 48) : normTxt(it.name || '').slice(0, 48);
    if (!name || seen.has(name.toLowerCase())) continue;
    seen.add(name.toLowerCase());
    const cat = typeof it === 'object' && ['combat', 'magic', 'stealth', 'craft', 'social', 'survival', 'general'].includes(it.category)
      ? it.category
      : 'general';
    const rawMast = typeof it === 'object' ? (it.mastery || it.level || '') : '';
    const mast = VALID_SKILL_MASTERIES.includes(rawMast) ? rawMast : 'Temel';
    out.push({
      name,
      category: cat,
      mastery: mast,
      level: mast,
      practice_xp: typeof it === 'object' ? Math.max(0, Math.round(Number(it.practice_xp) || 0)) : 0,
      learned_turn: typeof it === 'object' ? Math.max(0, Math.round(Number(it.learned_turn) || 0)) : 0,
      source: typeof it === 'object' ? normTxt(it.source || '').slice(0, 48) : '',
      note: typeof it === 'object' ? normTxt(it.note || '').slice(0, 120) : '',
    });
    if (out.length >= 16) break;
  }
  return out;
}

export function normalizeXpLog(raw) {
  if (!Array.isArray(raw)) return [];
  return raw
    .filter((x) => x && typeof x === 'object' && String(x.reason || '').trim())
    .slice(-24)
    .map((x) => ({
      turn: Math.max(0, Math.round(Number(x.turn) || 0)),
      delta: Math.round(Number(x.delta) || 0),
      reason: normTxt(x.reason || '').slice(0, 140),
      category: normTxt(x.category || 'training').slice(0, 32),
      status: ['awarded', 'rejected', 'level_up', 'skill_up'].includes(x.status) ? x.status : 'awarded',
    }));
}

export function findCanonicalCharKey(chars, raw) {
  if (!chars || !raw) return null;
  const clean = String(raw)
    .trim()
    .replace(/['’](?:n[ıiuü]n|[ıiuü]n|y?[ea]|y?[ıiuü]|d[ea]n?|t[ea]n?)$/i, '');
  if (!clean) return null;
  if (chars[clean]) return clean;
  const norm = (s) => String(s || '').toLowerCase().replace(/[\s_-]+/g, '');
  const t = norm(clean);
  for (const k of Object.keys(chars)) if (norm(k) === t) return k;
  const cleanTokens = clean.split(/[\s_-]+/).map((w) => w.toLowerCase()).filter(Boolean);
  const fw = cleanTokens[0] || '';
  if (fw.length >= 3 && !HONORIFIC_PREFIX_RE.test(fw)) {
    const m = Object.keys(chars).filter((k) => {
      const kTokens = k.split(/[\s_-]+/).map((w) => w.toLowerCase()).filter(Boolean);
      const kw = kTokens[0] || '';
      if (kw !== fw) return false;
      if (cleanTokens.length > 1 && kTokens.length > 1 && cleanTokens[1] !== kTokens[1]) return false;
      return true;
    });
    if (m.length === 1) return m[0];
  }
  return null;
}

export function extractCharacterFocusedSnippet(fullText = '', charName = '') {
  const txt = String(fullText || '');
  if (!txt) return '';
  const cleanName = String(charName || '').replace(/[_-]+/g, ' ').trim();
  if (!cleanName) return txt.slice(0, 600);
  const firstWord = cleanName.split(/\s+/)[0];
  if (!firstWord || firstWord.length < 2) return txt.slice(0, 600);
  const re = buildUnicodeWordRe(escapeRegex(firstWord), 'iu');
  const lines = txt.split(/(?<=[.!?\n])\s+/).filter((seg) => re.test(seg));
  return lines.join(' ').slice(0, 800);
}

export function buildCharNameMatcher(charName = '') {
  const clean = String(charName || '').replace(/[_-]+/g, ' ').trim();
  if (!clean) return null;
  const parts = clean.split(/\s+/).filter((w) => w.length >= 2);
  if (!parts.length) return null;
  const fullPat = parts.map(escapeRegex).join('\\s+');
  const firstUsable = parts.length > 1 && !HONORIFIC_PREFIX_RE.test(parts[0]) && parts[0].length >= 3
    ? escapeRegex(parts[0])
    : '';
  const pattern = firstUsable ? `(?:${fullPat}|${firstUsable})` : fullPat;
  return buildUnicodeWordRe(pattern, 'giu');
}

export function isCharExplicitlyNudeInText(charName, text = '') {
  const raw = String(text || '').trim();
  if (!raw || !charName) return false;
  const clauses = raw.split(/(?<=[.!?\n,;])\s+|(?:\bama\b|\bfakat\b|\bbut\b|\bwhile\b)/i);
  for (const sent of clauses) {
    if (!CHAR_NUDE_RE.test(sent)) continue;
    if (/\b(?:still\s+(?:clothed|dressed)|keeps?\s+(?:his|her|their)\s+clothes|fully\s+clothed|not\s+(?:naked|nude))\b|hala\s+giyinik|k[ıi]yafetlerini\s+[çc][ıi]karmad[ıi]/i.test(sent)) {
      continue;
    }
    const nameRe = buildCharNameMatcher(charName);
    if (!nameRe) continue;
    let m;
    while ((m = nameRe.exec(sent)) !== null) {
      const idx = m.index;
      const afterName = sent.slice(idx + m[0].length);
      const beforeName = sent.slice(0, idx);
      const isObserverCase = /^['’]?(?:[ıiuü]n|n[ıiuü]n|e|a|ye|ya|de|da|te|ta|den|dan|ten|tan)\b/iu.test(afterName)
        && !/^['’]?(?:[ıiuü]n|n[ıiuü]n)\s+(?:k[ıi]yafet|giysi|elbise|z[ıi]rh|v[üu]cud|beden)/i.test(afterName);
      if (isObserverCase && CHAR_NUDE_RE.test(beforeName)) continue;
      const fwdWindow = sent.slice(idx, idx + m[0].length + 80);
      const backWindow = sent.slice(Math.max(0, idx - 40), idx + m[0].length);
      if (CHAR_NUDE_RE.test(fwdWindow) || CHAR_NUDE_RE.test(backWindow)) {
        return true;
      }
    }
  }
  return false;
}

const EXPLICIT_LEAVE_RE = /(?:odadan\s+(?:[çc][ıi]kt[ıi]|ayr[ıi]ld[ıi]|uzakla[şs]t[ıi])|kap[ıi]dan\s+[çc][ıi]kt[ıi]|handan\s+[çc][ıi]kt[ıi]|yanlar[ıi]ndan\s+(?:ayr[ıi]ld[ıi]|uzakla[şs]t[ıi])|ortamdan\s+ayr[ıi]ld[ıi]|[çc]ekip\s+gitti|ko[şs]arak\s+ka[çc]t[ıi]|h[ıi]zla\s+uzakla[şs]t[ıi]|geride\s+b[ıi]rak[ıi]p\s+gitti|\b(?:left\s+the\s+room|walked\s+out|stepped\s+out|walked\s+away|left\s+them|departed|stormed\s+out|ran\s+away|fled\s+the\s+room|went\s+upstairs|teleported\s+away)\b)/i;

export function didCharacterExplicitlyLeave(charName, storyContext = '') {
  const raw = String(storyContext || '').trim();
  if (!raw || !charName) return false;
  const sentences = raw.split(/(?<=[.!?\n])\s+/);
  for (const sent of sentences) {
    if (!EXPLICIT_LEAVE_RE.test(sent)) continue;
    const nameRe = buildCharNameMatcher(charName);
    if (!nameRe) continue;
    let m;
    while ((m = nameRe.exec(sent)) !== null) {
      const beforeName = sent.slice(Math.max(0, m.index - 24), m.index);
      const afterName = sent.slice(m.index + m[0].length);
      if (/\b(?:from|away\s+from|leaving|behind)\s+$/i.test(beforeName)) continue;
      if (/^['’]?(?:[ıiuü]n|n[ıiuü]n)\s+(?:yan[ıi]ndan|odadan|evden)/i.test(afterName)) continue;
      return true;
    }
  }
  return false;
}

export function extractHairPhrase(text) {
  const m = normTxt(text).match(/\b(?:(?:very\s+long|waist-length|shoulder-length|chin-length|short|long|flowing|silky|spiky|messy|wavy|curly|straight|braided|tousled|tied)\s+){0,3}(?:jet[\s-]*black|raven|black|ash[\s-]*blonde|golden[\s-]*blonde|platinum[\s-]*blonde|dirty[\s-]*blonde|blonde|crimson[\s-]*red|fiery[\s-]*red|red|auburn|copper|ginger|chestnut[\s-]*brown|dark[\s-]*brown|light[\s-]*brown|brunette|brown|silver[\s-]*white|snow[\s-]*white|silver|white|grey|gray|violet|purple|pink|blue|green|dark)\s+(?:wavy\s+|curly\s+|straight\s+|messy\s+)?hair\b/i);
  return m ? normTxt(m[0]) : '';
}

export function extractEyePhrase(text) {
  const m = normTxt(text).match(/\b(?:(?:piercing|sharp|bright|luminous|warm|cold|expressive|narrow|soft|glowing|vivid|deep|pale)\s+){0,2}(?:heterochromatic|ice[\s-]*blue|sky[\s-]*blue|ocean[\s-]*blue|blue|emerald[\s-]*green|emerald|green|amber|golden|gold|hazel|dark[\s-]*brown|brown|crimson|red|violet|purple|silver|grey|gray|black|yellow|orange)\s+eyes?\b/i);
  return m ? normTxt(m[0]) : '';
}

export function extractIdentityAnchorTags(baseTags, fantasy = null) {
  const raw = normTxt(baseTags || '');
  if (!raw) return '';
  const identitySegRe = /\b(?:hair|locks|braids?|ponytail|pigtails|twin-?tails|bun|bangs|fringe|bob|curls?|mane|eyes?|irises?|pupils?|gaze|heterochromia|skin|complexion|freckles|scar|scars|tattoo|mole|beard|stubble|mustache|glasses|monocle|ears?|tail|horns?|wings?|fangs?|tusks?|scales?|antlers?|claws?|cybernetic|prosthetic|chrome|metallic|visor|android|cyborg|halo)\b/i;
  const redundantBuildRe = /^\s*(?:\d+\s*cm|tall|short|petite|slender|athletic|muscular|proportional|young\s+adult|adult|man|woman|girl|boy|female|male|\d+\s*years?\s*old)\s*$/i;
  const fantasyList = Array.isArray(fantasy?.traits) ? fantasy.traits.map((t) => t.toLowerCase()) : [];

  const parts = raw.split(/[,;]+/).map(normTxt).filter(Boolean);
  const kept = [];
  const pushClean = (seg) => {
    const cleanClause = normTxt(String(seg || '').replace(/\s+\b(?:wearing|dressed\s+in|clad\s+in|in\s+a)\b[^,;.]*$/i, ''));
    if (!cleanClause || redundantBuildRe.test(cleanClause)) return;
    if (ANY_GARMENT_RE.test(cleanClause) && !identitySegRe.test(cleanClause)) return;
    const low = cleanClause.toLowerCase();
    if (fantasyList.some((ft) => ft === low || (low.length <= ft.length + 2 && ft.includes(low)))) return;
    if (!kept.some((k) => k.toLowerCase() === low || k.toLowerCase().includes(low))) kept.push(cleanClause);
  };

  for (const part of parts) {
    if (identitySegRe.test(part)) pushClean(part);
  }
  const hairFallback = extractHairPhrase(raw);
  const eyeFallback = extractEyePhrase(raw);
  if (hairFallback && !kept.some((k) => /\bhair\b/i.test(k))) pushClean(hairFallback);
  if (eyeFallback && !kept.some((k) => /\beyes?\b/i.test(k))) pushClean(eyeFallback);

  return kept.join(', ');
}

export function getHeightProfile(c) {
  const isM = String(c?.gender_tag || '').includes('boy');
  const bodyOnly = String(c?.body_sheet?.body_tags || '');
  const s = `${bodyOnly} ${c?.base_tags || ''}`;
  const cmM = s.match(/(?:^|[\s,.;:()-])([89]\d|1\d\d|2[0-6]\d)\s*(?:cm|santim)\b/i);
  const mM = !cmM ? s.match(/(?:^|[\s,.;:()-])(1[.,]([2-9]\d)|2[.,]([0-5]\d))\s*(?:m\b|metre|meter|boyunda|tall)/i) : null;
  let cm = cmM ? parseInt(cmM[1], 10) : mM ? Math.round(parseFloat(mM[1].replace(',', '.')) * 100) : null;
  if (!cm) {
    const heightSafe = s.replace(/\bshort[\s-]+(?:[\w-]+\s+){0,2}(?:hair|beard|stubble|skirt|shorts|sleeves?|dress|jacket|coat|cape|cloak|boots?|dagger|sword|blade|bow|nails|ears|tail|fringe|bangs|cut)\b/gi, '');
    if (/\b(very tall|towering|giant|devasa)\b/i.test(heightSafe)) cm = isM ? 192 : 178;
    else if (/\b(tall|long-legged|uzun boylu)\b/i.test(heightSafe)) cm = isM ? 185 : 174;
    else if (/\b(petite|tiny|minyon|ufak tefek)\b/i.test(heightSafe)) cm = 148;
    else if (/\b(short\s+(?:stature|build|frame|height|man|woman|girl|boy|figure|person)|compact\s+(?:build|stature|frame)|k[ıi]sa\s+boylu)\b/i.test(heightSafe)) cm = isM ? 164 : 156;
    else cm = isM ? 182 : 165;
  }
  if (cm >= 178) return { cm, shortLabel: isM ? `tall ${cm}cm athletic build` : `tall ${cm}cm slender figure` };
  if (cm <= 156) return { cm, shortLabel: isM ? `short ${cm}cm compact build` : `very petite ${cm}cm slender figure` };
  return { cm, shortLabel: `${cm}cm proportional build` };
}

export function extractFantasyProfile(c) {
  const noun = inferNoun(c?.gender_tag, c?.base_tags);
  const s = `${c?.base_tags || ''} ${c?.body_sheet?.body_tags || ''} ${c?.form?.revealed ? c.form.true : c?.form?.appearing || ''}`;
  const traits = [];
  const add = (t) => { if (!traits.includes(t)) traits.push(t); };
  if (/(?:cat|feline)\s*ears?|kedi\s*kulak|catgirl|neko/i.test(s)) add('cat ears');
  if (/(?:cat|feline)\s*tail|kedi\s*kuyru|catgirl|neko/i.test(s)) add('long cat tail');
  if (/fox\s*ears?|tilki\s*kulak|foxgirl|kitsune/i.test(s)) add('fox ears');
  if (/fox\s*tails?|tilki\s*kuyru|foxgirl|kitsune/i.test(s)) add('fluffy fox tail');
  if (/wolf\s*ears?|kurt\s*kulak|werewolf/i.test(s)) add('wolf ears');
  if (/wolf\s*tail|kurt\s*kuyru/i.test(s)) add('fluffy wolf tail');
  if (/(?:bunny|rabbit)\s*ears?|tav[şs]an\s*kulak/i.test(s)) add('rabbit ears');
  if (/(?:bunny|rabbit)\s*tail|tav[şs]an\s*kuyru/i.test(s)) add('fluffy rabbit tail');
  if (!traits.some((t) => t.includes('ears')) && /(?:elf|elven|pointed)\s*ears?|elf\s*kulak|sivri\s*kulak|\belf\b(?!-?(?:forged|made|crafted))/i.test(s)) add('long pointed elf ears');
  const sNoFalseHorns = s.replace(/\b(?:horn-rimmed|drinking\s+horn|fog\s*horn|war\s*horn)\b/gi, '');
  if (/\b(?:(?:demon|devil|dragon|curved|ram|goat)\s+)?horns?\b|\bsuccubus\b|boynuz/i.test(sNoFalseHorns)) {
    add(/dragon|ejderha/i.test(s) ? 'curved dragon horns' : 'curved demon horns');
  }
  if (/(?:demon|devil|succubus)\s*tail|[şs]eytan\s*kuyru|succubus/i.test(s)) add('thin demon tail with spade tip');
  if (/(?:dragon|reptilian)\s*tail|ejderha\s*kuyru/i.test(s)) add('scaled dragon tail');
  if (/(?:bat|demon|dragon|leathery)\s*wings?|yarasa\s*kanat|ejderha\s*kanad|succubus/i.test(s)) {
    add(/dragon|ejderha/i.test(s) ? 'large leathery dragon wings' : 'leathery bat-like demon wings');
  }
  if (/(?:feathered|angel)\s*wings?|melek\s*kanad/i.test(s)) add('large feathered angel wings');
  if (/\b(?:android|cyborg|robot|automaton)\b|\b(?:cybernetic\s+(?:arm|leg|eye|limbs?|implant)|metallic\s+skin|chrome\s+plating|optic\s+visor)\b/i.test(s)) {
    add('cybernetic prosthetic details');
  }
  const hasUnusualSkin = /\b(?:blue|red|crimson|green|emerald|purple|violet|obsidian|grey|gray|ashen|silver|metallic|chrome|scaled)\s+skin\b|cybernetic|android|robot/i.test(s);
  return {
    traits,
    traitSummary: traits.join(', '),
    hasDemiHuman: traits.length > 0,
    hasUnusualSkin,
    hasTail: traits.some((t) => t.includes('tail')),
    demiNoun: traits.length > 0 ? (/\bandroid|cyborg|robot\b/i.test(s) ? noun : `demi-human ${noun}`) : noun,
  };
}

export function isSameSeedCharacterName(charName, seedName) {
  const norm = (s) => String(s || '').trim().toLowerCase().replace(/[\s_-]+/g, '');
  const a = norm(charName);
  const b = norm(seedName);
  if (!a || !b) return false;
  if (a === b) return true;
  const tokA = String(charName || '').trim().split(/[\s_-]+/).map((x) => x.toLowerCase()).filter(Boolean);
  const tokB = String(seedName || '').trim().split(/[\s_-]+/).map((x) => x.toLowerCase()).filter(Boolean);
  const fa = tokA[0] || '';
  const fb = tokB[0] || '';
  if (fa.length < 3 || fa !== fb || HONORIFIC_PREFIX_RE.test(fa)) return false;
  if (tokA.length > 1 && tokB.length > 1 && tokA[1] !== tokB[1]) return false;
  return true;
}
