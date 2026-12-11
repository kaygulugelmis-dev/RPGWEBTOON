import { normTxt } from './utils.mjs';

export const mergeAdd = (ex, adds = []) => {
  const out = [...(ex || [])];
  for (const r of adds) {
    const c = normTxt(r);
    if (c && !out.some((x) => x.toLowerCase() === c.toLowerCase())) out.push(c);
  }
  return out;
};

export const mergeRem = (ex, rems = []) => {
  if (!rems?.length) return [...(ex || [])];
  const rl = rems.map((r) => normTxt(r).toLowerCase()).filter(Boolean);
  return (ex || []).filter((it) => !rl.some((rem) => it.toLowerCase().includes(rem) || rem.includes(it.toLowerCase())));
};

export const GARMENT_FAMILIES = [
  { key: 'outer', re: /\b(?:jacket|coat|cloak|cape|robe|mantle|cardigan|hoodie|shawl|scarf|vest|waistcoat|armor|armour|cuirass|breastplate|chestplate|chest\s*piece|pauldron|overcoat|trench|blazer|haori|parka)\b|(?<![\p{L}\p{N}_])(?:ceket|palto|pelerin|[şs]al|yelek|z[ıi]rh|h[ıi]rka|kaban|mont|atk[ıi])(?![\p{L}\p{N}_])/iu },
  { key: 'top', re: /\b(?:shirt|tunic|blouse|t-?shirt|tee|sweater|pullover|jersey|chemise|camisole|tank\s*top|crop\s*top|bodice|corset|bustier|halter\s*top|tube\s*top|top|upper\s*(?:body|clothes|garment|wear))\b|(?<![\p{L}\p{N}_])(?:g[öo]mle[kğ]|ti[şs][öo]rt|tuni[kğ]|bluz|kazak|korse|b[üu]stiyer|[üu]st(?:[üu]n[üu]|l[üu][ğg]|[üu]ndeki)?)(?![\p{L}\p{N}_])/iu },
  { key: 'bra', re: /\b(?:bra|brassiere|bralette|bikini\s*top|lingerie\s*top|bandeau)\b|(?<![\p{L}\p{N}_])s[üu]tyen(?![\p{L}\p{N}_])/iu },
  { key: 'dress', re: /\b(?:dress|gown|sundress|minidress|jumpsuit|romper|one-?piece|kimono|qipao|hanbok|spacesuit|plugsuit|catsuit|bodysuit|leotard|swimsuit|bikini)\b|(?<![\p{L}\p{N}_])(?:elbise|entari|tulum|mayo)(?![\p{L}\p{N}_])/iu },
  { key: 'lower', re: /\b(?:pants|trousers|jeans|leggings|shorts|skirt|miniskirt|kilt|breeches|culottes|hakama|bottoms?|lower\s*(?:body|clothes|garment|wear))\b|(?<![\p{L}\p{N}_])(?:pantolon|[şs]ort|ete[kğ]|tayt|alt(?:[ıi]n[ıi]|[ıi]ndaki)?)(?![\p{L}\p{N}_])/iu },
  { key: 'panties', re: /\b(?:panties|underwear|briefs|boxers|thong|g-?string|knickers|bikini\s*bottom|lingerie\s*bottom|underpants)\b|(?<![\p{L}\p{N}_])(?:k[üu]lot|i[çc]\s*[çc]ama[şs][ıi]r)(?![\p{L}\p{N}_])/iu },
  { key: 'footwear', re: /\b(?:boots?|shoes?|heels?|high\s*heels?|stiletto|pumps?|sandals?|sneakers?|loafers?|slippers?|flats?|sabatons?|greaves?|footwear)\b|(?<![\p{L}\p{N}_])(?:bot(?:lar)?|ayakkab[ıi]|[çc]izme|topuklu|terlik|sandalet)(?![\p{L}\p{N}_])/iu },
  { key: 'socks', re: /\b(?:socks?|stockings?|tights?|pantyhose|thigh-?highs?|fishnets?|knee-?highs?)\b|(?<![\p{L}\p{N}_])(?:[çc]orap|file\s*[çc]orap)(?![\p{L}\p{N}_])/iu },
];

