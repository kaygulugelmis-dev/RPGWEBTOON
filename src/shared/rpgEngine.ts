// Pure Krea 2 Shared RPG State, Wardrobe Vault, Prompt Compiler & ComfyUI Workflow Engine (v7.0.0)

export interface CustomStylePreset {
  id: string;
  label: string;
  stylePrefix: string;
  negativePrompt?: string;
}

export interface LoraItem {
  id: string;
  name: string;
  enabled: boolean;
  strengthModel: number;
  strengthClip: number;
  triggerWords: string;
  applyTo: 'all' | 'scenes_only' | 'nsfw_only';
}

export interface EngineConfig {
  lmStudioUrl: string;
  lmModel: string;
  comfyUrl: string;
  unetName: string;
  clipName: string;
  vaeName: string;
  useRefLora: boolean;
  refLoraName: string;
  refLoraTextFusion: number;
  refLoraDitBody: number;
  refImageDetail: 'auto' | 'low' | 'normal' | 'high' | 'max';
  refLayoutSplit: number;
  samplingShift: number;
  steps: number;
  refSheetSteps: number;
  cfg: number;
  samplerName: string;
  scheduler: string;
  aspectMode: 'vertical_webtoon' | 'portrait_2_3' | 'portrait_3_4' | 'landscape_16_9';
  safetyMode: 'auto' | 'off' | 'safe' | 'sensitive' | 'nsfw' | 'explicit';
  stylePrefix: string;
  negativePrompt: string;
  customStylePresets?: CustomStylePreset[];
  activeLoras?: LoraItem[];
  qcEnabled: boolean;
  qcStrictness: 'low' | 'medium' | 'high';
  qcMaxRetries: number;
  qcVisionModel: string;
  imageGenerationEnabled?: boolean;
  unetWeightDtype?: 'auto' | 'default' | 'fp8_e4m3fn' | 'fp8_e4m3fn_fast' | 'fp8_e5m2';
  useSageAttention?: 'auto' | 'on' | 'off';
  useTorchCompile?: boolean;
  torchCompileMode?: string;
  useFirstBlockCache?: boolean;
  firstBlockCacheThreshold?: number;
  lazyBodySheet?: boolean;
  vramStrategy?: 'smart_16gb' | 'keep_resident' | 'aggressive_swap';
  maxPanelsPerTurn?: number;
  pass2Model?: string;
  pass2FastReasoning?: boolean;
  pass2SchemaMode?: 'hybrid_compact' | 'strict_full';
}

export interface BodySheetAsset {
  image_file: string | null;
  body_tags: string;
  permanent_marks: string[];
  transient_marks?: string[];
  last_rendered_marks: string[];
  version: number;
  needs_regen: boolean;
  skip_prev_ref?: boolean;
  updated_at: string;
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
  skip_prev_ref?: boolean;
  partial_undressed?: boolean;
  created_at: string;
  updated_at: string;
}

export interface CharacterRecord {
  name: string;
  species: 'human' | 'other';
  gender_tag: string;
  base_tags: string;
  wear: string[];
  accessories: string[];
  marks: string[];
  props: string[];
  form: {
    appearing: string;
    true: string;
    revealed: boolean;
  };
  secret?: string;
  personality?: string;
  ref_image: string | null;
  body_sheet: BodySheetAsset;
  wardrobe: Record<string, OutfitAsset>;
  active_outfit_id: string | null;
  is_nude: boolean;
  outfit_modified: boolean;
  last_loc: string;
  status: 'present' | 'offscreen';
}

export interface EpisodeFact {
  id: string;
  turn: number;
  characters: string[];
  summary: string;
  createdAt: string;
}

export interface SceneCharacterPlacement {
  name: string;
  position_and_posture: string;
  expression_and_gaze: string;
  bbox?: { x: number; y: number; w: number; h: number };
  depth?: number;
}

export interface SceneExtra {
  label: string;
  count: number;
  prompt: string;
  bbox?: { x: number; y: number; w: number; h: number };
  depth?: number;
}

export interface SceneDescriptor {
  shot_type: 'wide' | 'medium' | 'close-up';
  camera_angle?:
    | 'low-angle'
    | 'high-angle'
    | 'over-the-shoulder'
    | 'three-quarter-side'
    | 'dutch-tilt'
    | 'eye-level-profile'
    | 'top-down'
    | 'from-behind';
  interaction_mode?: 'separate' | 'unified_contact';
  gaze_direction?: string;
  safety: 'safe' | 'sensitive' | 'nsfw' | 'explicit';
  characters: string[];
  character_placements?: SceneCharacterPlacement[];
  extras?: SceneExtra[];
  spatial_layout?: string;
  action_expression: string;
  background_details: string;
  lighting_env: string;
}

export interface CharacterRegistry {
  chat_id: string;
  turn_count: number;
  lore_initialized: boolean;
  visual_seed?: number;
  last_camera_angle?: string;
  world: {
    genre: string;
    tone: string;
    lore: string;
    locations: string[];
    mystery: string;
  };
  loc: string;
  pose: string;
  characters: Record<string, CharacterRecord>;
  episode_facts: EpisodeFact[];
  scenes: SceneDescriptor[];
  active_scene_index: number;
  updated_at: string;
}

export interface Pass2CharacterDelta {
  name: string;
  gender_tag?: string;
  species?: 'human' | 'other';
  base_tags?: string;
  body_details?: string;
  outfit_action?: 'keep' | 'modify' | 'new_outfit' | 'switch_outfit' | 'undress_nude';
  outfit_label?: string;
  wear_set?: string[];
  wear_add?: string[];
  wear_remove?: string[];
  accessories_add?: string[];
  accessories_remove?: string[];
  outfit_condition_add?: string[];
  outfit_condition_remove?: string[];
  body_marks_add?: string[];
  body_marks_remove?: string[];
  props_add?: string[];
  props_remove?: string[];
  form_revealed?: boolean;
  posture?: string;
}

export interface Pass2Delta {
  is_world_setup?: boolean;
  world_lore_summary?: string;
  loc: string;
  location_changed?: boolean;
  pose?: string;
  present_characters: Pass2CharacterDelta[];
  episode_fact?: string;
  scenes: SceneDescriptor[];
}

export interface Krea2RefEntry {
  name: string;
  refImage: string;
  sourceType: 'body_ref' | 'outfit_ref' | 'qc_source_image';
  isBodyRef?: boolean;
  detail?: 'low' | 'normal' | 'high' | 'max';
  localAssetFilename?: string;
}

export interface CompiledScene {
  prompt: string;
  negativePrompt: string;
  width: number;
  height: number;
  shotType: 'wide' | 'medium' | 'close-up';
  cameraAngle?: string;
  interactionMode?: 'separate' | 'unified_contact';
  safetyTag: string;
  characterRefs: Krea2RefEntry[];
  isBodySheet?: boolean;
  isOutfitSheet?: boolean;
  loraScope?: 'scene' | 'card';
  stepsOverride?: number;
  cfgOverride?: number;
  layoutSplitOverride?: number;
}

export interface Krea2WorkflowCaps {
  hasKrea2RefEncoder?: boolean;
  krea2RefTextParam?: string;
  krea2RefHasDetail?: boolean;
  krea2RefHasLayoutSplit?: boolean;
  hasKrea2RefLoraLoader?: boolean;
  krea2RefLoraHasClip?: boolean;
  hasAltKrea2Encoder?: boolean;
  hasAuraFlowShift?: boolean;
  hasLoraLoader?: boolean;
  hasLoraLoaderModelOnly?: boolean;
  refLoraAvailable?: boolean;
  resolvedRefLoraName?: string;
}

export const DEFAULT_STYLE_PREFIX =
  'Cinematic semi-realistic webtoon illustration with finely detailed expressive faces, natural skin texture, luminous eyes, realistic fabric folds and material shading, dramatic atmospheric lighting, crisp depth of field, and cohesive painterly-cinematic rendering';

export const DEFAULT_NEGATIVE_PROMPT =
  'low quality, blurry, deformed anatomy, extra arms, extra legs, extra fingers, mutated hands, fused bodies, cloned duplicate person, split screen, comic panels, speech bubbles, text, watermark, signature, monochrome greyscale';

export const DEFAULT_KREA2_STYLE_PRESETS: Array<{ id: string; label: string; stylePrefix: string }> = [
  {
    id: 'krea2_semireal',
    label: 'Yarı-Gerçekçi Webtoon (Varsayılan)',
    stylePrefix: DEFAULT_STYLE_PREFIX,
  },
  {
    id: 'krea2_cinematic',
    label: 'Sinematik Film Karesi',
    stylePrefix:
      'Photorealistic cinematic film still shot on 35mm anamorphic lens, natural skin pores, intricate fabric weave and realistic reflections, moody atmospheric lighting, shallow depth of field, rich filmic color grading',
  },
  {
    id: 'krea2_manhwa',
    label: 'Modern Manhwa / Anime',
    stylePrefix:
      'High-detail modern Korean webtoon manhwa illustration, refined slender linework, glossy painterly shading, luminous expressive eyes, dynamic cinematic rim lighting, vivid rich backgrounds',
  },
  {
    id: 'krea2_dark_fantasy',
    label: 'Karanlık Fantezi Yağlıboya',
    stylePrefix:
      'Dark fantasy cinematic digital painting, dramatic chiaroscuro volumetric lighting, intricate weathered leather and ornate metal textures, atmospheric mist and embers, moody rich oil-painted depth',
  },
];

