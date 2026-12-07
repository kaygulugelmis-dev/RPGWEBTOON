export type ShotType = 'wide' | 'medium' | 'close-up';
export type SafetyMode = 'auto' | 'off' | 'safe' | 'sensitive' | 'nsfw' | 'explicit';
export type SafetyTag = 'safe' | 'sensitive' | 'nsfw' | 'explicit';
export type AspectMode = 'vertical_webtoon' | 'portrait_2_3' | 'portrait_3_4';
export type OutfitAction = 'keep' | 'modify' | 'new_outfit' | 'switch_outfit' | 'undress_nude';

export interface CharacterForm {
  appearing: string;
  true: string;
  revealed: boolean;
}

export interface BodySheetState {
  image_file: string | null;
  body_tags: string;
  permanent_marks: string[];
  transient_marks: string[];
  last_rendered_marks: string[];
  version: number;
  needs_regen: boolean;
  updated_at?: string;
}

export interface OutfitAsset {
  id: string;
  label: string;
  pieces: string[];
  accessories: string[];
  condition_tags: string[];
  base_image_file: string | null;
  current_image_file: string | null;
  last_rendered_signature: string;
  version: number;
  needs_regen: boolean;
  created_at: string;
  updated_at: string;
}

export interface CharacterRecord {
  name: string;
  species: 'human' | 'other';
  gender_tag: string;
  personality: string;
  secret: string;
  base_tags: string;
  wear: string[];
  accessories: string[];
  marks: string[];
  props: string[];
  form: CharacterForm;
  body_sheet: BodySheetState;
  wardrobe: Record<string, OutfitAsset>;
  active_outfit_id: string | null;
  is_nude: boolean;
  ref_image: string | null;
  ref_wear_snapshot?: string[] | null;
  ref_marks_snapshot?: string[] | null;
  needs_ref_refresh: boolean;
  outfit_modified: boolean;
  last_loc: string;
  status: 'present' | 'offscreen';
}

export interface SceneBeat {
  shot_type: ShotType;
  safety: SafetyTag;
  characters: string[];
  spatial_layout: string;
  action_expression: string;
  background_details?: string;
  lighting_env: string;
}

export interface EpisodeFact {
  id: string;
  turn: number;
  characters: string[];
  summary: string;
  createdAt: string;
}

export interface WorldState {
  genre: string;
  tone: string;
  lore: string;
  locations: string[];
  mystery: string;
}

export interface RpRegistry {
  world: WorldState;
  lore_initialized: boolean;
  style_prefix: string;
  negative_prompt: string;
  loc: string;
  pose: string;
  scenes: SceneBeat[];
  characters: Record<string, CharacterRecord>;
  episode_facts: EpisodeFact[];
  turn_count: number;
  visual_seed?: number | null;
}

export interface Pass2CharacterDelta {
  name: string;
  gender_tag?: string;
  species?: 'human' | 'other';
  base_tags?: string;
  body_details?: string;
  outfit_action?: OutfitAction;
  outfit_label?: string;
  outfit_changed_completely?: boolean;
  wear_set?: string[] | null;
  wear_add?: string[];
  wear_remove?: string[];
  accessories_add?: string[];
  accessories_remove?: string[];
  outfit_condition_add?: string[];
  outfit_condition_remove?: string[];
  body_marks_add?: string[];
  body_marks_remove?: string[];
  marks_add?: string[];
  marks_remove?: string[];
  props_add?: string[];
  props_remove?: string[];
  form_revealed?: boolean;
  posture?: string;
}

export interface Pass2ExtractionResult {
  is_world_setup?: boolean;
  world_lore_summary?: string;
  loc: string;
  location_changed?: boolean;
  pose: string;
  present_characters: Pass2CharacterDelta[];
  episode_fact?: string;
  scenes: SceneBeat[];
}

export interface EngineConfig {
  lmStudioUrl: string;
  lmModel: string;
  comfyUrl: string;
  unetName: string;
  clipName: string;
  vaeName: string;
  steps: number;
  refSheetSteps: number;
  cfg: number;
  samplerName: string;
  scheduler: string;
  useRefAdapter: boolean;
  refAdapterLora: string;
  refGuidanceIntact: number;
  refGuidanceModified: number;
  refStrengthIntact: number;
  refStrengthModified: number;
  refEnd: number;
  safetyMode: SafetyMode;
  aspectMode: AspectMode;
  stylePrefix: string;
  negativePrompt: string;
}

export const DEFAULT_STYLE_PREFIX =
  'masterpiece, best quality, newest, highres, absurdres, semi-realistic anime illustration, korean webtoon coloring, glossy painterly shading, delicate thin lineart, soft airbrush skin shading, luminous detailed eyes, glossy lips, intricate flowing hair strands, specular hair highlights, intricate clothing and accessory details, rich environmental textures, dramatic rim lighting, volumetric light, rich atmospheric lighting';

export const DEFAULT_NEGATIVE_PROMPT =
  'flat color, cel shading, thick outlines, western comic, cartoon, simple background, empty background, plain background, photorealistic, photo, photograph, 3d render, cgi, oil painting, watercolor, rough sketch, lowres, bad anatomy, bad hands, missing fingers, extra fingers, worst quality, low quality, text, watermark, signature, blurry';

export const SCENE_POSE_BLEED_NEGATIVE_TAGS =
  'character sheet, turnaround, two views, split screen, standing straight, rigid pose, T-pose, mannequin, white border, grid layout';

export const DEFAULT_ENGINE_CONFIG: EngineConfig = {
  lmStudioUrl: 'http://127.0.0.1:1234',
  lmModel: 'gemma 4 26b-a4b',
  comfyUrl: 'http://127.0.0.1:8188',
  unetName: 'anima-aesthetic-v1.1.safetensors',
  clipName: 'qwen_3_06b_base.safetensors',
  vaeName: 'qwen_image_vae.safetensors',
  steps: 28,
  refSheetSteps: 22,
  cfg: 4.2,
  samplerName: 'dpmpp_2m',
  scheduler: 'beta',
  useRefAdapter: true,
  refAdapterLora: 'anima_ref_adapter_v2_r64.safetensors',
  refGuidanceIntact: 3.6,
  refGuidanceModified: 2.6,
  refStrengthIntact: 0.82,
  refStrengthModified: 0.70,
  refEnd: 0.50,
  safetyMode: 'auto',
  aspectMode: 'vertical_webtoon',
  stylePrefix: DEFAULT_STYLE_PREFIX,
  negativePrompt: DEFAULT_NEGATIVE_PROMPT,
};

export function extractBalancedJson(rawText: string): string {
  const withoutThink = String(rawText || '')
    .replace(/<think>[\s\S]*?<\/think>/gi, '')
    .replace(/^```(?:json)?\s*/i, '')
    .replace(/\s*```$/i, '')
    .trim();
  const firstBrace = withoutThink.indexOf('{');
  const lastBrace = withoutThink.lastIndexOf('}');
  const sliced =
    firstBrace !== -1 && lastBrace > firstBrace
      ? withoutThink.slice(firstBrace, lastBrace + 1)
      : withoutThink;
  return sliced.replace(/,\s*([}\]])/g, '$1');
}

export function createEmptyBodySheet(bodyTags = ''): BodySheetState {
  return {
    image_file: null,
    body_tags: normalizeAnimaFragment(bodyTags),
    permanent_marks: [],
    transient_marks: [],
    last_rendered_marks: [],
    version: 0,
    needs_regen: true,
  };
}

export function createEmptyRegistry(): RpRegistry {
  return {
    world: {
      genre: '',
      tone: '',
      lore: '',
      locations: [],
      mystery: '',
    },
    lore_initialized: false,
    style_prefix: DEFAULT_STYLE_PREFIX,
    negative_prompt: DEFAULT_NEGATIVE_PROMPT,
    loc: '',
    pose: '',
    scenes: [],
    characters: {},
    episode_facts: [],
    turn_count: 0,
    visual_seed: null,
  };
}

export function isLegacyStylePrefix(rawStyle: string): boolean {
  const s = String(rawStyle || '').trim();
  return (
    !s ||
    /^masterpiece,\s*best quality,\s*newest(?:,\s*safe)?$/i.test(s) ||
    /score_9,\s*webtoon style,\s*manhwa aesthetic/i.test(s) ||
    /soft cel shading/i.test(s) ||
    /shallow depth of field,\s*soft bokeh background,\s*rich atmospheric lighting$/i.test(s)
  );
}