export const UPPER_FULL_RE = /(?<![\p{L}\p{N}_])(?:shirt|tunic|blouse|t-?shirt|tee|sweater|pullover|jersey|jacket|coat|cloak|cape|robe|mantle|hoodie|cardigan|vest|waistcoat|armor|armour|cuirass|breastplate|chestplate|chest\s*piece|bodice|corset|bustier|halter\s*top|tube\s*top|bodysuit|leotard|catsuit|plugsuit|spacesuit|swimsuit|chemise|camisole|tank\s*top|crop\s*top|top|dress|gown|sundress|minidress|jumpsuit|romper|kimono|haori|qipao|hanbok|uniform|blazer|overcoat|toga|kaftan|tabard|g[öo]mle[kğ]|ti[şs][öo]rt|tuni[kğ]|bluz|kazak|ceket|palto|pelerin|[şs]al|yelek|z[ıi]rh|g[öo][ğg][üu]sl[üu][kğ]|korse|korsaj|b[üu]stiyer|elbise|entari|h[ıi]rka|kaban|mont|c[üu]bbe|tulum|[üu]niforma|[üu]stl[üu][kğ])(?![\p{L}\p{N}_])/iu;
export const BRA_RE = /(?<![\p{L}\p{N}_])(?:bra|brassiere|bralette|bikini(?:\s+top)?|lingerie\s*top|bandeau|s[üu]tyen)(?![\p{L}\p{N}_])/iu;
export const LOWER_FULL_RE = /(?<![\p{L}\p{N}_])(?:pants|trousers|jeans|leggings|shorts|skirt|miniskirt|kilt|breeches|culottes|hakama|dress|gown|sundress|minidress|jumpsuit|romper|kimono|qipao|hanbok|robe|tunic|toga|kaftan|sarong|wraps?|drapes?|bodysuit|leotard|catsuit|plugsuit|spacesuit|swimsuit|tabard|tights|hose|chaps|loincloth|pantolon|kot|ete[kğ]|[şs]ort|tayt|[şs]alvar|elbise|entari|c[üu]bbe|tulum)(?![\p{L}\p{N}_])/iu;
export const PANTIES_RE = /(?<![\p{L}\p{N}_])(?:panties|underwear|briefs|boxers|thong|g-?string|knickers|bikini(?:\s+bottom)?|lingerie\s*bottom|underpants|k[üu]lot|i[çc]\s*[çc]ama[şs][ıi]r[ıi]?)(?![\p{L}\p{N}_])/iu;
export const ANY_GARMENT_RE = /(?<![\p{L}\p{N}_])(?:shirt|tunic|blouse|t-?shirt|tee|sweater|pullover|jersey|jacket|coat|cloak|cape|robe|mantle|hoodie|cardigan|vest|waistcoat|armor|armour|cuirass|breastplate|chestplate|chest\s*piece|bodice|corset|bustier|halter\s*top|tube\s*top|bodysuit|leotard|catsuit|plugsuit|spacesuit|swimsuit|chemise|camisole|tank\s*top|crop\s*top|top|dress|gown|sundress|minidress|jumpsuit|romper|kimono|haori|hakama|obi|qipao|hanbok|blazer|overcoat|bra|brassiere|bralette|bikini|lingerie|pants|trousers|jeans|leggings|shorts|skirt|miniskirt|kilt|breeches|culottes|panties|underwear|briefs|boxers|thong|boots?|shoes?|heels?|sandals?|sneakers?|loafers?|slippers?|flats?|socks?|stockings?|tights?|pantyhose|fishnets?|belt|harness|gloves?|gauntlets?|greaves?|pauldrons?|scarf|hat|helmet|hood|apron|shawl|g[öo]mle[kğ]|ti[şs][öo]rt|tuni[kğ]|bluz|kazak|ceket|palto|pelerin|[şs]al|yelek|z[ıi]rh|g[öo][ğg][üu]sl[üu][kğ]|korse|korsaj|b[üu]stiyer|elbise|entari|h[ıi]rka|kaban|mont|c[üu]bbe|tulum|[üu]niforma|s[üu]tyen|pantolon|kot|ete[kğ]|[şs]ort|tayt|k[üu]lot|i[çc]\s*[çc]ama[şs][ıi]r[ıi]?|bot(?:lar)?|ayakkab[ıi]|[çc]izme|topuklu|terlik|sandalet|[çc]orap|kemer)(?![\p{L}\p{N}_])/iu;