export const DEFAULT_ENGINE_CONFIG: EngineConfig = {
  lmStudioUrl: 'http://127.0.0.1:1234',
  lmModel: 'local-model',
  comfyUrl: 'http://127.0.0.1:8188',
  unetName: 'krea2_turbo_fp8_scaled.safetensors',
  clipName: 'qwen3vl_4b_bf16.safetensors',
  vaeName: 'qwen_image_vae.safetensors',
  useRefLora: true,
  refLoraName: 'krea2_identity_edit_v2.safetensors',
  refLoraTextFusion: 1.0,
  refLoraDitBody: 1.0,
  refImageDetail: 'auto',
  refLayoutSplit: 0.0,
  samplingShift: 0.0,
  steps: 8,
  refSheetSteps: 6,
  cfg: 1.0,
  samplerName: 'euler',
  scheduler: 'simple',
  aspectMode: 'vertical_webtoon',
  safetyMode: 'auto',
  stylePrefix: DEFAULT_STYLE_PREFIX,
  negativePrompt: DEFAULT_NEGATIVE_PROMPT,
  customStylePresets: [],
  activeLoras: [],
  qcEnabled: false,
  qcStrictness: 'medium',
  qcMaxRetries: 1,
  qcVisionModel: '',
  imageGenerationEnabled: true,
  unetWeightDtype: 'default',
  useSageAttention: 'auto',
  useTorchCompile: false,
  torchCompileMode: 'max-autotune-no-cudagraphs',
  useFirstBlockCache: false,
  firstBlockCacheThreshold: 0.12,
  lazyBodySheet: true,
  vramStrategy: 'smart_16gb',
  maxPanelsPerTurn: 2,
  pass2Model: '',
  pass2FastReasoning: true,
  pass2SchemaMode: 'hybrid_compact',
};

export function normalizeTextFragment(text: string): string {
  return String(text || '')
    .replace(/\r?\n/g, ' ')
    .replace(/\s+/g, ' ')
    .replace(/^[\s,.;]+|[\s,;]+$/g, '')
    .trim();
}

export function stripTrailingPunct(text: string): string {
  return normalizeTextFragment(text).replace(/[.!?]+$/, '').trim();
}

export function clampNumber(val: unknown, min: number, max: number, fallback: number): number {
  const n = Number(val);
  if (!Number.isFinite(n)) return fallback;
  return Math.max(min, Math.min(max, n));
}

export function normalizeActiveLoras(rawList: unknown): LoraItem[] {
  if (!Array.isArray(rawList)) return [];
  const out: LoraItem[] = [];
  const seen = new Set<string>();
  for (let i = 0; i < rawList.length; i++) {
    const item = rawList[i] as Partial<LoraItem> & { loraName?: string; filename?: string };
    if (!item || typeof item !== 'object') continue;
    const name = String(item.name || item.loraName || item.filename || '').trim();
    if (!name) continue;
    const key = name.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    out.push({
      id: String(item.id || `lora_${i + 1}_${slugifyId(name, 'lora')}`),
      name,
      enabled: item.enabled !== false,
      strengthModel: Math.round(clampNumber(item.strengthModel, -2.0, 2.0, 0.8) * 100) / 100,
      strengthClip: Math.round(clampNumber(item.strengthClip, -2.0, 2.0, 0.8) * 100) / 100,
      triggerWords: String(item.triggerWords || '').trim().slice(0, 300),
      applyTo: item.applyTo === 'scenes_only' || item.applyTo === 'nsfw_only' ? item.applyTo : 'all',
    });
  }
  return out;
}

export function collectLoraTriggerString(
  cfg: Partial<EngineConfig>,
  scope: 'scene' | 'card' = 'scene',
  safetyTag: string = 'safe',
  isBodySheet = false
): string {
  const loras = normalizeActiveLoras(cfg?.activeLoras);
  const parts: string[] = [];
  const isNsfwContext = isBodySheet || safetyTag === 'nsfw' || safetyTag === 'explicit';
  for (const lora of loras) {
    if (!lora.enabled) continue;
    if (scope === 'card' && lora.applyTo === 'scenes_only') continue;
    if (lora.applyTo === 'nsfw_only' && !isNsfwContext) continue;
    const tw = normalizeTextFragment(lora.triggerWords);
    if (tw) parts.push(tw);
  }
  return parts.join(', ');
}