export function slugifyId(raw: string, fallback = 'outfit'): string {
  const cleaned = String(raw || '')
    .toLowerCase()
    .replace(/ğ/g, 'g')
    .replace(/ü/g, 'u')
    .replace(/ş/g, 's')
    .replace(/ı/g, 'i')
    .replace(/ö/g, 'o')
    .replace(/ç/g, 'c')
    .replace(/[^a-z0-9]+/g, '_')
    .replace(/^_+|_+$/g, '');
  return cleaned.slice(0, 40) || fallback;
}

const TRANSIENT_MARK_PATTERN =
  /\b(blush|blushing|flushed|flush|sweat|sweaty|sweating|perspir\w*|wet|damp|soaked|tears|tearful|crying|saliva|drool|aroused|panting|trembling|shiver\w*|messy hair|disheveled|smudge\w*|warm skin|goosebumps)\b/i;

const TRANSIENT_CONDITION_NOISE = new Set([
  'wrinkled', 'slightly wrinkled', 'creased', 'neat', 'tidy', 'clean', 'fresh', 'warm', 'normal', 'intact',
]);

const GARMENT_FILLER_WORDS = new Set([
  'a', 'an', 'the', 'fitted', 'loose', 'tailored', 'sleek', 'simple', 'stylish', 'ornate',
  'elegant', 'casual', 'formal', 'light', 'heavy', 'soft', 'fine', 'detailed', 'slightly',
]);

export function isTransientBodyMark(mark: string): boolean {
  return TRANSIENT_MARK_PATTERN.test(normalizeAnimaFragment(mark));
}

function normalizeMarkSignature(marks: string[]): string[] {
  return [...new Set(
    (marks || [])
      .map((s) => normalizeAnimaFragment(s).toLowerCase())
      .filter((s) => s && !isTransientBodyMark(s))
  )].sort();
}

function garmentCoreTokens(phrase: string): string[] {
  return normalizeAnimaFragment(phrase)
    .toLowerCase()
    .split(/[^a-z0-9]+/)
    .filter((w) => w.length >= 2 && !GARMENT_FILLER_WORDS.has(w));
}

export function areGarmentPhrasesEquivalent(a: string, b: string): boolean {
  const na = normalizeAnimaFragment(a).toLowerCase();
  const nb = normalizeAnimaFragment(b).toLowerCase();
  if (!na || !nb) return false;
  if (na === nb) return true;
  const ta = new Set(garmentCoreTokens(na));
  const tb = new Set(garmentCoreTokens(nb));
  if (!ta.size || !tb.size) return false;
  let inter = 0;
  for (const w of ta) if (tb.has(w)) inter++;
  const union = new Set([...ta, ...tb]).size;
  return inter / union >= 0.65 || (inter >= 2 && (inter === ta.size || inter === tb.size));
}

export function findCanonicalCharacterKey(
  characters: Record<string, CharacterRecord> | undefined,
  rawName: string
): string | null {
  if (!characters || !rawName) return null;
  const safe = String(rawName).trim().replace(/\s+/g, '_');
  if (characters[safe]) return safe;
  const cleanTarget = normalizeAnimaFragment(safe).toLowerCase();
  const keys = Object.keys(characters);
  const exactCi = keys.find((k) => normalizeAnimaFragment(k).toLowerCase() === cleanTarget);
  if (exactCi) return exactCi;
  const firstWord = cleanTarget.split(' ')[0];
  if (firstWord && firstWord.length >= 3) {
    const partial = keys.filter((k) => {
      const kw = normalizeAnimaFragment(k).toLowerCase().split(' ')[0];
      return kw === firstWord;
    });
    if (partial.length === 1) return partial[0];
  }
  return null;
}

export function computeOutfitSignature(outfit: Pick<OutfitAsset, 'pieces' | 'condition_tags'> & { accessories?: string[] }): string {
  const p = [...(outfit.pieces || [])].map((s) => normalizeAnimaFragment(s).toLowerCase()).filter(Boolean).sort().join('|');
  const c = [...(outfit.condition_tags || [])]
    .map((s) => normalizeAnimaFragment(s).toLowerCase())
    .filter((s) => s && !TRANSIENT_CONDITION_NOISE.has(s))
    .sort()
    .join('|');
  return `${p}::${c}`;
}

export function normalizeCharacterRecord(raw: Partial<CharacterRecord>, nameFallback = 'Character'): CharacterRecord {
  const safeName = String(raw.name || nameFallback).trim().replace(/\s+/g, '_');
  const baseTags = normalizeAnimaFragment(raw.base_tags || '');
  const wear = Array.isArray(raw.wear) ? raw.wear.map(normalizeAnimaFragment).filter(Boolean) : [];
  const accessories = Array.isArray(raw.accessories) ? raw.accessories.map(normalizeAnimaFragment).filter(Boolean) : [];
  const marks = Array.isArray(raw.marks) ? raw.marks.map(normalizeAnimaFragment).filter(Boolean) : [];
  const props = Array.isArray(raw.props) ? raw.props.map(normalizeAnimaFragment).filter(Boolean) : [];

  const bodySheet: BodySheetState = raw.body_sheet && typeof raw.body_sheet === 'object'
    ? {
        image_file: raw.body_sheet.image_file || null,
        body_tags: normalizeAnimaFragment(raw.body_sheet.body_tags || baseTags),
        permanent_marks: Array.isArray(raw.body_sheet.permanent_marks)
          ? raw.body_sheet.permanent_marks.map(normalizeAnimaFragment).filter(Boolean)
          : [...marks],
        transient_marks: Array.isArray(raw.body_sheet.transient_marks)
          ? raw.body_sheet.transient_marks.map(normalizeAnimaFragment).filter(Boolean)
          : [],
        last_rendered_marks: Array.isArray(raw.body_sheet.last_rendered_marks)
          ? raw.body_sheet.last_rendered_marks
          : [],
        version: Number.isFinite(raw.body_sheet.version) ? raw.body_sheet.version : 0,
        needs_regen: Boolean(raw.body_sheet.needs_regen ?? !raw.body_sheet.image_file),
        updated_at: raw.body_sheet.updated_at,
      }
    : {
        ...createEmptyBodySheet(baseTags),
        permanent_marks: [...marks],
      };

  const wardrobe: Record<string, OutfitAsset> = {};
  if (raw.wardrobe && typeof raw.wardrobe === 'object') {
    for (const [k, v] of Object.entries(raw.wardrobe)) {
      if (!v || typeof v !== 'object') continue;
      wardrobe[k] = {
        id: String(v.id || k),
        label: String(v.label || k),
        pieces: Array.isArray(v.pieces) ? v.pieces.map(normalizeAnimaFragment).filter(Boolean) : [],
        accessories: Array.isArray(v.accessories) ? v.accessories.map(normalizeAnimaFragment).filter(Boolean) : [],
        condition_tags: Array.isArray(v.condition_tags) ? v.condition_tags.map(normalizeAnimaFragment).filter(Boolean) : [],
        base_image_file: v.base_image_file || null,
        current_image_file: v.current_image_file || null,
        last_rendered_signature: String(v.last_rendered_signature || ''),
        version: Number.isFinite(v.version) ? v.version : 0,
        needs_regen: Boolean(v.needs_regen ?? !v.current_image_file),
        created_at: v.created_at || new Date().toISOString(),
        updated_at: v.updated_at || new Date().toISOString(),
      };
    }
  }

  let activeOutfitId: string | null = raw.active_outfit_id ?? null;
  const isNude = Boolean(raw.is_nude) || (wear.length === 1 && /^(nude|none|bare)$/i.test(wear[0]));

  if (!isNude && wear.length > 0 && Object.keys(wardrobe).length === 0) {
    const initId = 'outfit_1';
    const now = new Date().toISOString();
    wardrobe[initId] = {
      id: initId,
      label: 'Başlangıç Kıyafeti',
      pieces: [...wear],
      accessories: [...accessories],
      condition_tags: [],
      base_image_file: null,
      current_image_file: null,
      last_rendered_signature: '',
      version: 0,
      needs_regen: true,
      created_at: now,
      updated_at: now,
    };
    activeOutfitId = initId;
  }

  return {
    name: safeName,
    species: raw.species === 'other' ? 'other' : 'human',
    gender_tag: inferGenderTag(baseTags, raw.gender_tag || ''),
    personality: String(raw.personality || ''),
    secret: String(raw.secret || ''),
    base_tags: baseTags,
    wear,
    accessories,
    marks,
    props,
    form: raw.form && typeof raw.form === 'object'
      ? {
          appearing: normalizeAnimaFragment(raw.form.appearing || ''),
          true: normalizeAnimaFragment(raw.form.true || ''),
          revealed: Boolean(raw.form.revealed),
        }
      : { appearing: '', true: '', revealed: false },
    body_sheet: bodySheet,
    wardrobe,
    active_outfit_id: isNude ? null : activeOutfitId,
    is_nude: isNude,
    ref_image: bodySheet.image_file || raw.ref_image || null,
    ref_wear_snapshot: raw.ref_wear_snapshot || null,
    ref_marks_snapshot: raw.ref_marks_snapshot || null,
    needs_ref_refresh: Boolean(raw.needs_ref_refresh),
    outfit_modified: Boolean(raw.outfit_modified),
    last_loc: String(raw.last_loc || ''),
    status: raw.status === 'offscreen' ? 'offscreen' : 'present',
  };
}