export const COMPOUND_SET_RE = /\b(?:armor\s+set|armour\s+set|leather\s+armor|plate\s+armor|chainmail\s+armor|armor|armour|outfit|ensemble|attire|garb|gear|uniform|suit|tracksuit|clothes|clothing|costume|regalia|vestments|bikini\s+set|lingerie\s+set|set)\b/i;
export const SINGLE_GARMENT_PART_RE = /(?<![\p{L}\p{N}_])(?:boots?|shoes?|heels?|sandals?|sneakers?|loafers?|slippers?|flats?|gloves?|gauntlets?|greaves?|belt|helmet|hood|cape|cloak|bra|panties|underwear|briefs|boxers|skirt|miniskirt|pants|trousers|jeans|shorts|leggings|stockings?|socks?|dress|gown|sundress|minidress|jumpsuit|romper|kimono|haori|hakama|obi|qipao|hanbok|spacesuit|space\s+suit|plugsuit|pilot\s+suit|bodysuit|catsuit|swimsuit|shirt|tunic|blouse|t-?shirt|tee|sweater|jacket|coat|blazer|overcoat|vest|corset|chestplate|cuirass|breastplate|g[öo]mle[kğ]|ti[şs][öo]rt|tuni[kğ]|bluz|kazak|ceket|palto|pelerin|yelek|korse|korsaj|elbise|s[üu]tyen|pantolon|ete[kğ]|[şs]ort|tayt|k[üu]lot|bot(?:lar)?|ayakkab[ıi]|[çc]izme|[çc]orap)(?![\p{L}\p{N}_])/iu;

export function splitCompoundGarmentPieces(pieces = []) {
  const out = [];
  const pushUnique = (val) => {
    const clean = normTxt(val);
    if (clean && !out.some((x) => x.toLowerCase() === clean.toLowerCase())) out.push(clean);
  };
  for (const raw of pieces || []) {
    const p = normTxt(raw);
    if (!p) continue;
    if (/\s+(?:and|&)\s+/i.test(p) && !/\b(?:with|over|under|trim|buttons|buckles|straps|lace|sleeves)\b/i.test(p)) {
      const parts = p.split(/\s+(?:and|&)\s+/i).map(normTxt).filter(Boolean);
      if (parts.length >= 2 && parts.every((seg) => ANY_GARMENT_RE.test(seg))) {
        for (const sub of splitCompoundGarmentPieces(parts)) pushUnique(sub);
        continue;
      }
    }
    if (COMPOUND_SET_RE.test(p) && !SINGLE_GARMENT_PART_RE.test(p)) {
      const isArmor = /\b(?:armor|armour)\b/i.test(p);
      const isSkirtUniform = /\b(?:school\s+uniform|sailor\s+uniform|maid\s+(?:outfit|uniform|costume)|cheerleader)\b/i.test(p);
      const isBikiniSet = /\bbikini\b/i.test(p);
      const isLingerieSet = /\blingerie\b/i.test(p);
      const isFullBodySuit = /\b(?:space\s*suit|flight\s*suit|plug\s*suit|pilot\s*suit|mech\s*suit|dive\s*suit|hazmat\s*suit|cat\s*suit|body\s*suit|jumpsuit)\b/i.test(p);
      if (isFullBodySuit) {
        pushUnique(p);
        continue;
      }
      const prefix = normTxt(
        p
          .replace(/\b(?:armor\s+set|armour\s+set|armor|armour|outfit|ensemble|attire|garb|gear|uniform|suit|tracksuit|clothes|clothing|costume|regalia|vestments|bikini\s+set|lingerie\s+set|set)\b/gi, '')
          .replace(/\s+/g, ' ')
      );
      const pfx = prefix ? `${prefix} ` : '';
      if (isBikiniSet) {
        pushUnique(`${pfx}bikini top`.replace(/\bbikini\s+bikini/i, 'bikini'));
        pushUnique(`${pfx}bikini bottom`.replace(/\bbikini\s+bikini/i, 'bikini'));
      } else if (isLingerieSet) {
        pushUnique(`${pfx}lace bra`);
        pushUnique(`${pfx}matching panties`);
      } else if (isSkirtUniform) {
        pushUnique(`${pfx}blouse`);
        pushUnique(`${pfx}pleated skirt`);
      } else if (isArmor) {
        pushUnique(`${pfx}chestplate`);
        pushUnique(`${pfx}trousers`);
      } else {
        pushUnique(`${pfx}top`);
        pushUnique(`${pfx}trousers`);
      }
      continue;
    }
    pushUnique(p);
  }
  return out;
}