export function slugifyId(input: string, fallback = 'item'): string {
  const slug = String(input || '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '_')
    .replace(/^_+|_+$/g, '')
    .slice(0, 36);
  return slug || fallback;
}

export function inferGenderTag(baseTags: string, explicitGender?: string): string {
  if (explicitGender) {
    const g = explicitGender.trim().toLowerCase();
    if (['1girl', '1boy', '1other'].includes(g)) return g;
    if (g.includes('female') || g.includes('woman') || g.includes('girl')) return '1girl';
    if (g.includes('male') || g.includes('man') || g.includes('boy')) return '1boy';
  }
  const low = String(baseTags || '').toLowerCase();
  if (/\b(woman|girl|female|lady|maiden|queen|princess|witch|goddess|breasts|cleavage)\b/.test(low)) return '1girl';
  if (/\b(man|boy|male|knight|king|prince|beard|stubble|muscular man)\b/.test(low)) return '1boy';
  return '1other';
}

export function inferSubjectNoun(genderTag: string, baseTags = ''): string {
  const g = (genderTag || inferGenderTag(baseTags)).toLowerCase();
  if (g.includes('girl')) return 'woman';
  if (g.includes('boy')) return 'man';
  return 'person';
}

export function createDefaultBodySheet(bodyTags = ''): BodySheetAsset {
  return {
    image_file: null,
    body_tags: normalizeTextFragment(bodyTags),
    permanent_marks: [],
    transient_marks: [],
    last_rendered_marks: [],
    version: 0,
    needs_regen: true,
    updated_at: new Date().toISOString(),
  };
}

export function computeOutfitSignature(outfit: OutfitAsset): string {
  const pieces = [...(outfit.pieces || [])].map((s) => s.toLowerCase().trim()).filter(Boolean).sort();
  const conds = [...(outfit.condition_tags || [])].map((s) => s.toLowerCase().trim()).filter(Boolean).sort();
  return `${pieces.join('|')}##${conds.join('|')}`;
}

export function normalizeCharacterRecord(raw: Partial<CharacterRecord>, fallbackName: string): CharacterRecord {
  const name = raw.name || fallbackName;
  const baseTags = normalizeTextFragment(raw.base_tags || '');
  const genderTag = inferGenderTag(baseTags, raw.gender_tag);
  const now = new Date().toISOString();

  const bodySheet: BodySheetAsset = raw.body_sheet
    ? {
        image_file: raw.body_sheet.image_file ?? raw.ref_image ?? null,
        body_tags: normalizeTextFragment(raw.body_sheet.body_tags || baseTags),
        permanent_marks: Array.isArray(raw.body_sheet.permanent_marks)
          ? raw.body_sheet.permanent_marks.map(normalizeTextFragment).filter(Boolean)
          : [],
        transient_marks: Array.isArray(raw.body_sheet.transient_marks)
          ? raw.body_sheet.transient_marks.map(normalizeTextFragment).filter(Boolean)
          : [],
        last_rendered_marks: Array.isArray(raw.body_sheet.last_rendered_marks)
          ? raw.body_sheet.last_rendered_marks
          : [],
        version: Number(raw.body_sheet.version) || 0,
        needs_regen: raw.body_sheet.needs_regen ?? !raw.body_sheet.image_file,
        updated_at: raw.body_sheet.updated_at || now,
      }
    : {
        ...createDefaultBodySheet(baseTags),
        image_file: raw.ref_image ?? null,
        needs_regen: !raw.ref_image,
      };

  const wardrobe: Record<string, OutfitAsset> = {};
  if (raw.wardrobe && typeof raw.wardrobe === 'object') {
    for (const [k, v] of Object.entries(raw.wardrobe)) {
      if (!v) continue;
      const id = v.id || k;
      wardrobe[id] = {
        id,
        label: v.label || id,
        pieces: Array.isArray(v.pieces) ? v.pieces.map(normalizeTextFragment).filter(Boolean) : [],
        accessories: Array.isArray(v.accessories) ? v.accessories.map(normalizeTextFragment).filter(Boolean) : [],
        condition_tags: Array.isArray(v.condition_tags) ? v.condition_tags.map(normalizeTextFragment).filter(Boolean) : [],
        base_image_file: v.base_image_file ?? null,
        current_image_file: v.current_image_file ?? v.base_image_file ?? null,
        last_rendered_signature: v.last_rendered_signature || '',
        version: Number(v.version) || 0,
        needs_regen: v.needs_regen ?? !(v.current_image_file || v.base_image_file),
        created_at: v.created_at || now,
        updated_at: v.updated_at || now,
      };
    }
  }

  let activeOutfitId = raw.active_outfit_id ?? null;
  let isNude = Boolean(raw.is_nude);
  const rawWear = Array.isArray(raw.wear) ? raw.wear.map(normalizeTextFragment).filter(Boolean) : [];
  if (!isNude && Object.keys(wardrobe).length === 0 && rawWear.length > 0 && !rawWear.every((w) => /^(nude|none|bare)$/i.test(w))) {
    const id = 'outfit_1';
    wardrobe[id] = {
      id,
      label: 'Varsayılan Kıyafet',
      pieces: rawWear,
      accessories: Array.isArray(raw.accessories) ? raw.accessories.map(normalizeTextFragment).filter(Boolean) : [],
      condition_tags: [],
      base_image_file: null,
      current_image_file: null,
      last_rendered_signature: '',
      version: 0,
      needs_regen: true,
      created_at: now,
      updated_at: now,
    };
    activeOutfitId = id;
  }

  if (activeOutfitId && !wardrobe[activeOutfitId]) {
    activeOutfitId = Object.keys(wardrobe)[0] || null;
  }
  if (!isNude && !activeOutfitId && Object.keys(wardrobe).length > 0) {
    activeOutfitId = Object.keys(wardrobe)[0];
  }

  const activeOutfit = activeOutfitId ? wardrobe[activeOutfitId] : null;
  return {
    name,
    species: raw.species === 'other' ? 'other' : 'human',
    gender_tag: genderTag,
    base_tags: baseTags,
    wear: isNude ? [] : activeOutfit ? [...activeOutfit.pieces] : rawWear,
    accessories: Array.isArray(raw.accessories) ? raw.accessories.map(normalizeTextFragment).filter(Boolean) : [],
    marks: Array.isArray(raw.marks) ? raw.marks.map(normalizeTextFragment).filter(Boolean) : [...bodySheet.permanent_marks],
    props: Array.isArray(raw.props) ? raw.props.map(normalizeTextFragment).filter(Boolean) : [],
    form: raw.form || { appearing: '', true: '', revealed: false },
    secret: raw.secret,
    personality: raw.personality,
    ref_image: bodySheet.image_file,
    body_sheet: bodySheet,
    wardrobe,
    active_outfit_id: isNude ? null : activeOutfitId,
    is_nude: isNude,
    outfit_modified: Boolean(activeOutfit && activeOutfit.condition_tags.length > 0),
    last_loc: raw.last_loc || '',
    status: raw.status === 'offscreen' ? 'offscreen' : 'present',
  };
}

export function createEmptyRegistry(chatId = 'demo_chat'): CharacterRegistry {
  return {
    chat_id: chatId,
    turn_count: 0,
    lore_initialized: false,
    visual_seed: Math.floor(Math.random() * 1e11) + 10000,
    world: { genre: '', tone: '', lore: '', locations: [], mystery: '' },
    loc: '',
    pose: '',
    characters: {},
    episode_facts: [],
    scenes: [],
    active_scene_index: 0,
    updated_at: new Date().toISOString(),
  };
}

function mergeAddList(existing: string[], additions: string[] = []): string[] {
  const out = [...existing];
  for (const raw of additions) {
    const clean = normalizeTextFragment(raw);
    if (!clean) continue;
    if (!out.some((x) => x.toLowerCase() === clean.toLowerCase())) {
      out.push(clean);
    }
  }
  return out;
}

function mergeRemoveList(existing: string[], removals: string[] = []): string[] {
  if (!removals.length) return [...existing];
  const remLower = removals.map((r) => normalizeTextFragment(r).toLowerCase()).filter(Boolean);
  return existing.filter((item) => {
    const low = item.toLowerCase();
    return !remLower.some((rem) => low === rem || low.includes(rem) || rem.includes(low));
  });
}

const GARMENT_FAMILIES: Array<{ key: string; re: RegExp }> = [
  { key: 'outer', re: /\b(?:jacket|coat|cloak|cape|robe|mantle|cardigan|hoodie|shawl|scarf|vest|waistcoat|armor|cuirass|breastplate|chest\s*piece|pauldron|overcoat|trench|blazer)\b|ceket|palto|pelerin|[şs]al|yelek|z[ıi]rh|h[ıi]rka|kaban|mont|atk[ıi]/i },
  { key: 'top', re: /\b(?:shirt|tunic|blouse|t-?shirt|tee|sweater|pullover|jersey|chemise|camisole|tank\s*top|crop\s*top|bodice|corset|bustier|halter|tube\s*top|top|upper\s*(?:body|clothes|garment|wear))\b|g[öo]mle[kğ]|ti[şs][öo]rt|tuni[kğ]|bluz|kazak|korse|b[üu]stiyer|[üu]st(?:[üu]n[üu]|l[üu][ğg]|[üu]ndeki)?/i },
  { key: 'bra', re: /\b(?:bra|brassiere|bralette|bikini\s*top|bandeau)\b|s[üu]tyen/i },
  { key: 'dress', re: /\b(?:dress|gown|sundress|minidress|jumpsuit|romper|one-?piece|kimono)\b|elbise|entari/i },
  { key: 'lower', re: /\b(?:pants|trousers|jeans|leggings|shorts|skirt|miniskirt|kilt|breeches|culottes|bottoms?|lower\s*(?:body|clothes|garment|wear))\b|pantolon|[şs]ort|ete[kğ]|tayt|alt(?:[ıi]n[ıi]|[ıi]ndaki)?/i },
  { key: 'panties', re: /\b(?:panties|underwear|briefs|boxers|thong|g-?string|knickers|bikini\s*bottom|underpants)\b|k[üu]lot|i[çc]\s*[çc]ama[şs][ıi]r/i },
  { key: 'footwear', re: /\b(?:boots?|shoes?|heels?|high\s*heels?|stiletto|pumps?|sandals?|sneakers?|loafers?|slippers?|flats?|sabatons?|greaves?|footwear)\b|bot(?:lar)?|ayakkab[ıi]|[çc]izme|topuklu|terlik|sandalet/i },
  { key: 'socks', re: /\b(?:socks?|stockings?|tights?|pantyhose|thigh-?highs?|fishnets?|knee-?highs?)\b|[çc]orap|file\s*[çc]orap/i },
];

const UPPER_FULL_RE = /\b(?:shirt|tunic|blouse|t-?shirt|tee|sweater|pullover|jersey|jacket|coat|cloak|cape|robe|mantle|hoodie|cardigan|vest|waistcoat|armor|cuirass|breastplate|chest\s*piece|bodice|corset|bustier|halter|tube\s*top|bodysuit|leotard|chemise|camisole|tank\s*top|crop\s*top|top|dress|gown|sundress|minidress|jumpsuit|romper|kimono|haori|uniform|blazer|overcoat|toga|kaftan|tabard)\b/i;
const BRA_RE = /\b(?:bra|brassiere|bralette|bikini\s*top|lingerie\s*top|bandeau)\b/i;
const LOWER_FULL_RE = /\b(?:pants|trousers|jeans|leggings|shorts|skirt|miniskirt|kilt|breeches|culottes|dress|gown|sundress|minidress|jumpsuit|romper|kimono|robe|tunic|toga|kaftan|sarong|wraps?|drapes?|bodysuit|leotard|catsuit|tabard|tights|hose|chaps|loincloth)\b/i;
const PANTIES_RE = /\b(?:panties|underwear|briefs|boxers|thong|g-?string|knickers|bikini\s*bottom|lingerie\s*bottom|underpants)\b/i;

function mergeRemoveGarments(existing: string[], removals: string[] = []): string[] {
  if (!removals.length) return [...existing];
  let cur = [...existing];
  for (const rawRem of removals) {
    const rem = normalizeTextFragment(rawRem).toLowerCase();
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
    if (isBroadUpper) { famKeys.add('top'); famKeys.add('outer'); }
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

function analyzeClothingCoverage(pieces: string[] = [], conditionTags: string[] = [], genderTag = '', isPartiallyUndressed = false) {
  const clean = pieces.map(normalizeTextFragment).filter(Boolean);
  const joined = clean.join(', ');
  const condJoined = conditionTags.map(normalizeTextFragment).join(', ');
  const hasUpperFull = UPPER_FULL_RE.test(joined);
  const hasBra = BRA_RE.test(joined);
  const hasLowerFull = LOWER_FULL_RE.test(joined);
  const hasPanties = PANTIES_RE.test(joined);
  const hasUpper = hasUpperFull || hasBra;
  const hasLower = hasLowerFull || hasPanties;
  const isFemale = String(genderTag || '').includes('girl');
  const explicitTopless = /\b(?:topless|shirtless|bare\s+chest|bare\s+breasts|no\s+shirt|no\s+top|without\s+(?:a\s+)?shirt)\b|[üu]sts[üu]z|[üu]st[üu]\s*[çc][ıi]plak/i.test(condJoined);
  const explicitBottomless = /\b(?:bottomless|pantless|no\s+pants|no\s+skirt|bare\s+lower)\b|alts[ıi]z|alt[ıi]\s*[çc][ıi]plak/i.test(condJoined);
  const isTopless = clean.length > 0 && (explicitTopless || (Boolean(isPartiallyUndressed) && !hasUpper));
  const isBottomless = clean.length > 0 && (explicitBottomless || (Boolean(isPartiallyUndressed) && !hasLower));
  const isAccessoriesOnly = clean.length > 0 && Boolean(isPartiallyUndressed) && !hasUpper && !hasLower;
  const isSensitiveOnly = clean.length > 0 && Boolean(isPartiallyUndressed) && !isTopless && !isBottomless && ((!hasUpperFull && hasBra) || (!hasLowerFull && hasPanties));
  const isExplicitPartial = isTopless || isBottomless || isAccessoriesOnly;
  const isPartial = isExplicitPartial || isSensitiveOnly;
  return { hasUpperFull, hasBra, hasLowerFull, hasPanties, hasUpper, hasLower, isFemale, isTopless, isBottomless, isAccessoriesOnly, isSensitiveOnly, isExplicitPartial, isPartial };
}

function findMatchingOutfitId(charObj: CharacterRecord, label?: string, pieces: string[] = []): string | null {
  const outfits = Object.values(charObj.wardrobe || {});
  if (!outfits.length) return null;
  const targetCov = pieces.length ? analyzeClothingCoverage(pieces, [], charObj.gender_tag) : null;
  if (label && !pieces.length) {
    const cleanLabel = label.trim().toLowerCase();
    const byLabel = outfits.find(
      (o) => o.label.toLowerCase() === cleanLabel || o.id.toLowerCase() === slugifyId(cleanLabel)
    );
    if (byLabel) return byLabel.id;
  }
  if (label && pieces.length && targetCov) {
    const cleanLabel = label.trim().toLowerCase();
    const byLabel = outfits.find((o) => {
      if (o.label.toLowerCase() !== cleanLabel && o.id.toLowerCase() !== slugifyId(cleanLabel)) return false;
      const oCov = analyzeClothingCoverage(o.pieces || [], o.condition_tags || [], charObj.gender_tag);
      return oCov.hasUpper === targetCov.hasUpper && oCov.hasLower === targetCov.hasLower && Math.abs(o.pieces.length - pieces.length) <= 1;
    });
    if (byLabel) return byLabel.id;
  }
  if (pieces.length && targetCov) {
    const targetSet = new Set(pieces.map((p) => p.toLowerCase().trim()));
    for (const o of outfits) {
      const oCov = analyzeClothingCoverage(o.pieces || [], o.condition_tags || [], charObj.gender_tag);
      if (oCov.hasUpper !== targetCov.hasUpper || oCov.hasLower !== targetCov.hasLower || oCov.isTopless !== targetCov.isTopless || oCov.isBottomless !== targetCov.isBottomless) continue;
      const overlap = o.pieces.filter((p) => targetSet.has(p.toLowerCase().trim())).length;
      if (overlap >= Math.max(1, Math.ceil(Math.max(o.pieces.length, pieces.length) * 0.75))) {
        return o.id;
      }
    }
  }
  return null;
}

export function applyPass2Delta(prev: CharacterRegistry, delta: Pass2Delta): CharacterRegistry {
  const next: CharacterRegistry = JSON.parse(JSON.stringify(prev));
  next.turn_count = (next.turn_count || 0) + 1;
  next.updated_at = new Date().toISOString();

  if (delta.is_world_setup) {
    next.lore_initialized = true;
    if (delta.world_lore_summary && !next.world.lore) {
      next.world.lore = delta.world_lore_summary.trim();
    }
  }
  if (delta.loc && (!next.loc || delta.location_changed !== false)) {
    next.loc = normalizeTextFragment(delta.loc);
  }
  if (delta.pose) next.pose = normalizeTextFragment(delta.pose);
  if (Array.isArray(delta.scenes) && delta.scenes.length) {
    next.scenes = delta.scenes.slice(0, 2);
    const lastAngle = delta.scenes[delta.scenes.length - 1]?.camera_angle;
    if (lastAngle) next.last_camera_angle = lastAngle;
  }

  const seenNames = new Set<string>();
  for (const item of delta.present_characters || []) {
    const safeName = String(item.name || '').trim().replace(/\s+/g, '_');
    if (!safeName) continue;
    const existingKey = Object.keys(next.characters).find((k) => k.toLowerCase() === safeName.toLowerCase()) || safeName;
    seenNames.add(existingKey);

    let charObj = next.characters[existingKey];
    const isNew = !charObj;
    if (!charObj) {
      charObj = normalizeCharacterRecord(
        {
          name: existingKey,
          species: item.species || 'human',
          gender_tag: inferGenderTag(item.base_tags || '', item.gender_tag),
          base_tags: normalizeTextFragment(item.base_tags || ''),
          body_sheet: {
            ...createDefaultBodySheet(item.body_details || item.base_tags || ''),
            needs_regen: true,
          },
          wardrobe: {},
          active_outfit_id: null,
          is_nude: false,
          last_loc: next.loc,
          status: 'present',
        },
        existingKey
      );
      next.characters[existingKey] = charObj;
    } else {
      if (!charObj.base_tags && item.base_tags) charObj.base_tags = normalizeTextFragment(item.base_tags);
      if (!charObj.body_sheet.body_tags && item.body_details) charObj.body_sheet.body_tags = normalizeTextFragment(item.body_details);
    }

    charObj.status = 'present';
    if (next.loc) charObj.last_loc = next.loc;

    if (item.body_marks_remove?.length) {
      charObj.body_sheet.permanent_marks = mergeRemoveList(charObj.body_sheet.permanent_marks, item.body_marks_remove);
    }
    if (item.body_marks_add?.length) {
      charObj.body_sheet.permanent_marks = mergeAddList(charObj.body_sheet.permanent_marks, item.body_marks_add);
    }
    charObj.marks = [...charObj.body_sheet.permanent_marks];
    if (!charObj.body_sheet.image_file) charObj.body_sheet.needs_regen = true;

    if (item.accessories_remove?.length) charObj.accessories = mergeRemoveList(charObj.accessories, item.accessories_remove);
    if (item.accessories_add?.length) charObj.accessories = mergeAddList(charObj.accessories, item.accessories_add);

    const incomingWear = (item.wear_set || [])
      .map(normalizeTextFragment)
      .filter((w) => w && !/^(nude|none|bare|unclothed)$/i.test(w));
    let action = item.outfit_action || (isNew && incomingWear.length ? 'new_outfit' : 'keep');
    const sceneJoined = (delta.scenes || [])
      .map((sc) => `${sc.spatial_layout || ''} ${sc.action_expression || ''}`)
      .join(' ');
    const charPlaceJoined = (delta.scenes || [])
      .flatMap((sc) => sc.character_placements || [])
      .filter((p) => p?.name && p.name.toLowerCase() === safeName.toLowerCase())
      .map((p) => `${p.position_and_posture || ''} ${p.expression_and_gaze || ''}`)
      .join(' ');
    const forcedNude =
      /(?:\b(?:naked\s+bodies|nude\s+bodies|all\s+(?:completely\s+)?(?:naked|nude)|disappearance\s+of\s+clothes|clothes\s+(?:vanished|disappeared)|stripped\s+completely\s+naked|completely\s+(?:nude|naked)|wearing\s+nothing\s+at\s+all|empty\s+space\s+where\s+(?:their|her|his)?\s*clothes\s+were)\b|[çc][ıi]r[ıi]l[çc][ıi]plak|tamamen\s+[çc][ıi]plak)/i.test(
        `${sceneJoined} ${charPlaceJoined} ${item.posture || ''}`
      );
    const hasWearRemove = Boolean(item.wear_remove?.length);
    if (action === 'undress_nude' && !forcedNude && hasWearRemove && charObj.active_outfit_id && charObj.wardrobe[charObj.active_outfit_id]) {
      if (mergeRemoveGarments(charObj.wardrobe[charObj.active_outfit_id].pieces || [], item.wear_remove).length > 0) {
        action = 'modify';
      }
    } else if (action === 'keep' && forcedNude) {
      action = 'undress_nude';
    } else if (action === 'modify' && forcedNude && !hasWearRemove && !item.wear_add?.length && !incomingWear.length) {
      action = 'undress_nude';
    }

    if (action === 'undress_nude') {
      charObj.is_nude = true;
      charObj.active_outfit_id = null;
      charObj.wear = [];
    } else if (action === 'new_outfit' || action === 'switch_outfit' || (incomingWear.length > 0 && Object.keys(charObj.wardrobe).length === 0)) {
      const matchedId = findMatchingOutfitId(charObj, item.outfit_label, incomingWear);
      if (matchedId && charObj.wardrobe[matchedId]) {
        charObj.active_outfit_id = matchedId;
        charObj.is_nude = false;
        charObj.wear = [...charObj.wardrobe[matchedId].pieces];
      } else if (incomingWear.length > 0) {
        const idx = Object.keys(charObj.wardrobe).length + 1;
        const label = item.outfit_label || `Kıyafet ${idx}`;
        const slug = slugifyId(label, `outfit_${idx}`);
        const newId = charObj.wardrobe[slug] ? `${slug}_${idx}` : slug;
        const now = new Date().toISOString();
        charObj.wardrobe[newId] = {
          id: newId,
          label,
          pieces: incomingWear,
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
        charObj.wear = [...incomingWear];
      }
    } else if (action === 'modify') {
      if (charObj.is_nude) {
        const putOn = item.wear_add?.length ? item.wear_add.map(normalizeTextFragment).filter(Boolean) : incomingWear;
        if (putOn.length > 0) {
          const idx = Object.keys(charObj.wardrobe).length + 1;
          const label = item.outfit_label || `Kısmi Kıyafet ${idx}`;
          const slug = slugifyId(label, `outfit_${idx}`);
          const newId = charObj.wardrobe[slug] ? `${slug}_${idx}` : slug;
          const now = new Date().toISOString();
          const putOnCov = analyzeClothingCoverage(putOn, item.outfit_condition_add || [], charObj.gender_tag, true);
          charObj.wardrobe[newId] = {
            id: newId,
            label,
            pieces: putOn,
            accessories: [...charObj.accessories],
            condition_tags: (item.outfit_condition_add || []).map(normalizeTextFragment).filter(Boolean),
            base_image_file: null,
            current_image_file: null,
            last_rendered_signature: '',
            version: 0,
            needs_regen: true,
            partial_undressed: putOnCov.isPartial,
            created_at: now,
            updated_at: now,
          };
          charObj.active_outfit_id = newId;
          charObj.is_nude = false;
          charObj.wear = [...putOn];
        }
      } else if (charObj.active_outfit_id && charObj.wardrobe[charObj.active_outfit_id]) {
        const active = charObj.wardrobe[charObj.active_outfit_id];
        let nextPieces = [...active.pieces];
        let removedAny = false;
        if (incomingWear.length && !item.wear_add?.length && !item.wear_remove?.length) {
          nextPieces = [...incomingWear];
          removedAny = nextPieces.length < active.pieces.length;
        } else {
          if (item.wear_remove?.length) {
            const afterRem = mergeRemoveGarments(nextPieces, item.wear_remove);
            if (afterRem.length < nextPieces.length) removedAny = true;
            nextPieces = afterRem;
          }
          if (item.wear_add?.length) nextPieces = mergeAddList(nextPieces, item.wear_add);
        }
        if (nextPieces.length === 0) {
          charObj.is_nude = true;
          charObj.active_outfit_id = null;
          charObj.wear = [];
        } else {
          active.pieces = nextPieces;
          if (removedAny) {
            active.partial_undressed = true;
          } else if (item.wear_add?.length) {
            const covNow = analyzeClothingCoverage(nextPieces, [], charObj.gender_tag, true);
            if (covNow.hasUpperFull && covNow.hasLowerFull) {
              active.partial_undressed = false;
              active.condition_tags = (active.condition_tags || []).filter((t) => !/\b(?:topless|shirtless|bottomless|pantless|bare\s+chest|bare\s+breasts)\b/i.test(t));
            }
          }
          if (item.outfit_condition_remove?.length) active.condition_tags = mergeRemoveList(active.condition_tags, item.outfit_condition_remove);
          if (item.outfit_condition_add?.length) active.condition_tags = mergeAddList(active.condition_tags, item.outfit_condition_add);
          active.accessories = [...charObj.accessories];
          active.updated_at = new Date().toISOString();
          charObj.wear = [...active.pieces];
          const sig = computeOutfitSignature(active);
          if (!active.current_image_file || sig !== active.last_rendered_signature) {
            active.needs_regen = true;
          }
        }
      }
    }

    if (item.props_remove?.length) charObj.props = mergeRemoveList(charObj.props, item.props_remove);
    if (item.props_add?.length) charObj.props = mergeAddList(charObj.props, item.props_add);
    if (item.form_revealed && !charObj.form.revealed) {
      charObj.form.revealed = true;
      charObj.body_sheet.needs_regen = true;
    }

    charObj.outfit_modified = Boolean(
      charObj.active_outfit_id && charObj.wardrobe[charObj.active_outfit_id]?.condition_tags?.length
    );
  }

  for (const ch of Object.values(next.characters)) {
    if (!seenNames.has(ch.name)) ch.status = 'offscreen';
  }

  if (delta.episode_fact?.trim()) {
    next.episode_facts.push({
      id: `fact_${next.turn_count}_${Date.now()}`,
      turn: next.turn_count,
      characters: Array.from(seenNames),
      summary: delta.episode_fact.trim(),
      createdAt: new Date().toISOString(),
    });
    if (next.episode_facts.length > 60) next.episode_facts = next.episode_facts.slice(-60);
  }

  return next;
}

export function buildCurrentStateInjection(reg: CharacterRegistry): string {
  const present: string[] = [];
  const offscreen: string[] = [];
  for (const [name, c] of Object.entries(reg.characters || {})) {
    const activeOutfit = c.active_outfit_id ? c.wardrobe?.[c.active_outfit_id] : null;
    const wearStr = c.is_nude
      ? 'nude / unclothed'
      : activeOutfit
        ? `${activeOutfit.label}: ${activeOutfit.pieces.join(', ') || 'none'}${activeOutfit.condition_tags?.length ? ` (${activeOutfit.condition_tags.join(', ')})` : ''}`
        : c.wear?.join(', ') || 'none';
    const accStr = c.accessories?.length ? ` | ACCESSORIES: ${c.accessories.join(', ')}` : '';
    const marksStr = c.marks?.length ? ` | MARKS: ${c.marks.join(', ')}` : '';
    const propsStr = c.props?.length ? ` | PROPS: ${c.props.join(', ')}` : '';
    if (c.status === 'offscreen') {
      offscreen.push(`${name} (last seen: ${c.last_loc || reg.loc || 'unknown'} | wear: ${wearStr}${accStr}${marksStr})`);
    } else {
      present.push(`${name} [BASE: ${c.base_tags || 'locked'} | WEAR: ${wearStr}${accStr}${marksStr}${propsStr}]`);
    }
  }
  const lines: string[] = [];
  if (reg.world?.lore) {
    lines.push(`[WORLD LORE — ${reg.world.genre || 'RPG'} | Tone: ${reg.world.tone || 'immersive'}]`);
    if (reg.world.mystery) lines.push(`Mystery: ${reg.world.mystery}`);
    lines.push(reg.world.lore);
    lines.push('');
  }
  lines.push('[CURRENT STATE — TREAT AS ABSOLUTE TRUTH]');
  lines.push(`LOC: ${reg.loc || 'current scene'}`);
  lines.push(`PRESENT: ${present.length ? present.join(' ; ') : 'none'}`);
  lines.push(`OFFSCREEN: ${offscreen.length ? offscreen.join(' ; ') : 'none'}`);
  const recent = (reg.episode_facts || []).slice(-6);
  if (recent.length) {
    lines.push('RECENT EPISODIC MEMORY:');
    for (const f of recent) lines.push(`- [Turn ${f.turn}] ${f.summary}`);
  }
  return lines.join('\n').trim();
}

export function getKrea2Dimensions(
  aspectMode: EngineConfig['aspectMode'] = 'vertical_webtoon',
  shotType: SceneDescriptor['shot_type'] = 'medium',
  charCount = 1,
  isCard = false
): { width: number; height: number } {
  if (isCard) return { width: 640, height: 1152 };
  if (aspectMode === 'landscape_16_9') return { width: 1280, height: 720 };
  if (aspectMode === 'portrait_2_3') return { width: 768, height: 1152 };
  if (aspectMode === 'portrait_3_4') return { width: 896, height: 1152 };
  if (shotType === 'wide' && charCount >= 3) return { width: 1024, height: 896 };
  if (shotType === 'close-up' && charCount === 1) return { width: 832, height: 1152 };
  return { width: 832, height: 1216 };
}

export function buildBodySheetPrompt(
  charObj: CharacterRecord,
  cfg: EngineConfig,
  existingRefImage: string | null = null
): CompiledScene {
  const noun = inferSubjectNoun(charObj.gender_tag, charObj.base_tags);
  const styleClean = stripTrailingPunct(cfg.stylePrefix || DEFAULT_STYLE_PREFIX);
  const loraTriggers = collectLoraTriggerString(cfg, 'card', 'explicit', true);
  const faceDesc = normalizeTextFragment(charObj.base_tags || `adult ${noun}`);
  const bodyDesc = normalizeTextFragment(charObj.body_sheet?.body_tags || faceDesc);
  const marks = (charObj.body_sheet?.permanent_marks || []).map(normalizeTextFragment).filter(Boolean);
  const marksClause = marks.length ? ` Visible permanent skin marks: ${marks.join(', ')}.` : '';

  const prompt = existingRefImage
    ? [
        `${styleClean}.`,
        `Single solo full-body portrait of one solitary person, character1 (${noun}, ${faceDesc}), keeping character1's exact face, eyes, hair color, hairstyle, skin tone, and body build (${bodyDesc}).`,
        `Standing alone in the exact center of the vertical frame facing forward head-to-toe with relaxed arms at sides, completely nude bare skin without censorship, empty plain solid light-grey studio wall with clean empty grey margins on both left and right sides, even soft studio lighting.${marksClause}`,
        'One single solitary figure only in a continuous unbroken frame from head to feet.',
        loraTriggers ? `${loraTriggers}.` : '',
      ]
        .filter(Boolean)
        .join(' ')
    : [
        `${styleClean}.`,
        `Single solo full-body portrait of one solitary ${noun} (${faceDesc}), body build: ${bodyDesc}.`,
        `Standing alone in the exact center of the vertical frame facing forward head-to-toe with relaxed arms at sides, completely nude bare skin without censorship, empty plain solid light-grey studio wall with clean empty grey margins on both left and right sides, even soft studio lighting.${marksClause}`,
        'One single solitary figure only in a continuous unbroken frame from head to feet.',
        loraTriggers ? `${loraTriggers}.` : '',
      ]
        .filter(Boolean)
        .join(' ');

  return {
    prompt,
    negativePrompt: [
      cfg.negativePrompt || DEFAULT_NEGATIVE_PROMPT,
      'clothes, clothing, dressed, underwear, lingerie, bikini, censor bars, mosaic, multiple people, lineup, turnaround, collage, split screen, headshot inset',
    ].join(', '),
    width: 640,
    height: 1152,
    shotType: 'wide',
    safetyTag: 'explicit',
    characterRefs: existingRefImage
      ? [{ name: charObj.name, refImage: existingRefImage, sourceType: 'body_ref', isBodyRef: true, detail: 'high' }]
      : [],
    isBodySheet: true,
    loraScope: 'card',
    stepsOverride: cfg.refSheetSteps || cfg.steps,
  };
}

export function buildOutfitSheetPrompt(
  charObj: CharacterRecord,
  outfit: OutfitAsset,
  cfg: EngineConfig,
  anchorRefImage: string | null = null,
  sourceType: 'body_ref' | 'outfit_ref' = 'body_ref'
): CompiledScene {
  const noun = inferSubjectNoun(charObj.gender_tag, charObj.base_tags);
  const styleClean = stripTrailingPunct(cfg.stylePrefix || DEFAULT_STYLE_PREFIX);
  const loraTriggers = collectLoraTriggerString(cfg, 'card', 'safe', false);
  const faceDesc = normalizeTextFragment(charObj.base_tags || `adult ${noun}`);
  const piecesText = outfit.pieces?.length ? outfit.pieces.map(normalizeTextFragment).join(', ') : 'casual outfit';
  const cov = analyzeClothingCoverage(outfit.pieces || [], outfit.condition_tags || [], charObj.gender_tag, Boolean(outfit.partial_undressed));
  const accText = outfit.accessories?.length ? ` Accessories: ${outfit.accessories.map(normalizeTextFragment).join(', ')}.` : '';
  const condText = outfit.condition_tags?.length ? ` Garment condition: ${outfit.condition_tags.map(normalizeTextFragment).join(', ')}.` : '';

  let wearingClause = `dressed completely head-to-toe in ${piecesText}`;
  let sheetNeg =
    'nude, naked, unclothed, bare chest, bare breasts, multiple people, two people, three people, lineup, before and after, comparison, turnaround, collage, split screen, floating headshot, changed face';
  let safetyTag: 'safe' | 'sensitive' | 'nsfw' | 'explicit' = outfit.condition_tags?.length ? 'sensitive' : 'safe';

  if (cov.isTopless && cov.hasLower) {
    wearingClause = cov.isFemale
      ? `completely topless with bare uncovered chest and bare breasts (wearing NO shirt, NO tunic, NO blouse, NO bra, NO top garment), wearing ONLY ${piecesText} on the lower body`
      : `shirtless with bare uncovered chest and torso (wearing NO shirt, NO tunic, NO jacket, NO armor, NO top garment), wearing ONLY ${piecesText} on the lower body`;
    sheetNeg =
      'shirt, tunic, blouse, jacket, bra, top garment, dress, covered chest, multiple people, two people, three people, lineup, before and after, comparison, turnaround, collage, split screen, floating headshot, changed face';
    safetyTag = cov.isFemale ? 'explicit' : 'sensitive';
  } else if (cov.isBottomless && cov.hasUpper) {
    wearingClause = `wearing ONLY ${piecesText} on the upper body, completely bare and unclothed from the waist down with bare hips and bare legs (wearing NO pants, NO trousers, NO skirt, NO underwear, NO panties)`;
    sheetNeg =
      'pants, trousers, jeans, skirt, shorts, panties, underwear, leggings, multiple people, two people, three people, lineup, before and after, comparison, turnaround, collage, split screen, floating headshot, changed face';
    safetyTag = 'explicit';
  } else if (cov.isAccessoriesOnly) {
    wearingClause = `completely naked bare body wearing ONLY ${piecesText} (wearing NO shirt, NO pants, NO skirt, NO underwear)`;
    sheetNeg =
      'shirt, pants, skirt, dress, underwear, bra, panties, clothed, dressed, multiple people, two people, three people, lineup, before and after, comparison, turnaround, collage, split screen, floating headshot, changed face';
    safetyTag = 'explicit';
  } else if (cov.isSensitiveOnly) {
    const missingNote = `${!cov.hasUpperFull ? ' wearing NO shirt, NO tunic, and NO jacket over the upper body' : ''}${!cov.hasLowerFull ? ' wearing NO pants or skirt over the lower body' : ''}`;
    wearingClause = `wearing ONLY ${piecesText} with natural bare skin exposed where uncovered (${missingNote.trim()})`;
    sheetNeg =
      'extra shirt, extra jacket, extra coat, extra pants, multiple people, two people, three people, lineup, before and after, comparison, turnaround, collage, split screen, floating headshot, changed face';
    safetyTag = 'nsfw';
  }

  const prompt = anchorRefImage
    ? [
        `${styleClean}.`,
        `Solo full-body vertical portrait of one solitary person, character1 (${noun}, ${faceDesc}), standing alone in the exact center of the narrow vertical frame facing directly forward from head to toe, ${wearingClause}.${accText}${condText}`,
        'Keep character1\'s exact face, eyes, hair color, hairstyle, skin tone, and body build unchanged while wearing strictly only the listed garment pieces with realistic fabric folds.',
        'Plain empty solid light-grey studio backdrop with clean empty grey margins on both left and right sides, even soft studio lighting. Strictly one single person centered vertically in one unbroken image.',
        loraTriggers ? `${loraTriggers}.` : '',
      ]
        .filter(Boolean)
        .join(' ')
    : [
        `${styleClean}.`,
        `Solo full-body vertical portrait of one solitary ${noun} (${faceDesc}), standing alone in the exact center of the narrow vertical frame facing directly forward from head to toe, ${wearingClause}.${accText}${condText}`,
        'Plain empty solid light-grey studio backdrop with clean empty grey margins on both left and right sides, even soft studio lighting. Strictly one single person centered vertically in one unbroken image.',
        loraTriggers ? `${loraTriggers}.` : '',
      ]
        .filter(Boolean)
        .join(' ');

  return {
    prompt,
    negativePrompt: [cfg.negativePrompt || DEFAULT_NEGATIVE_PROMPT, sheetNeg].join(', '),
    width: 640,
    height: 1152,
    shotType: 'wide',
    safetyTag,
    characterRefs: anchorRefImage
      ? [{ name: charObj.name, refImage: anchorRefImage, sourceType, isBodyRef: sourceType === 'body_ref', detail: 'high' }]
      : [],
    isOutfitSheet: true,
    loraScope: 'card',
    stepsOverride: cfg.refSheetSteps || cfg.steps,
  };
}

function describeCameraAngleNatural(shotType: SceneDescriptor['shot_type'], cameraAngle?: string): string {
  const shotMap: Record<string, string> = {
    wide: 'wide full-body cinematic shot',
    medium: 'medium cinematic shot from knees or waist up',
    'close-up': 'intimate close-up portrait shot',
  };
  const angleMap: Record<string, string> = {
    'low-angle': 'filmed from a dramatic low camera angle looking upward',
    'high-angle': 'filmed from an elevated high camera angle looking slightly down',
    'over-the-shoulder': 'filmed from an over-the-shoulder perspective',
    'three-quarter-side': 'filmed from a dynamic three-quarter angle',
    'dutch-tilt': 'with a slight dramatic tilted camera horizon',
    'eye-level-profile': 'filmed at natural eye level',
    'top-down': 'filmed from a top-down overhead angle',
    'from-behind': 'filmed from a three-quarter rear angle',
  };
  const base = shotMap[shotType] || shotMap.medium;
  const ang = cameraAngle && angleMap[cameraAngle] ? `, ${angleMap[cameraAngle]}` : '';
  return `${base}${ang}`;
}

export function compileKrea2ScenePrompt(
  scene: SceneDescriptor,
  registry: CharacterRegistry,
  cfg: EngineConfig,
  uploadedRefs: Krea2RefEntry[] = []
): CompiledScene {
  const styleClean = stripTrailingPunct(cfg.stylePrefix || DEFAULT_STYLE_PREFIX);
  const activeNames = (scene.characters || [])
    .map((n) => Object.keys(registry.characters || {}).find((k) => k.toLowerCase() === n.toLowerCase()) || n)
    .filter((k) => Boolean(registry.characters?.[k]))
    .slice(0, 4);

  const dims = getKrea2Dimensions(cfg.aspectMode, scene.shot_type, activeNames.length, false);
  const refByChar = new Map<string, Krea2RefEntry>();
  for (const r of uploadedRefs) {
    if (r?.name && r.refImage) refByChar.set(r.name.toLowerCase(), r);
  }

  const effectiveSceneDetail: 'low' | 'normal' | 'high' | 'max' =
    !cfg.refImageDetail || cfg.refImageDetail === 'auto'
      ? (activeNames.length >= 3 ? 'normal' : 'high')
      : cfg.refImageDetail;

  const orderedRefs: Krea2RefEntry[] = [];
  const slotByChar = new Map<string, string>();
  for (const name of activeNames) {
    const found = refByChar.get(name.toLowerCase());
    if (found && orderedRefs.length < 4) {
      orderedRefs.push({
        ...found,
        detail: found.detail || effectiveSceneDetail,
      });
      slotByChar.set(name.toLowerCase(), `character${orderedRefs.length}`);
    }
  }

  const countLockMap: Record<number, string> = {
    1: 'A single distinct person occupies the scene.',
    2: 'Exactly two distinct people appear together in the scene.',
    3: 'Exactly three distinct people appear together in the scene.',
    4: 'Exactly four distinct people appear together in the scene.',
  };
  const countLock = countLockMap[activeNames.length] || '';

  const placementMap = new Map<string, SceneCharacterPlacement>();
  for (const p of scene.character_placements || []) {
    if (p?.name) placementMap.set(p.name.toLowerCase(), p);
  }

  const charSentences: string[] = [];
  let anyExplicit = false;
  for (const name of activeNames) {
    const c = registry.characters[name];
    if (!c) continue;
    const slotTag = slotByChar.get(name.toLowerCase());
    const noun = inferSubjectNoun(c.gender_tag, c.base_tags);
    const activeOutfit = c.active_outfit_id ? c.wardrobe?.[c.active_outfit_id] : null;
    const activePieces = activeOutfit?.pieces?.length ? activeOutfit.pieces : (c.wear || []);
    const condSuffix = activeOutfit?.condition_tags?.length ? ` (${activeOutfit.condition_tags.join(', ')})` : '';
    let outfitText = '';
    if (c.is_nude) {
      anyExplicit = true;
      outfitText = 'completely naked and unclothed, bare skin, wearing zero clothes';
    } else if (activePieces.length) {
      const cov = analyzeClothingCoverage(activePieces, activeOutfit?.condition_tags || [], c.gender_tag, Boolean(activeOutfit?.partial_undressed));
      const pList = activePieces.join(', ');
      if (cov.isTopless && cov.hasLower) {
        if (cov.isFemale) anyExplicit = true;
        outfitText = cov.isFemale
          ? `topless with bare uncovered chest and bare breasts (wearing no shirt, no tunic, no bra, no top garment), wearing only ${pList}${condSuffix}`
          : `shirtless with bare uncovered chest and torso (wearing no shirt, no tunic, no jacket, no armor), wearing only ${pList}${condSuffix}`;
      } else if (cov.isBottomless && cov.hasUpper) {
        anyExplicit = true;
        outfitText = `wearing only ${pList} on the upper body, completely bare and unclothed from the waist down (wearing no pants, no skirt, no underwear)${condSuffix}`;
      } else if (cov.isAccessoriesOnly) {
        anyExplicit = true;
        outfitText = `completely naked bare body wearing only ${pList}${condSuffix}`;
      } else {
        outfitText = `wearing ${pList}${condSuffix}`;
      }
    }
    const propsText = c.props?.length ? `, holding ${c.props.join(', ')}` : '';
    const placement = placementMap.get(name.toLowerCase());
    const posture = normalizeTextFragment(placement?.position_and_posture || '');
    const expr = normalizeTextFragment(placement?.expression_and_gaze || '');

    const subjectLabel = slotTag ? `${slotTag} (${noun}, ${c.base_tags || name})` : `a ${noun} (${c.base_tags || name})`;
    const parts = [subjectLabel, outfitText ? outfitText : '', propsText ? propsText.replace(/^,\s*/, '') : '', posture, expr]
      .filter(Boolean)
      .join(', ');
    charSentences.push(`${stripTrailingPunct(parts)}.`);
  }

  const extrasClause = (scene.extras || [])
    .filter((ex) => ex && ex.prompt)
    .map((ex) => `In the scene, ${stripTrailingPunct(ex.prompt)}.`)
    .join(' ');

  const rawSafety = anyExplicit && (!scene.safety || scene.safety === 'safe' || scene.safety === 'sensitive') ? 'explicit' : (scene.safety || 'safe');
  const safetyTag = cfg.safetyMode === 'auto' ? rawSafety : cfg.safetyMode === 'off' ? '' : cfg.safetyMode;

  const spatial = stripTrailingPunct(scene.spatial_layout || '');
  const action = stripTrailingPunct(scene.action_expression || '');
  const bg = stripTrailingPunct(scene.background_details || registry.loc || 'detailed story environment');
  const lighting = stripTrailingPunct(scene.lighting_env || 'natural cinematic atmospheric lighting');

  const loraTriggers = collectLoraTriggerString(cfg, 'scene', safetyTag, false);
  const prompt = [
    `${styleClean}, ${describeCameraAngleNatural(scene.shot_type, scene.camera_angle)}.`,
    countLock,
    spatial ? `${spatial}.` : '',
    charSentences.join(' '),
    action ? `${action}.` : '',
    extrasClause,
    `Setting and environment: ${bg}, illuminated by ${lighting}.`,
    orderedRefs.length > 0 ? 'Characters are fully integrated into the story environment with matching scene lighting and shadows, never on a studio backdrop.' : '',
    loraTriggers ? `${loraTriggers}.` : '',
  ]
    .filter(Boolean)
    .join(' ');

  return {
    prompt,
    negativePrompt: cfg.negativePrompt || DEFAULT_NEGATIVE_PROMPT,
    width: dims.width,
    height: dims.height,
    shotType: scene.shot_type,
    cameraAngle: scene.camera_angle,
    interactionMode: scene.interaction_mode || 'separate',
    safetyTag,
    characterRefs: orderedRefs,
    loraScope: 'scene',
  };
}

export const compileScenePrompt = compileKrea2ScenePrompt;

export function buildKrea2ApiWorkflow(
  compiled: CompiledScene,
  cfg: EngineConfig,
  seed: number = Math.floor(Math.random() * 1e14),
  caps: Krea2WorkflowCaps = {}
): Record<string, any> {
  const workflow: Record<string, any> = {};
  const steps = Math.max(1, Math.round(compiled.stepsOverride ?? cfg.steps ?? 8));
  const cfgScale = Math.max(0.5, Number(compiled.cfgOverride ?? cfg.cfg ?? 1.0));
  const refs = (compiled.characterRefs || []).filter((r) => r && r.refImage).slice(0, 4);

  // 1. UNet (Krea 2 Diffusion Model)
  workflow['1'] = {
    class_type: 'UNETLoader',
    inputs: {
      unet_name: cfg.unetName || 'krea2_turbo_fp8_scaled.safetensors',
      weight_dtype: 'default',
    },
  };

  // 2. Text Encoder (Qwen3-VL-4B bf16 with type: "krea2")
  workflow['2'] = {
    class_type: 'CLIPLoader',
    inputs: {
      clip_name: cfg.clipName || 'qwen3vl_4b_bf16.safetensors',
      type: 'krea2',
      device: 'default',
    },
  };

  // 3. VAE (qwen_image_vae.safetensors)
  workflow['3'] = {
    class_type: 'VAELoader',
    inputs: {
      vae_name: cfg.vaeName || 'qwen_image_vae.safetensors',
    },
  };

  let currentModelLink: [string, number] = ['1', 0];
  let currentClipLink: [string, number] = ['2', 0];

  // 4. Krea 2 Identity Edit v2 LoRA (loaded via LoraLoaderModelOnly at full model strength when character references exist)
  const useRefLora = Boolean(cfg.useRefLora !== false && cfg.refLoraName && (refs.length > 0 || caps.refLoraAvailable !== false));
  if (useRefLora && refs.length > 0) {
    const resolvedRefLora = caps.resolvedRefLoraName || cfg.refLoraName || 'krea2_identity_edit_v2.safetensors';
    const strengthModel = clampNumber(cfg.refLoraTextFusion, 0.0, 2.0, 1.0);
    const strengthDitBody = clampNumber(cfg.refLoraDitBody, 0.0, 2.0, strengthModel);

    if (caps.hasLoraLoaderModelOnly !== false) {
      workflow['4'] = {
        class_type: 'LoraLoaderModelOnly',
        inputs: {
          model: currentModelLink,
          lora_name: resolvedRefLora,
          strength_model: strengthModel,
        },
      };
      currentModelLink = ['4', 0];
    } else if (caps.hasKrea2RefLoraLoader) {
      const inputs: Record<string, any> = {
        model: currentModelLink,
        lora_name: resolvedRefLora,
        strength_text_fusion: strengthModel,
        strength_dit_body: strengthDitBody,
      };
      if (caps.krea2RefLoraHasClip) {
        inputs.clip = currentClipLink;
      }
      workflow['4'] = {
        class_type: 'Krea2ReferenceLoraLoader',
        inputs,
      };
      currentModelLink = ['4', 0];
      if (caps.krea2RefLoraHasClip) currentClipLink = ['4', 1];
    }
  }

  // Optional ModelSamplingAuraFlow shift (when user sets samplingShift > 0)
  if (Number(cfg.samplingShift) > 0 && caps.hasAuraFlowShift !== false) {
    workflow['11'] = {
      class_type: 'ModelSamplingAuraFlow',
      inputs: {
        model: currentModelLink,
        shift: clampNumber(cfg.samplingShift, 0.5, 8.0, 3.0),
      },
    };
    currentModelLink = ['11', 0];
  }

  // Custom User Multi-LoRA Chain (Node #100+)
  const scope = compiled.loraScope || (compiled.isBodySheet || compiled.isOutfitSheet ? 'card' : 'scene');
  const isNsfwContext = Boolean(compiled.isBodySheet) || compiled.safetyTag === 'nsfw' || compiled.safetyTag === 'explicit';
  const activeLoras = normalizeActiveLoras(cfg.activeLoras).filter((l) => {
    if (!l.enabled) return false;
    if (scope === 'card' && l.applyTo === 'scenes_only') return false;
    if (l.applyTo === 'nsfw_only' && !isNsfwContext) return false;
    return true;
  });

  let nextLoraNodeId = 100;
  for (const lora of activeLoras) {
    const nodeId = String(nextLoraNodeId++);
    if (caps.hasLoraLoader !== false && lora.strengthClip !== 0) {
      workflow[nodeId] = {
        class_type: 'LoraLoader',
        inputs: {
          model: currentModelLink,
          clip: currentClipLink,
          lora_name: lora.name,
          strength_model: lora.strengthModel,
          strength_clip: lora.strengthClip,
        },
      };
      currentModelLink = [nodeId, 0];
      currentClipLink = [nodeId, 1];
    } else {
      workflow[nodeId] = {
        class_type: 'LoraLoaderModelOnly',
        inputs: {
          model: currentModelLink,
          lora_name: lora.name,
          strength_model: lora.strengthModel,
        },
      };
      currentModelLink = [nodeId, 0];
    }
  }

  // LoadImage nodes (#21..#24) for character references
  const loadImageLinks: Array<[string, number]> = [];
  refs.forEach((entry, idx) => {
    const imgNodeId = String(21 + idx);
    workflow[imgNodeId] = {
      class_type: 'LoadImage',
      inputs: {
        image: entry.refImage,
      },
    };
    loadImageLinks.push([imgNodeId, 0]);
  });

  // 5. Positive Conditioning — TextEncodeKrea2Reference (with images) / Alt Krea2TextEncode / Built-in CLIPTextEncode
  if (refs.length > 0 && caps.hasKrea2RefEncoder !== false) {
    const textParam = caps.krea2RefTextParam || 'prompt';
    const encodeInputs: Record<string, any> = {
      clip: currentClipLink,
      [textParam]: compiled.prompt,
    };
    refs.forEach((entry, idx) => {
      const slotNum = idx + 1;
      encodeInputs[`image${slotNum}`] = loadImageLinks[idx];
      if (caps.krea2RefHasDetail !== false) {
        const fallbackDetail =
          !cfg.refImageDetail || cfg.refImageDetail === 'auto'
            ? (refs.length >= 3 ? 'normal' : 'high')
            : cfg.refImageDetail;
        encodeInputs[`image${slotNum}_detail`] = entry.detail || fallbackDetail;
      }
    });
    if (caps.krea2RefHasLayoutSplit !== false) {
      const defaultSplit = useRefLora ? clampNumber(cfg.refLayoutSplit, 0.0, 1.0, 0.0) : 0.25;
      encodeInputs.layout_split = compiled.layoutSplitOverride ?? defaultSplit;
    }
    workflow['5'] = {
      class_type: 'TextEncodeKrea2Reference',
      inputs: encodeInputs,
    };
  } else if (refs.length > 0 && caps.hasAltKrea2Encoder) {
    const encodeInputs: Record<string, any> = {
      clip: currentClipLink,
      prompt: compiled.prompt,
      vision_megapixels: 1.0,
    };
    refs.forEach((_, idx) => {
      encodeInputs[`image_${idx + 1}`] = loadImageLinks[idx];
    });
    workflow['5'] = {
      class_type: 'Krea2TextEncode',
      inputs: encodeInputs,
    };
  } else {
    workflow['5'] = {
      class_type: 'CLIPTextEncode',
      inputs: {
        clip: currentClipLink,
        text: compiled.prompt,
      },
    };
  }

  // 6. Negative Conditioning — ZeroOut for CFG <= 1.0 (Turbo), CLIPTextEncode for CFG > 1.0 (Raw)
  if (cfgScale <= 1.05) {
    workflow['6'] = {
      class_type: 'ConditioningZeroOut',
      inputs: {
        conditioning: ['5', 0],
      },
    };
  } else {
    workflow['6'] = {
      class_type: 'CLIPTextEncode',
      inputs: {
        clip: currentClipLink,
        text: compiled.negativePrompt || DEFAULT_NEGATIVE_PROMPT,
      },
    };
  }

  // 7. EmptySD3LatentImage (16-channel latent for Krea 2 + qwen_image_vae)
  workflow['7'] = {
    class_type: 'EmptySD3LatentImage',
    inputs: {
      width: compiled.width,
      height: compiled.height,
      batch_size: 1,
    },
  };

  // 8. KSampler
  workflow['8'] = {
    class_type: 'KSampler',
    inputs: {
      model: currentModelLink,
      positive: ['5', 0],
      negative: ['6', 0],
      latent_image: ['7', 0],
      seed,
      steps,
      cfg: cfgScale,
      sampler_name: cfg.samplerName || 'euler',
      scheduler: cfg.scheduler || 'simple',
      denoise: 1.0,
    },
  };

  // 9. VAEDecode
  workflow['9'] = {
    class_type: 'VAEDecode',
    inputs: {
      samples: ['8', 0],
      vae: ['3', 0],
    },
  };

  // 10. SaveAnimatedWEBP (v7.7.0 native WebP output, 85-90% smaller than PNG)
  workflow['10'] = {
    class_type: 'SaveAnimatedWEBP',
    inputs: {
      images: ['9', 0],
      filename_prefix: compiled.isBodySheet
        ? 'WebtoonRPG_Krea2_Body'
        : compiled.isOutfitSheet
          ? 'WebtoonRPG_Krea2_Outfit'
          : 'WebtoonRPG_Krea2_Scene',
      fps: 1.0,
      lossless: false,
      quality: 88,
      method: 'default',
    },
  };

  return workflow;
}

export const buildComfyApiWorkflow = buildKrea2ApiWorkflow;

export const DEMO_PRESETS: Array<{
  id: string;
  label: string;
  userMessage: string;
  aiStory: string;
  mockDelta: Pass2Delta;
}> = [
  {
    id: 'test1',
    label: 'Test 1 · İlk Kurulum & Gardırop',
    userMessage: 'Yağmurlu gece sokağında Selin ile buluşup eski kütüphane kapısına yürüyorum.',
    aiStory:
      'Yağmur taş kaldırımları parlatırken Selin uzun koyu saçlarını omzundan geriye attı, siyah deri ceketinin yakasını düzeltti ve elindeki eski pirinç anahtarı kaldırdı.',
    mockDelta: {
      is_world_setup: true,
      world_lore_summary: 'Yağmurlu neo-gotik şehirde gizli bir kütüphane sırrını araştıran ikili.',
      loc: 'Rainy Old Library Alley',
      location_changed: true,
      pose: 'standing beside wet stone archway',
      present_characters: [
        {
          name: 'Selin',
          gender_tag: '1girl',
          species: 'human',
          base_tags: 'young adult woman in her mid-twenties, long jet-black wavy hair, bright amber eyes, natural fair olive skin',
          body_details: 'slender curvy 168cm adult female build, natural fair olive skin',
          outfit_action: 'new_outfit',
          outfit_label: 'Gece Yağmurluğu',
          wear_set: [
            'fitted matte black leather jacket',
            'burgundy ribbed turtleneck sweater',
            'slim dark charcoal jeans',
            'black lace-up leather ankle boots',
          ],
          accessories_add: ['small silver crescent pendant'],
          props_add: ['antique brass key'],
        },
      ],
      episode_fact: 'Selin yağmurlu gece sokağında eski kütüphane anahtarını çıkardı.',
      scenes: [
        {
          shot_type: 'medium',
          camera_angle: 'three-quarter-side',
          interaction_mode: 'separate',
          gaze_direction: 'looking toward viewer with focused intensity',
          safety: 'safe',
          characters: ['Selin'],
          character_placements: [
            {
              name: 'Selin',
              position_and_posture: 'standing on wet cobblestones beside the arched stone doorway, holding up an antique brass key in her right hand',
              expression_and_gaze: 'focused determined expression, looking forward through falling rain',
            },
          ],
          spatial_layout: 'Selin stands near the gothic stone library entrance in the center-left foreground.',
          action_expression: 'raising the brass key while raindrops glisten on her leather jacket',
          background_details: 'rain-slicked stone alleyway, weathered gothic library doors, glowing wrought-iron streetlamps',
          lighting_env: 'cool midnight rain reflections contrasted with warm amber streetlamp rim lighting',
        },
      ],
    },
  },
  {
    id: 'test2',
    label: 'Test 2 · Kıyafet Değişimi',
    userMessage: 'Arşiv odasına giriyoruz; Selin ıslak ceketini çıkarıp zümrüt yeşili balo elbisesini giyiyor.',
    aiStory:
      'Sıcak şömine ışığında Selin ıslak sokak kıyafetlerini geride bırakıp zümrüt yeşili kadife elbisesiyle odaya geri döndü.',
    mockDelta: {
      is_world_setup: false,
      loc: 'Candlelit Archive Salon',
      location_changed: true,
      pose: 'turning gracefully near fireplace',
      present_characters: [
        {
          name: 'Selin',
          outfit_action: 'new_outfit',
          outfit_label: 'Zümrüt Balo Elbisesi',
          wear_set: [
            'emerald green velvet evening gown with gold trim',
            'sheer black stockings',
            'black satin heeled shoes',
          ],
          props_remove: ['antique brass key'],
        },
      ],
      episode_fact: 'Selin arşiv salonunda zümrüt yeşili kadife balo elbisesine geçti.',
      scenes: [
        {
          shot_type: 'wide',
          camera_angle: 'eye-level-profile',
          interaction_mode: 'separate',
          gaze_direction: 'glancing over her shoulder warmly',
          safety: 'safe',
          characters: ['Selin'],
          character_placements: [
            {
              name: 'Selin',
              position_and_posture: 'standing gracefully beside the carved oak reading table near the fireplace',
              expression_and_gaze: 'subtle confident smile, looking back toward the camera',
            },
          ],
          spatial_layout: 'Selin stands in the warmly lit library salon beside tall bookshelves and a crackling hearth.',
          action_expression: 'smoothing the velvet hem of her emerald gown under warm candlelight',
          background_details: 'towering mahogany bookshelves, ornate stone fireplace, velvet armchair, scattered leather-bound grimoires',
          lighting_env: 'warm golden fireplace and chandelier candlelight casting soft rim highlights',
        },
      ],
    },
  },
  {
    id: 'test3',
    label: 'Test 3 · İkili Sahne & Referans',
    userMessage: 'Demir zırhlı Kaan kapıyı açıp içeri giriyor ve ikisi haritayı inceliyor.',
    aiStory:
      'Kaan ağır adımlarla masaya yaklaştı, kısa kumral saçlarından yağmur damlaları süzülürken haritaya eğilip gizli geçidi işaret etti.',
    mockDelta: {
      is_world_setup: false,
      loc: 'Candlelit Archive Salon',
      location_changed: false,
      pose: 'leaning over ancient map together',
      present_characters: [
        {
          name: 'Selin',
          outfit_action: 'keep',
        },
        {
          name: 'Kaan',
          gender_tag: '1boy',
          species: 'human',
          base_tags: 'handsome adult man in his late twenties, short tousled chestnut brown hair, sharp steel-grey eyes, light stubble, strong jawline',
          body_details: 'tall 186cm broad-shouldered athletic male build, natural tanned skin',
          outfit_action: 'new_outfit',
          outfit_label: 'Keşif Ceketi',
          wear_set: [
            'weathered dark navy wool trench coat',
            'charcoal linen henley shirt',
            'dark leather utility belt',
            'tailored black trousers',
            'rugged dark brown leather boots',
          ],
        },
      ],
      episode_fact: 'Kaan arşive katıldı ve Selin ile birlikte gizli geçit haritasını inceledi.',
      scenes: [
        {
          shot_type: 'medium',
          camera_angle: 'three-quarter-side',
          interaction_mode: 'separate',
          gaze_direction: 'both focused down on the parchment map',
          safety: 'safe',
          characters: ['Selin', 'Kaan'],
          character_placements: [
            {
              name: 'Selin',
              position_and_posture: 'standing on the left side of the oak table leaning slightly forward with one hand resting near a brass candlestick',
              expression_and_gaze: 'intrigued focused expression looking down at the map',
            },
            {
              name: 'Kaan',
              position_and_posture: 'standing taller on the right side of the oak table leaning forward and pointing one finger at the marked passage on the parchment',
              expression_and_gaze: 'serious determined expression looking down at the map',
            },
          ],
          spatial_layout: 'Selin on the left and taller Kaan on the right lean over a wide candlelit parchment map spread across an oak table.',
          action_expression: 'examining the ancient map together in tense conspiratorial quiet',
          background_details: 'antique oak map table, flickering brass candlesticks, floor-to-ceiling library shelves, glowing hearth in background',
          lighting_env: 'warm directional candlelight illuminating both faces from below against deep moody library shadows',
        },
      ],
    },
  },
];