export function cloneRegistry(src?: Partial<RpRegistry> | null): RpRegistry {
  const base = createEmptyRegistry();
  if (!src || typeof src !== 'object') return base;
  const copy = JSON.parse(JSON.stringify(src)) as RpRegistry;
  const rawStyle = String(copy.style_prefix || '').trim();
  const normalizedChars: Record<string, CharacterRecord> = {};
  if (copy.characters && typeof copy.characters === 'object') {
    for (const [k, v] of Object.entries(copy.characters)) {
      if (v && typeof v === 'object') {
        const rec = normalizeCharacterRecord(v, k);
        normalizedChars[rec.name] = rec;
      }
    }
  }
  return {
    world: copy.world && typeof copy.world === 'object' ? { ...base.world, ...copy.world } : base.world,
    lore_initialized: Boolean(copy.lore_initialized || copy.world?.lore),
    style_prefix: isLegacyStylePrefix(rawStyle) ? DEFAULT_STYLE_PREFIX : rawStyle,
    negative_prompt: copy.negative_prompt && String(copy.negative_prompt).includes('cel shading')
      ? copy.negative_prompt
      : DEFAULT_NEGATIVE_PROMPT,
    loc: copy.loc || '',
    pose: copy.pose || '',
    scenes: Array.isArray(copy.scenes) ? copy.scenes : [],
    characters: normalizedChars,
    episode_facts: Array.isArray(copy.episode_facts) ? copy.episode_facts : [],
    turn_count: Number.isFinite(copy.turn_count) ? copy.turn_count : 0,
    visual_seed: Number.isFinite(copy.visual_seed) ? copy.visual_seed : null,
  };
}