export function mergeRemGarments(ex, rems) {
  if (!rems?.length) return [...(ex || [])];
  let cur = [...(ex || [])];
  for (const rawRem of rems) {
    const rem = normTxt(rawRem).toLowerCase();
    if (!rem) continue;
    const directMatched = cur.filter((it) => it.toLowerCase().includes(rem) || rem.includes(it.toLowerCase()));
    if (directMatched.length) {
      cur = cur.filter((it) => !directMatched.includes(it));
      continue;
    }
    const matchedFams = GARMENT_FAMILIES.filter((f) => f.re.test(rem));
    if (!matchedFams.length) continue;
    const isBroadUpper = /\b(?:upper\s*(?:body|clothes|garment|wear)|topless|shirtless)\b|[üu]st[üu]n[üu]|[üu]sts[üu]z|[üu]st\s*[çc][ıi]plak/i.test(rem);
    const isBroadLower = /\b(?:lower\s*(?:body|clothes|garment|wear)|bottomless|pantless)\b|alt[ıi]n[ıi]|alts[ıi]z|alt\s*[çc][ıi]plak/i.test(rem);
    const famKeys = new Set(matchedFams.map((f) => f.key));
    if (isBroadUpper) { famKeys.add('top'); famKeys.add('outer'); famKeys.add('bra'); }
    if (isBroadLower) { famKeys.add('lower'); famKeys.add('panties'); }
    const famMatched = cur.filter((it) => GARMENT_FAMILIES.some((f) => famKeys.has(f.key) && f.re.test(it)));
    if (famMatched.length) {
      cur = cur.filter((it) => !famMatched.includes(it));
    } else if (famKeys.has('top')) {
      const outerFallback = cur.filter((it) => GARMENT_FAMILIES[0].re.test(it));
      if (outerFallback.length) cur = cur.filter((it) => !outerFallback.includes(it));
    }
  }
  return cur;
}

export function inferRemovedGarmentsFromText(text) {
  const s = String(text || '');
  const found = [];
  const add = (w) => { const c = normTxt(w).toLowerCase(); if (c && !found.includes(c)) found.push(c); };
  const trRe = /(g[öo]mle[kğ]|ti[şs][öo]rt|tuni[kğ]|bluz|kazak|ceket|palto|pelerin|[şs]al|yelek|z[ıi]rh|korse|s[üu]tyen|k[üu]lot|i[çc]\s*[çc]ama[şs][ıi]r|pantolon|ete[kğ]|[şs]ort|elbise|bot(?:lar)?|ayakkab[ıi]|çizme|[çc]orap|[üu]st[üu]n[üu]|alt[ıi]n[ıi])[^\n.!?]{0,28}(?:[çc][ıi]kar|s[ıi]y[ıi]r|indir|att[ıi]|[çc][öo]zd[üu])/gi;
  let m;
  while ((m = trRe.exec(s)) !== null) add(m[1]);
  const enRe = /(?:took\s+off|removed?|slipped\s+off|pulled\s+off|shed)[^\n.!?]{0,24}\b(shirt|tunic|blouse|t-?shirt|tee|sweater|jacket|coat|cloak|cape|shawl|vest|armor|chest\s*piece|corset|bra|panties|underwear|pants|trousers|jeans|skirt|shorts|dress|gown|boots?|shoes?|socks?|stockings?|top|bottoms?)\b/gi;
  while ((m = enRe.exec(s)) !== null) add(m[1]);
  if (/\b(?:topless|shirtless)\b|[üu]sts[üu]z|[üu]st[üu]\s*[çc][ıi]plak/i.test(s) && !found.length) add('upper clothes');
  if (/\b(?:bottomless|pantless)\b|alts[ıi]z|alt[ıi]\s*[çc][ıi]plak/i.test(s) && !found.length) add('lower clothes');
  return found;
}