export function normalizeAnimaFragment(raw: string): string {
  return String(raw || '')
    .replace(/\(([^():]+):[0-9.]+\)/g, '$1')
    .replace(/_/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function mergeAddList(target: string[], items: string[]): string[] {
  const next = [...target];
  for (const raw of items || []) {
    const item = normalizeAnimaFragment(raw);
    if (!item) continue;
    if (!next.some((x) => x.toLowerCase() === item.toLowerCase() || areGarmentPhrasesEquivalent(x, item))) {
      next.push(item);
    }
  }
  return next;
}

function mergeRemoveList(target: string[], items: string[]): string[] {
  const genericModifiers = new Set([
    'black', 'white', 'red', 'crimson', 'scarlet', 'blue', 'navy', 'green', 'emerald',
    'purple', 'violet', 'pink', 'yellow', 'orange', 'brown', 'grey', 'gray', 'dark',
    'light', 'pale', 'gold', 'golden', 'silver', 'silk', 'satin', 'velvet', 'lace',
    'leather', 'cotton', 'wool', 'linen', 'cloth', 'fabric', 'metal', 'steel', 'iron',
    'long', 'short', 'torn', 'wet', 'soaked', 'dirty', 'bloody', 'ornate', 'embroidered',
    'fitted', 'loose', 'heavy', 'thin', 'old', 'new', 'fresh',
  ]);
  const lowerRems = (items || [])
    .map((s) => normalizeAnimaFragment(s).toLowerCase())
    .filter((r) => r.length >= 3 && !genericModifiers.has(r));
  if (!lowerRems.length) return [...target];

  const safeRems = lowerRems.filter((r) => {
    const isSingleWord = !r.includes(' ');
    if (!isSingleWord) return true;
    const matchCount = target.filter((item) => {
      const low = item.toLowerCase();
      return low === r || low.includes(r);
    }).length;
    return matchCount <= 1 || target.some((item) => item.toLowerCase() === r);
  });
  if (!safeRems.length) return [...target];

  return target.filter((item) => {
    const low = item.toLowerCase();
    return !safeRems.some((r) => low === r || low.includes(r) || (r.includes(low) && low.length >= 4));
  });
}

export function inferGenderTag(baseTags: string, explicitGender = ''): string {
  const explicit = normalizeAnimaFragment(explicitGender).toLowerCase();
  if (/^\d+\s*(girl|boy|woman|man|female|male|other)$/i.test(explicit)) {
    return explicit.replace(/\s+/g, '');
  }
  const text = String(baseTags || '').toLowerCase();
  if (/\b(woman|girl|female|lady|maiden|queen|princess|witch|goddess|femme|feminine|busty|curvy|mother|sister|daughter)\b/.test(text)) {
    return '1girl';
  }
  if (/\b(man|boy|male|guy|gentleman|king|prince|masculine|bearded|broad-shouldered|father|brother|son)\b/.test(text)) {
    return '1boy';
  }
  return '1other';
}

function inferNoun(genderTag: string, baseTags: string): string {
  const g = (genderTag || inferGenderTag(baseTags)).toLowerCase();
  if (g.includes('girl') || g.includes('woman') || g.includes('female')) return 'woman';
  if (g.includes('boy') || g.includes('man') || g.includes('male')) return 'man';
  return 'figure';
}

function findMatchingOutfitId(charObj: CharacterRecord, label?: string, wearSet?: string[] | null): string | null {
  const normLabel = slugifyId(label || '', '');
  if (normLabel) {
    for (const [id, o] of Object.entries(charObj.wardrobe)) {
      if (id === normLabel || slugifyId(o.label, '') === normLabel) {
        return id;
      }
    }
  }
  if (Array.isArray(wearSet) && wearSet.length > 0) {
    const cleanedTarget = wearSet.map(normalizeAnimaFragment).filter(Boolean);
    const targetSig = [...cleanedTarget].map((s) => s.toLowerCase()).sort().join('|');
    for (const [id, o] of Object.entries(charObj.wardrobe)) {
      const oSig = [...(o.pieces || [])].map((s) => normalizeAnimaFragment(s).toLowerCase()).sort().join('|');
      if (oSig && oSig === targetSig) return id;
      // Fuzzy Jaccard similarity on garment pieces so minor rewording doesn't spawn duplicate outfits
      if ((o.pieces || []).length > 0 && cleanedTarget.length > 0) {
        let matched = 0;
        for (const tp of cleanedTarget) {
          if (o.pieces.some((ep) => areGarmentPhrasesEquivalent(ep, tp))) matched++;
        }
        const unionCount = new Set([...cleanedTarget, ...o.pieces]).size;
        if (matched / Math.max(1, Math.min(cleanedTarget.length, o.pieces.length)) >= 0.7 || (unionCount > 0 && matched / unionCount >= 0.6)) {
          return id;
        }
      }
    }
  }
  return null;
}

function ensureActiveOutfit(charObj: CharacterRecord, fallbackLabel = 'Aktif Kıyafet'): OutfitAsset {
  if (charObj.active_outfit_id && charObj.wardrobe[charObj.active_outfit_id]) {
    return charObj.wardrobe[charObj.active_outfit_id];
  }
  const nextIndex = Object.keys(charObj.wardrobe).length + 1;
  const label = fallbackLabel || `Kıyafet ${nextIndex}`;
  const slug = slugifyId(label, `outfit_${nextIndex}`);
  const id = charObj.wardrobe[slug] ? `${slug}_${nextIndex}` : slug;
  const now = new Date().toISOString();
  const asset: OutfitAsset = {
    id,
    label,
    pieces: [...charObj.wear],
    accessories: [...charObj.accessories],
    condition_tags: [],
    base_image_file: null,
    current_image_file: null,
    last_rendered_signature: '',
    version: 0,
    needs_regen: true,
    created_at: now,
    updated_at: now,
  };
  charObj.wardrobe[id] = asset;
  charObj.active_outfit_id = id;
  charObj.is_nude = false;
  return asset;
}

export function applyPass2Delta(prevRegistry: RpRegistry | null | undefined, delta: Pass2ExtractionResult): RpRegistry {
  const reg = cloneRegistry(prevRegistry);
  reg.turn_count += 1;

  if (delta.is_world_setup) {
    reg.lore_initialized = true;
    if (delta.world_lore_summary && !reg.world.lore) {
      reg.world.lore = delta.world_lore_summary.trim();
    }
  }

  const incomingLoc = normalizeAnimaFragment(delta.loc || '');
  if (incomingLoc) {
    if (!reg.loc || delta.location_changed === true || incomingLoc.length >= reg.loc.length + 25) {
      reg.loc = incomingLoc;
    }
  }
  if (delta.pose) reg.pose = normalizeAnimaFragment(delta.pose);
  if (Array.isArray(delta.scenes) && delta.scenes.length) {
    reg.scenes = delta.scenes.slice(0, 2);
  }

  const seenNames = new Set<string>();

  for (const item of delta.present_characters || []) {
    const rawSafeName = String(item.name || '').trim().replace(/\s+/g, '_');
    if (!rawSafeName) continue;
    const matchedKey = findCanonicalCharacterKey(reg.characters, rawSafeName);
    const safeName = matchedKey || rawSafeName;
    seenNames.add(safeName);

    let charObj = reg.characters[safeName];
    const isNewChar = !charObj;

    if (!charObj) {
      const baseTags = normalizeAnimaFragment(item.base_tags || '');
      const bodyTags = normalizeAnimaFragment(item.body_details || baseTags);
      charObj = normalizeCharacterRecord(
        {
          name: safeName,
          species: item.species === 'other' ? 'other' : 'human',
          gender_tag: inferGenderTag(baseTags, item.gender_tag || ''),
          base_tags: baseTags,
          wear: [],
          accessories: [],
          marks: [],
          props: [],
          body_sheet: {
            ...createEmptyBodySheet(bodyTags),
            needs_regen: true,
          },
          wardrobe: {},
          active_outfit_id: null,
          is_nude: false,
          last_loc: reg.loc,
          status: 'present',
        },
        safeName
      );
      reg.characters[safeName] = charObj;
    } else {
      if (!charObj.base_tags && item.base_tags) {
        charObj.base_tags = normalizeAnimaFragment(item.base_tags);
      }
      if (!charObj.body_sheet.body_tags && (item.body_details || item.base_tags)) {
        charObj.body_sheet.body_tags = normalizeAnimaFragment(item.body_details || item.base_tags || '');
      }
      if (!charObj.gender_tag || charObj.gender_tag === '1other') {
        charObj.gender_tag = inferGenderTag(charObj.base_tags || item.base_tags || '', item.gender_tag || '');
      }
    }

    charObj.status = 'present';
    if (reg.loc) charObj.last_loc = reg.loc;

    // 1. Body marks & injuries: split transient skin effects (blush/sweat/wet/tears) vs permanent marks
    const incomingBodyMarksAdd = [...(item.body_marks_add || []), ...(item.marks_add || [])];
    const incomingBodyMarksRem = [...(item.body_marks_remove || []), ...(item.marks_remove || [])];
    if (incomingBodyMarksRem.length) {
      charObj.body_sheet.permanent_marks = mergeRemoveList(charObj.body_sheet.permanent_marks, incomingBodyMarksRem);
      charObj.body_sheet.transient_marks = mergeRemoveList(charObj.body_sheet.transient_marks, incomingBodyMarksRem);
    }
    if (incomingBodyMarksAdd.length) {
      const permAdds: string[] = [];
      const transAdds: string[] = [];
      for (const mk of incomingBodyMarksAdd) {
        const cleanMk = normalizeAnimaFragment(mk);
        if (!cleanMk) continue;
        if (isTransientBodyMark(cleanMk)) transAdds.push(cleanMk);
        else permAdds.push(cleanMk);
      }
      if (permAdds.length) {
        charObj.body_sheet.permanent_marks = mergeAddList(charObj.body_sheet.permanent_marks, permAdds);
      }
      if (transAdds.length) {
        charObj.body_sheet.transient_marks = mergeAddList(charObj.body_sheet.transient_marks, transAdds);
      }
    }
    charObj.marks = mergeAddList([], [...charObj.body_sheet.permanent_marks, ...charObj.body_sheet.transient_marks]);

    const curPermSig = normalizeMarkSignature(charObj.body_sheet.permanent_marks).join('|');
    const lastPermSig = normalizeMarkSignature(charObj.body_sheet.last_rendered_marks || []).join('|');
    // NEVER trigger body sheet regeneration for existing characters unless a genuinely NEW permanent mark appeared or image is missing!
    if (!charObj.body_sheet.image_file) {
      charObj.body_sheet.needs_regen = true;
    } else if (curPermSig !== lastPermSig) {
      const hadAll = normalizeMarkSignature(charObj.body_sheet.permanent_marks).every((m) =>
        (charObj.body_sheet.last_rendered_marks || []).some((lm) => areGarmentPhrasesEquivalent(m, lm))
      );
      if (!hadAll || normalizeMarkSignature(charObj.body_sheet.permanent_marks).length !== normalizeMarkSignature(charObj.body_sheet.last_rendered_marks || []).length) {
        charObj.body_sheet.needs_regen = true;
      }
    }

    // 2. Accessories (tracked cleanly without regenerating full outfit image)
    if (Array.isArray(item.accessories_remove) && item.accessories_remove.length) {
      charObj.accessories = mergeRemoveList(charObj.accessories, item.accessories_remove);
    }
    if (Array.isArray(item.accessories_add) && item.accessories_add.length) {
      charObj.accessories = mergeAddList(charObj.accessories, item.accessories_add);
    }

    // 3. Wardrobe & Outfit Action handling
    const action: OutfitAction =
      item.outfit_action ||
      (item.outfit_changed_completely ? 'new_outfit' : isNewChar && item.wear_set?.length ? 'new_outfit' : 'keep');

    const incomingWearSet = Array.isArray(item.wear_set)
      ? item.wear_set.map(normalizeAnimaFragment).filter((w) => w && !/^(nude|none|bare)$/i.test(w))
      : [];

    if (action === 'undress_nude') {
      charObj.is_nude = true;
      charObj.active_outfit_id = null;
      charObj.wear = [];
    } else if (action === 'switch_outfit') {
      const matchedId = findMatchingOutfitId(charObj, item.outfit_label, incomingWearSet);
      if (matchedId && charObj.wardrobe[matchedId]) {
        charObj.active_outfit_id = matchedId;
        charObj.is_nude = false;
        const switched = charObj.wardrobe[matchedId];
        charObj.wear = [...switched.pieces];
        charObj.accessories = mergeAddList(switched.accessories, charObj.accessories);
      } else if (incomingWearSet.length > 0) {
        const nextNum = Object.keys(charObj.wardrobe).length + 1;
        const label = item.outfit_label || `Kıyafet ${nextNum}`;
        const slug = slugifyId(label, `outfit_${nextNum}`);
        const newId = charObj.wardrobe[slug] ? `${slug}_${nextNum}` : slug;
        const now = new Date().toISOString();
        charObj.wardrobe[newId] = {
          id: newId,
          label,
          pieces: incomingWearSet,
          accessories: [...charObj.accessories],
          condition_tags: [],
          base_image_file: null,
          current_image_file: null,
          last_rendered_signature: '',
          version: 0,
          needs_regen: true,
          created_at: now,
          updated_at: now,
        };
        charObj.active_outfit_id = newId;
        charObj.is_nude = false;
        charObj.wear = [...incomingWearSet];
      }
    } else if (action === 'new_outfit' || (incomingWearSet.length > 0 && Object.keys(charObj.wardrobe).length === 0)) {
      if (incomingWearSet.length > 0) {
        const existingId = findMatchingOutfitId(charObj, item.outfit_label, incomingWearSet);
        if (existingId && charObj.wardrobe[existingId]) {
          charObj.active_outfit_id = existingId;
          charObj.is_nude = false;
          charObj.wear = [...charObj.wardrobe[existingId].pieces];
        } else {
          const nextNum = Object.keys(charObj.wardrobe).length + 1;
          const label = item.outfit_label || `Kıyafet ${nextNum}`;
          const slug = slugifyId(label, `outfit_${nextNum}`);
          const newId = charObj.wardrobe[slug] ? `${slug}_${nextNum}` : slug;
          const now = new Date().toISOString();
          charObj.wardrobe[newId] = {
            id: newId,
            label,
            pieces: incomingWearSet,
            accessories: [...charObj.accessories],
            condition_tags: [],
            base_image_file: null,
            current_image_file: null,
            last_rendered_signature: '',
            version: 0,
            needs_regen: true,
            created_at: now,
            updated_at: now,
          };
          charObj.active_outfit_id = newId;
          charObj.is_nude = false;
          charObj.wear = [...incomingWearSet];
        }
      } else if (isNewChar && charObj.species !== 'other') {
        charObj.is_nude = true;
      }
    }

    // Apply incremental piece/condition deltas ONLY when outfit_action !== 'keep' (except explicit condition changes)
    const allowPieceEdits = action === 'modify' || action === 'new_outfit' || action === 'switch_outfit';
    const hasPieceDelta = allowPieceEdits && (
      (Array.isArray(item.wear_remove) && item.wear_remove.length > 0) ||
      (Array.isArray(item.wear_add) && item.wear_add.length > 0)
    );
    const condAddsClean = (item.outfit_condition_add || [])
      .map(normalizeAnimaFragment)
      .filter((s) => s && !TRANSIENT_CONDITION_NOISE.has(s.toLowerCase()));
    const hasCondDelta =
      condAddsClean.length > 0 ||
      (Array.isArray(item.outfit_condition_remove) && item.outfit_condition_remove.length > 0);

    if (!charObj.is_nude && charObj.species !== 'other' && (hasPieceDelta || hasCondDelta || charObj.active_outfit_id)) {
      if (charObj.active_outfit_id || hasPieceDelta || hasCondDelta) {
        const activeOutfit = ensureActiveOutfit(charObj, item.outfit_label || 'Aktif Kıyafet');
        if (allowPieceEdits && Array.isArray(item.wear_remove) && item.wear_remove.length) {
          activeOutfit.pieces = mergeRemoveList(activeOutfit.pieces, item.wear_remove);
        }
        if (allowPieceEdits && Array.isArray(item.wear_add) && item.wear_add.length) {
          const cleanAdds = item.wear_add.filter((w) => !/^(nude|none|bare)$/i.test(w));
          activeOutfit.pieces = mergeAddList(activeOutfit.pieces, cleanAdds);
        }
        if (Array.isArray(item.outfit_condition_remove) && item.outfit_condition_remove.length) {
          activeOutfit.condition_tags = mergeRemoveList(activeOutfit.condition_tags, item.outfit_condition_remove);
        }
        if (condAddsClean.length) {
          activeOutfit.condition_tags = mergeAddList(activeOutfit.condition_tags, condAddsClean);
        }
        activeOutfit.accessories = [...charObj.accessories];
        activeOutfit.updated_at = new Date().toISOString();

        if (activeOutfit.pieces.length === 0 && activeOutfit.accessories.length === 0) {
          charObj.is_nude = true;
          charObj.active_outfit_id = null;
          charObj.wear = [];
        } else {
          charObj.wear = [...activeOutfit.pieces];
          const sig = computeOutfitSignature(activeOutfit);
          if (!activeOutfit.current_image_file || (activeOutfit.last_rendered_signature && sig !== activeOutfit.last_rendered_signature)) {
            activeOutfit.needs_regen = true;
          }
        }
      }
    }

    // 4. Props & True Form
    if (Array.isArray(item.props_remove) && item.props_remove.length) {
      charObj.props = mergeRemoveList(charObj.props, item.props_remove);
    }
    if (Array.isArray(item.props_add) && item.props_add.length) {
      charObj.props = mergeAddList(charObj.props, item.props_add);
    }
    if (item.form_revealed === true && !charObj.form.revealed) {
      charObj.form.revealed = true;
      charObj.body_sheet.needs_regen = true;
    }

    charObj.ref_image = charObj.body_sheet.image_file || charObj.ref_image;
    charObj.outfit_modified = Boolean(
      charObj.active_outfit_id && charObj.wardrobe[charObj.active_outfit_id]?.condition_tags?.length
    );
  }

  for (const [name, c] of Object.entries(reg.characters)) {
    if (!seenNames.has(name)) {
      c.status = 'offscreen';
    }
  }

  if (delta.episode_fact && delta.episode_fact.trim()) {
    const cleanFact = delta.episode_fact.trim();
    const lastFact = reg.episode_facts[reg.episode_facts.length - 1];
    if (!lastFact || lastFact.summary.toLowerCase() !== cleanFact.toLowerCase()) {
      reg.episode_facts.push({
        id: `fact_${reg.turn_count}_${Date.now()}`,
        turn: reg.turn_count,
        characters: Array.from(seenNames),
        summary: cleanFact,
        createdAt: new Date().toISOString(),
      });
      if (reg.episode_facts.length > 60) {
        reg.episode_facts = reg.episode_facts.slice(-60);
      }
    }
  }

  return reg;
}

export function buildCurrentStateInjection(reg: RpRegistry): string {
  const present: string[] = [];
  const offscreen: string[] = [];

  for (const [name, c] of Object.entries(reg.characters || {})) {
    const activeOutfit = c.active_outfit_id ? c.wardrobe[c.active_outfit_id] : null;
    const wearStr = c.is_nude
      ? 'nude / unclothed'
      : activeOutfit
        ? `${activeOutfit.label}: ${activeOutfit.pieces.join(', ') || 'none'}${activeOutfit.condition_tags.length ? ` (${activeOutfit.condition_tags.join(', ')})` : ''}`
        : c.wear?.length
          ? c.wear.join(', ')
          : 'none';
    const accStr = c.accessories?.length ? ` | ACCESSORIES: ${c.accessories.join(', ')}` : '';
    const marksStr = c.marks?.length ? ` | BODY MARKS/INJURIES: ${c.marks.join(', ')}` : '';
    const propsStr = c.props?.length ? ` | PROPS: ${c.props.join(', ')}` : '';
    const wardrobeNames = Object.values(c.wardrobe || {}).map((w) => w.label);
    const wardStr = wardrobeNames.length ? ` | WARDROBE: [${wardrobeNames.join(', ')}]` : '';
    const formStr = c.form?.revealed && c.form?.true ? ` | TRUE FORM: ${c.form.true}` : '';

    if (c.status === 'offscreen') {
      offscreen.push(`${name} (last seen: ${c.last_loc || reg.loc || 'unknown'} | wear: ${wearStr}${accStr}${marksStr})`);
    } else {
      present.push(`${name} [BASE: ${c.base_tags || 'locked'} | WEAR: ${wearStr}${accStr}${marksStr}${propsStr}${wardStr}${formStr}]`);
    }
  }

  const recentFacts = (reg.episode_facts || []).slice(-6).map((f) => `- [Turn ${f.turn}] ${f.summary}`);

  const lines: string[] = [];
  if (reg.world?.lore) {
    lines.push(`[WORLD LORE — ${reg.world.genre || 'RPG'} | Tone: ${reg.world.tone || 'immersive'}]`);
    if (reg.world.mystery) lines.push(`Mystery: ${reg.world.mystery}`);
    lines.push(reg.world.lore);
    const secrets = Object.values(reg.characters || {})
      .filter((c) => c.secret)
      .map((c) => `- ${c.name} (GİZLİ — doğrudan söyleme, ima et): ${c.secret}`);
    if (secrets.length) {
      lines.push('Hidden Character Notes:');
      lines.push(...secrets);
    }
    lines.push('');
  }

  if (reg.loc || present.length || offscreen.length) {
    lines.push('[CURRENT STATE — TREAT AS ABSOLUTE TRUTH]');
    lines.push(`LOC: ${reg.loc || 'current scene'}`);
    lines.push(`PRESENT: ${present.length ? present.join(' ; ') : 'none'}`);
    lines.push(`OFFSCREEN: ${offscreen.length ? offscreen.join(' ; ') : 'none'}`);
  }

  if (recentFacts.length) {
    lines.push('RECENT EPISODIC MEMORY:');
    lines.push(...recentFacts);
  }

  return lines.join('\n').trim();
}

export function buildBodySheetPrompt(
  charObj: CharacterRecord,
  cfg: EngineConfig = DEFAULT_ENGINE_CONFIG,
  existingRefImage?: string | null
): {
  prompt: string;
  negativePrompt: string;
  width: number;
  height: number;
  refImage: string | null;
  refGuidance: number;
  refStrength: number;
} {
  const gTag = charObj.gender_tag || inferGenderTag(charObj.base_tags);
  const noun = inferNoun(gTag, charObj.base_tags);
  const activeForm = charObj.form?.revealed && charObj.form?.true ? charObj.form.true : charObj.form?.appearing;
  const allMarks = [...(charObj.body_sheet?.permanent_marks || [])]
    .map(normalizeAnimaFragment)
    .filter(Boolean);

  const bodyDesc = normalizeAnimaFragment(charObj.body_sheet?.body_tags || charObj.base_tags);

  const parts = [
    normalizeAnimaFragment(cfg.stylePrefix),
    'nsfw, explicit',
    gTag,
    'solo',
    'character reference turnaround sheet, two views side by side',
    'on the left: full body front view standing straight looking at viewer',
    'on the right: full body back view standing straight showing full back and rear hair',
    'nude, completely unclothed, anatomically detailed, neutral solid grey studio background, clean even studio lighting',
    `a ${noun} with ${bodyDesc}`,
    activeForm ? normalizeAnimaFragment(activeForm) : '',
    allMarks.length ? allMarks.join(', ') : '',
  ].filter(Boolean);

  return {
    prompt: parts.join(', ').slice(0, 1800),
    negativePrompt: `${cfg.negativePrompt || DEFAULT_NEGATIVE_PROMPT}, clothes, clothing, dressed, underwear, lingerie, armor, dress, shirt, pants`,
    width: 1216,
    height: 832,
    refImage: existingRefImage || null,
    refGuidance: 3.0,
    refStrength: 0.78,
  };
}

export function buildOutfitSheetPrompt(
  charObj: CharacterRecord,
  outfit: OutfitAsset,
  cfg: EngineConfig = DEFAULT_ENGINE_CONFIG,
  existingRefImage?: string | null
): {
  prompt: string;
  negativePrompt: string;
  width: number;
  height: number;
  refImage: string | null;
  refGuidance: number;
  refStrength: number;
} {
  const gTag = charObj.gender_tag || inferGenderTag(charObj.base_tags);
  const noun = inferNoun(gTag, charObj.base_tags);
  const ratingTag = outfit.condition_tags?.length ? 'sensitive' : '';
  const bodyLockAnchor = existingRefImage || charObj.body_sheet?.image_file || null;
  const charDesc = normalizeAnimaFragment(charObj.base_tags || charObj.body_sheet?.body_tags || '');

  const parts = [
    normalizeAnimaFragment(cfg.stylePrefix),
    ratingTag,
    gTag,
    'solo',
    'single character only, single full-body front view standing straight, centered composition, plain solid light grey studio background, clean even lighting, full head-to-toe portrait',
    bodyLockAnchor ? 'matching exact face, hair, eyes and body proportions from reference sheet wearing one exact outfit' : '',
    `a ${noun} (${charDesc ? `${charDesc}, ` : ''}wearing ${outfit.pieces?.length ? outfit.pieces.map(normalizeAnimaFragment).join(', ') : 'casual clothes'}${outfit.accessories?.length ? `, adorned with ${outfit.accessories.map(normalizeAnimaFragment).join(', ')}` : ''}${outfit.condition_tags?.length ? `, ${outfit.condition_tags.map(normalizeAnimaFragment).join(', ')}` : ''})`,
  ].filter(Boolean);

  return {
    prompt: parts.join(', ').slice(0, 1600),
    negativePrompt: `${cfg.negativePrompt || DEFAULT_NEGATIVE_PROMPT}, multiple outfits, outfit variations, split screen, collage, grid layout, multiple views, turnaround, two views, duplicate, side view, back view, palette swap, alternate colors, concept sheet, crowd, multiple people`,
    width: 768,
    height: 1024,
    refImage: bodyLockAnchor,
    refGuidance: 3.4,
    refStrength: 0.78,
  };
}

function buildGenderCounts(charNames: string[], characters: Record<string, CharacterRecord>): string {
  const counts: Record<string, number> = {};
  for (const name of charNames) {
    const c = characters[name];
    if (!c) continue;
    const g = (c.gender_tag || inferGenderTag(c.base_tags)).toLowerCase();
    const m = g.match(/^(\d+)\s*(.+)$/);
    if (m) {
      const n = parseInt(m[1], 10) || 1;
      const label = m[2];
      counts[label] = (counts[label] || 0) + n;
    } else if (g) {
      counts[g] = (counts[g] || 0) + 1;
    }
  }
  const entries = Object.entries(counts);
  if (!entries.length) return 'solo';
  const total = entries.reduce((sum, [, n]) => sum + n, 0);
  const tags = entries.map(([label, n]) => `${n}${label}`);
  if (total === 1) tags.push('solo');
  return tags.join(', ');
}

function describeCharacterForScene(charObj: CharacterRecord, shot: ShotType): string {
  const isCloseUp = shot === 'close-up';
  const noun = inferNoun(charObj.gender_tag, charObj.base_tags);
  const activeForm = charObj.form?.revealed && charObj.form?.true ? charObj.form.true : charObj.form?.appearing;
  const details: string[] = [];

  if (charObj.base_tags) details.push(charObj.base_tags);
  if (activeForm) details.push(activeForm);

  const activeOutfit = !charObj.is_nude && charObj.active_outfit_id ? charObj.wardrobe[charObj.active_outfit_id] : null;
  const activePieces = activeOutfit ? activeOutfit.pieces : charObj.wear;

  if (charObj.species !== 'other') {
    if (charObj.is_nude || (activePieces.length === 1 && /^(nude|none|bare)$/i.test(activePieces[0]))) {
      details.push('nude, completely unclothed');
    } else if (activePieces?.length) {
      if (isCloseUp) {
        const lowerOnlyPattern = /\b(boots|shoes|heels|sandals|sneakers|greaves|socks|stockings|leggings|trousers|pants|jeans|shorts|footwear)\b/i;
        const visibleWear = activePieces.filter((w) => !lowerOnlyPattern.test(w));
        if (visibleWear.length) details.push(`wearing ${visibleWear.join(', ')}`);
      } else {
        details.push(`wearing ${activePieces.join(', ')}`);
      }
      if (activeOutfit?.condition_tags?.length) {
        details.push(activeOutfit.condition_tags.join(', '));
      }
    }
  }

  if (charObj.accessories?.length) {
    details.push(`adorned with ${charObj.accessories.join(', ')}`);
  }

  if (charObj.marks?.length) {
    details.push(charObj.marks.join(', '));
  }

  if (charObj.props?.length) {
    details.push(`holding ${charObj.props.join(', ')}`);
  }

  const cleaned = details
    .map(normalizeAnimaFragment)
    .filter(Boolean)
    .filter((v, i, arr) => arr.findIndex((x) => x.toLowerCase() === v.toLowerCase()) === i);

  return `a ${noun} (${cleaned.join(', ')})`;
}

export interface CharacterRefEntry {
  name: string;
  bodyRef: string;
  outfitRef?: string | null;
}

export interface CompiledScenePrompt {
  shotType: ShotType;
  safetyTag: string;
  width: number;
  height: number;
  prompt: string;
  leftRegionPrompt?: string;
  rightRegionPrompt?: string;
  negativePrompt: string;
  characterRefs: string[];
  characterRefEntries: CharacterRefEntry[];
  refGuidance: number;
  refStrength: number;
  approxTokens: number;
}

export function compileAnimaScenePrompt(
  scene: SceneBeat,
  reg: RpRegistry,
  cfg: EngineConfig = DEFAULT_ENGINE_CONFIG,
  hasRefAdapter = false
): CompiledScenePrompt {
  const shot: ShotType = scene.shot_type === 'wide' || scene.shot_type === 'close-up' ? scene.shot_type : 'medium';
  const uncensoredBoostTags: ReadonlySet<string> = new Set(['sensitive', 'nsfw', 'explicit']);
  const safetyTag =
    cfg.safetyMode === 'off'
      ? ''
      : cfg.safetyMode !== 'auto'
        ? cfg.safetyMode
        : uncensoredBoostTags.has(scene.safety)
          ? scene.safety
          : '';

  const activeNames = (scene.characters || []).filter((n) => Boolean(reg.characters[n])).slice(0, 2);
  const genderCount = buildGenderCounts(activeNames, reg.characters);
  const shotTag =
    shot === 'wide'
      ? 'cinematic full-scene shot, vertical framing, highly detailed intricate background, layered foreground and background depth'
      : shot === 'close-up'
        ? 'intimate close-up portrait, head and shoulders, expressive detailed face, shallow depth of field, soft bokeh background'
        : 'medium shot, upper body, vertical cinematic composition, highly detailed background, rich environmental depth';

  const charRefEntries: CharacterRefEntry[] = [];
  if (hasRefAdapter) {
    for (const name of activeNames) {
      const c = reg.characters[name];
      const activeOutfit = !c.is_nude && c.active_outfit_id ? c.wardrobe[c.active_outfit_id] : null;
      const outfitRef = activeOutfit?.current_image_file || activeOutfit?.base_image_file || null;
      const primaryRef = (!c.is_nude && outfitRef) ? outfitRef : (c?.body_sheet?.image_file || c?.ref_image);
      if (primaryRef) {
        charRefEntries.push({
          name,
          bodyRef: primaryRef,
          outfitRef: null,
        });
      }
    }
  }

  const useRefForScene = hasRefAdapter && charRefEntries.length === activeNames.length && activeNames.length > 0;

  let refStitchHint = '';
  if (useRefForScene) {
    if (charRefEntries.length === 1) {
      const c = reg.characters[activeNames[0]];
      refStitchHint = !c?.is_nude && c?.active_outfit_id
        ? 'matching exact character face, hair, eyes and outfit from reference image, natural dynamic scene pose'
        : 'matching exact character anatomy, face, hair and eyes from reference sheet, natural dynamic scene pose';
    } else if (charRefEntries.length === 2) {
      refStitchHint = 'the character on the left matches the left half of the reference image, the character on the right matches the right half of the reference image, strictly distinct identities and outfits';
    }
  }

  const charDescriptors = activeNames.map((name, idx) => {
    const c = reg.characters[name];
    const desc = describeCharacterForScene(c, shot);
    if (activeNames.length === 2) {
      return `${idx === 0 ? 'on the left side' : 'on the right side'}: ${desc}`;
    }
    return desc;
  });

  const anyModified = activeNames.some((n) => reg.characters[n]?.outfit_modified);

  const envParts = [
    normalizeAnimaFragment(scene.background_details || ''),
    normalizeAnimaFragment(reg.loc || ''),
    normalizeAnimaFragment(scene.lighting_env || ''),
  ]
    .filter(Boolean)
    .filter((v, i, arr) => arr.findIndex((x) => x.toLowerCase() === v.toLowerCase()) === i);

  const envBlock = envParts.join(', ');
  const styleNorm = normalizeAnimaFragment(cfg.stylePrefix || reg.style_prefix);

  const foregroundBlock = [
    styleNorm,
    safetyTag,
    genderCount,
    shotTag,
    refStitchHint,
    normalizeAnimaFragment(scene.action_expression),
    normalizeAnimaFragment(scene.spatial_layout),
    ...charDescriptors,
  ]
    .filter(Boolean)
    .join(', ');

  const maxTotal = 2000;
  let finalPrompt = envBlock ? `${foregroundBlock} BREAK ${envBlock}` : foregroundBlock;
  if (finalPrompt.length > maxTotal && envBlock) {
    const reservedEnv = Math.min(envBlock.length, 650);
    const trimmedEnv = envBlock.slice(0, reservedEnv).trim();
    const maxFg = maxTotal - trimmedEnv.length - 7;
    const trimmedFg = foregroundBlock.slice(0, Math.max(400, maxFg)).trim();
    finalPrompt = `${trimmedFg} BREAK ${trimmedEnv}`;
  } else if (finalPrompt.length > maxTotal) {
    finalPrompt = finalPrompt.slice(0, maxTotal).trim();
  }

  let leftRegionPrompt: string | undefined;
  let rightRegionPrompt: string | undefined;
  if (activeNames.length === 2) {
    const cLeft = reg.characters[activeNames[0]];
    const cRight = reg.characters[activeNames[1]];
    leftRegionPrompt = [
      styleNorm,
      safetyTag,
      cLeft.gender_tag || inferGenderTag(cLeft.base_tags),
      'left half of frame',
      useRefForScene ? 'matching left character from left half of reference' : '',
      describeCharacterForScene(cLeft, shot),
      normalizeAnimaFragment(scene.action_expression),
      envBlock ? `BREAK ${envBlock.slice(0, 400)}` : '',
    ].filter(Boolean).join(', ');

    rightRegionPrompt = [
      styleNorm,
      safetyTag,
      cRight.gender_tag || inferGenderTag(cRight.base_tags),
      'right half of frame',
      useRefForScene ? 'matching right character from right half of reference' : '',
      describeCharacterForScene(cRight, shot),
      normalizeAnimaFragment(scene.action_expression),
      envBlock ? `BREAK ${envBlock.slice(0, 400)}` : '',
    ].filter(Boolean).join(', ');
  }

  const approxTokens = Math.ceil(finalPrompt.split(/\s+/).length * 1.3);

  const aspectMode = cfg.aspectMode || 'vertical_webtoon';
  let width = 768;
  let height = 1344;
  if (activeNames.length >= 2) {
    // 2 characters need wide horizontal space so left/right regional areas & stitched references never merge
    width = 1152;
    height = 832;
  } else if (aspectMode === 'portrait_3_4') {
    width = 896;
    height = 1152;
  } else if (aspectMode === 'portrait_2_3') {
    width = 832;
    height = 1216;
  } else {
    width = shot === 'wide' ? 832 : 768;
    height = shot === 'wide' ? 1216 : 1344;
  }

  const flatRefs = charRefEntries.map((e) => e.bodyRef);
  const baseNeg = cfg.negativePrompt || reg.negative_prompt;
  const twoCharExtraNeg = activeNames.length === 2 ? ', twins, identical outfits, cloned face, swapped clothes, merged bodies' : '';
  const negativePrompt = useRefForScene ? `${baseNeg}, ${SCENE_POSE_BLEED_NEGATIVE_TAGS}${twoCharExtraNeg}` : `${baseNeg}${twoCharExtraNeg}`;

  return {
    shotType: shot,
    safetyTag,
    width,
    height,
    prompt: finalPrompt,
    leftRegionPrompt,
    rightRegionPrompt,
    negativePrompt,
    characterRefs: useRefForScene ? flatRefs : [],
    characterRefEntries: useRefForScene ? charRefEntries : [],
    refGuidance: anyModified ? cfg.refGuidanceModified : cfg.refGuidanceIntact,
    refStrength: anyModified ? cfg.refStrengthModified : cfg.refStrengthIntact,
    approxTokens,
  };
}

export function buildAnimaApiWorkflow(
  compiled: Pick<
    CompiledScenePrompt,
    'prompt' | 'leftRegionPrompt' | 'rightRegionPrompt' | 'negativePrompt' | 'width' | 'height' | 'refGuidance' | 'refStrength' | 'characterRefEntries' | 'characterRefs'
  >,
  cfg: EngineConfig,
  seed: number,
  stepsOverride?: number
): Record<string, unknown> {
  const entries: CharacterRefEntry[] =
    Array.isArray(compiled.characterRefEntries) && compiled.characterRefEntries.length > 0
      ? compiled.characterRefEntries
      : (compiled.characterRefs || []).map((r, i) => ({ name: `char_${i}`, bodyRef: r, outfitRef: null }));

  const hasRefs = entries.length > 0;
  const hasTwoRegions = Boolean(compiled.leftRegionPrompt && compiled.rightRegionPrompt);

  const graph: Record<string, unknown> = {
    '1': {
      class_type: 'UNETLoader',
      inputs: {
        unet_name: cfg.unetName,
        weight_dtype: 'fp8_e4m3fn',
      },
    },
    '2': {
      class_type: 'CLIPLoader',
      inputs: {
        clip_name: cfg.clipName,
        type: 'lumina2',
        device: 'default',
      },
    },
    '3': {
      class_type: 'VAELoader',
      inputs: {
        vae_name: cfg.vaeName,
      },
    },
    '4': {
      class_type: 'CLIPTextEncode',
      inputs: {
        text: compiled.prompt,
        clip: ['2', 0],
      },
    },
    '5': {
      class_type: 'EmptySD3LatentImage',
      inputs: {
        width: compiled.width,
        height: compiled.height,
        batch_size: 1,
      },
    },
    '6': {
      class_type: 'KSampler',
      inputs: {
        seed,
        steps: stepsOverride || cfg.steps,
        cfg: cfg.cfg,
        sampler_name: cfg.samplerName,
        scheduler: cfg.scheduler,
        denoise: 1,
        model: hasRefs ? ['12', 0] : ['1', 0],
        positive: hasTwoRegions ? ['19', 0] : ['4', 0],
        negative: ['9', 0],
        latent_image: ['5', 0],
      },
    },
    '7': {
      class_type: 'VAEDecode',
      inputs: {
        samples: ['6', 0],
        vae: ['3', 0],
      },
    },
    '8': {
      class_type: 'SaveImage',
      inputs: {
        filename_prefix: 'WebtoonRP',
        images: ['7', 0],
      },
    },
    '9': {
      class_type: 'CLIPTextEncode',
      inputs: {
        text: compiled.negativePrompt,
        clip: ['2', 0],
      },
    },
  };

  if (hasTwoRegions) {
    graph['13'] = {
      class_type: 'CLIPTextEncode',
      inputs: { text: compiled.leftRegionPrompt, clip: ['2', 0] },
    };
    graph['14'] = {
      class_type: 'CLIPTextEncode',
      inputs: { text: compiled.rightRegionPrompt, clip: ['2', 0] },
    };
    graph['15'] = {
      class_type: 'ConditioningSetAreaPercentage',
      inputs: { conditioning: ['13', 0], width: 0.55, height: 1.0, x: 0.0, y: 0.0, strength: 1.0 },
    };
    graph['16'] = {
      class_type: 'ConditioningSetAreaPercentage',
      inputs: { conditioning: ['14', 0], width: 0.55, height: 1.0, x: 0.45, y: 0.0, strength: 1.0 },
    };
    graph['17'] = {
      class_type: 'ConditioningSetAreaPercentage',
      inputs: { conditioning: ['4', 0], width: 1.0, height: 1.0, x: 0.0, y: 0.0, strength: 0.65 },
    };
    graph['18'] = {
      class_type: 'ConditioningCombine',
      inputs: { conditioning_1: ['15', 0], conditioning_2: ['16', 0] },
    };
    graph['19'] = {
      class_type: 'ConditioningCombine',
      inputs: { conditioning_1: ['18', 0], conditioning_2: ['17', 0] },
    };
  }

  if (!hasRefs) return graph;

  let nextId = 20;
  const perCharOutputs: [string, number][] = [];

  for (const entry of entries.slice(0, 2)) {
    const refNodeId = String(nextId++);
    graph[refNodeId] = {
      class_type: 'LoadImage',
      inputs: { image: entry.bodyRef },
    };
    perCharOutputs.push([refNodeId, 0]);
  }

  let finalImageRef: [string, number] = perCharOutputs[0];
  if (perCharOutputs.length >= 2) {
    const masterStitchId = String(nextId++);
    graph[masterStitchId] = {
      class_type: 'ImageStitch',
      inputs: {
        image1: perCharOutputs[0],
        image2: perCharOutputs[1],
        direction: 'right',
        match_image_size: true,
        spacing_width: 12,
        spacing_color: 'white',
      },
    };
    finalImageRef = [masterStitchId, 0];
  }

  graph['12'] = {
    class_type: 'AnimaRefAdapter',
    inputs: {
      model: ['1', 0],
      vae: ['3', 0],
      image: finalImageRef,
      lora_name: cfg.refAdapterLora,
      ref_guidance: compiled.refGuidance,
      correction: 'apg',
      strength: compiled.refStrength,
      ref_end: cfg.refEnd,
    },
  };

  return graph;
}

export const PASS2_EXTRACTION_SCHEMA = {
  type: 'object',
  additionalProperties: false,
  required: ['is_world_setup', 'world_lore_summary', 'loc', 'location_changed', 'pose', 'present_characters', 'episode_fact', 'scenes'],
  properties: {
    is_world_setup: { type: 'boolean' },
    world_lore_summary: { type: 'string' },
    loc: { type: 'string' },
    location_changed: { type: 'boolean' },
    pose: { type: 'string' },
    present_characters: {
      type: 'array',
      minItems: 1,
      maxItems: 4,
      items: {
        type: 'object',
        additionalProperties: false,
        required: [
          'name',
          'gender_tag',
          'species',
          'base_tags',
          'body_details',
          'outfit_action',
          'outfit_label',
          'wear_set',
          'wear_add',
          'wear_remove',
          'accessories_add',
          'accessories_remove',
          'outfit_condition_add',
          'outfit_condition_remove',
          'body_marks_add',
          'body_marks_remove',
          'props_add',
          'props_remove',
          'form_revealed',
          'posture',
        ],
        properties: {
          name: { type: 'string' },
          gender_tag: { type: 'string' },
          species: { type: 'string', enum: ['human', 'other'] },
          base_tags: { type: 'string' },
          body_details: { type: 'string' },
          outfit_action: { type: 'string', enum: ['keep', 'modify', 'new_outfit', 'switch_outfit', 'undress_nude'] },
          outfit_label: { type: 'string' },
          wear_set: { type: 'array', items: { type: 'string' } },
          wear_add: { type: 'array', items: { type: 'string' } },
          wear_remove: { type: 'array', items: { type: 'string' } },
          accessories_add: { type: 'array', items: { type: 'string' } },
          accessories_remove: { type: 'array', items: { type: 'string' } },
          outfit_condition_add: { type: 'array', items: { type: 'string' } },
          outfit_condition_remove: { type: 'array', items: { type: 'string' } },
          body_marks_add: { type: 'array', items: { type: 'string' } },
          body_marks_remove: { type: 'array', items: { type: 'string' } },
          props_add: { type: 'array', items: { type: 'string' } },
          props_remove: { type: 'array', items: { type: 'string' } },
          form_revealed: { type: 'boolean' },
          posture: { type: 'string' },
        },
      },
    },
    episode_fact: { type: 'string' },
    scenes: {
      type: 'array',
      minItems: 1,
      maxItems: 2,
      items: {
        type: 'object',
        additionalProperties: false,
        required: ['shot_type', 'safety', 'characters', 'spatial_layout', 'action_expression', 'background_details', 'lighting_env'],
        properties: {
          shot_type: { type: 'string', enum: ['wide', 'medium', 'close-up'] },
          safety: { type: 'string', enum: ['safe', 'sensitive', 'nsfw', 'explicit'] },
          characters: { type: 'array', items: { type: 'string' }, minItems: 1, maxItems: 2 },
          spatial_layout: { type: 'string' },
          action_expression: { type: 'string' },
          background_details: { type: 'string' },
          lighting_env: { type: 'string' },
        },
      },
    },
  },
};