export function analyzeClothingCoverage(pieces = [], conditionTags = [], genderTag = '', isPartiallyUndressed = false) {
  const clean = (pieces || []).map(normTxt).filter(Boolean);
  const joined = clean.join(', ');
  const condJoined = (conditionTags || []).map(normTxt).join(', ');
  const hasSwimwearPiece = /\b(?:bikini|lingerie)\b/i.test(joined) && !/\b(?:bikini\s*top|bikini\s*bottom)\b/i.test(joined);
  const hasUpperFull = UPPER_FULL_RE.test(joined);
  const hasBra = BRA_RE.test(joined) || hasSwimwearPiece;
  const hasLowerFull = LOWER_FULL_RE.test(joined);
  const hasPanties = PANTIES_RE.test(joined) || hasSwimwearPiece;
  const hasUpper = hasUpperFull || hasBra;
  const hasLower = hasLowerFull || hasPanties;
  const isFemale = String(genderTag || '').includes('girl');
  const explicitTopless = /\b(?:topless|shirtless|bare\s+chest|bare\s+breasts|no\s+shirt|no\s+top|without\s+(?:a\s+)?shirt)\b|[üu]sts[üu]z|[üu]st[üu]\s*[çc][ıi]plak/i.test(condJoined);
  const explicitBottomless = /\b(?:bottomless|pantless|no\s+pants|no\s+skirt|bare\s+lower)\b|alts[ıi]z|alt[ıi]\s*[çc][ıi]plak/i.test(condJoined);
  const explicitExposedBody = /\b(?:exposed\s+skin|naked|nude|completely\s+bare|unclothed)\b/i.test(condJoined);
  const onlyUnderwearOrSwimwear = clean.length > 0 && !hasUpperFull && !hasLowerFull && (hasBra || hasPanties);
  const allItemsAreAccOrFootwear = clean.length > 0 && clean.every((p) => isStandaloneAccessory(p) || FOOTWEAR_RE.test(p));
  const effectivePartial = Boolean(isPartiallyUndressed) || explicitTopless || explicitBottomless || explicitExposedBody || onlyUnderwearOrSwimwear || allItemsAreAccOrFootwear;
  const isTopless = clean.length > 0 && (explicitTopless || (effectivePartial && !hasUpper));
  const isBottomless = clean.length > 0 && (explicitBottomless || (effectivePartial && !hasLower));
  const isAccessoriesOnly = clean.length > 0 && effectivePartial && allItemsAreAccOrFootwear;
  const isSensitiveOnly = clean.length > 0 && effectivePartial && !isTopless && !isBottomless && ((!hasUpperFull && hasBra) || (!hasLowerFull && hasPanties));
  const isExplicitPartial = isTopless || isBottomless || isAccessoriesOnly;
  const isPartial = isExplicitPartial || isSensitiveOnly;
  return { hasUpperFull, hasBra, hasLowerFull, hasPanties, hasUpper, hasLower, isFemale, isTopless, isBottomless, isAccessoriesOnly, isSensitiveOnly, isExplicitPartial, isPartial };
}

export const FOOTWEAR_RE = /(?<![\p{L}\p{N}_])(?:boots?|shoes?|heels?|high\s*heels?|stiletto|pumps?|sandals?|sneakers?|loafers?|slippers?|greaves?|sabatons?|flats?|flip-?flops?|bot(?:lar)?|ayakkab[ıi](?:lar)?|[çc]izme(?:ler)?|topuklu|terlik|sandalet)(?![\p{L}\p{N}_])/iu;
export const BAREFOOT_RE = /\b(barefoot|bare feet|shoeless|without shoes|no shoes|çıplak ayak|yalınayak|in bed|bathing|bathtub|shower|beach|bikini|swimsuit|pajamas?|nightgown|lingerie|hospital\s+gown|sleeping)\b/i;
export const OUTFIT_CHANGE_RE = /(?:(?:k[ıi]yafet|elbise|giysi|z[ıi]rh|g[öo]mle[kğ]|ti[şs][öo]rt|tuni[kğ]|bluz|kazak|ceket|palto|pelerin|[şs]al|yelek|korse|s[üu]tyen|k[üu]lot|i[çc]\s*[çc]ama[şs][ıi]r|pantolon|ete[kğ]|[şs]ort|bot|ayakkab[ıi]|[çc]izme|[çc]orap|[üu]st[üu]n|alt[ıi]n[ıi])(?:[ıiuü]n[ıiuü]|s[ıi]n[ıi]|ler(?:i|ini)?|i|[ıi])?\s+(?:de[ğg]i[şs]tir|giy(?:di|indi|ip|er|sin|ecek)?|ku[şs]an|[çc][ıi]kar(?:d[ıi]|m[ıi][şs]|ıyor|ip|ıp|t)?|s[ıi]y[ıi]r|indir(?:di|ip)?|att[ıi]|[çc][öo]zd[üu]|yok\s+oldu|kayboldu)|(?:yeni|ba[şs]ka|farkl[ıi])\s+(?:bir\s+)?(?:k[ıi]yafet|elbise|giysi|z[ıi]rh|tak[ıi]m)|\b(?:soyun(?:du|uyor|up|mu[şs])|[üu]st[üu]n[üu]\s+de[ğg]i[şs]|k[ıi]yafet\s+de[ğg]i[şs])|\b(?:changed?\s+(?:her|his|their)?\s*(?:clothes|outfit)|changed?\s+into|put\s+on\s+(?:a|an|her|his|their|the|new)|putting\s+on|wearing\s+a\s+new|switched?\s+(?:to|into)?\s*(?:a\s+new\s+)?outfit|took\s+off|taking\s+off|removed?\s+(?:her|his|their|the)\s+(?:clothes|shirt|dress|jacket|coat|armor|pants|skirt|bra|panties|corset|boots)|slipped\s+(?:off|into)|pulled\s+off\s+(?:her|his|their|the)|stripped|undress(?:ed|ing)?|topless|shirtless|bottomless|disappearance\s+of\s+clothes|clothes\s+(?:vanished|disappeared|are\s+gone|dissolved))\b)/i;
export const PUT_ON_CLOTHES_RE = /(?:(?:yeni|ba[şs]ka|farkl[ıi])\s+(?:bir\s+)?(?:k[ıi]yafet|elbise|giysi|z[ıi]rh|tak[ıi]m)|k[ıi]yafet(?:ini|lerini|i)?\s*de[ğg]i[şs]|(?:elbise|g[öo]mle[kğ]|tuni[kğ]|bluz|ceket|z[ıi]rh|pantolon|ete[kğ]|k[ıi]yafet|pelerin|ti[şs][öo]rt|gecelik|bornoz|mayo|bikini|tak[ıi]m|[üu]niforma)(?:sini|s[ıi]n[ıi]|ini|[ıi]n[ıi]|ni|n[ıi]|ler(?:ini)?)?\s*(?:giy(?:indi|di|ip)?|ku[şs]an|[üu]zerine\s+ge[çc]ir)|changed?\s+(?:her|his|their)?\s*(?:clothes|outfit)|changed?\s+into|put\s+on\s+(?:a|an|her|his|their|the|new)|putting\s+on|slipped\s+into|switched?\s+(?:to|into)\s+(?:a|an|her|his|their|new)?\s*(?:outfit|dress|clothes|armor))/i;
export const PARTIAL_UNDRESS_RE = /(?:sadece\s+[^\n.!?]{0,36}(?:[çc][ıi]kar|s[ıi]y[ıi]r|indir|att[ıi])|(?:g[öo]mle[kğ]|ti[şs][öo]rt|tuni[kğ]|bluz|kazak|ceket|palto|pelerin|[şs]al|yelek|z[ıi]rh|korse|s[üu]tyen|k[üu]lot|pantolon|ete[kğ]|[şs]ort|bot(?:lar)?|ayakkab[ıi](?:lar)?|[çc]izme(?:ler)?|[çc]orap(?:lar)?|[üu]st[üu]n[üu]|alt[ıi]n[ıi])[^\n.!?]{0,28}(?:[çc][ıi]kar|s[ıi]y[ıi]r|indir|att[ıi]|[çc][öo]zd[üu])|\b(?:only\s+(?:took\s+off|removed?|stripped)|(?:took\s+off|removed?|slipped\s+off|pulled\s+off|shed)\s+(?:only\s+)?(?:her|his|their|the)?\s*(?:[a-z]+\s+){0,2}(?:shirt|tunic|blouse|t-?shirt|tee|sweater|jacket|coat|cloak|cape|shawl|vest|armor|chest\s*piece|corset|bra|panties|underwear|pants|trousers|jeans|skirt|shorts|boots?|shoes?|socks?|stockings?|top|bottoms?)|topless|shirtless|bottomless|pantless|half-?naked|half-?nude)\b|[üu]sts[üu]z|[üu]st[üu]\s*[çc][ıi]plak|alt[ıi]\s*[çc][ıi]plak|yar[ıi]\s*[çc][ıi]plak)/i;
export const OUTFIT_DAMAGE_RE = /(?:y[ıi]rt(?:[ıi]ld[ıi]|[ıi]k|t[ıi]|arak)|par[çc]ala(?:nd[ıi]|d[ıi])|d[üu]ğme(?:ler)?(?:i|ini)?\s*(?:[çc][öo]z|a[çc])|fermuar(?:[ıi]n[ıi]|[ıi])?\s*(?:indir|a[çc])|torn\s+(?:clothes|dress|shirt|fabric)|ripped\s+(?:clothes|dress|shirt|fabric)|shredded\s+(?:clothes|armor)|tattered|unbuttoned|unzipped|half[-\s]*off)/i;
export const COLLECTIVE_ALL_NUDE_RE = /(?<!if\s+|imagine\s+if\s+)(?:\b(?:all\s+(?:characters?|of\s+them|people|present)\s+(?:are|were)\s+(?:completely\s+)?(?:naked|nude|unclothed)|everyone\s+(?:is|was)\s+(?:completely\s+)?(?:naked|nude|unclothed)|everybody\s+(?:is|was)\s+(?:completely\s+)?(?:naked|nude|unclothed)|all\s+clothes\s+(?:are\s+|were\s+)?(?:gone|vanished|disappeared)|clothes\s+of\s+everyone\s+(?:vanished|disappeared))\b|(?:hepsi|ikisi\s+de|herkes|[üu][çc][üu]\s+de)\s+(?:tamamen\s+)?(?:[çc][ıi]plak|[çc][ıi]r[ıi]l[çc][ıi]plak|soyundu)|[üu]zerlerindeki\s+(?:t[üu]m\s+)?k[ıi]yafetler\s+(?:yok\s+oldu|kayboldu))/i;
export const SCENE_ALL_NUDE_RE = COLLECTIVE_ALL_NUDE_RE;
export const CHAR_NUDE_RE = /(?:\b(?:completely\s+nude|completely\s+naked|totally\s+naked|totally\s+nude|fully\s+nude|fully\s+naked|completely\s+unclothed|entirely\s+(?:nude|naked|unclothed)|naked\s+body|nude\s+body|stripped\s+completely\s+(?:naked|bare)|wearing\s+nothing\s+at\s+all|without\s+a\s+stitch\s+of\s+clothing|empty\s+space\s+where\s+(?:her|his|their)?\s*clothes\s+were)\b|[çc][ıi]r[ıi]l[çc][ıi]plak|tamamen\s+(?:[çc][ıi]plak|soyundu)|hi[çc]bir\s+[şs]ey\s+giym)/i;
export const RESTRAINT_ACC_RE = /(?<![\p{L}\p{N}_])(?:shackles?|chains?|manacles?|handcuffs?|cuffs?|collar|choker|leash|blindfold|gag|rings?|necklace|pendant|bracelet|anklet|earrings?|kelep[çc]e|zincir|tasma|kolye|y[üu]z[üu]k|k[üu]pe|bilezik|halhal)(?![\p{L}\p{N}_])/iu;
export const isStandaloneAccessory = (w) => RESTRAINT_ACC_RE.test(w) && !ANY_GARMENT_RE.test(w);

export function ensureFootwear(pieces, charObj, ctx = '') {
  const clean = (pieces || []).map(normTxt).filter(Boolean);
  if (!clean.length) return clean;
  const joined = clean.join(', ');
  if (FOOTWEAR_RE.test(joined) || BAREFOOT_RE.test(`${joined} ${ctx}`)) return clean;
  if (clean.length === 1 && /\b(?:sadece|yaln[ıi]zca|only\s+(?:a|an|her|his|their|wearing))\b/i.test(ctx)) return clean;
  if (/\b(?:hospital\s+gown|patient\s+gown|spacesuit|space\s+suit|plugsuit|catsuit|bodysuit|swimsuit|bikini)\b/i.test(joined)) return clean;
  const isF = String(charObj?.gender_tag || '').includes('girl');
  const isDress = /\b(gown|dress|skirt|corset)\b/i.test(joined);
  const out = [...clean];
  if (isF && isDress && !/\b(stockings?|tights?|pantyhose|socks?|fishnets?|leggings?)\b/i.test(joined)) out.push('sheer dark stockings');
  out.push(isF ? (isDress ? 'fitted dark heeled leather boots' : 'dark leather ankle boots') : 'sturdy dark leather boots');
  return out;
}
