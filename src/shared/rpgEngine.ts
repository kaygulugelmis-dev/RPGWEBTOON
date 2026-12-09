export type EngineMode = 'wai_illustrious_v17' | 'qwen21_omni' | 'anima';
export type ShotType = 'wide' | 'medium' | 'close-up';
export type SafetyMode = 'auto' | 'off' | 'safe' | 'sensitive' | 'nsfw' | 'explicit';
export type SafetyTag = 'safe' | 'sensitive' | 'nsfw' | 'explicit';
export type AspectMode = 'vertical_webtoon' | 'portrait_2_3' | 'portrait_3_4' | 'landscape_16_9';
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

export type CameraAngle =
  | 'low-angle'
  | 'high-angle'
  | 'over-the-shoulder'
  | 'three-quarter-side'
  | 'dutch-tilt'
  | 'eye-level-profile'
  | 'top-down'
  | 'from-behind';

export interface SceneCharacterPlacement {
  name: string;
  position_and_posture: string;
  expression_and_gaze: string;
}

export interface SceneBeat {
  shot_type: ShotType;
  camera_angle?: CameraAngle;
  interaction_mode?: 'separate' | 'unified_contact';
  gaze_direction?: string;
  safety: SafetyTag;
  characters: string[];
  character_placements?: SceneCharacterPlacement[];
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

export interface CustomStylePreset {
  id: string;
  label: string;
  stylePrefix: string;
  negativePrompt?: string;
}

export type QcStrictness = 'low' | 'medium' | 'high';

export type QcDefectType =
  | 'extra_limbs'
  | 'fused_or_double_torso'
  | 'twisted_anatomy'
  | 'wrong_character_count'
  | 'cloned_character'
  | 'wrong_hair_color'
  | 'minor_hand_flaw';

export interface QcEvaluationResult {
  passed: boolean;
  score: number;
  threshold: number;
  personCountDetected: number;
  expectedPersonCount: number;
  defects: QcDefectType[];
  blockingDefects: QcDefectType[];
  summaryTr: string;
  promptIssueEn?: string;
  editInstructionEn?: string;
  correctedSceneLayoutEn?: string;
}

export type LoraApplyScope = 'all' | 'scenes_only';

export interface ActiveLoraItem {
  id: string;
  name: string;
  enabled: boolean;
  strengthModel: number;
  strengthClip: number;
  triggerWords?: string;
  applyTo?: LoraApplyScope;
}

export interface EngineProfileConfig {
  unetName?: string;
  clipName?: string;
  vaeName?: string;
  checkpointName?: string;
  sdxlVaeName?: string;
  clipSkip?: number;
  useIpAdapter?: boolean;
  ipAdapterName?: string;
  clipVisionName?: string;
  ipAdapterWeight?: number;
  ipAdapterWeightScene?: number;
  ipAdapterWeightType?: string;
  ipAdapterEndAt?: number;
  useTurboLora?: boolean;
  turboLoraName?: string;
  auraFlowShift?: number;
  steps?: number;
  refSheetSteps?: number;
  cfg?: number;
  samplerName?: string;
  scheduler?: string;
  stylePrefix?: string;
  negativePrompt?: string;
  activeLoras?: ActiveLoraItem[];
}

export interface EngineConfig {
  engineMode: EngineMode;
  lmStudioUrl: string;
  lmModel: string;
  comfyUrl: string;
  checkpointName?: string;
  sdxlVaeName?: string;
  clipSkip?: number;
  useIpAdapter?: boolean;
  ipAdapterName?: string;
  clipVisionName?: string;
  ipAdapterWeight?: number;
  ipAdapterWeightScene?: number;
  ipAdapterWeightType?: string;
  ipAdapterEndAt?: number;
  unetName: string;
  clipName: string;
  vaeName: string;
  useTurboLora: boolean;
  turboLoraName: string;
  auraFlowShift: number;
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
  customStylePresets?: CustomStylePreset[];
  activeLoras?: ActiveLoraItem[];
  qcEnabled?: boolean;
  qcStrictness?: QcStrictness;
  qcMaxRetries?: number;
  qcVisionModel?: string;
  engineProfiles?: Partial<Record<EngineMode, EngineProfileConfig>>;
}

export const DEFAULT_WAI_STYLE_PREFIX =
  'masterpiece, best quality, amazing quality, very aesthetic, absurdres, newest, highres, detailed eyes, rich shading, crisp lineart';

export const DEFAULT_WAI_NEGATIVE_PROMPT =
  'worst quality, low quality, bad quality, lowres, sketch, jpeg artifacts, scan artifacts, bad anatomy, extra arms, extra legs, extra limbs, extra digits, fewer digits, bad hands, mutated hands, fused torso, double torso, cloned character, duplicate person, blurry, watermark, text, signature, username, logo, censored, mosaic censoring, bar censor';

export const DEFAULT_STYLE_PREFIX =
  'cinematic semi-realistic digital illustration, rich natural skin texture, finely detailed eyes and hair strands, realistic fabric folds and material shading, dramatic cinematic lighting, crisp focus, high aesthetic quality';

export const DEFAULT_NEGATIVE_PROMPT =
  'deformed anatomy, double torso, extra head, extra arms, extra legs, extra limbs, extra fingers, missing fingers, bad hands, fused limbs, twisted neck, backwards head, duplicate person, cloned character, blurry, low quality, watermark, text, signature, collage, split screen';

export const SCENE_POSE_BLEED_NEGATIVE_TAGS =
  'character sheet, turnaround, two views, T-pose, mannequin, white border, grid layout, grey studio background, white studio wall, mugshot, staring at camera, symmetrical lineup';

export function dedupeNegativeTags(...chunks: Array<string | null | undefined>): string {
  const seen = new Set<string>();
  const out: string[] = [];
  for (const chunk of chunks) {
    if (!chunk) continue;
    for (const raw of String(chunk).split(',')) {
      const clean = raw.replace(/\s+/g, ' ').trim();
      if (!clean) continue;
      const key = clean.toLowerCase();
      if (seen.has(key)) continue;
      seen.add(key);
      out.push(clean);
    }
  }
  return out.join(', ');
}

function stripTrailingPunct(text: string): string {
  return String(text || '').replace(/[\s.,;:]+$/, '').trim();
}

export const DEFAULT_ENGINE_CONFIG: EngineConfig = {
  engineMode: 'wai_illustrious_v17',
  lmStudioUrl: 'http://127.0.0.1:1234',
  lmModel: 'gemma 4 26b-a4b',
  comfyUrl: 'http://127.0.0.1:8188',
  checkpointName: 'waiIllustriousSDXL_v170.safetensors',
  sdxlVaeName: '',
  clipSkip: -2,
  useIpAdapter: true,
  ipAdapterName: 'ip-adapter-plus_sdxl_vit-h.safetensors',
  clipVisionName: 'CLIP-ViT-H-14-laion2B-s32B-b79K.safetensors',
  ipAdapterWeight: 0.78,
  ipAdapterWeightScene: 0.68,
  ipAdapterWeightType: 'weak input',
  ipAdapterEndAt: 0.86,
  unetName: 'qwen-image-2.1-step90000-FP8-comfy.safetensors',
  clipName: 'qwen3vl_8b_fp8_scaled.safetensors',
  vaeName: 'qwen_image_2.1_vae_bf16.safetensors',
  useTurboLora: false,
  turboLoraName: 'chatrlabs-omni-turbo-8step-fp32.safetensors',
  auraFlowShift: 3.0,
  steps: 28,
  refSheetSteps: 28,
  cfg: 5.5,
  samplerName: 'euler_ancestral',
  scheduler: 'normal',
  useRefAdapter: true,
  refAdapterLora: 'anima_ref_adapter_v2_r64.safetensors',
  refGuidanceIntact: 3.5,
  refGuidanceModified: 2.4,
  refStrengthIntact: 0.72,
  refStrengthModified: 0.60,
  refEnd: 0.60,
  safetyMode: 'auto',
  aspectMode: 'vertical_webtoon',
  stylePrefix: DEFAULT_WAI_STYLE_PREFIX,
  negativePrompt: DEFAULT_WAI_NEGATIVE_PROMPT,
  customStylePresets: [],
  activeLoras: [],
  qcEnabled: false,
  qcStrictness: 'medium',
  qcMaxRetries: 1,
  qcVisionModel: '',
  engineProfiles: {
    wai_illustrious_v17: {
      checkpointName: 'waiIllustriousSDXL_v170.safetensors',
      sdxlVaeName: '',
      clipSkip: -2,
      useIpAdapter: true,
      ipAdapterName: 'ip-adapter-plus_sdxl_vit-h.safetensors',
      clipVisionName: 'CLIP-ViT-H-14-laion2B-s32B-b79K.safetensors',
      ipAdapterWeight: 0.78,
      ipAdapterWeightScene: 0.68,
      ipAdapterWeightType: 'weak input',
      ipAdapterEndAt: 0.86,
      steps: 28,
      refSheetSteps: 28,
      cfg: 5.5,
      samplerName: 'euler_ancestral',
      scheduler: 'normal',
      stylePrefix: DEFAULT_WAI_STYLE_PREFIX,
      negativePrompt: DEFAULT_WAI_NEGATIVE_PROMPT,
      activeLoras: [],
    },
    qwen21_omni: {
      unetName: 'qwen-image-2.1-step90000-FP8-comfy.safetensors',
      clipName: 'qwen3vl_8b_fp8_scaled.safetensors',
      vaeName: 'qwen_image_2.1_vae_bf16.safetensors',
      useTurboLora: false,
      turboLoraName: 'chatrlabs-omni-turbo-8step-fp32.safetensors',
      auraFlowShift: 3.0,
      steps: 30,
      refSheetSteps: 24,
      cfg: 3.6,
      samplerName: 'euler',
      scheduler: 'simple',
      stylePrefix: DEFAULT_STYLE_PREFIX,
      negativePrompt: DEFAULT_NEGATIVE_PROMPT,
      activeLoras: [],
    },
    anima: {
      unetName: 'anima-preview.safetensors',
      clipName: 'qwen_3_06b_base.safetensors',
      vaeName: 'qwen_image_vae.safetensors',
      useTurboLora: false,
      steps: 28,
      refSheetSteps: 22,
      cfg: 4.2,
      samplerName: 'er_sde',
      scheduler: 'normal',
      stylePrefix: DEFAULT_STYLE_PREFIX,
      negativePrompt: DEFAULT_NEGATIVE_PROMPT,
      activeLoras: [],
    },
  },
};

function clampLoraStrength(val: unknown, fallback = 0.8): number {
  const n = Number(val);
  if (!Number.isFinite(n)) return fallback;
  return Math.max(-2.0, Math.min(2.0, Math.round(n * 100) / 100));
}

export function normalizeActiveLoras(raw: unknown): ActiveLoraItem[] {
  if (!Array.isArray(raw)) return [];
  const out: ActiveLoraItem[] = [];
  const seen = new Set<string>();
  for (let i = 0; i < raw.length; i++) {
    const item = raw[i] as (Partial<ActiveLoraItem> & { loraName?: unknown }) | null | undefined;
    if (!item) continue;
    const rawName = typeof item.name === 'string' ? item.name : (typeof item.loraName === 'string' ? item.loraName : '');
    const name = rawName.trim();
    if (!name) continue;
    const key = name.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    out.push({
      id: typeof item.id === 'string' && item.id.trim() ? item.id.trim() : `lora_${i + 1}_${key.replace(/[^a-z0-9]/g, '').slice(0, 12)}`,
      name,
      enabled: item.enabled !== false,
      strengthModel: clampLoraStrength(item.strengthModel, 0.8),
      strengthClip: clampLoraStrength(item.strengthClip, 0.8),
      triggerWords: typeof item.triggerWords === 'string' ? item.triggerWords.trim().slice(0, 500) : '',
      applyTo: item.applyTo === 'scenes_only' ? 'scenes_only' : 'all',
    });
    if (out.length >= 24) break;
  }
  return out;
}

export function getEnabledCustomLoras(cfg: Partial<EngineConfig> | null | undefined, scope: 'scene' | 'card' = 'scene'): ActiveLoraItem[] {
  const list = normalizeActiveLoras(cfg?.activeLoras);
  const isQwenOmni = cfg?.engineMode === 'qwen21_omni';
  const turboName = String(cfg?.turboLoraName || '').trim().toLowerCase();
  const turboBase = turboName.split(/[/\\]/).pop() || '';
  return list.filter((l) => {
    if (!l.enabled) return false;
    if (scope === 'card' && l.applyTo === 'scenes_only') return false;
    if (isQwenOmni && cfg?.useTurboLora && turboBase) {
      const lLow = l.name.toLowerCase();
      const lBase = lLow.split(/[/\\]/).pop() || '';
      if (lLow === turboName || lBase === turboBase) return false;
    }
    return true;
  });
}

export function collectLoraTriggerString(cfg: Partial<EngineConfig> | null | undefined, scope: 'scene' | 'card' = 'scene'): string {
  const enabled = getEnabledCustomLoras(cfg, scope);
  if (!enabled.length) return '';
  return dedupeNegativeTags(...enabled.map((l) => l.triggerWords || ''));
}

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

function trimPromptCleanly(text: string, maxChars: number): string {
  const s = String(text || '').replace(/\s+/g, ' ').trim();
  if (s.length <= maxChars) return s;
  const cut = s.slice(0, maxChars);
  const lastBreak = Math.max(cut.lastIndexOf('. '), cut.lastIndexOf('; '), cut.lastIndexOf(', '), cut.lastIndexOf(' '));
  return (lastBreak > Math.floor(maxChars * 0.65) ? cut.slice(0, lastBreak) : cut).trim();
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

const PERMANENT_ANATOMICAL_MARK_PATTERN =
  /\b(scar|scars|tattoo|tattoos|brand|branded|burn scar|amputat\w*|missing (?:arm|leg|eye|hand|finger)|prosthetic|birthmark|piercing|stitched wound|deep gash)\b/i;

const VALID_STRUCTURAL_GARMENT_CONDITION_RE =
  /\b(torn|ripped|shredded|tattered|unbuttoned|unzipped|unfastened|pulled down|pushed up|slipped off|half-off|disheveled dress|soaked through|drenched|blood-stained|bloodstained|mud-stained|burned|scorched|damaged armor|cracked armor|broken strap)\b/i;

const INVALID_GARMENT_CONDITION_BODY_NOISE_RE =
  /\b(skin|hair|eyes|face|breath\w*|sweat|sweaty|perspir\w*|blush\w*|flush\w*|tears|crying|trembl\w*|shiver\w*|panting|heartbeat|arous\w*|spark\w*|glow\w*|magic\w*|aura|mana|shadow\w*|light\w*|stance|posture|expression|gaze|look\w*|hand\w*|leg\w*|arm\w*|foot|feet)\b/i;

const TRANSIENT_CONDITION_NOISE = new Set([
  'wrinkled', 'slightly wrinkled', 'creased', 'neat', 'tidy', 'clean', 'fresh', 'warm', 'normal', 'intact',
  'damp', 'slightly damp', 'dusty', 'slightly dusty', 'windblown', 'ruffled', 'shifted', 'tight', 'loose',
]);

const GARMENT_FILLER_WORDS = new Set([
  'a', 'an', 'the', 'fitted', 'loose', 'tailored', 'sleek', 'simple', 'stylish', 'ornate',
  'elegant', 'casual', 'formal', 'light', 'heavy', 'soft', 'fine', 'detailed', 'slightly',
  'worn', 'sturdy', 'thick', 'thin', 'layered', 'matching', 'pair', 'of', 'with', 'and',
  'pieces', 'piece', 'garment', 'attire', 'clothing', 'set', 'very', 'deep',
]);

export function isTransientBodyMark(mark: string): boolean {
  const clean = normalizeAnimaFragment(mark);
  if (!clean) return true;
  if (PERMANENT_ANATOMICAL_MARK_PATTERN.test(clean)) return false;
  return true;
}

export function isValidStructuralGarmentCondition(cond: string): boolean {
  const clean = normalizeAnimaFragment(cond).toLowerCase();
  if (!clean || clean.length < 3 || TRANSIENT_CONDITION_NOISE.has(clean)) return false;
  if (INVALID_GARMENT_CONDITION_BODY_NOISE_RE.test(clean)) return false;
  return VALID_STRUCTURAL_GARMENT_CONDITION_RE.test(clean);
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
  return inter / union >= 0.55 || (inter >= 1 && (inter === ta.size || inter === tb.size));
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

export function sanitizeDemiHumanFurryMisnomers(text: string): string {
  return String(text || '')
    .replace(/\b(?:furry|fuzzy)\s+((?:cat|fox|wolf|dog|rabbit|bunny|animal|kitsune|neko|tiger|lion|leopard|bear|deer|mouse)\s+(?:ears|tail|tails))\b/gi, '$1')
    .replace(/\b((?:cat|fox|wolf|dog|rabbit|bunny|animal|kitsune|neko)\s+ears)\s+on\s+top\s+of\s+(?:the\s+|her\s+|his\s+|their\s+)?head\b/gi, '$1')
    .replace(/\b(?:furry|fuzzy)\s+(ears|tail|tails)\b/gi, '$1')
    .replace(/\s+/g, ' ')
    .trim();
}

export function normalizeAnimaFragment(raw: string): string {
  const base = String(raw || '')
    .replace(/\(([^():]+):[0-9.]+\)/g, '$1')
    .replace(/_/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
  return sanitizeDemiHumanFurryMisnomers(base);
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

const HAIR_COLOR_PHRASE_REGEX =
  /\b((?:(?:very\s+|waist-length\s+|floor-length\s+|shoulder-length\s+|chin-length\s+|mid-back\s+|long\s+|short\s+|medium-length\s+|wavy\s+|curly\s+|straight\s+|messy\s+|flowing\s+|braided\s+|silky\s+|voluminous\s+|sleek\s+|cascading\s+|vibrant\s+|bright\s+|pale\s+|pastel\s+|deep\s+|light\s+|dark\s+|soft\s+|fiery\s+|icy\s+|ash\s+|snow\s+|jet\s+|raven\s+|platinum\s+|strawberry\s+|honey\s+|golden\s+|copper\s+|crimson\s+|scarlet\s+|burgundy\s+|wine\s+|ruby\s+|rose\s+|chestnut\s+|caramel\s+|chocolate\s+|hazel\s+|auburn\s+|ginger\s+|emerald\s+|navy\s+|midnight\s+|sky\s+|silver\s+|metallic\s+){0,3})(?:blonde|blond|golden|platinum|silver-white|silver|white|grey|gray|red|crimson|scarlet|ginger|copper|auburn|orange|pink|rose|purple|violet|lavender|lilac|blue|cyan|teal|turquoise|green|emerald|brown|brunette|chestnut|caramel|black|raven|obsidian|ebony|dark)\s+hair)\b/i;

const DARK_OR_BLACK_HAIR_REGEX = /\b(black|jet black|raven|obsidian|ebony|charcoal|dark)\s+hair\b/i;
const LIGHT_OR_VIBRANT_HAIR_REGEX =
  /\b(blonde|blond|golden|platinum|silver-white|silver|white|snow|ash|grey|gray|red|crimson|scarlet|ginger|copper|orange|pink|rose|lavender|lilac|pastel|cyan|turquoise|sky blue|emerald|green)\b/i;

const TURKISH_HAIR_COLOR_RULES: Array<{ re: RegExp; en: string }> = [
  { re: /(?:platin\s*sar[ıi]|platin\s*sa[çc]|platin\s*rengi\s*sa[çc])/i, en: 'platinum blonde' },
  { re: /(?:alt[ıi]n\s*sar[ıi]s[ıi]|alt[ıi]n\s*rengi\s*sa[çc]|bal\s*sar[ıi]s[ıi]|sapsar[ıi]\s*sa[çc]|sar[ıi][şs][ıi]n|sar[ıi]\s*(?:uzun|k[ıi]sa|dalgal[ıi]|d[üu]z|k[ıi]v[ıi]rc[ıi]k|[öo]rg[üu]l[üu])?\s*sa[çc]|sa[çc](?:lar)?[ıi]\s*(?:alt[ıi]n\s*)?sar[ıi])/i, en: 'golden blonde' },
  { re: /(?:ate[şs]\s*k[ıi]z[ıi]l|k[ıi]pk[ıi]rm[ıi]z[ıi]\s*(?:uzun|k[ıi]sa|dalgal[ıi]|d[üu]z|k[ıi]v[ıi]rc[ıi]k)?\s*sa[çc]|k[ıi]pk[ıi]z[ıi]l\s*(?:uzun|k[ıi]sa|dalgal[ıi]|d[üu]z|k[ıi]v[ıi]rc[ıi]k)?\s*sa[çc]|kan\s*k[ıi]rm[ıi]z[ıi]s[ıi]?\s*sa[çc]|yakut\s*k[ıi]z[ıi]l[ıi]?\s*sa[çc]|al\s*k[ıi]z[ıi]l\s*sa[çc]|k[ıi]z[ıi]l\s*(?:uzun|k[ıi]sa|dalgal[ıi]|d[üu]z|k[ıi]v[ıi]rc[ıi]k)?\s*sa[çc]|k[ıi]z[ıi]l\s*sa[çc]l[ıi]|k[ıi]rm[ıi]z[ıi]\s*(?:uzun|k[ıi]sa|dalgal[ıi]|d[üu]z|k[ıi]v[ıi]rc[ıi]k)?\s*sa[çc]|sa[çc](?:lar)?[ıi]\s*(?:ate[şs]\s*)?k[ıi]z[ıi]l|sa[çc](?:lar)?[ıi]\s*k[ıi]rm[ıi]z[ıi])/i, en: 'vibrant crimson red' },
  { re: /(?:bak[ıi]r\s*(?:rengi\s*)?sa[çc]|bak[ıi]r\s*k[ıi]z[ıi]l|turuncu\s*sa[çc]|sa[çc](?:lar)?[ıi]\s*bak[ıi]r)/i, en: 'copper ginger' },
  { re: /(?:g[üu]m[üu][şs]\s*(?:beyaz[ıi]?\s*)?sa[çc]|g[üu]m[üu][şs]i\s*sa[çc]|sa[çc](?:lar)?[ıi]\s*g[üu]m[üu][şs])/i, en: 'silver-white' },
  { re: /(?:kar\s*beyaz[ıi]?\s*sa[çc]|bembeyaz\s*sa[çc]|beyaz\s*(?:uzun|k[ıi]sa|dalgal[ıi]|d[üu]z)?\s*sa[çc]|sa[çc](?:lar)?[ıi]\s*(?:kar\s*)?beyaz)/i, en: 'snow-white' },
  { re: /(?:k[üu]l\s*grisi\s*sa[çc]|gri\s*sa[çc]|sa[çc](?:lar)?[ıi]\s*gri)/i, en: 'ash grey' },
  { re: /(?:a[çc][ıi]k\s*kahverengi\s*sa[çc]|kumral\s*sa[çc]|kumral|f[ıi]nd[ıi]k\s*kabuğu\s*sa[çc]|karamel\s*sa[çc])/i, en: 'light chestnut brown' },
  { re: /(?:kestane\s*(?:rengi\s*)?sa[çc]|kahverengi\s*(?:uzun|k[ıi]sa|dalgal[ıi]|d[üu]z)?\s*sa[çc]|sa[çc](?:lar)?[ıi]\s*(?:koyu\s*)?kahverengi|sa[çc](?:lar)?[ıi]\s*kestane)/i, en: 'chestnut brown' },
  { re: /(?:mor\s*sa[çc]|eflatun\s*sa[çc]|lila\s*sa[çc]|sa[çc](?:lar)?[ıi]\s*(?:mor|eflatun|lila))/i, en: 'violet purple' },
  { re: /(?:pembe\s*sa[çc]|g[üu]l\s*kurusu\s*sa[çc]|sa[çc](?:lar)?[ıi]\s*pembe)/i, en: 'rose pink' },
  { re: /(?:mavi\s*sa[çc]|lacivert\s*sa[çc]|turkuaz\s*sa[çc]|sa[çc](?:lar)?[ıi]\s*(?:mavi|lacivert|turkuaz))/i, en: 'vivid blue' },
  { re: /(?:ye[şs]il\s*sa[çc]|z[üu]mr[üu]t\s*sa[çc]|sa[çc](?:lar)?[ıi]\s*(?:ye[şs]il|z[üu]mr[üu]t))/i, en: 'emerald green' },
  { re: /(?:kuzguni\s*siyah\s*sa[çc]|k[öo]m[üu]r\s*siyah[ıi]\s*sa[çc]|simsiyah\s*sa[çc]|kapkara\s*sa[çc]|siyah\s*(?:uzun|k[ıi]sa|dalgal[ıi]|d[üu]z)?\s*sa[çc]|sa[çc](?:lar)?[ıi]\s*siyah)/i, en: 'jet black' },
];

export function extractHairPhrase(text: string): string {
  const m = String(text || '').match(HAIR_COLOR_PHRASE_REGEX);
  return m ? normalizeAnimaFragment(m[1]) : '';
}

export function getHairColorFamily(hairPhrase: string): string {
  const p = String(hairPhrase || '').toLowerCase();
  if (!p) return '';
  if (/\b(blonde|blond|golden|platinum|honey|strawberry|flaxen)\b/.test(p)) return 'blonde';
  if (/\b(red|crimson|scarlet|ginger|copper|auburn|burgundy|wine|ruby|orange|fiery)\b/.test(p)) return 'red';
  if (/\b(silver|white|snow|grey|gray|ash|icy)\b/.test(p)) return 'silver';
  if (/\b(purple|violet|lavender|lilac)\b/.test(p)) return 'purple';
  if (/\b(pink|rose)\b/.test(p)) return 'pink';
  if (/\b(blue|cyan|teal|turquoise|navy)\b/.test(p)) return 'blue';
  if (/\b(green|emerald)\b/.test(p)) return 'green';
  if (/\b(brown|brunette|chestnut|caramel|chocolate|hazel)\b/.test(p)) return 'brown';
  if (/\b(black|raven|obsidian|ebony|charcoal|dark)\b/.test(p)) return 'black';
  return '';
}

export function getOpposingHairNegativeTags(hairPhrase: string): string {
  const fam = getHairColorFamily(hairPhrase);
  if (!fam) return '';
  if (fam === 'black') {
    return 'blonde hair, golden hair, red hair, silver hair, white hair';
  }
  const negs = ['black hair, jet black hair, raven hair, dark black hair'];
  if (fam !== 'brown') negs.push('dark brown hair, brown hair');
  if (fam !== 'blonde') negs.push('blonde hair, golden blonde hair');
  if (fam !== 'red') negs.push('red hair, crimson hair');
  if (fam !== 'silver') negs.push('white hair, silver hair');
  return negs.join(', ');
}

export function extractCharacterContextSnippets(charName: string, storyText: string): string[] {
  const text = String(storyText || '');
  if (!text) return [];
  const cleanName = String(charName || '').replace(/_/g, ' ').trim();
  const firstWord = cleanName.split(/\s+/)[0] || cleanName;
  if (!firstWord || firstWord.length < 2) return [];

  const escapedFull = cleanName.replace(/[-/\\^$*+?.()|[\]{}]/g, '\\$&');
  const escapedFirst = firstWord.replace(/[-/\\^$*+?.()|[\]{}]/g, '\\$&');
  const namePattern = escapedFull !== escapedFirst ? `(?:${escapedFull}|${escapedFirst})` : escapedFirst;
  const re = new RegExp(`(?:^|[^a-zA-Z0-9çğıöşüÇĞİÖŞÜ])(${namePattern})(?![a-zA-Z0-9çğıöşüÇĞİÖŞÜ])`, 'gi');

  const snippets: string[] = [];
  let match: RegExpExecArray | null;
  while ((match = re.exec(text)) !== null) {
    const startIdx = match.index + (match[0].length - match[1].length);
    const lineStart = text.lastIndexOf('\n', startIdx) + 1;
    const prefixOnLine = text.slice(lineStart, startIdx).trim();
    const afterName = text.slice(startIdx + match[1].length, startIdx + match[1].length + 48);
    const isHeaderLike =
      /^(?:(?:\d+[.)]|[-*•]|#{1,4})\s*)?\*{0,2}\s*$/.test(prefixOnLine) &&
      /^(?:\*{0,2}\s*[:\-–—(]|\s*[:\-–—]\s*\*{0,2}|\s*\([^)\n]{1,60}\)\s*\*{0,2}\s*[:\-–—]?|\*{1,2}\s*\n)/.test(afterName);

    if (isHeaderLike) {
      const rest = text.slice(startIdx, startIdx + 700);
      const nextHeaderRe = /\n\s*(?:\d+[.)]\s+\*{0,2}[A-ZÇĞİÖŞÜ]|#{1,4}\s+\*{0,2}[A-ZÇĞİÖŞÜ]|\*{2}[A-ZÇĞİÖŞÜ][a-zA-ZçğıöşüÇĞİÖŞÜ0-9_ ]{1,25}?:?\*{2}\s*[:(]?|[-*•]\s+\*{2}(?!(?:Görünüm|Fiziksel|Saç|Göz|Boy|Vücut|Beden|Kıyafet|Giyim|Özellik|Kişilik|Karakter|Rol|Yaş|Irk|Tür|Silah|Appearance|Hair|Height|Body|Outfit|Clothes|Personality|Role|Age|Species)\b)[A-ZÇĞİÖŞÜ][a-zA-ZçğıöşüÇĞİÖŞÜ0-9_ ]{1,25}?:?\*{2}\s*[:(]?)/;
      const nh = rest.slice(match[1].length).search(nextHeaderRe);
      const block = nh >= 0 ? rest.slice(0, match[1].length + nh) : rest.slice(0, 520);
      snippets.unshift(block);
    } else {
      const lineEnd = text.indexOf('\n', startIdx);
      const sameLine = text.slice(startIdx, lineEnd >= 0 ? Math.min(lineEnd, startIdx + 320) : startIdx + 320);
      const sentences = sameLine.split(/(?<=[.!?;])\s+/);
      let charScoped = sentences[0] || sameLine;
      const actionGenitiveRe = new RegExp(
        `^(?:${namePattern})['’][ıiuü]?n\\s+(?:g[üu][çc]l[üu]\\s+|devasa\\s+|kasl[ıi]\\s+|sa[ğg]\\s+|sol\\s+|di[ğg]er\\s+|geni[şs]\\s+)*(?:kol|tutu[şs]|el|omuz|omz|g[öo][ğg][üu]?s|boyn|boyun|bile[ğg]|bilek|kuca[ğg]|kucak|s[ıi]rt|yan|bacak)`,
        'i'
      );
      if (actionGenitiveRe.test(charScoped.trim())) {
        continue;
      }
      for (let si = 1; si < sentences.length; si++) {
        const s = sentences[si].trim();
        if (
          /^(?:o|onun|sa[çc](?:lar[ıi]|[ıi])?|g[öo]zleri|boyu|bedeni|v[üu]cudu|she|he|her|his|their)\b/i.test(s) ||
          new RegExp(`^${namePattern}\\b`, 'i').test(s)
        ) {
          charScoped += ' ' + s;
        } else {
          break;
        }
      }
      snippets.push(charScoped);
    }
  }
  return snippets;
}

export function extractTurkishOrEnglishHairFromContext(charName: string, storyText: string): string {
  const snippets = extractCharacterContextSnippets(charName, storyText);
  for (const snippet of snippets) {
    const enMatch = snippet.match(HAIR_COLOR_PHRASE_REGEX);
    let bestRule: { re: RegExp; en: string } | null = null;
    let bestIdx = enMatch ? (enMatch.index ?? 0) : Infinity;
    let bestMatchLen = enMatch ? enMatch[0].length : 0;

    for (const rule of TURKISH_HAIR_COLOR_RULES) {
      const rm = snippet.match(rule.re);
      if (rm && typeof rm.index === 'number' && rm.index < bestIdx) {
        bestIdx = rm.index;
        bestRule = rule;
        bestMatchLen = rm[0].length;
      }
    }

    if (!bestRule && enMatch) {
      return normalizeAnimaFragment(enMatch[1]);
    }
    if (bestRule) {
      const localWin = snippet.slice(Math.max(0, bestIdx - 38), Math.min(snippet.length, bestIdx + bestMatchLen + 18));
      const lengthCue = /(?:bel(?:ine|e)\s*kadar|uzun)(?!\s*boy)(?![a-zçğıöşü])/i.test(localWin)
        ? 'long '
        : /(?:omuz\s*hizas[ıi]|orta\s*uzunluk)/i.test(localWin)
          ? 'shoulder-length '
          : /(?:^|[\s,.;:()-])k[ıi]sa(?!\s*boy)(?![a-zçğıöşü])/i.test(localWin)
            ? 'short '
            : '';
      const textureCue = /dalgal[ıi](?![a-zçğıöşü])/i.test(localWin)
        ? 'wavy '
        : /k[ıi]v[ıi]rc[ıi]k(?![a-zçğıöşü])/i.test(localWin)
          ? 'curly '
          : /(?:^|[\s,.;:()-])d[üu]z(?![a-zçğıöşü])/i.test(localWin)
            ? 'straight '
            : '';
      return `${lengthCue}${textureCue}${bestRule.en} hair`.trim();
    }
  }
  return '';
}

export function enrichBaseTagsWithContextHair(baseTags: string, charName: string, storyContextText: string): string {
  const clean = normalizeAnimaFragment(baseTags || '');
  const existingHair = extractHairPhrase(clean);
  const contextHair = extractTurkishOrEnglishHairFromContext(charName, storyContextText);
  if (!contextHair) return clean;
  if (!existingHair) {
    return clean ? `${contextHair}, ${clean}` : contextHair;
  }
  const existingFam = getHairColorFamily(existingHair);
  const contextFam = getHairColorFamily(contextHair);
  if (contextFam && existingFam !== contextFam) {
    const withoutOldHair = clean
      .replace(HAIR_COLOR_PHRASE_REGEX, '')
      .replace(/,\s*,+/g, ', ')
      .replace(/\s+/g, ' ')
      .replace(/^[\s,]+|[\s,]+$/g, '');
    return withoutOldHair ? `${contextHair}, ${withoutOldHair}` : contextHair;
  }
  return clean;
}

const DISTINCT_FALLBACK_HAIR_PALETTE_FEMALE = [
  'chestnut brown hair',
  'silver-white hair',
  'crimson red hair',
  'violet purple hair',
  'rose pink hair',
  'copper ginger hair',
];

const DISTINCT_FALLBACK_HAIR_PALETTE_MALE = [
  'dark brown hair',
  'ash grey hair',
  'silver-white hair',
  'auburn brown hair',
  'jet black hair',
];

export function ensureDistinctHairColorForCharacter(
  baseTags: string,
  genderTag: string,
  existingCharacters: Record<string, CharacterRecord> = {},
  selfName = ''
): string {
  const clean = normalizeAnimaFragment(baseTags || '');
  if (extractHairPhrase(clean)) return clean;

  const usedFamilies = new Set<string>();
  for (const [k, c] of Object.entries(existingCharacters || {})) {
    if (k === selfName) continue;
    const hp = extractHairPhrase(c?.base_tags || '').toLowerCase();
    if (!hp) continue;
    if (/blonde|blond|golden/.test(hp)) usedFamilies.add('blonde');
    if (/brown|chestnut|brunette|caramel/.test(hp)) usedFamilies.add('brown');
    if (/silver|white|grey|gray/.test(hp)) usedFamilies.add('silver');
    if (/red|crimson|scarlet|ginger|copper|auburn/.test(hp)) usedFamilies.add('red');
    if (/purple|violet|lavender/.test(hp)) usedFamilies.add('purple');
    if (/pink|rose/.test(hp)) usedFamilies.add('pink');
    if (/black|raven|obsidian|ebony/.test(hp)) usedFamilies.add('black');
  }

  const isFemale = String(genderTag || '').toLowerCase().includes('girl');
  const pool = isFemale ? DISTINCT_FALLBACK_HAIR_PALETTE_FEMALE : DISTINCT_FALLBACK_HAIR_PALETTE_MALE;
  let chosen = pool[0];
  for (const cand of pool) {
    const fam =
      /brown|chestnut|auburn/.test(cand) ? 'brown' :
      /silver|white|grey/.test(cand) ? 'silver' :
      /red|crimson|ginger|copper/.test(cand) ? 'red' :
      /purple|violet/.test(cand) ? 'purple' :
      /pink|rose/.test(cand) ? 'pink' :
      /black/.test(cand) ? 'black' : 'other';
    if (!usedFamilies.has(fam)) {
      chosen = cand;
      break;
    }
  }
  return clean ? `${chosen}, ${clean}` : chosen;
}

function parseExplicitHeightCmFromSnippet(text: string): number | null {
  const s = String(text || '');
  if (!s) return null;
  const cmMatch = s.match(/\b(1[2-9]\d|2[0-4]\d)\s*(?:cm|santim|santimetre)\b/i);
  if (cmMatch) return parseInt(cmMatch[1], 10);
  const meterMatch = s.match(/\b(1)[.,]([3-9]\d)\s*(?:m\b|metre|boy|boyunda|tall)/i) || s.match(/\b(2)[.,]([0-3]\d)\s*(?:m\b|metre|boy|boyunda|tall)/i);
  if (meterMatch) return parseInt(meterMatch[1], 10) * 100 + parseInt(meterMatch[2], 10);
  const feetMatch = s.match(/\b([4-7])\s*(?:'|ft|feet)\s*(\d{1,2})?\s*(?:"|in|inches)?\b/i);
  if (feetMatch) {
    const ft = parseInt(feetMatch[1], 10);
    const inches = feetMatch[2] ? parseInt(feetMatch[2], 10) : 0;
    const cm = Math.round((ft * 12 + inches) * 2.54);
    if (cm >= 120 && cm <= 240) return cm;
  }
  return null;
}

export function extractHeightDescriptorFromContext(charName: string, storyText: string): string {
  const snippets = extractCharacterContextSnippets(charName, storyText);
  for (const snippet of snippets) {
    const cm = parseExplicitHeightCmFromSnippet(snippet);
    const isVeryTall = /\b(çok uzun boylu|very tall stature|extremely tall stature|6'[3-9]|19\d\s*cm|2\d\d\s*cm)\b/i.test(snippet) || Boolean(cm && cm >= 188);
    const isTall = isVeryTall || /\b(uzun boylu|tall stature|tall build|18\d\s*cm)\b/i.test(snippet) || Boolean(cm && cm >= 178);
    const isVeryPetite = /\b(küçük bedenli|çok kısa boylu|tiny stature|very petite|1[34]\d\s*cm|15[0-2]\s*cm)\b/i.test(snippet) || Boolean(cm && cm <= 153);
    const isPetite = isVeryPetite || /\b(minyon\s*yapılı|ufak\s*tefek\s*beden|kısa boylu|petite stature|short stature|15[3-9]\s*cm)\b/i.test(snippet) || Boolean(cm && cm <= 159);

    if (isVeryTall) return cm ? `tall stature (${cm}cm)` : 'tall stature';
    if (isTall) return cm ? `tall stature (${cm}cm)` : 'tall stature';
    if (isVeryPetite) return cm ? `petite stature (${cm}cm)` : 'petite stature';
    if (isPetite) return cm ? `petite short stature (${cm}cm)` : 'petite short stature';
    if (cm) return `${cm}cm stature`;
  }
  return '';
}

export function enrichBodyTagsWithContextHeight(
  bodyTags: string,
  baseTags: string,
  charName: string,
  storyContextText: string
): string {
  const cleanBody = normalizeAnimaFragment(bodyTags || '');
  const cleanBase = normalizeAnimaFragment(baseTags || '');
  const combined = `${cleanBody} ${cleanBase}`;
  if (/\b(1[2-9]\d|2[0-3]\d)\s*cm\b/i.test(combined)) {
    return cleanBody || cleanBase;
  }
  const directCm = parseExplicitHeightCmFromSnippet(combined);
  if (directCm) {
    const tag = directCm >= 188
      ? `towering tall stature (${directCm}cm)`
      : directCm >= 178
        ? `tall stature (${directCm}cm)`
        : directCm <= 153
          ? `very small petite stature (${directCm}cm)`
          : directCm <= 161
            ? `petite short stature (${directCm}cm)`
            : `${directCm}cm stature`;
    return cleanBody ? `${tag}, ${cleanBody}` : tag;
  }
  const heightDesc = extractHeightDescriptorFromContext(charName, storyContextText);
  if (!heightDesc) return cleanBody || cleanBase;
  return cleanBody ? `${heightDesc}, ${cleanBody}` : heightDesc;
}

export interface CharacterHeightProfile {
  cm: number;
  tier: 'very_tall' | 'tall' | 'average' | 'petite' | 'very_petite';
  shortLabel: string;
  refFramingHint: string;
}

export function getCharacterHeightProfile(charObj?: Partial<CharacterRecord> | null): CharacterHeightProfile {
  if (!charObj) {
    return { cm: 168, tier: 'average', shortLabel: 'average height', refFramingHint: 'balanced 7.5-head adult proportions' };
  }
  const combined = `${charObj.base_tags || ''} ${charObj.body_sheet?.body_tags || ''} ${charObj.form?.appearing || ''}`;
  const explicitCm = parseExplicitHeightCmFromSnippet(combined);
  const g = (charObj.gender_tag || inferGenderTag(charObj.base_tags || '')).toLowerCase();
  const isMale = g.includes('boy') || g.includes('man') || g.includes('male');

  if (explicitCm) {
    if (explicitCm >= 188) {
      return {
        cm: explicitCm,
        tier: 'very_tall',
        shortLabel: `towering tall stature (${explicitCm}cm)`,
        refFramingHint: 'tall elongated 8-head physique with long legs, head nearly reaching top studio frame edge',
      };
    }
    if (explicitCm >= 178) {
      return {
        cm: explicitCm,
        tier: 'tall',
        shortLabel: `tall stature (${explicitCm}cm)`,
        refFramingHint: 'tall 8-head physique with long legs, filling most of the vertical frame height',
      };
    }
    if (explicitCm <= 153) {
      return {
        cm: explicitCm,
        tier: 'very_petite',
        shortLabel: `very small petite stature (${explicitCm}cm)`,
        refFramingHint: 'compact small-stature 6-head petite proportions with shorter limbs and generous empty studio headroom above the head',
      };
    }
    if (explicitCm <= 161) {
      return {
        cm: explicitCm,
        tier: 'petite',
        shortLabel: `petite short stature (${explicitCm}cm)`,
        refFramingHint: 'compact petite 6.5-head proportions with visible empty studio headroom above the head',
      };
    }
    return {
      cm: explicitCm,
      tier: 'average',
      shortLabel: `medium stature (${explicitCm}cm)`,
      refFramingHint: 'balanced 7.5-head adult proportions',
    };
  }

  if (/\b(towering|giant|very tall|extremely tall|massive build|hulking)\b/i.test(combined)) {
    return {
      cm: isMale ? 192 : 182,
      tier: 'very_tall',
      shortLabel: 'towering tall stature',
      refFramingHint: 'tall elongated 8-head physique with long legs, head nearly reaching top studio frame edge',
    };
  }
  if (/\b(tall\b|tall stature|tall build|long-legged|broad shoulders.*tall|muscular build.*broad shoulders)\b/i.test(combined)) {
    return {
      cm: isMale ? 185 : 176,
      tier: 'tall',
      shortLabel: 'tall stature',
      refFramingHint: 'tall 8-head physique with long legs, filling most of the vertical frame height',
    };
  }
  if (/\b(very petite|tiny stature|small stature|child-sized|diminutive|curled up.*small|short and petite)\b/i.test(combined)) {
    return {
      cm: 148,
      tier: 'very_petite',
      shortLabel: 'very small petite stature',
      refFramingHint: 'compact small-stature 6-head petite proportions with shorter limbs and generous empty studio headroom above the head',
    };
  }
  if (/\b(petite|short stature|short girl|short woman|short boy|compact build|small frame|minyon)\b/i.test(combined)) {
    return {
      cm: 155,
      tier: 'petite',
      shortLabel: 'petite short stature',
      refFramingHint: 'compact petite 6.5-head proportions with visible empty studio headroom above the head',
    };
  }

  const defaultCm = isMale ? 182 : 165;
  return {
    cm: defaultCm,
    tier: isMale ? 'tall' : 'average',
    shortLabel: isMale ? 'tall athletic stature' : 'average height',
    refFramingHint: isMale
      ? 'tall 8-head physique with broad shoulders'
      : 'balanced 7.5-head adult proportions',
  };
}

export function cleanLocationTitle(rawLoc: string): string {
  const s = normalizeAnimaFragment(rawLoc || '');
  if (!s) return '';
  const dashSplit = s.split(/\s+[-–—]\s+/);
  if (dashSplit.length > 1 && dashSplit[0].length >= 4 && dashSplit[0].length <= 65) {
    return dashSplit[0].trim();
  }
  return trimPromptCleanly(s, 75);
}

const STORY_EXPLICIT_OUTFIT_CHANGE_RE =
  /\b(change[ds]?\s+(?:into|clothes|outfit|dress|attire)|put[s]?\s+on|slip[s]?\s+into|dress(?:es|ed)?\s+in|wear(?:s|ing)?\s+a\s+new|remove[ds]?\s+(?:her|his|the)\s+(?:dress|shirt|armor|top|skirt|trousers|pants|boots|clothes)|strip[s]?|undress(?:es|ed)?|took\s+off|take[s]?\s+off|giydi|giyindi|üzerini\s+değiştirdi|kıyafetini\s+değiştirdi|çıkardı|soyundu|yeni\s+bir\s+kıyafet|zırhını\s+çıkardı|elbisesini\s+çıkardı)\b/i;

const STORY_EXPLICIT_OUTFIT_DAMAGE_RE =
  /\b(torn|ripped|shredded|tattered|unbuttoned|unzipped|pulled\s+down|pushed\s+up|soaked\s+through|drenched|bloodstained|blood-stained|yırtıldı|parçalandı|sırılsıklam|kana\s+bulandı|düğmeleri\s+açıldı|fermuarı\s+açıldı|sıyrıldı)\b/i;

export function applyPass2Delta(
  prevRegistry: RpRegistry | null | undefined,
  delta: Pass2ExtractionResult,
  storyContextText = ''
): RpRegistry {
  const reg = cloneRegistry(prevRegistry);
  reg.turn_count += 1;

  if (delta.is_world_setup) {
    reg.lore_initialized = true;
    if (delta.world_lore_summary && !reg.world.lore) {
      reg.world.lore = delta.world_lore_summary.trim();
    }
  }

  const incomingLoc = cleanLocationTitle(delta.loc || '');
  if (incomingLoc) {
    if (!reg.loc || delta.location_changed === true) {
      reg.loc = incomingLoc;
    } else {
      reg.loc = cleanLocationTitle(reg.loc);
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
    const hairContext = `${reg.world?.lore || ''}\n${storyContextText || ''}`;

    if (!charObj) {
      const rawBaseTags = enrichBaseTagsWithContextHair(item.base_tags || '', safeName, hairContext);
      const inferredGender = inferGenderTag(rawBaseTags, item.gender_tag || '');
      const baseTags = ensureDistinctHairColorForCharacter(rawBaseTags, inferredGender, reg.characters, safeName);
      const rawBodyTags = normalizeAnimaFragment(item.body_details || baseTags);
      const bodyTags = enrichBodyTagsWithContextHeight(rawBodyTags, baseTags, safeName, hairContext);
      charObj = normalizeCharacterRecord(
        {
          name: safeName,
          species: item.species === 'other' ? 'other' : 'human',
          gender_tag: inferredGender,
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
        charObj.base_tags = enrichBaseTagsWithContextHair(item.base_tags, safeName, hairContext);
      }
      if (!charObj.body_sheet.body_tags && (item.body_details || item.base_tags)) {
        charObj.body_sheet.body_tags = enrichBodyTagsWithContextHeight(
          item.body_details || item.base_tags || '',
          charObj.base_tags,
          safeName,
          hairContext
        );
      } else if (item.body_details) {
        const incomingHeight = parseExplicitHeightCmFromSnippet(item.body_details) ||
          /\b(towering|tall stature|petite|short stature|small stature)\b/i.test(item.body_details);
        const existingHasHeight = parseExplicitHeightCmFromSnippet(charObj.body_sheet.body_tags) ||
          /\b(towering|tall stature|petite|short stature|small stature)\b/i.test(charObj.body_sheet.body_tags);
        if (incomingHeight && !existingHasHeight) {
          charObj.body_sheet.body_tags = `${normalizeAnimaFragment(item.body_details)}, ${charObj.body_sheet.body_tags}`;
        }
      }
      if (!charObj.gender_tag || charObj.gender_tag === '1other') {
        charObj.gender_tag = inferGenderTag(charObj.base_tags || item.base_tags || '', item.gender_tag || '');
      }
    }

    charObj.status = 'present';
    if (reg.loc) charObj.last_loc = reg.loc;

    // 1. Body marks & injuries: ONLY permanent anatomical marks are stored on body_sheet; transient states are replaced per turn and NEVER trigger body_sheet.needs_regen!
    const incomingBodyMarksAdd = [...(item.body_marks_add || []), ...(item.marks_add || [])];
    const incomingBodyMarksRem = [...(item.body_marks_remove || []), ...(item.marks_remove || [])];
    if (incomingBodyMarksRem.length) {
      charObj.body_sheet.permanent_marks = mergeRemoveList(charObj.body_sheet.permanent_marks, incomingBodyMarksRem);
    }
    const turnTransAdds: string[] = [];
    if (incomingBodyMarksAdd.length) {
      const permAdds: string[] = [];
      for (const mk of incomingBodyMarksAdd) {
        const cleanMk = normalizeAnimaFragment(mk);
        if (!cleanMk) continue;
        if (isTransientBodyMark(cleanMk)) turnTransAdds.push(cleanMk);
        else permAdds.push(cleanMk);
      }
      if (permAdds.length) {
        charObj.body_sheet.permanent_marks = mergeAddList(charObj.body_sheet.permanent_marks, permAdds);
      }
    }
    charObj.body_sheet.transient_marks = turnTransAdds.slice(0, 3);
    charObj.marks = [...charObj.body_sheet.permanent_marks];

    // LOCK: Once body_sheet.image_file exists, NEVER automatically regenerate body_sheet on regular story turns!
    if (!charObj.body_sheet.image_file) {
      charObj.body_sheet.needs_regen = true;
    }

    // 2. Accessories (tracked cleanly without regenerating full outfit image)
    if (Array.isArray(item.accessories_remove) && item.accessories_remove.length) {
      charObj.accessories = mergeRemoveList(charObj.accessories, item.accessories_remove);
    }
    if (Array.isArray(item.accessories_add) && item.accessories_add.length) {
      charObj.accessories = mergeAddList(charObj.accessories, item.accessories_add);
    }

    // 3. Wardrobe & Outfit Action handling (with strict anti-regen guard against LLM hallucinated outfit changes)
    let action: OutfitAction =
      item.outfit_action ||
      (item.outfit_changed_completely ? 'new_outfit' : isNewChar && item.wear_set?.length ? 'new_outfit' : 'keep');

    const hasExistingWardrobe = Object.keys(charObj.wardrobe || {}).length > 0;
    if (!isNewChar && hasExistingWardrobe && !delta.is_world_setup) {
      if ((action === 'new_outfit' || action === 'switch_outfit') && !STORY_EXPLICIT_OUTFIT_CHANGE_RE.test(storyContextText)) {
        action = 'keep';
      } else if (action === 'modify' && !STORY_EXPLICIT_OUTFIT_DAMAGE_RE.test(storyContextText) && !STORY_EXPLICIT_OUTFIT_CHANGE_RE.test(storyContextText)) {
        action = 'keep';
      }
    }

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
        const explicitNude = Array.isArray(item.wear_set) && item.wear_set.some((w) => /^(nude|none|bare|unclothed)$/i.test(String(w).trim()));
        if (explicitNude) {
          charObj.is_nude = true;
        } else {
          const fallbackPieces = ['dark fitted tunic', 'dark tailored trousers', 'leather belt', 'sturdy leather boots'];
          const now = new Date().toISOString();
          charObj.wardrobe.outfit_1 = {
            id: 'outfit_1',
            label: item.outfit_label || 'Varsayılan Kıyafet',
            pieces: fallbackPieces,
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
          charObj.active_outfit_id = 'outfit_1';
          charObj.is_nude = false;
          charObj.wear = [...fallbackPieces];
        }
      }
    }

    // Apply incremental piece/condition deltas ONLY when action === 'modify' and condition is a true structural garment change
    const allowPieceEdits = action === 'modify';
    const hasPieceDelta = allowPieceEdits && (
      (Array.isArray(item.wear_remove) && item.wear_remove.length > 0) ||
      (Array.isArray(item.wear_add) && item.wear_add.length > 0)
    );
    const condAddsClean = allowPieceEdits
      ? (item.outfit_condition_add || [])
          .map(normalizeAnimaFragment)
          .filter((s) => isValidStructuralGarmentCondition(s))
      : [];
    const hasCondDelta = allowPieceEdits && (
      condAddsClean.length > 0 ||
      (Array.isArray(item.outfit_condition_remove) && item.outfit_condition_remove.length > 0)
    );

    if (!charObj.is_nude && charObj.species !== 'other' && (hasPieceDelta || hasCondDelta || charObj.active_outfit_id)) {
      if (charObj.active_outfit_id || hasPieceDelta || hasCondDelta) {
        const activeOutfit = ensureActiveOutfit(charObj, item.outfit_label || 'Aktif Kıyafet');
        const prevSig = computeOutfitSignature(activeOutfit);
        if (allowPieceEdits && Array.isArray(item.wear_remove) && item.wear_remove.length) {
          activeOutfit.pieces = mergeRemoveList(activeOutfit.pieces, item.wear_remove);
        }
        if (allowPieceEdits && Array.isArray(item.wear_add) && item.wear_add.length) {
          const cleanAdds = item.wear_add.filter((w) => !/^(nude|none|bare)$/i.test(w));
          activeOutfit.pieces = mergeAddList(activeOutfit.pieces, cleanAdds);
        }
        if (allowPieceEdits && Array.isArray(item.outfit_condition_remove) && item.outfit_condition_remove.length) {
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
          if (!activeOutfit.current_image_file || (allowPieceEdits && sig !== prevSig && sig !== activeOutfit.last_rendered_signature)) {
            activeOutfit.needs_regen = true;
          }
        }
      }
    }

    // 4. Props & True Form (keep only current turn props so stale temporary items like "magic residue sparks" don't stick forever)
    if (Array.isArray(item.props_remove) && item.props_remove.length) {
      charObj.props = mergeRemoveList(charObj.props, item.props_remove);
    }
    if (Array.isArray(item.props_add) && item.props_add.length) {
      const cleanProps = item.props_add
        .map(normalizeAnimaFragment)
        .filter((p) => p && !/\b(spark|sparks|residue|glow|aura|breath|sweat)\b/i.test(p));
      charObj.props = mergeAddList(charObj.props, cleanProps);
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

export function getAntiFurryKemonomimiNegativeTags(hasAnimalEars = false): string {
  if (!hasAnimalEars) return '';
  return '(furry:1.45), (anthro:1.45), (animal face:1.4), (animal snout:1.4), (animal muzzle:1.4), (cat nose:1.35), (animal nose:1.35), (whiskers on cheeks:1.3), (body fur:1.4), (fur-covered body:1.4), (yellow fur skin:1.4), (animal on head:1.45), (cat on head:1.45), (pet on head:1.4), (mascot on head:1.4), (four ears:1.35), (human ears with animal ears:1.3)';
}

function buildCanonicalCharacterIdentityProfile(charObj: CharacterRecord) {
  const gTag = charObj.gender_tag || inferGenderTag(charObj.base_tags);
  const noun = inferNoun(gTag, charObj.base_tags);
  const isMale = noun === 'man';
  const activeForm = charObj.form?.revealed && charObj.form?.true ? charObj.form.true : charObj.form?.appearing;
  const rawBase = normalizeAnimaFragment(charObj.base_tags || '');
  const rawBody = normalizeAnimaFragment(charObj.body_sheet?.body_tags || '');
  const heightProfile = getCharacterHeightProfile(charObj);

  const seenClauses = new Set<string>();
  const mergedClauses: string[] = [];
  for (const src of [rawBase, rawBody, activeForm ? normalizeAnimaFragment(activeForm) : '']) {
    if (!src) continue;
    for (const part of src.split(',')) {
      const cleanPart = normalizeAnimaFragment(part);
      if (!cleanPart) continue;
      const key = cleanPart.toLowerCase();
      if (!seenClauses.has(key)) {
        seenClauses.add(key);
        mergedClauses.push(cleanPart);
      }
    }
  }

  const combinedText = mergedClauses.join(', ');
  let hairPhrase = extractHairPhrase(rawBase) || extractHairPhrase(rawBody);
  if (hairPhrase && !/\b(short|long|medium-length|shoulder-length|waist-length|chin-length|buzzcut|cropped|braided|ponytail|twintails)\b/i.test(hairPhrase)) {
    const lengthMatch = combinedText.match(/\b(very long|waist-length|shoulder-length|medium-length|short|long|cropped|buzzcut)\b/i);
    const inferredLen = lengthMatch ? lengthMatch[1].toLowerCase() : (isMale ? 'short' : 'long');
    hairPhrase = `${inferredLen} ${hairPhrase}`;
  }

  const eyeMatch = combinedText.match(
    /\b((?:amber|golden|emerald\s+green|green|blue|sapphire|crimson|red|violet|purple|hazel|brown|dark|grey|silver|icy\s+blue|heterochromia)\s+eyes)\b/i
  );
  const eyePhrase = eyeMatch ? normalizeAnimaFragment(eyeMatch[1]) : '';

  const skinMatch = combinedText.match(
    /\b((?:fair|pale|porcelain|ivory|peach|warm\s+fair|lightly\s+tanned|tanned|sun-kissed|olive|bronze|dark|brown|ebony)\s+skin)\b/i
  );
  const skinPhrase = skinMatch ? normalizeAnimaFragment(skinMatch[1]) : 'natural fair skin';

  const maturityTag = isMale
    ? 'adult man, mature male, masculine face, muscular male build'
    : 'adult woman, mature female, proportional adult female body';

  const safeWaiHeightTag =
    heightProfile.tier === 'very_petite' || heightProfile.tier === 'petite'
      ? (isMale ? 'compact athletic adult male build' : 'short adult woman, slender curvy adult figure')
      : heightProfile.tier === 'very_tall' || heightProfile.tier === 'tall'
        ? (isMale ? 'tall muscular broad-shouldered build' : 'tall slender adult female figure, long legs')
        : (isMale ? 'athletic male build' : 'slender curvy adult female figure');

  const lowCombined = combinedText.toLowerCase();
  const hasAnimalEars = /\b(cat|fox|wolf|dog|rabbit|animal)\s+ears\b/.test(lowCombined);
  const fantasyWeightedTags: string[] = [];
  for (const tok of ['cat ears', 'fox ears', 'wolf ears', 'dog ears', 'rabbit ears', 'elf ears', 'pointed ears', 'long cat tail', 'cat tail', 'fox tail', 'wolf tail', 'horns', 'wings']) {
    if (lowCombined.includes(tok)) fantasyWeightedTags.push(`(${tok}:1.18)`);
  }
  if (hasAnimalEars) {
    fantasyWeightedTags.push('(kemonomimi mode:1.18)', 'human face', 'human skin');
  }

  const sanitizedMergedText = mergedClauses
    .filter((c) => !/\b(child-sized|6-head|6\.5-head|small-bodied|tiny stature|childlike)\b/i.test(c))
    .join(', ');

  return {
    gTag,
    noun,
    isMale,
    hairPhrase,
    eyePhrase,
    skinPhrase,
    maturityTag,
    safeWaiHeightTag,
    heightProfile,
    hasAnimalEars,
    fantasyWeightedTags: [...new Set(fantasyWeightedTags)].slice(0, 6),
    mergedIdentityText: sanitizedMergedText,
  };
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
  isDirectEdit?: boolean;
  isBodySheet?: boolean;
  loraScope?: 'scene' | 'card';
} {
  const idProfile = buildCanonicalCharacterIdentityProfile(charObj);
  const { gTag, noun, isMale, hairPhrase, eyePhrase, skinPhrase, maturityTag, safeWaiHeightTag, heightProfile, hasAnimalEars, fantasyWeightedTags, mergedIdentityText } = idProfile;
  const activeForm = charObj.form?.revealed && charObj.form?.true ? charObj.form.true : charObj.form?.appearing;
  const allMarks = [...(charObj.body_sheet?.permanent_marks || [])]
    .map(normalizeAnimaFragment)
    .filter(Boolean);
  const fallbackNounDesc =
    noun === 'woman'
      ? 'young adult woman, defined facial features, chestnut brown hair, expressive eyes, natural fair skin, balanced proportional female build'
      : noun === 'man'
        ? 'young adult man, defined jawline, chestnut brown hair, sharp expressive eyes, natural skin tone, balanced athletic male build'
        : 'young adult figure, clear facial features, balanced proportional build';
  const bodyDesc = mergedIdentityText || fallbackNounDesc;
  const faceDesc = normalizeAnimaFragment(charObj.base_tags || '') || bodyDesc;
  const opposingHairNeg = getOpposingHairNegativeTags(hairPhrase);
  const antiFurryNeg = getAntiFurryKemonomimiNegativeTags(hasAnimalEars);
  const loraTriggers = collectLoraTriggerString(cfg, 'card');

  const isWai = cfg.engineMode === 'wai_illustrious_v17' || !cfg.engineMode;
  const isQwenOmni = cfg.engineMode === 'qwen21_omni';

  if (isWai) {
    const styleClean = stripTrailingPunct(normalizeAnimaFragment(cfg.stylePrefix)) || DEFAULT_WAI_STYLE_PREFIX;
    const waiChunks = [
      styleClean,
      loraTriggers,
      'nsfw, uncensored, completely nude',
      gTag,
      'solo',
      maturityTag,
      hairPhrase ? `(${hairPhrase}:1.25)` : '',
      eyePhrase ? `(${eyePhrase}:1.15)` : '',
      skinPhrase,
      ...fantasyWeightedTags,
      safeWaiHeightTag,
      'full body, standing straight, facing viewer, front view, relaxed arms at sides',
      'simple background, clean neutral studio background, warm studio lighting',
    ].filter(Boolean);
    const tailParts = [
      bodyDesc,
      allMarks.length ? allMarks.join(', ') : '',
    ].filter(Boolean);
    const waiPrompt = tailParts.length ? `${waiChunks.join(', ')} BREAK ${tailParts.join(', ')}` : waiChunks.join(', ');
    return {
      prompt: trimPromptCleanly(waiPrompt, 1400),
      negativePrompt: dedupeNegativeTags(
        cfg.negativePrompt || DEFAULT_WAI_NEGATIVE_PROMPT,
        'clothes, clothing, dressed, outfit, underwear, lingerie, bikini, censor, mosaic censoring, bar censor, multiple views, turnaround, cropped head, monochrome, greyscale, grey skin, pale dead skin, loli, child, chibi, toddler',
         isMale ? '1girl, woman, female, feminine face, breasts, long hair' : '1boy, man, male, beard, mustache',
        opposingHairNeg,
        antiFurryNeg
      ),
      width: 832,
      height: 1216,
      refImage: existingRefImage || null,
      refGuidance: 3.0,
      refStrength: 0.78,
      isDirectEdit: false,
      isBodySheet: true,
      loraScope: 'card',
    };
  }

  if (isQwenOmni) {
    const marksSentence = allMarks.length ? ` Permanent body marks: ${allMarks.join(', ')}.` : '';
    const formSentence = activeForm ? ` Special traits: ${normalizeAnimaFragment(activeForm)}.` : '';
    const buildClause = bodyDesc && bodyDesc.toLowerCase() !== faceDesc.toLowerCase()
      ? ` Body build: ${bodyDesc} (${heightProfile.refFramingHint}).`
      : ` Proportions: ${heightProfile.refFramingHint}.`;
    const stylePrefixWithLoras = [stripTrailingPunct(normalizeAnimaFragment(cfg.stylePrefix)), loraTriggers].filter(Boolean).join(', ');
    const prompt = existingRefImage
      ? `${stylePrefixWithLoras}. Uncensored explicit anatomical studio reference of one ${noun} (${heightProfile.shortLabel}). Preserve exact face, ${hairPhrase || 'hair'}, eyes, skin tone, and body proportions from <image1>. Appearance: ${faceDesc}.${buildClause} Single full-body front studio portrait, standing naturally facing camera, completely nude bare skin without underwear or censoring, plain solid neutral light grey studio background, clean even lighting.${marksSentence}${formSentence}`
      : `${stylePrefixWithLoras}. Uncensored explicit anatomical studio reference. Single full-body front portrait of one ${noun} (${faceDesc}, ${heightProfile.shortLabel}).${buildClause} Standing naturally facing camera, completely nude bare skin without underwear or censoring, plain solid neutral light grey studio background, clean even lighting.${marksSentence}${formSentence} Single figure only, full head-to-toe framing.`;

    return {
      prompt: trimPromptCleanly(prompt, 3200),
      negativePrompt: dedupeNegativeTags(
        cfg.negativePrompt || DEFAULT_NEGATIVE_PROMPT,
        'clothes, clothing, dressed, underwear, lingerie, bikini, censor, mosaic, bar, covered chest, covered groin, multiple views, turnaround',
        opposingHairNeg,
        antiFurryNeg
      ),
      width: 768,
      height: 1024,
      refImage: existingRefImage || null,
      refGuidance: 3.0,
      refStrength: 0.78,
      isDirectEdit: Boolean(existingRefImage),
      isBodySheet: true,
      loraScope: 'card',
    };
  }

  const parts = [
    normalizeAnimaFragment(cfg.stylePrefix),
    loraTriggers,
    'nsfw, explicit',
    gTag,
    'solo',
    heightProfile.shortLabel,
    `single full-body front studio reference portrait, standing naturally facing viewer, ${heightProfile.refFramingHint}`,
    'nude, completely unclothed, anatomically detailed, neutral solid grey studio background, even studio lighting',
    `a ${noun} with ${bodyDesc}`,
    activeForm ? normalizeAnimaFragment(activeForm) : '',
    allMarks.length ? allMarks.join(', ') : '',
  ].filter(Boolean);

  return {
    prompt: trimPromptCleanly(parts.join(', '), 2400),
    negativePrompt: dedupeNegativeTags(
      cfg.negativePrompt || DEFAULT_NEGATIVE_PROMPT,
      'clothes, clothing, dressed, underwear, lingerie, armor, dress, shirt, pants, multiple views, turnaround',
      opposingHairNeg,
      antiFurryNeg
    ),
    width: 768,
    height: 1024,
    refImage: existingRefImage || null,
    refGuidance: 3.0,
    refStrength: 0.78,
    isBodySheet: true,
    loraScope: 'card',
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
  isDirectEdit?: boolean;
  isOutfitTryOn?: boolean;
  loraScope?: 'scene' | 'card';
} {
  const idProfile = buildCanonicalCharacterIdentityProfile(charObj);
  const { gTag, noun, isMale, hairPhrase, eyePhrase, skinPhrase, maturityTag, safeWaiHeightTag, heightProfile, hasAnimalEars, fantasyWeightedTags, mergedIdentityText } = idProfile;
  const ratingTag = outfit.condition_tags?.length ? 'sensitive' : '';
  const bodyLockAnchor = existingRefImage || charObj.body_sheet?.image_file || null;
  const charDesc = mergedIdentityText;
  const opposingHairNeg = getOpposingHairNegativeTags(hairPhrase);
  const antiFurryNeg = getAntiFurryKemonomimiNegativeTags(hasAnimalEars);
  const hairLockPhrase = hairPhrase ? `exact ${hairPhrase}` : 'exact hair color and hairstyle';
  const piecesText = outfit.pieces?.length ? outfit.pieces.map(normalizeAnimaFragment).join(', ') : 'casual clothes';
  const accText = outfit.accessories?.length ? `, accessories: ${outfit.accessories.map(normalizeAnimaFragment).join(', ')}` : '';
  const condText = outfit.condition_tags?.length ? `. Condition: ${outfit.condition_tags.map(normalizeAnimaFragment).join(', ')}` : '';
  const isWai = cfg.engineMode === 'wai_illustrious_v17' || !cfg.engineMode;
  const isQwenOmni = cfg.engineMode === 'qwen21_omni';
  const loraTriggers = collectLoraTriggerString(cfg, 'card');

  if (isWai) {
    const styleClean = stripTrailingPunct(normalizeAnimaFragment(cfg.stylePrefix)) || DEFAULT_WAI_STYLE_PREFIX;
    const condTags = outfit.condition_tags?.length ? outfit.condition_tags.map(normalizeAnimaFragment).join(', ') : '';
    const accTags = outfit.accessories?.length ? outfit.accessories.map(normalizeAnimaFragment).join(', ') : '';
    const waiChunks = [
      styleClean,
      loraTriggers,
      ratingTag || 'safe',
      gTag,
      'solo',
      maturityTag,
      hairPhrase ? `(${hairPhrase}:1.25)` : '',
      eyePhrase ? `(${eyePhrase}:1.15)` : '',
      skinPhrase,
      ...fantasyWeightedTags,
      safeWaiHeightTag,
      '(fully clothed, dressed:1.25)',
      `wearing ${piecesText}`,
      accTags,
      condTags,
      'full body, standing straight, facing viewer, front view, relaxed arms at sides, simple background, clean neutral studio background, warm studio lighting',
    ].filter(Boolean);
    const waiPrompt = charDesc ? `${waiChunks.join(', ')} BREAK ${charDesc}` : waiChunks.join(', ');
    return {
      prompt: trimPromptCleanly(waiPrompt, 1400),
      negativePrompt: dedupeNegativeTags(
        cfg.negativePrompt || DEFAULT_WAI_NEGATIVE_PROMPT,
        'nude, naked, unclothed, bare breasts, nipples, pussy, penis, genitals, exposed chest, topless, shirtless, underwear only, multiple outfits, outfit variations, grid layout, turnaround, two views, monochrome, greyscale, grey skin, pale dead skin, loli, child, chibi, toddler',
        isMale ? '1girl, woman, female, feminine face, breasts, long hair' : '1boy, man, male, beard, mustache',
        opposingHairNeg,
        antiFurryNeg
      ),
      width: 832,
      height: 1216,
      refImage: bodyLockAnchor,
      refGuidance: 3.4,
      refStrength: 0.78,
      isDirectEdit: false,
      isOutfitTryOn: Boolean(bodyLockAnchor),
      loraScope: 'card',
    };
  }

  if (isQwenOmni) {
    const stylePrefixWithLoras = [stripTrailingPunct(normalizeAnimaFragment(cfg.stylePrefix)), loraTriggers].filter(Boolean).join(', ');
    const prompt = bodyLockAnchor
      ? `${stylePrefixWithLoras}. Edit <image1> by dressing the exact same ${noun} (${heightProfile.shortLabel}) head-to-toe in: ${piecesText}${accText}${condText}. Strictly preserve face, ${hairLockPhrase}, eye color, skin tone, and body proportions (${heightProfile.refFramingHint}) from <image1>. Single full-body front view standing straight, full head-to-toe framing showing footwear on a plain neutral light grey studio background, clean even lighting, realistic fabric folds. Single person only.`
      : `${stylePrefixWithLoras}. Single full-body front studio portrait of one ${noun} (${charDesc}, ${heightProfile.shortLabel}, ${heightProfile.refFramingHint}) wearing: ${piecesText}${accText}${condText}. Standing straight facing camera, full head-to-toe framing showing footwear on a plain neutral light grey studio background, clean even lighting. Single person only.`;

    return {
      prompt: trimPromptCleanly(prompt, 3200),
      negativePrompt: dedupeNegativeTags(
        cfg.negativePrompt || DEFAULT_NEGATIVE_PROMPT,
        'nude, naked, multiple outfits, outfit variations, grid layout, turnaround, two views, changed face, different hair color',
        opposingHairNeg,
        antiFurryNeg
      ),
      width: 768,
      height: 1024,
      refImage: bodyLockAnchor,
      refGuidance: 3.4,
      refStrength: 0.78,
      isDirectEdit: Boolean(bodyLockAnchor),
      isOutfitTryOn: Boolean(bodyLockAnchor),
      loraScope: 'card',
    };
  }

  const parts = [
    normalizeAnimaFragment(cfg.stylePrefix),
    loraTriggers,
    ratingTag,
    gTag,
    'solo',
    heightProfile.shortLabel,
    `single full-body front view standing straight, ${heightProfile.refFramingHint}, plain solid light grey studio background, clean even lighting, full head-to-toe portrait`,
    bodyLockAnchor ? `matching exact face, ${hairLockPhrase}, eyes and body proportions from reference image` : '',
    `a ${noun} (${charDesc ? `${charDesc}, ` : ''}wearing ${piecesText}${accText}${condText})`,
  ].filter(Boolean);

  return {
    prompt: trimPromptCleanly(parts.join(', '), 2400),
    negativePrompt: dedupeNegativeTags(
      cfg.negativePrompt || DEFAULT_NEGATIVE_PROMPT,
      'multiple outfits, outfit variations, grid layout, multiple views, turnaround, two views, side view, back view, palette swap, concept sheet, crowd, multiple people',
      opposingHairNeg,
      antiFurryNeg
    ),
    width: 768,
    height: 1024,
    refImage: bodyLockAnchor,
    refGuidance: 3.4,
    refStrength: 0.78,
    isOutfitTryOn: Boolean(bodyLockAnchor),
    loraScope: 'card',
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
  const tags = entries.map(([label, n]) => `${n}${label}${n > 1 && !label.endsWith('s') ? 's' : ''}`);
  if (total === 1) tags.push('solo');
  return tags.join(', ');
}

export function resolveSceneActiveCharacters(scene: SceneBeat, reg: RpRegistry, maxChars = 4): string[] {
  const characters = reg?.characters || {};
  const result: string[] = [];
  const seen = new Set<string>();

  for (const rawName of scene?.characters || []) {
    const key = findCanonicalCharacterKey(characters, rawName) || rawName;
    if (key && characters[key] && !seen.has(key)) {
      seen.add(key);
      result.push(key);
    }
  }

  for (const p of Array.isArray(scene?.character_placements) ? scene.character_placements : []) {
    const key = findCanonicalCharacterKey(characters, p?.name || '') || p?.name;
    if (key && characters[key] && !seen.has(key)) {
      seen.add(key);
      result.push(key);
    }
  }

  const placementsProse = (Array.isArray(scene?.character_placements) ? scene.character_placements : [])
    .map((p) => `${p?.name || ''} ${p?.position_and_posture || ''} ${p?.expression_and_gaze || ''}`)
    .join(' ');
  const sceneProse = `${placementsProse} ${scene?.spatial_layout || ''} ${scene?.action_expression || ''} ${scene?.gaze_direction || ''}`;
  if (sceneProse.trim()) {
    const mentionedWithPos: Array<{ key: string; idx: number }> = [];
    for (const key of Object.keys(characters)) {
      if (seen.has(key)) continue;
      const cleanName = key.replace(/_/g, ' ').trim();
      const firstWord = cleanName.split(/\s+/)[0] || cleanName;
      if (firstWord.length < 2) continue;
      const escaped = firstWord.replace(/[-/\\^$*+?.()|[\]{}]/g, '\\$&');
      const re = new RegExp(`\\b${escaped}\\b`, 'i');
      const m = sceneProse.match(re);
      if (m && typeof m.index === 'number') {
        mentionedWithPos.push({ key, idx: m.index });
      }
    }
    mentionedWithPos.sort((a, b) => a.idx - b.idx);
    for (const item of mentionedWithPos) {
      if (!seen.has(item.key)) {
        seen.add(item.key);
        result.push(item.key);
      }
    }
  }

  if (result.length === 0) {
    for (const [k, c] of Object.entries(characters)) {
      if (c?.status === 'present') result.push(k);
    }
  }

  return result.slice(0, maxChars);
}

function describeCharacterTraitsOnly(charObj: CharacterRecord, shot: ShotType): string {
  const isCloseUp = shot === 'close-up';
  const activeForm = charObj.form?.revealed && charObj.form?.true ? charObj.form.true : charObj.form?.appearing;
  const heightProfile = getCharacterHeightProfile(charObj);
  const details: string[] = [];

  if (heightProfile.shortLabel) details.push(heightProfile.shortLabel);
  if (charObj.base_tags) details.push(charObj.base_tags);
  if (charObj.body_sheet?.body_tags && charObj.body_sheet.body_tags !== charObj.base_tags) {
    details.push(charObj.body_sheet.body_tags);
  }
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

  if (charObj.body_sheet?.permanent_marks?.length) {
    details.push(charObj.body_sheet.permanent_marks.join(', '));
  }

  if (charObj.props?.length) {
    details.push(`holding ${charObj.props.join(', ')}`);
  }

  return details
    .map(normalizeAnimaFragment)
    .filter(Boolean)
    .filter((v, i, arr) => arr.findIndex((x) => x.toLowerCase() === v.toLowerCase()) === i)
    .join(', ');
}

function getSharedSpeciesTokens(activeNames: string[] = [], characters: Record<string, CharacterRecord> = {}): Set<string> {
  const shared = new Set<string>();
  if (activeNames.length < 2) return shared;
  const counts: Record<string, number> = {};
  for (const name of activeNames) {
    const c = characters[name];
    if (!c) continue;
    const baseAndBody = `${c.base_tags || ''}, ${c.body_sheet?.body_tags || ''}`.toLowerCase();
    for (const token of ['cat ears', 'fox ears', 'wolf ears', 'dog ears', 'animal ears', 'elf ears', 'pointed ears', 'horns', 'wings', 'tail', 'cat tail', 'fox tail']) {
      if (baseAndBody.includes(token)) {
        counts[token] = (counts[token] || 0) + 1;
      }
    }
  }
  for (const [token, cnt] of Object.entries(counts)) {
    if (cnt >= 2) shared.add(token);
  }
  return shared;
}

function extractCompactOutfitLock(charObj: CharacterRecord): { outfitLock: string; stateOverride: string } {
  const activeOutfit = !charObj.is_nude && charObj.active_outfit_id ? charObj.wardrobe[charObj.active_outfit_id] : null;
  const activePieces = activeOutfit ? activeOutfit.pieces : (charObj.wear || []);
  if (charObj.species === 'other') return { outfitLock: '', stateOverride: '' };
  if (charObj.is_nude || (activePieces.length === 1 && /^(nude|none|bare)$/i.test(activePieces[0]))) {
    return { outfitLock: 'completely nude', stateOverride: '' };
  }
  const cleanPieces = (activePieces || [])
    .slice(0, 2)
    .map((p) => {
      const norm = normalizeAnimaFragment(p || '');
      return norm.split(/\s+with\s+|\s+featuring\s+|\s+adorned\s+|\s+decorated\s+/i)[0].trim();
    })
    .filter(Boolean);
  const outfitLock = cleanPieces.length ? `wearing ${cleanPieces.join(' and ')}` : '';
  const validConds = (activeOutfit?.condition_tags || []).filter((c) => isValidStructuralGarmentCondition(c));
  const stateOverride = validConds.length ? validConds.join(', ') : '';
  return { outfitLock, stateOverride };
}

function describeCompactCharacterAnchor(
  charObj: CharacterRecord,
  shot: ShotType,
  hasRefImage = false,
  sharedSpeciesTokens: Set<string> = new Set()
): string {
  if (!hasRefImage) {
    return describeCharacterTraitsOnly(charObj, shot);
  }
  const heightProfile = getCharacterHeightProfile(charObj);
  const baseAndBody = `${charObj.base_tags || ''}, ${charObj.body_sheet?.body_tags || ''}`;
  const hairPhrase = extractHairPhrase(baseAndBody);
  const eyeMatch = baseAndBody.match(
    /\b((?:amber|golden|emerald\s+green|green|blue|sapphire|crimson|red|violet|purple|hazel|brown|dark|grey|silver|heterochromia)\s+eyes)\b/i
  );
  const speciesMatch = baseAndBody.match(
    /\b((?:cat|fox|wolf|dog|animal|elf|demon|dragon|fluffy|pointed)\s+(?:ears|tail|horns|wings)(?:\s+and\s+[a-z\s]+(?:tail|ears|horns|wings))?|\btail\b)/i
  );
  let speciesText = speciesMatch ? normalizeAnimaFragment(speciesMatch[1]) : '';
  if (speciesText && sharedSpeciesTokens.size > 0) {
    const lowerSp = speciesText.toLowerCase();
    for (const sharedTok of sharedSpeciesTokens) {
      if (lowerSp.includes(sharedTok)) {
        speciesText = '';
        break;
      }
    }
  }
  const activeForm = charObj.form?.revealed && charObj.form?.true ? charObj.form.true : charObj.form?.appearing;
  const { outfitLock, stateOverride } = extractCompactOutfitLock(charObj);

  return [
    heightProfile.shortLabel,
    hairPhrase ? `strictly ${hairPhrase}` : '',
    eyeMatch ? normalizeAnimaFragment(eyeMatch[1]) : '',
    speciesText,
    activeForm ? normalizeAnimaFragment(activeForm) : '',
    outfitLock,
    stateOverride,
  ]
    .filter(Boolean)
    .join(', ');
}

export function buildRelativeHeightClause(activeNames: string[] = [], characters: Record<string, CharacterRecord> = {}): string {
  if (activeNames.length < 2) return '';
  const profiles = activeNames
    .map((name) => {
      const c = characters[name];
      if (!c) return null;
      const hp = getCharacterHeightProfile(c);
      return { name, ...hp };
    })
    .filter((p): p is { name: string } & CharacterHeightProfile => Boolean(p));
  if (profiles.length < 2) return '';

  const sorted = [...profiles].sort((a, b) => b.cm - a.cm);
  const tallest = sorted[0];
  const shortest = sorted[sorted.length - 1];
  const diff = tallest.cm - shortest.cm;
  if (diff < 8) return '';

  if (sorted.length === 2) {
    const landmark = diff >= 24
      ? ` (${shortest.name} reaches only ${tallest.name}'s chest/shoulder level)`
      : diff >= 12
        ? ` (${shortest.name} is a full head shorter than ${tallest.name})`
        : '';
    return `Height Scale: ${tallest.name} (${tallest.cm}cm) is visibly taller than ${shortest.name} (${shortest.cm}cm)${landmark}.`;
  }

  const hierarchy = sorted.map((p) => `${p.name} (${p.cm}cm)`).join(' > ');
  return `Height Scale: ${hierarchy}.`;
}

export function injectImageTokensIntoSceneText(
  text: string,
  activeNames: string[] = [],
  characterRefEntries: CharacterRefEntry[] = [],
  characters: Record<string, CharacterRecord> = {},
  excludeNames: string[] = []
): string {
  let out = String(text || '').trim();
  if (!out || !activeNames.length) return out;
  out = out
    .replace(/\b([A-ZÇĞİÖŞÜa-zçğıöşü]+)\s+and\s+([A-ZÇĞİÖŞÜa-zçğıöşü]+)\s+are\s+both\s+/g, '$1 and $2 are each ')
    .replace(/\bboth\s+looking\b/gi, 'each looking');

  const excludeSet = new Set(excludeNames.map((n) => String(n).toLowerCase()));

  for (const name of activeNames) {
    if (excludeSet.has(String(name).toLowerCase())) continue;
    const refIdx = characterRefEntries.findIndex((e) => e.name === name);
    const c = characters?.[name];
    const hp = c ? extractHairPhrase(c.base_tags || '') : '';
    const shortHair = hp ? hp.replace(/\blong\s+|\bshort\s+|\bwavy\s+|\bstraight\s+|\bbraided\s+|\bmessy\s+/gi, '').trim() : '';
    const tag = refIdx >= 0
      ? (shortHair ? `<image${refIdx + 1}>, ${shortHair}` : `<image${refIdx + 1}>`)
      : shortHair;
    if (!tag) continue;

    const cleanName = String(name).replace(/_/g, ' ').trim();
    const firstWord = cleanName.split(/\s+/)[0] || cleanName;
    if (!firstWord || firstWord.length < 2) continue;
    const escapedFull = cleanName.replace(/[-/\\^$*+?.()|[\]{}]/g, '\\$&');
    const escapedFirst = firstWord.replace(/[-/\\^$*+?.()|[\]{}]/g, '\\$&');
    const pattern = escapedFull !== escapedFirst ? `(?:${escapedFull}|${escapedFirst})` : escapedFirst;
    const re = new RegExp(`\\b(${pattern})\\b(?!'s|\\s*\\(\\s*<image\\d+>)`, 'gi');
    let count = 0;
    out = out.replace(re, (m) => {
      count++;
      return count === 1 ? `${m} (${tag})` : m;
    });
  }

  return out;
}

function healCorruptedCharacterHair(reg: RpRegistry): void {
  if (!reg || !reg.characters) return;
  const charEntries = Object.entries(reg.characters);
  if (charEntries.length < 2) return;
  const loreText = String(reg.world?.lore || '');
  const femaleHairFams = new Set<string>();
  for (const [, c] of charEntries) {
    if ((c?.gender_tag || '').includes('girl')) {
      const fam = getHairColorFamily(extractHairPhrase(c?.base_tags || ''));
      if (fam) femaleHairFams.add(fam);
    }
  }
  for (const [name, c] of charEntries) {
    if (!c || !(c.gender_tag || '').includes('boy')) continue;
    const currentHair = extractHairPhrase(c.base_tags || '');
    const currentFam = getHairColorFamily(currentHair);
    if (!currentFam) continue;
    const loreHair = extractTurkishOrEnglishHairFromContext(name, loreText);
    if (loreHair) {
      const loreFam = getHairColorFamily(loreHair);
      if (loreFam && loreFam !== currentFam) {
        c.base_tags = c.base_tags.replace(HAIR_COLOR_PHRASE_REGEX, loreHair);
        if (c.body_sheet?.body_tags) {
          c.body_sheet.body_tags = c.body_sheet.body_tags.replace(HAIR_COLOR_PHRASE_REGEX, loreHair);
        }
      }
      continue;
    }
    if (currentFam === 'blonde' && femaleHairFams.has('blonde')) {
      c.base_tags = c.base_tags.replace(HAIR_COLOR_PHRASE_REGEX, 'jet black hair');
      if (c.body_sheet?.body_tags) {
        c.body_sheet.body_tags = c.body_sheet.body_tags.replace(HAIR_COLOR_PHRASE_REGEX, 'jet black hair');
      }
    }
  }
}

function buildUnifiedScenePlacementBlock(
  scene: SceneBeat,
  activeNames: string[],
  charRefEntries: CharacterRefEntry[],
  characters: Record<string, CharacterRecord>,
  useRefForScene: boolean,
  layoutNorm: string,
  actionNorm: string,
  gazeNorm: string,
  cameraAngleKey: CameraAngle,
  isContact: boolean,
  isExplicitIntimate: boolean
): string {
  const rawPlacements = Array.isArray(scene?.character_placements) ? scene.character_placements : [];
  const placementByCanonical = new Map<string, { posClean: string; exprClean: string }>();
  for (const entry of rawPlacements) {
    if (!entry || !entry.name) continue;
    const canon = findCanonicalCharacterKey(characters, entry.name) || entry.name;
    if (!activeNames.includes(canon) || placementByCanonical.has(canon)) continue;
    const posClean = sanitizeAnatomyAndLimbConflicts(normalizeAnimaFragment(entry.position_and_posture || ''));
    const exprClean = sanitizeAnatomyAndLimbConflicts(normalizeAnimaFragment(entry.expression_and_gaze || ''));
    if (posClean || exprClean) {
      placementByCanonical.set(canon, { posClean, exprClean });
    }
  }

  const boundLayout = useRefForScene
    ? injectImageTokensIntoSceneText(layoutNorm, activeNames, charRefEntries, characters)
    : layoutNorm;
  const boundAction = useRefForScene
    ? injectImageTokensIntoSceneText(actionNorm, activeNames, charRefEntries, characters)
    : actionNorm;
  const boundGaze = useRefForScene
    ? injectImageTokensIntoSceneText(gazeNorm, activeNames, charRefEntries, characters)
    : gazeNorm;

  const sectionLabel = isExplicitIntimate
    ? 'Intimate Scene Placement & Pose'
    : isContact && activeNames.length >= 2
      ? 'Scene Interaction & Placement'
      : 'Scene Placement & Pose';

  if (placementByCanonical.size > 0) {
    const perCharLines: string[] = [];
    for (const name of activeNames) {
      const p = placementByCanonical.get(name);
      if (!p) continue;
      const refIdx = charRefEntries.findIndex((e) => e.name === name);
      const imgTag = useRefForScene && refIdx >= 0 ? `<image${refIdx + 1}>` : '';
      const header = `${name.replace(/_/g, ' ')}${imgTag ? ` (${imgTag})` : ''}`;
      const posBound = stripTrailingPunct(
        useRefForScene ? injectImageTokensIntoSceneText(p.posClean, activeNames, charRefEntries, characters, [name]) : p.posClean
      );
      const exprBound = stripTrailingPunct(
        useRefForScene ? injectImageTokensIntoSceneText(p.exprClean, activeNames, charRefEntries, characters, [name]) : p.exprClean
      );
      const body = [posBound, exprBound].filter(Boolean).join('; ');
      perCharLines.push(`${header}: ${body}`);
    }

    const allCovered = placementByCanonical.size >= activeNames.length;
    const pieces: string[] = [];
    if (!allCovered && boundLayout) {
      pieces.push(stripTrailingPunct(boundLayout));
    }
    if (perCharLines.length > 0) {
      pieces.push(perCharLines.join(' | '));
    }
    if (!allCovered && boundAction) {
      pieces.push(stripTrailingPunct(boundAction));
    }
    if (cameraAngleKey === 'from-behind') {
      pieces.push('backs naturally facing camera looking forward into the scene');
    } else if (!allCovered && boundGaze) {
      pieces.push(`Gaze: ${stripTrailingPunct(boundGaze)}`);
    }
    return `${sectionLabel} (each character appears ONCE ONLY): ${pieces.filter(Boolean).join('. ')}.`;
  }

  const fallbackParts = [
    stripTrailingPunct(boundLayout),
    stripTrailingPunct(boundAction),
    cameraAngleKey === 'from-behind'
      ? 'backs naturally facing camera looking forward into the scene'
      : (boundGaze ? `Gaze: ${stripTrailingPunct(boundGaze)}` : ''),
  ].filter(Boolean);
  return `${sectionLabel} (each character appears ONCE ONLY): ${fallbackParts.join('. ')}.`;
}

function describeCharacterForScene(charObj: CharacterRecord, shot: ShotType): string {
  const noun = inferNoun(charObj.gender_tag, charObj.base_tags);
  const cleaned = describeCharacterTraitsOnly(charObj, shot);
  return `a ${noun} (${cleaned})`;
}

const POSTURE_LYING_RE = /\b(lying(?:\s+down|\s+flat|\s+back|\s+on|\s+across|\s+still)?|lies(?:\s+down|\s+flat|\s+back|\s+on|\s+still)?|lay(?:\s+down|\s+flat|\s+on)?|sprawled(?:\s+out)?|sleeping(?:\s+flat|\s+on)?)\b/i;
const POSTURE_SITTING_RE = /\b(sitting(?:\s+up|\s+upright|\s+down|\s+back|\s+on)?|sits(?:\s+up|\s+upright|\s+down|\s+back|\s+on)?|sat(?:\s+up|\s+down)?|seated(?:\s+upright)?)\b/i;
const POSTURE_KNEELING_RE = /\b(kneeling|kneels|knelt|crouching|crouches|crouched|squatting|squats)\b/i;
const POSTURE_STANDING_RE = /\b(standing(?:\s+up|\s+upright|\s+tall|\s+straight)?|stands(?:\s+up|\s+upright|\s+tall)?|stood(?:\s+up)?|walking|walks)\b/i;

function detectClausePostureCategory(clause: string): string {
  const s = String(clause || '');
  const hits = [
    { cat: 'lying', idx: s.search(POSTURE_LYING_RE) },
    { cat: 'sitting', idx: s.search(POSTURE_SITTING_RE) },
    { cat: 'kneeling', idx: s.search(POSTURE_KNEELING_RE) },
    { cat: 'standing', idx: s.search(POSTURE_STANDING_RE) },
  ]
    .filter((h) => h.idx >= 0)
    .sort((a, b) => a.idx - b.idx);
  return hits.length ? hits[0].cat : '';
}

function neutralizeConflictingPosturesInClause(clause: string, dominantCat: string): string {
  let out = String(clause || '');
  if (!out || !dominantCat) return out;
  out = out
    .replace(/\b(?:and\s+then|then)\s+(?:sits|sitting|sat|stands|standing|stood)\s+up\b/gi, 'and resting')
    .replace(/\bhalf[-\s]*sitting,?\s*half[-\s]*lying\b/gi, 'reclining')
    .replace(/\bfrom\s+a?\s*lying\s+position\b/gi, '');

  if (dominantCat === 'lying') {
    out = out
      .replace(/\b(?:sitting|sits|sat)\s+(?:up|upright|back|down|slightly)\b/gi, 'resting')
      .replace(/\b(?:sitting|sits|sat)\b/gi, 'resting')
      .replace(/\bseated(?:\s+upright)?\b/gi, 'resting')
      .replace(/\b(?:standing|stands|stood)(?:\s+up|\s+upright|\s+tall)?\b/gi, 'positioned')
      .replace(/\bpropped\s+upright\b/gi, 'resting her head')
      .replace(/\bupright\b/gi, 'horizontally');
  } else if (dominantCat === 'sitting') {
    out = out
      .replace(/\b(?:lying|lies|lay)(?:\s+down|\s+flat|\s+back|\s+horizontally|\s+still)?\b/gi, 'seated')
      .replace(/\bsprawled(?:\s+out)?\b/gi, 'seated')
      .replace(/\b(?:standing|stands|stood)(?:\s+up|\s+upright|\s+tall)?\b/gi, 'seated');
  } else if (dominantCat === 'kneeling') {
    out = out
      .replace(/\b(?:lying|lies|lay)(?:\s+down|\s+flat|\s+back|\s+horizontally)?\b/gi, 'kneeling')
      .replace(/\b(?:standing|stands|stood)(?:\s+up|\s+upright|\s+tall)?\b/gi, 'kneeling');
  } else if (dominantCat === 'standing') {
    out = out
      .replace(/\b(?:lying|lies|lay)(?:\s+down|\s+flat|\s+back|\s+horizontally)?\b/gi, 'standing')
      .replace(/\b(?:sitting|sits|sat)(?:\s+up|\s+upright|\s+down)?\b/gi, 'standing');
  }
  return out.replace(/\s+/g, ' ').trim();
}

const POSTURE_VERB_GLOBAL_RE =
  /\b(half[-\s]*sitting,?\s*half[-\s]*lying|lying(?:\s+down|\s+flat|\s+back|\s+still|\s+horizontally)?|lies(?:\s+down|\s+flat|\s+back|\s+still)?|lay(?:\s+down|\s+flat)?|sprawled(?:\s+out)?|sleeping(?:\s+flat)?|sitting(?:\s+up|\s+upright|\s+down|\s+back|\s+slightly)?|sits(?:\s+up|\s+upright|\s+down|\s+back|\s+slightly)?|sat(?:\s+up|\s+down|\s+upright)?|seated(?:\s+upright)?|propped\s+upright|kneeling|kneels|knelt|crouching|crouches|crouched|squatting|squats|standing(?:\s+up|\s+upright|\s+tall|\s+straight)?|stands(?:\s+up|\s+upright|\s+tall)?|stood(?:\s+up)?)\b/gi;

export function sanitizeAnatomyAndLimbConflicts(text: string): string {
  let out = String(text || '');
  if (!out) return '';
  out = out
    .replace(/\b(?:looking|glancing|gazing|staring|peering|turning\s+(?:his|her|their)?\s*head)\s+back\s+over\s+(?:his|her|their)\s+shoulder\b/gi, 'turned at a natural three-quarter angle looking toward')
    .replace(/\bover\s+(?:his|her|their)\s+shoulder\b/gi, 'at a natural three-quarter angle')
    .replace(/\b(?:head|neck|face)\s+(?:turned|twisted|craned|rotated|looking)\s+(?:180\s*degrees\s+|completely\s+|sharply\s+)?(?:backward|backwards|behind\s+(?:him|her|them))\b/gi, 'body and head angled three-quarters naturally')
    .replace(/\bwith\s+(?:his|her|their)\s+back\s+(?:turned\s+)?(?:to\s+the\s+(?:camera|viewer)|facing\s+the\s+camera)\s*,?\s*(?:while\s+|and\s+)?(?:looking|glancing|gazing|smiling|smirking)\s+(?:back|at)\b/gi, 'standing at a three-quarter side profile looking naturally at')
    .replace(/\b(?:both\s+)?(?:hands|arms|arm|hand)\s+(?:reaching|extended|stretched|pointing|twisted)\s+(?:awkwardly\s+)?(?:backward|backwards|behind\s+(?:his|her|their)\s+(?:back|torso|body))\b/gi, 'hands positioned naturally at the front and side of the torso')
    .replace(/\breaching\s+(?:backward|backwards|behind\s+(?:his|her|their)\s+(?:back|torso|body))\b/gi, 'reaching forward naturally')
    .replace(/\bholding\s+([^,.;]+?)\s+in\s+one\s+hand\s*,?\s*(?:and\s+)?(?:holding\s+)?([^,.;]+?)\s+in\s+the\s+other(?:\s+hand)?\s*,?\s*and\s+(?:holding|grabbing|gripping|touching|reaching)\b/gi, 'holding $1 in one hand while grabbing');
  return out.replace(/\s+/g, ' ').trim();
}

export function reconcileSingleFramePose(
  layoutRaw: string,
  actionRaw: string,
  activeNames: string[] = [],
  characters: Record<string, CharacterRecord> = {}
): { layoutClean: string; actionClean: string; layout: string; action: string } {
  const layoutStr = sanitizeAnatomyAndLimbConflicts(normalizeAnimaFragment(layoutRaw || ''));
  const actionStr = sanitizeAnatomyAndLimbConflicts(normalizeAnimaFragment(actionRaw || ''));
  if (!layoutStr && !actionStr) return { layoutClean: '', actionClean: '', layout: '', action: '' };

  const femaleNames = activeNames.filter((n) => {
    const g = (characters[n]?.gender_tag || inferGenderTag(characters[n]?.base_tags || '')).toLowerCase();
    return g.includes('girl') || g.includes('woman') || g.includes('female');
  });
  const maleNames = activeNames.filter((n) => {
    const g = (characters[n]?.gender_tag || inferGenderTag(characters[n]?.base_tags || '')).toLowerCase();
    return g.includes('boy') || g.includes('man') || g.includes('male');
  });

  const charMatchers = activeNames.map((name) => {
    const clean = String(name).replace(/_/g, ' ').trim();
    const first = clean.split(/\s+/)[0] || clean;
    const escapedFirst = first.replace(/[-/\\^$*+?.()|[\]{}]/g, '\\$&');
    const subjectTokens = [escapedFirst];
    const fallbackTokens = [escapedFirst];
    if (femaleNames.length === 1 && femaleNames[0] === name) {
      subjectTokens.push('she', 'woman', 'girl', 'lady', 'maiden', 'female');
      fallbackTokens.push('she', 'her', 'woman', 'girl', 'lady', 'maiden', 'female');
    } else if (maleNames.length === 1 && maleNames[0] === name) {
      subjectTokens.push('he', 'man', 'boy', 'guy', 'male');
      fallbackTokens.push('he', 'his', 'him', 'man', 'boy', 'guy', 'male');
    }
    return {
      name,
      subjectRe: new RegExp(`\\b(?:${subjectTokens.join('|')})\\b`, 'gi'),
      fallbackRe: new RegExp(`\\b(?:${fallbackTokens.join('|')})\\b`, 'gi'),
    };
  });

  const findOwnerAtOffset = (text: string, offset: number): string => {
    if (activeNames.length === 1) return activeNames[0];
    const prefix = text.slice(0, offset);
    const lastSentenceBreak = Math.max(prefix.lastIndexOf('.'), prefix.lastIndexOf(';'), prefix.lastIndexOf('!'));
    const localPrefix = lastSentenceBreak >= 0 ? prefix.slice(lastSentenceBreak + 1) : prefix;

    const findLastIdx = (str: string, re: RegExp): number => {
      re.lastIndex = 0;
      let last = -1;
      let m: RegExpExecArray | null;
      while ((m = re.exec(str)) !== null) {
        last = m.index + m[0].length;
      }
      return last;
    };

    let bestName = '';
    let bestPos = -1;
    for (const cm of charMatchers) {
      const pos = findLastIdx(localPrefix, cm.subjectRe);
      if (pos > bestPos) {
        bestPos = pos;
        bestName = cm.name;
      }
    }
    if (bestName) return bestName;

    for (const cm of charMatchers) {
      const pos = findLastIdx(localPrefix, cm.fallbackRe);
      if (pos > bestPos) {
        bestPos = pos;
        bestName = cm.name;
      }
    }
    if (bestName) return bestName;

    for (const cm of charMatchers) {
      const pos = findLastIdx(prefix, cm.subjectRe);
      if (pos > bestPos) {
        bestPos = pos;
        bestName = cm.name;
      }
    }
    return bestName;
  };

  const dominantByChar: Record<string, string> = {};

  const sanitizeText = (rawText: string): string => {
    if (!rawText) return '';
    const preCleaned = String(rawText)
      .replace(/\b(?:and\s+then|then)\s+(?:sits|sitting|sat|stands|standing|stood)\s+up\b/gi, 'and resting')
      .replace(/\bhalf[-\s]*sitting,?\s*half[-\s]*lying\b/gi, 'reclining')
      .replace(/\bfrom\s+a?\s*lying\s+position\b/gi, '');

    const defaultSingleOwner = activeNames.length === 1 ? activeNames[0] : '';

    return preCleaned
      .replace(POSTURE_VERB_GLOBAL_RE, (matchedPhrase, _g1, offset) => {
        const cat = detectClausePostureCategory(matchedPhrase);
        if (!cat) return matchedPhrase;
        const owner = findOwnerAtOffset(preCleaned, Number(offset)) || defaultSingleOwner || '__anon__';
        if (!dominantByChar[owner]) {
          dominantByChar[owner] = cat;
          return matchedPhrase;
        }
        if (dominantByChar[owner] === cat) {
          return matchedPhrase;
        }
        return neutralizeConflictingPosturesInClause(matchedPhrase, dominantByChar[owner]);
      })
      .replace(/\s+/g, ' ')
      .trim();
  };

  const cleanLayout = sanitizeText(layoutStr);
  const cleanAction = sanitizeText(actionStr);
  return {
    layoutClean: cleanLayout,
    actionClean: cleanAction,
    layout: cleanLayout,
    action: cleanAction,
  };
}

export function buildSceneCountNegativeTags(
  activeNames: string[] = [],
  characters: Record<string, CharacterRecord> = {},
  isContact = false
): string {
  let femaleCount = 0;
  let maleCount = 0;
  const allHairs: string[] = [];

  for (const name of activeNames) {
    const c = characters[name];
    if (!c) continue;
    const g = (c.gender_tag || inferGenderTag(c.base_tags || '')).toLowerCase();
    const hp = extractHairPhrase(`${c.base_tags || ''} ${c.body_sheet?.body_tags || ''}`);
    if (hp) allHairs.push(hp);

    if (g.includes('girl') || g.includes('woman') || g.includes('female')) {
      femaleCount++;
    } else if (g.includes('boy') || g.includes('man') || g.includes('male')) {
      maleCount++;
    }
  }

  // Strictly count, gender-count, and anti-clone tags ONLY (base anatomy tags live in DEFAULT_NEGATIVE_PROMPT)
  const tags: string[] = [];

  const total = activeNames.length;
  if (total <= 1) {
    tags.push('2people', '3people', 'multiple people', 'second person', 'crowd');
  } else if (total === 2) {
    tags.push('3people', '4people', 'third person', 'extra person', 'crowd', 'identical twins', 'cloned face', 'swapped clothes', 'merged bodies');
    if (!isContact) {
      tags.push('tangled limbs');
    }
  } else if (total === 3) {
    tags.push('4people', '5people', 'fourth person', 'extra person', 'crowd', 'identical twins', 'cloned face', 'cloned hair', 'swapped clothes', 'merged bodies');
  } else if (total >= 4) {
    tags.push(`${total + 1}people`, 'extra person', 'crowd', 'identical twins', 'cloned face', 'cloned hair', 'merged bodies');
  }

  if (femaleCount === 0 && total > 0) {
    tags.push('1girl', '2girls', 'woman');
  } else if (femaleCount === 1) {
    tags.push('2girls', '3girls', 'two women', 'duplicate woman');
  } else if (femaleCount === 2) {
    tags.push('3girls', '4girls', 'three women', 'duplicate woman', 'twin sisters');
  } else if (femaleCount === 3) {
    tags.push('4girls', '5girls', 'duplicate woman');
  }

  if (maleCount === 0 && total > 0) {
    tags.push('1boy', '2boys', 'man');
  } else if (maleCount === 1) {
    tags.push('2boys', '3boys', 'two men', 'duplicate man');
  } else if (maleCount === 2) {
    tags.push('3boys', '4boys', 'duplicate man');
  }

  if (total >= 2) {
    const fams = allHairs.map((h) => getHairColorFamily(h)).filter(Boolean);
    if (fams.length >= 2 && fams.length === total && new Set(fams).size === fams.length) {
      tags.push('matching hair colors', 'same hair color on two characters');
    }
  }

  return tags.join(', ');
}

export interface CharacterRefEntry {
  name: string;
  bodyRef: string;
  outfitRef?: string | null;
  sourceType?: 'outfit_ref' | 'body_ref';
  spatialSlot?: 'left' | 'center' | 'right' | 'top' | 'bottom';
}

export interface RegionalCharacterPrompt {
  name: string;
  spatialSlot: 'left' | 'center' | 'right' | 'top' | 'bottom';
  prompt: string;
  depth?: number;
}

export interface CompiledScenePrompt {
  shotType: ShotType;
  cameraAngle?: CameraAngle;
  interactionMode?: 'separate' | 'unified_contact';
  safetyTag: string;
  width: number;
  height: number;
  prompt: string;
  leftRegionPrompt?: string;
  rightRegionPrompt?: string;
  regionalCharacterPrompts?: RegionalCharacterPrompt[];
  negativePrompt: string;
  characterRefs: string[];
  characterRefEntries: CharacterRefEntry[];
  refGuidance: number;
  refStrength: number;
  approxTokens: number;
  isDirectEdit?: boolean;
  isQcDirectEdit?: boolean;
  isOutfitTryOn?: boolean;
  isBodySheet?: boolean;
  ipAdapterWeight?: number;
  denoise?: number;
  steps?: number;
  cfg?: number;
  auraFlowShift?: number;
}

const CAMERA_ANGLE_DESCRIPTORS: Record<CameraAngle, string> = {
  'low-angle': 'low-angle shot looking gently upward',
  'high-angle': 'elevated high-angle shot looking down at 30 degrees',
  'over-the-shoulder': 'over-the-shoulder dialogue framing',
  'three-quarter-side': 'three-quarter side angle',
  'dutch-tilt': 'subtle dynamic tilted action angle',
  'eye-level-profile': 'eye-level side-profile angle',
  'top-down': 'high angled overhead shot',
  'from-behind': 'rear three-quarter angle following characters walking forward',
};

const CAMERA_ANGLE_ROTATION: CameraAngle[] = [
  'three-quarter-side',
  'eye-level-profile',
  'low-angle',
  'high-angle',
  'over-the-shoulder',
];

const EXPLICIT_INTIMATE_REGEX =
  /\b(sex|intercourse|penetration|penetrat\w*|thrust\w*|missionary|cowgirl|reverse cowgirl|doggy|doggystyle|oral sex|blowjob|fellatio|cunnilingus|straddl\w*|riding (?:him|her|his|cock|dick)|spread legs|mating|climax|orgasm|erect|penis|vagina|pussy|cock|dick|genital\w*|making love|having sex|creampie|cum\b|cumming|handjob|titjob|paizuri|fingering|grind\w* against (?:his|her) (?:hips|crotch|pelvis))\b/i;

const HORIZONTAL_INTIMATE_POSE_REGEX =
  /\b(bed|mattress|couch|sofa|floor|sheet|sheets|lying|reclin\w*|missionary|doggy|doggystyle|on all fours|hands and knees|spooning|cowgirl|straddl\w*|kneeling (?:behind|between|over|in front)|oral|fellatio|cunnilingus)\b/i;

export function isExplicitIntimateScene(scene: SceneBeat, reg: RpRegistry, activeNames: string[] = []): boolean {
  const combined = `${scene?.spatial_layout || ''} ${scene?.action_expression || ''} ${scene?.gaze_direction || ''}`;
  if (EXPLICIT_INTIMATE_REGEX.test(combined)) return true;
  const anyNude = activeNames.some((n) => reg?.characters?.[n]?.is_nude);
  return scene?.safety === 'explicit' && anyNude && activeNames.length >= 2;
}

const EXPLICIT_MULTI_CONTACT_RE =
  /\b(bridal|princess carry|piggyback|straddl\w*|sex|missionary|cowgirl|doggy|oral|penetration|thrust)\b/i;

function isUnifiedPhysicalContact(scene: SceneBeat, activeNames: string[] = []): boolean {
  const combined = `${scene.spatial_layout || ''} ${scene.action_expression || ''}`.toLowerCase();
  if (Array.isArray(activeNames) && activeNames.length >= 3) {
    return EXPLICIT_MULTI_CONTACT_RE.test(combined);
  }
  if (scene.interaction_mode === 'unified_contact') return true;
  return /\b(carry|carrying|carried|bridal|princess carry|in (?:his|her|their) arms|on (?:his|her|their) shoulders|astride|piggyback|straddl|hug|hugging|embrac|pinned|pinning|kiss|kissing|lap|riding|holding (?:him|her) up|lifted|lifting|sex|missionary|cowgirl|doggy|oral|penetration|thrust)\b/i.test(combined);
}

export function resolveSceneCameraAngle(
  scene: SceneBeat,
  reg: RpRegistry,
  activeNames: string[] = [],
  isContact = false,
  isExplicitIntimate = false
): CameraAngle {
  const raw = String(scene?.camera_angle || '').trim().toLowerCase() as CameraAngle;
  const combined = `${scene?.spatial_layout || ''} ${scene?.action_expression || ''} ${scene?.gaze_direction || ''}`.toLowerCase();
  const describesFacesOrFront = /\b(smirk|smile|smiling|eyes|gaze|looking at (?:each other|him|her)|eye contact|kiss|kissing|face|facial|lips|blush|whisper|talking|facing each other|chest pressed|embrac|carry|carrying)\b/i.test(combined);

  if (isExplicitIntimate) {
    if (raw === 'eye-level-profile' || raw === 'three-quarter-side') return raw;
    if (raw === 'high-angle' && /\b(bed|lying|missionary|cowgirl|floor|couch|sofa)\b/i.test(combined)) return 'high-angle';
    return /\b(doggy|hands and knees|oral|kneeling|standing)\b/i.test(combined) ? 'eye-level-profile' : 'three-quarter-side';
  }

  if (activeNames.length >= 3) {
    if (raw === 'three-quarter-side' || raw === 'high-angle' || raw === 'low-angle') {
      return raw;
    }
    return 'three-quarter-side';
  }

  if (isContact) {
    if (raw === 'three-quarter-side' || raw === 'eye-level-profile' || raw === 'low-angle' || raw === 'high-angle') {
      return raw;
    }
    return 'three-quarter-side';
  }

  if (activeNames.length <= 1 && raw === 'over-the-shoulder') {
    return 'three-quarter-side';
  }

  if (raw === 'from-behind' && describesFacesOrFront) {
    return 'three-quarter-side';
  }

  if (raw === 'top-down' && (scene?.shot_type === 'close-up' || describesFacesOrFront)) {
    return 'high-angle';
  }

  if (CAMERA_ANGLE_DESCRIPTORS[raw]) return raw;
  const safePool = activeNames.length <= 1
    ? CAMERA_ANGLE_ROTATION.filter((a) => a !== 'over-the-shoulder')
    : CAMERA_ANGLE_ROTATION;
  const idx = (Number(reg?.turn_count) || 0) % safePool.length;
  return safePool[idx];
}

export function compileAnimaScenePrompt(
  scene: SceneBeat,
  reg: RpRegistry,
  cfg: EngineConfig = DEFAULT_ENGINE_CONFIG,
  hasRefAdapter = false
): CompiledScenePrompt {
  healCorruptedCharacterHair(reg);
  const activeNames = resolveSceneActiveCharacters(scene, reg, 4);
  const isExplicitIntimate = isExplicitIntimateScene(scene, reg, activeNames);
  const isContact = isExplicitIntimate || isUnifiedPhysicalContact(scene, activeNames);
  const rawShot: ShotType = scene.shot_type === 'wide' || scene.shot_type === 'close-up' ? scene.shot_type : 'medium';
  const shot: ShotType = activeNames.length >= 3
    ? 'wide'
    : (isExplicitIntimate && rawShot === 'close-up' ? 'medium' : rawShot);
  const cameraAngleKey: CameraAngle = resolveSceneCameraAngle(scene, reg, activeNames, isContact, isExplicitIntimate);
  const cameraAngleDesc = CAMERA_ANGLE_DESCRIPTORS[cameraAngleKey];
  const isWai = cfg.engineMode === 'wai_illustrious_v17' || !cfg.engineMode;
  const isQwenOmni = cfg.engineMode === 'qwen21_omni';
  const canUseIpAdapter = isWai ? (cfg.useIpAdapter !== false) : (hasRefAdapter || isQwenOmni);
  const uncensoredBoostTags: ReadonlySet<string> = new Set(['sensitive', 'nsfw', 'explicit']);

  const anyNude = activeNames.some((n) => reg.characters[n]?.is_nude);
  const safetyTag =
    cfg.safetyMode === 'off'
      ? ''
      : cfg.safetyMode !== 'auto'
        ? cfg.safetyMode
        : isExplicitIntimate || anyNude
          ? 'explicit'
          : uncensoredBoostTags.has(scene.safety)
            ? scene.safety
            : '';

  const genderCount = buildGenderCounts(activeNames, reg.characters);
  const shotTag =
    shot === 'wide'
      ? 'wide environmental full-body shot with deep atmospheric perspective'
      : shot === 'close-up'
        ? 'close-up framing on upper bodies and expressive faces, shallow depth of field'
        : isExplicitIntimate
          ? 'medium-wide shot framing complete bodies and natural limb placement'
          : 'medium shot framing active body language and surroundings';

  const charRefEntries: CharacterRefEntry[] = [];
  if (canUseIpAdapter) {
    for (const name of activeNames) {
      const c = reg.characters[name];
      const activeOutfit = !c.is_nude && c.active_outfit_id ? c.wardrobe[c.active_outfit_id] : null;
      const outfitRef = activeOutfit?.current_image_file || activeOutfit?.base_image_file || null;
      const bodyRef = c?.body_sheet?.image_file || c?.ref_image;
      const usingOutfit = !isExplicitIntimate && !c.is_nude && Boolean(outfitRef);
      const primaryRef = (isExplicitIntimate && bodyRef)
        ? bodyRef
        : (usingOutfit ? outfitRef : bodyRef);
      if (primaryRef) {
        charRefEntries.push({
          name,
          bodyRef: primaryRef,
          outfitRef: null,
          sourceType: usingOutfit ? 'outfit_ref' : 'body_ref',
        });
      }
    }
  }

  const useRefForScene = canUseIpAdapter && charRefEntries.length > 0;
  const anyModified = activeNames.some((n) => reg.characters[n]?.outfit_modified);

  const rawBg = normalizeAnimaFragment(scene.background_details || '');
  const cleanLoc = cleanLocationTitle(reg.loc || '');
  const rawLight = normalizeAnimaFragment(scene.lighting_env || '');
  const richFallbackBg = cleanLoc
    ? `detailed textured architecture of ${cleanLoc}, grounded floor surface, layered props, atmospheric depth`
    : 'richly detailed fantasy stone architecture, textured floor, carved pillars, atmospheric depth';

  const bgText = rawBg && rawBg.length >= 12 ? rawBg : richFallbackBg;
  const locAlreadyInBg = Boolean(cleanLoc && bgText.toLowerCase().includes(cleanLoc.toLowerCase()));
  const envParts = [
    locAlreadyInBg ? bgText : (cleanLoc ? `${cleanLoc}: ${bgText}` : bgText),
    rawLight || 'dramatic directional cinematic lighting with deep shadows and rim highlights',
  ].filter(Boolean);

  const envBlock = stripTrailingPunct(envParts.map(stripTrailingPunct).filter(Boolean).join('; '));
  const styleNorm = stripTrailingPunct(normalizeAnimaFragment(cfg.stylePrefix || reg.style_prefix));
  const loraTriggers = collectLoraTriggerString(cfg, 'scene');
  const gazeNorm = sanitizeAnatomyAndLimbConflicts(normalizeAnimaFragment(scene.gaze_direction || ''));
  const { layoutClean: layoutNorm, actionClean: actionNorm } = reconcileSingleFramePose(
    scene.spatial_layout || '',
    scene.action_expression || '',
    activeNames,
    reg.characters
  );

  const activeHairPhrases = activeNames
    .map((n) => extractHairPhrase(reg.characters[n]?.base_tags || ''))
    .filter(Boolean);
  const allNonBlackHair =
    activeNames.length > 0 &&
    activeHairPhrases.length === activeNames.length &&
    activeHairPhrases.every((hp) => !DARK_OR_BLACK_HAIR_REGEX.test(hp));

  const relativeHeightClause = buildRelativeHeightClause(activeNames, reg.characters);
  const sharedSpeciesTokens = getSharedSpeciesTokens(activeNames, reg.characters);

  let finalPrompt = '';
  let compiledEntries = useRefForScene ? charRefEntries : [];
  let regionalCharacterPrompts: RegionalCharacterPrompt[] = [];

  if (isWai) {
    const rawPlacements = Array.isArray(scene.character_placements) ? scene.character_placements : [];
    const placementByCanon = new Map<string, { pos: string; expr: string }>();
    for (const p of rawPlacements) {
      if (!p?.name) continue;
      const canon = findCanonicalCharacterKey(reg.characters, p.name) || p.name;
      if (!activeNames.includes(canon) || placementByCanon.has(canon)) continue;
      placementByCanon.set(canon, {
        pos: stripTrailingPunct(sanitizeAnatomyAndLimbConflicts(normalizeAnimaFragment(p.position_and_posture || ''))),
        expr: stripTrailingPunct(sanitizeAnatomyAndLimbConflicts(normalizeAnimaFragment(p.expression_and_gaze || ''))),
      });
    }

    const POSSESSIVE_SIDE_RE = /\b(?:(?:his|her|their|its)|[a-zçğıöşü]+['’]s)\s+(?:left|right)(?:\s+side)?\b/gi;
    const inferSlot = (name: string, _idx: number, total: number): 'left' | 'center' | 'right' | 'top' | 'bottom' | '' => {
      if (total <= 1) return 'center';
      const p = placementByCanon.get(name);
      let charTxt = `${p?.pos || ''} ${p?.expr || ''}`.trim();
      if (!charTxt && layoutNorm) {
        const cleanName = String(name || '').replace(/_/g, ' ').trim();
        const firstWord = cleanName.split(/\s+/)[0] || cleanName;
        if (firstWord) {
          const escaped = firstWord.replace(/[-/\\^$*+?.()|[\]{}]/g, '\\$&');
          const m = layoutNorm.match(new RegExp(`([^.;!?]*\\b${escaped}\\b[^.;!?]*)`, 'i'));
          if (m) charTxt = m[1];
        }
      }
      const txt = charTxt.replace(POSSESSIVE_SIDE_RE, ' ').toLowerCase();
      if (total === 2 && isContact) {
        if (/\b(?:on\s+(?:his|her|their)\s+(?:back|shoulders|lap)|piggyback|straddl\w*|riding|above|lifted|top)\b/i.test(txt)) return 'top';
        if (/\b(?:carrying|holding\s+.*\s+up|beneath|underneath|bottom|kneeling\s+below|standing\s+underneath)\b/i.test(txt)) return 'bottom';
      }
      if (/\b(?:left\s+side|on\s+the\s+left|to\s+the\s+left|far\s+left|left\s+foreground)\b/i.test(txt)) return 'left';
      if (/\b(?:right\s+side|on\s+the\s+right|to\s+the\s+right|far\s+right|right\s+foreground)\b/i.test(txt)) return 'right';
      if (/\b(?:in\s+the\s+center|in\s+the\s+middle|centered|center\s+foreground)\b/i.test(txt)) return 'center';
      return '';
    };

    const slotOrder = activeNames
      .map((name, idx) => {
        const rawSlot = inferSlot(name, idx, activeNames.length);
        const rank = rawSlot === 'left' ? 0 : rawSlot === 'right' ? 2 : 1;
        return { name, idx, rawSlot, rank };
      })
      .sort((a, b) => (a.rank !== b.rank ? a.rank - b.rank : a.idx - b.idx));
    const nonCollidingSlotByChar = new Map<string, 'left' | 'center' | 'right' | 'top' | 'bottom'>();
    slotOrder.forEach((item, colIdx) => {
      if (activeNames.length === 2 && isContact && (item.rawSlot === 'top' || item.rawSlot === 'bottom')) {
        nonCollidingSlotByChar.set(item.name, item.rawSlot);
      } else {
        const effSlot: 'left' | 'center' | 'right' =
          colIdx === 0 ? 'left' : colIdx === activeNames.length - 1 ? 'right' : 'center';
        nonCollidingSlotByChar.set(item.name, effSlot);
      }
    });

    if (useRefForScene) {
      compiledEntries = charRefEntries.map((entry, idx) => {
        const canonIdx = activeNames.indexOf(entry.name);
        return {
          ...entry,
          spatialSlot:
            nonCollidingSlotByChar.get(entry.name) ||
            inferSlot(entry.name, canonIdx >= 0 ? canonIdx : idx, activeNames.length || charRefEntries.length) ||
            'center',
        };
      });
    }

    const waiShotShort = shot === 'wide'
      ? 'wide shot, full body'
      : activeNames.length >= 3
        ? 'full body, wide group shot'
        : shot === 'close-up'
          ? 'upper body, close-up'
          : 'medium shot, cowboy shot';
    const GARMENT_FAMS: Array<[string, RegExp]> = [
      ['dress', /\b(?:dress|gown|sundress|minidress)\b/gi],
      ['skirt', /\b(?:skirt|miniskirt)\b/gi],
      ['cloak', /\b(?:cloak|cape|mantle)\b/gi],
      ['robe', /\b(?:robe|robes)\b/gi],
      ['armor', /\b(?:armor|breastplate|cuirass|plate)\b/gi],
      ['corset', /\b(?:corset|bustier)\b/gi],
      ['coat', /\b(?:coat|jacket|overcoat|blazer)\b/gi],
      ['tunic', /\b(?:tunic|tabard)\b/gi],
    ];
    const stripHeightTokens = (s: string) =>
      String(s || '').replace(/\b(?:1\d{2}|2[0-3]\d)\s*cm\b/gi, '').replace(/\s{2,}/g, ' ').trim();
    const stripConflictingGarments = (txt: string, selfCharKey: string): string => {
      let out = txt;
      for (const n of activeNames) {
        const cObj = reg.characters[n];
        if (!cObj) continue;
        const ao = cObj.active_outfit_id ? cObj.wardrobe?.[cObj.active_outfit_id] : null;
        const piecesText = `${(ao?.pieces || cObj.wear || []).join(' ')} ${ao?.label || ''}`.toLowerCase();
        const fw = (String(n).replace(/_/g, ' ').trim().split(/\s+/)[0] || '').replace(/[-/\\^$*+?.()|[\]{}]/g, '\\$&');
        if (!fw) continue;
        for (const [, re] of GARMENT_FAMS) {
          re.lastIndex = 0;
          if (re.test(piecesText)) continue;
          out = out.replace(new RegExp(`\\b(?:grabbing|holding|clutching|pulling|lifting|tugging|wearing|adjusting)?\\s*${fw}['’]s\\s+(?:[a-z-]+\\s+){0,2}(?:${re.source})\\b`, 'gi'), '');
        }
      }
      const selfObj = reg.characters[selfCharKey];
      if (selfObj) {
        const ao = selfObj.active_outfit_id ? selfObj.wardrobe?.[selfObj.active_outfit_id] : null;
        const piecesText = `${(ao?.pieces || selfObj.wear || []).join(' ')} ${ao?.label || ''}`.toLowerCase();
        for (const [, re] of GARMENT_FAMS) {
          re.lastIndex = 0;
          if (re.test(piecesText)) continue;
          out = out.replace(new RegExp(`\\b(?:wearing|in|adjusting|holding|lifting|grabbing|his|her|their)\\s+(?:[a-z-]+\\s+){0,2}(?:${re.source})\\b`, 'gi'), '');
        }
      }
      return out.replace(/\s*,\s*,+/g, ',').replace(/^[\s,;]+|[\s,;]+$/g, '').replace(/\s{2,}/g, ' ').trim();
    };
    const charTagClauses = activeNames.map((name) => {
      const c = reg.characters[name];
      const pl = placementByCanon.get(name);
      const genderNoun = inferNoun(c.gender_tag, c.base_tags);
      const gTag = c.gender_tag || (genderNoun === 'man' ? '1boy' : '1girl');
      const combinedText = `${c.base_tags || ''}, ${c.body_sheet?.body_tags || ''}`;
      const lowCombined = combinedText.toLowerCase();
      const hasAnimalEars = /\b(cat|fox|wolf|dog|rabbit|animal)\s+ears\b/.test(lowCombined);
      const hp = extractHairPhrase(combinedText);
      const rawPieces = [
        gTag,
        hasAnimalEars ? '(kemonomimi mode:1.12), human face' : '',
        stripHeightTokens(stripConflictingGarments(pl?.pos || '', name)),
        stripHeightTokens(stripConflictingGarments(pl?.expr || '', name)),
        hp ? `(${hp}:1.15)` : '',
        stripHeightTokens(describeCompactCharacterAnchor(c, shot, false, sharedSpeciesTokens)),
      ].filter(Boolean);
      const seenTok = new Set<string>();
      const deduped: string[] = [];
      for (const piece of rawPieces) {
        for (const sub of String(piece).split(',')) {
          const trimmed = sub.trim();
          if (!trimmed) continue;
          const bareKey = trimmed.replace(/^\(|\):[0-9.]+$/g, '').trim().toLowerCase();
          if (seenTok.has(bareKey)) continue;
          seenTok.add(bareKey);
          deduped.push(trimmed);
        }
      }
      return deduped.join(', ');
    });
    if (activeNames.length >= 2) {
      regionalCharacterPrompts = activeNames.map((name, idx) => ({
        name,
        spatialSlot: nonCollidingSlotByChar.get(name) || inferSlot(name, idx, activeNames.length) || 'center',
        prompt: [loraTriggers, charTagClauses[idx]].filter(Boolean).join(', '),
      }));
    }
    const globalAction = [actionNorm, layoutNorm, gazeNorm].filter(Boolean).join(', ');
    const shortActionHook = (actionNorm || layoutNorm || '').slice(0, 140);
    const shortEnvHook = (cleanLoc ? `${cleanLoc}, ${bgText}` : bgText).slice(0, 140);
    const dynamicActionPoseTag = !isExplicitIntimate && /\b(run|running|flee|fleeing|sprint|sprinting|chas|walk|walking|dash|dashing|fight|fighting|lung|dodge)\b/i.test(`${layoutNorm} ${actionNorm}`) && !/\b(bed|lying|reclin|sit|sitting|seated|kneel|kneeling)\b/i.test(`${layoutNorm} ${actionNorm}`)
      ? '(dynamic pose, standing action, running:1.15)'
      : '';
    const chunk1Header = [
      styleNorm || DEFAULT_WAI_STYLE_PREFIX,
      loraTriggers,
      safetyTag ? `${safetyTag}, uncensored` : '',
      genderCount,
      waiShotShort,
      dynamicActionPoseTag,
      shortActionHook,
      shortEnvHook,
    ]
      .filter(Boolean)
      .join(', ');
    const rawWaiPrompt = activeNames.length >= 2
      ? [chunk1Header, envBlock, globalAction].filter(Boolean).join(' BREAK ')
      : [chunk1Header, ...charTagClauses, envBlock, globalAction].filter(Boolean).join(' BREAK ');
    finalPrompt = trimPromptCleanly(rawWaiPrompt, 1500);
  } else if (isQwenOmni) {
    const refIntroLines: string[] = [];
    activeNames.forEach((name, idx) => {
      const c = reg.characters[name];
      const noun = inferNoun(c.gender_tag, c.base_tags);
      const refIdx = charRefEntries.findIndex((e) => e.name === name);
      const imgTag = refIdx >= 0 ? `<image${refIdx + 1}>` : '';
      const compactAnchor = describeCompactCharacterAnchor(c, shot, Boolean(imgTag), sharedSpeciesTokens);
      if (imgTag) {
        refIntroLines.push(`${idx + 1}. ${name} (${imgTag}, ${noun}: ${compactAnchor})`);
      } else {
        refIntroLines.push(`${idx + 1}. ${name} (${noun}: ${compactAnchor})`);
      }
    });

    const totalNum = activeNames.length;
    const castLockHeader = totalNum >= 2
      ? `Cast (EXACTLY ${totalNum} DISTINCT PEOPLE — ${genderCount}, zero clones, never swap hair or outfits): ${refIntroLines.join('; ')}.`
      : totalNum === 1
        ? `Cast (SOLO — 1 PERSON — ${genderCount}): ${refIntroLines[0]}.`
        : '';

    const highestImgTag = charRefEntries.length > 0 ? `<image${Math.min(4, charRefEntries.length)}>` : '<image1>';
    const refRangeLabel = charRefEntries.length > 1 ? `<image1>..${highestImgTag}` : '<image1>';
    const criticalOverrideTail = useRefForScene
      ? `Match each character's exact face, hair color, and outfit strictly to their assigned reference (${refRangeLabel}); ignore the grey studio backgrounds and standing poses of ${refRangeLabel}.`
      : '';

    const poseClause = buildUnifiedScenePlacementBlock(
      scene,
      activeNames,
      charRefEntries,
      reg.characters,
      useRefForScene,
      layoutNorm,
      actionNorm,
      gazeNorm,
      cameraAngleKey,
      isContact,
      isExplicitIntimate
    );

    const styleWithLoras = [styleNorm, loraTriggers].filter(Boolean).join(', ');
    const mainBody = [
      styleWithLoras ? `${styleWithLoras}.` : '',
      safetyTag ? `Uncensored, ${safetyTag}.` : '',
      castLockHeader,
      relativeHeightClause,
      `Camera: ${cameraAngleDesc}, ${shotTag}.`,
      poseClause,
      envBlock ? `Environment: ${envBlock}.` : '',
    ]
      .filter(Boolean)
      .join(' ');
    const maxQwenPrompt = 16000;
    const budgetForBody = Math.max(2000, maxQwenPrompt - criticalOverrideTail.length - 1);
    finalPrompt = `${trimPromptCleanly(mainBody, budgetForBody)} ${criticalOverrideTail}`.trim();
  } else {
    let refStitchHint = '';
    if (useRefForScene) {
      if (charRefEntries.length === 1) {
        const c = reg.characters[activeNames[0]];
        refStitchHint = !c?.is_nude && c?.active_outfit_id
          ? 'matching exact character face, hair, eyes and outfit from reference image, new dynamic pose and camera angle'
          : 'matching exact character anatomy, face, hair and eyes from reference image, new dynamic pose and camera angle';
      } else if (charRefEntries.length >= 2) {
        const slotLabels = charRefEntries.map((entry, idx) => {
          const totalRefs = Math.min(4, charRefEntries.length);
          const posLabel =
            totalRefs === 2
              ? (idx === 0 ? 'left reference panel' : 'right reference panel')
              : totalRefs === 3
                ? (idx === 0 ? 'left reference panel' : idx === 1 ? 'middle reference panel' : 'right reference panel')
                : `reference panel ${idx + 1}`;
          const cObj = reg.characters[entry.name];
          const compactDesc = describeCompactCharacterAnchor(cObj, shot, true, sharedSpeciesTokens);
          return `${entry.name} (${posLabel}: ${compactDesc})`;
        });
        refStitchHint = `matching distinct identities and outfits from stitched reference panels (${slotLabels.join('; ')}), strictly ${activeNames.length} distinct people total, zero clones, never swap outfits`;
      }
    }

    const charDescriptors = activeNames.map((name, idx) => {
      const c = reg.characters[name];
      const hasRef = useRefForScene && charRefEntries.some((e) => e.name === name);
      if (hasRef) {
        const noun = inferNoun(c.gender_tag, c.base_tags);
        const compact = describeCompactCharacterAnchor(c, shot, true, sharedSpeciesTokens);
        return `character ${idx + 1} (${name}, ${noun}: ${compact})`;
      }
      return describeCharacterForScene(c, shot);
    });

    const animaPlacementBlock = buildUnifiedScenePlacementBlock(
      scene,
      activeNames,
      [],
      reg.characters,
      false,
      layoutNorm,
      actionNorm,
      gazeNorm,
      cameraAngleKey,
      isContact,
      isExplicitIntimate
    );

    const foregroundBlock = [
      styleNorm,
      loraTriggers,
      safetyTag ? `uncensored, ${safetyTag}` : '',
      genderCount,
      cameraAngleDesc,
      shotTag,
      refStitchHint,
      relativeHeightClause,
      animaPlacementBlock,
      ...charDescriptors,
    ]
      .filter(Boolean)
      .join(', ');

    const maxTotal = 4500;
    finalPrompt = envBlock ? `${foregroundBlock} BREAK ${envBlock}` : foregroundBlock;
    if (finalPrompt.length > maxTotal && envBlock) {
      const reservedEnv = Math.min(envBlock.length, 1100);
      const trimmedEnv = trimPromptCleanly(envBlock, reservedEnv);
      const maxFg = maxTotal - trimmedEnv.length - 7;
      const trimmedFg = trimPromptCleanly(foregroundBlock, Math.max(1000, maxFg));
      finalPrompt = `${trimmedFg} BREAK ${trimmedEnv}`;
    } else if (finalPrompt.length > maxTotal) {
      finalPrompt = trimPromptCleanly(finalPrompt, maxTotal);
    }
  }

  const approxTokens = Math.ceil(finalPrompt.split(/\s+/).length * 1.3);

  const aspectMode = cfg.aspectMode || 'vertical_webtoon';
  const isHorizontalIntimate = isExplicitIntimate && HORIZONTAL_INTIMATE_POSE_REGEX.test(`${layoutNorm} ${actionNorm} ${cleanLoc}`);

  let width = isWai ? 832 : 768;
  let height = isWai ? 1216 : (isQwenOmni ? 1152 : 1344);

  if (aspectMode === 'portrait_3_4') {
    width = 896;
    height = 1152;
  } else if (aspectMode === 'portrait_2_3') {
    width = 832;
    height = 1216;
  } else if (aspectMode === 'landscape_16_9') {
    if (activeNames.length >= 4) {
      width = 1344;
      height = 768;
    } else if (activeNames.length === 3) {
      width = isWai ? 1344 : 1280;
      height = 768;
    } else {
      width = 1216;
      height = 832;
    }
  } else if (isWai) {
    if (activeNames.length >= 4) {
      width = 1344;
      height = 768;
    } else if (activeNames.length === 3) {
      width = 1216;
      height = 832;
    } else if (activeNames.length === 2) {
      if (shot === 'wide' || isHorizontalIntimate) {
        width = 1152;
        height = 896;
      } else {
        width = 1024;
        height = 1024;
      }
    } else {
      width = 832;
      height = 1216;
    }
  } else {
    if (activeNames.length >= 4) {
      width = 896;
      height = 1280;
    } else if (activeNames.length === 3) {
      width = 832;
      height = 1216;
    } else if (activeNames.length === 2) {
      if (isHorizontalIntimate) {
        width = 896;
        height = 1152;
      } else if (shot === 'close-up') {
        width = 768;
        height = 1152;
      } else {
        width = 832;
        height = 1216;
      }
    } else {
      width = shot === 'wide' ? 832 : 768;
      height = shot === 'wide' ? 1216 : (isQwenOmni ? 1152 : 1344);
    }
  }

  const flatRefs = compiledEntries.map((e) => e.bodyRef);
  const baseNeg = cfg.negativePrompt || reg.negative_prompt || (isWai ? DEFAULT_WAI_NEGATIVE_PROMPT : DEFAULT_NEGATIVE_PROMPT);
  const countAndAnatomyNeg = buildSceneCountNegativeTags(activeNames, reg.characters, isContact);
  const sceneHairNeg = allNonBlackHair ? 'black hair, jet black hair' : '';
  const anySceneAnimalEars = activeNames.some((name) => {
    const c = reg.characters[name];
    if (!c) return false;
    return /\b(cat|fox|wolf|dog|rabbit|animal)\s+ears\b/i.test(`${c.base_tags || ''} ${c.body_sheet?.body_tags || ''}`);
  });
  const sceneAntiFurryNeg = anySceneAnimalEars ? getAntiFurryKemonomimiNegativeTags(true) : '';
  const dynamicPinupNeg = (isWai && !isExplicitIntimate && /\b(run|running|flee|fleeing|sprint|sprinting|chas|walk|walking|dash|dashing|fight|fighting|lung|dodge)\b/i.test(`${layoutNorm} ${actionNorm}`) && !/\b(bed|lying|reclin|sit|sitting|seated|kneel|kneeling)\b/i.test(`${layoutNorm} ${actionNorm}`))
    ? 'lying, reclining, sitting on floor, pinup, seductive pose, spread legs'
    : '';
  const negativePrompt = dedupeNegativeTags(
    baseNeg,
    useRefForScene ? SCENE_POSE_BLEED_NEGATIVE_TAGS : '',
    countAndAnatomyNeg,
    sceneHairNeg,
    sceneAntiFurryNeg,
    dynamicPinupNeg
  );

  return {
    shotType: shot,
    cameraAngle: cameraAngleKey,
    interactionMode: isContact ? 'unified_contact' : 'separate',
    safetyTag,
    width,
    height,
    prompt: finalPrompt,
    regionalCharacterPrompts,
    negativePrompt,
    characterRefs: useRefForScene ? flatRefs : [],
    characterRefEntries: compiledEntries,
    refGuidance: isExplicitIntimate
      ? Math.min(cfg.refGuidanceModified, 1.9)
      : (anyModified ? cfg.refGuidanceModified : cfg.refGuidanceIntact),
    refStrength: isExplicitIntimate
      ? Math.min(cfg.refStrengthModified, 0.54)
      : (anyModified ? cfg.refStrengthModified : cfg.refStrengthIntact),
    approxTokens,
  };
}

export function buildAnimaApiWorkflow(
  compiled: Pick<
    CompiledScenePrompt,
    'prompt' | 'negativePrompt' | 'width' | 'height' | 'refGuidance' | 'refStrength' | 'characterRefEntries' | 'characterRefs' | 'interactionMode' | 'regionalCharacterPrompts'
  > & { isDirectEdit?: boolean; isQcDirectEdit?: boolean; isOutfitTryOn?: boolean; isBodySheet?: boolean; loraScope?: 'scene' | 'card'; ipAdapterWeight?: number; denoise?: number; cfg?: number; steps?: number; auraFlowShift?: number },
  cfg: EngineConfig,
  seed: number,
  stepsOverride?: number
): Record<string, unknown> {
  const entries: CharacterRefEntry[] =
    Array.isArray(compiled.characterRefEntries) && compiled.characterRefEntries.length > 0
      ? compiled.characterRefEntries
      : (compiled.characterRefs || []).map((r, i) => ({ name: `char_${i}`, bodyRef: r, outfitRef: null }));

  const isWai = cfg.engineMode === 'wai_illustrious_v17' || !cfg.engineMode;
  const isQwenOmni = cfg.engineMode === 'qwen21_omni';
  const loraScope: 'scene' | 'card' = compiled.loraScope || ((compiled.isBodySheet || compiled.isOutfitTryOn) ? 'card' : 'scene');
  const activeCustomLoras = getEnabledCustomLoras(cfg, loraScope);

  if (isWai) {
    const refsSlice = entries.slice(0, 4);
    const clipSkipVal = Number.isFinite(Number(cfg.clipSkip)) ? Math.max(-12, Math.min(-1, Math.round(Number(cfg.clipSkip)))) : -2;
    const waiCfg = Number.isFinite(Number(compiled.cfg))
      ? Number(compiled.cfg)
      : (Number(cfg.cfg) >= 4.0 && Number(cfg.cfg) <= 9.0 ? Number(cfg.cfg) : 5.5);
    const graph: Record<string, unknown> = {
      '1': {
        class_type: 'CheckpointLoaderSimple',
        inputs: { ckpt_name: cfg.checkpointName || 'waiIllustriousSDXL_v170.safetensors' },
      },
      '2': {
        class_type: 'CLIPSetLastLayer',
        inputs: { clip: ['1', 1], stop_at_clip_layer: clipSkipVal },
      },
    };
    let vaeOut: [string, number] = ['1', 2];
    if (cfg.sdxlVaeName?.trim()) {
      graph['3'] = { class_type: 'VAELoader', inputs: { vae_name: cfg.sdxlVaeName.trim() } };
      vaeOut = ['3', 0];
    }

    let modelOut: [string, number] = ['1', 0];
    let clipOut: [string, number] = ['2', 0];
    let nextLoraId = 100;
    for (const lora of activeCustomLoras) {
      const loraNodeId = String(nextLoraId++);
      if (lora.strengthClip !== 0) {
        graph[loraNodeId] = {
          class_type: 'LoraLoader',
          inputs: {
            model: modelOut,
            clip: clipOut,
            lora_name: lora.name,
            strength_model: lora.strengthModel,
            strength_clip: lora.strengthClip,
          },
        };
        modelOut = [loraNodeId, 0];
        clipOut = [loraNodeId, 1];
      } else {
        graph[loraNodeId] = {
          class_type: 'LoraLoaderModelOnly',
          inputs: {
            model: modelOut,
            lora_name: lora.name,
            strength_model: lora.strengthModel,
          },
        };
        modelOut = [loraNodeId, 0];
      }
    }

    const waiPosChunks = String(compiled.prompt || '')
      .split(/\s+BREAK\s+/i)
      .map((s) => s.trim())
      .filter(Boolean);
    if (waiPosChunks.length === 0) {
      waiPosChunks.push(DEFAULT_WAI_STYLE_PREFIX);
    }

    graph['4'] = { class_type: 'CLIPTextEncode', inputs: { text: waiPosChunks[0], clip: clipOut } };
    let positiveOut: [string, number] = ['4', 0];
    let nextClipChunkId = 60;
    for (let ci = 1; ci < waiPosChunks.length; ci++) {
      const encId = String(nextClipChunkId++);
      const concatId = String(nextClipChunkId++);
      graph[encId] = { class_type: 'CLIPTextEncode', inputs: { text: waiPosChunks[ci], clip: clipOut } };
      graph[concatId] = {
        class_type: 'ConditioningConcat',
        inputs: { conditioning_to: positiveOut, conditioning_from: [encId, 0] },
      };
      positiveOut = [concatId, 0];
    }

    graph['9'] = { class_type: 'CLIPTextEncode', inputs: { text: compiled.negativePrompt || DEFAULT_WAI_NEGATIVE_PROMPT, clip: clipOut } };
    graph['5'] = { class_type: 'EmptyLatentImage', inputs: { width: compiled.width, height: compiled.height, batch_size: 1 } };

    const regionalPrompts = Array.isArray(compiled.regionalCharacterPrompts)
      ? compiled.regionalCharacterPrompts.filter((r) => r && r.prompt)
      : [];

    const slotRoster: Array<{ name: string; spatialSlot: string; assignedCol?: number }> = [];
    const seenRosterNames = new Set<string>();
    for (const r of regionalPrompts) {
      const key = String(r.name || '').trim() || `slot_${slotRoster.length}`;
      if (!seenRosterNames.has(key)) {
        seenRosterNames.add(key);
        slotRoster.push({ name: key, spatialSlot: r.spatialSlot || '' });
      }
    }
    for (const ref of refsSlice) {
      const key = String(ref.name || '').trim() || `slot_${slotRoster.length}`;
      if (!seenRosterNames.has(key)) {
        seenRosterNames.add(key);
        slotRoster.push({ name: key, spatialSlot: ref.spatialSlot || '' });
      } else if (ref.spatialSlot) {
        const existing = slotRoster.find((s) => s.name === key);
        if (existing && !existing.spatialSlot) existing.spatialSlot = ref.spatialSlot;
      }
    }

    const totalSpatialSlots = slotRoster.length;
    if (totalSpatialSlots >= 2) {
      const rankOf = (slot: string) => (slot === 'left' ? 0 : slot === 'right' ? 2 : 1);
      const order = slotRoster
        .map((s, idx) => ({ s, idx, rank: rankOf(String(s.spatialSlot || '').toLowerCase()) }))
        .sort((a, b) => (a.rank !== b.rank ? a.rank - b.rank : a.idx - b.idx));
      order.forEach((item, colIdx) => {
        item.s.assignedCol = colIdx;
      });
    }

    const spatialMaskSockets: Array<[string, number]> = [];
    const maskByCharName = new Map<string, [string, number]>();
    let nextMaskId = 300;
    const isContact = compiled.interactionMode === 'unified_contact';

    if (totalSpatialSlots >= 2) {
      const builtMasks: Array<{ name: string; box: { x: number; y: number; w: number; h: number }; baseSock: [string, number] }> = [];
      for (let idx = 0; idx < totalSpatialSlots; idx++) {
        const slotEntry = slotRoster[idx] || { name: `slot_${idx}`, spatialSlot: idx === 0 ? 'left' : 'right', assignedCol: idx };
        const safeTotal = totalSpatialSlots;
        const slotHint = String(slotEntry.spatialSlot || '').toLowerCase();
        let boxX = 0;
        let boxY = 0;
        let boxW = compiled.width;
        let boxH = compiled.height;

        if (safeTotal === 2 && isContact && (slotHint === 'top' || slotHint === 'bottom')) {
          const overlapY = Math.round(compiled.height * 0.12);
          if (slotHint === 'top') {
            boxH = Math.min(compiled.height, Math.round(compiled.height * 0.54) + overlapY);
          } else {
            boxY = Math.max(0, Math.round(compiled.height * 0.46) - overlapY);
            boxH = compiled.height - boxY;
          }
        } else {
          const col = typeof slotEntry.assignedCol === 'number' ? slotEntry.assignedCol : idx;
          const sliceW = Math.floor(compiled.width / safeTotal);
          const padX = Math.round(sliceW * (isContact ? 0.16 : 0.08));
          boxX = Math.max(0, col * sliceW - padX);
          const x1 = col === safeTotal - 1 ? compiled.width : Math.min(compiled.width, (col + 1) * sliceW + padX);
          boxW = Math.max(64, x1 - boxX);
        }

        const bgId = String(nextMaskId++);
        const regId = String(nextMaskId++);
        const fthId = String(nextMaskId++);
        const compId = String(nextMaskId++);
        const horizFeather = isContact ? 36 : 28;
        const maxHorizFeather = Math.max(0, Math.floor(boxW / 5));
        const maxVertFeather = Math.max(0, Math.floor(boxH / 6));
        graph[bgId] = { class_type: 'SolidMask', inputs: { value: 0.0, width: compiled.width, height: compiled.height } };
        graph[regId] = { class_type: 'SolidMask', inputs: { value: 1.0, width: boxW, height: boxH } };
        graph[fthId] = {
          class_type: 'FeatherMask',
          inputs: {
            mask: [regId, 0],
            left: boxX > 0 ? Math.min(horizFeather, maxHorizFeather) : 0,
            top: boxY > 0 ? Math.min(24, maxVertFeather) : 0,
            right: boxX + boxW < compiled.width ? Math.min(horizFeather, maxHorizFeather) : 0,
            bottom: boxY + boxH < compiled.height ? Math.min(24, maxVertFeather) : 0,
          },
        };
        graph[compId] = { class_type: 'MaskComposite', inputs: { destination: [bgId, 0], source: [fthId, 0], x: boxX, y: boxY, operation: 'add' } };
        builtMasks.push({ name: slotEntry.name, box: { x: boxX, y: boxY, w: boxW, h: boxH }, baseSock: [compId, 0] });
      }
      builtMasks.forEach((me, i) => {
        let curSock: [string, number] = me.baseSock;
        if (isContact) {
          const meArea = me.box.w * me.box.h;
          for (let j = 0; j < builtMasks.length; j++) {
            if (i === j) continue;
            const fg = builtMasks[j];
            if (fg.box.w * fg.box.h >= meArea * 0.9) continue;
            const subId = String(nextMaskId++);
            graph[subId] = {
              class_type: 'MaskComposite',
              inputs: { destination: curSock, source: fg.baseSock, x: 0, y: 0, operation: 'subtract' },
            };
            curSock = [subId, 0];
          }
        }
        spatialMaskSockets.push(curSock);
        maskByCharName.set(me.name, curSock);
      });
    }

    if (regionalPrompts.length >= 2) {
      let nextRegionalId = 200;
      regionalPrompts.forEach((regChar, idx) => {
        const regEncId = String(nextRegionalId++);
        graph[regEncId] = {
          class_type: 'CLIPTextEncode',
          inputs: { text: regChar.prompt, clip: clipOut },
        };
        let regCondOut: [string, number] = [regEncId, 0];
        const maskSock = maskByCharName.get(String(regChar.name || '').trim()) || spatialMaskSockets[idx];
        if (maskSock) {
          const maskCondId = String(nextRegionalId++);
          graph[maskCondId] = {
            class_type: 'ConditioningSetMask',
            inputs: {
              conditioning: regCondOut,
              mask: maskSock,
              strength: 1.0,
              set_cond_area: 'default',
            },
          };
          regCondOut = [maskCondId, 0];
        }
        const combId = String(nextRegionalId++);
        graph[combId] = {
          class_type: 'ConditioningCombine',
          inputs: {
            conditioning_1: positiveOut,
            conditioning_2: regCondOut,
          },
        };
        positiveOut = [combId, 0];
      });
    }

    if (cfg.useIpAdapter !== false && refsSlice.length > 0) {
      graph['13'] = { class_type: 'IPAdapterModelLoader', inputs: { ipadapter_file: cfg.ipAdapterName || 'ip-adapter-plus_sdxl_vit-h.safetensors' } };
      graph['14'] = { class_type: 'CLIPVisionLoader', inputs: { clip_name: cfg.clipVisionName || 'CLIP-ViT-H-14-laion2B-s32B-b79K.safetensors' } };
      const isCardGen = Boolean(compiled.isBodySheet || compiled.isOutfitTryOn);
      const weightType = cfg.ipAdapterWeightType || 'weak input';
      const defaultEndAt = Math.max(0.50, Math.min(0.95, Number(cfg.ipAdapterEndAt ?? 0.86) || 0.86));
      const baseSoloWeight = Math.max(0.35, Math.min(0.95, Number(compiled.ipAdapterWeight ?? cfg.ipAdapterWeight ?? 0.78) || 0.78));
      const baseSceneWeight = Math.max(0.30, Math.min(0.85, Number(compiled.ipAdapterWeight ?? cfg.ipAdapterWeightScene ?? 0.56) || 0.56));
      const sceneWeightByCount =
        refsSlice.length === 1
          ? Math.min(baseSceneWeight, 0.56)
          : refsSlice.length === 2
            ? Math.min(baseSceneWeight, 0.48)
            : refsSlice.length === 3
              ? Math.min(baseSceneWeight, 0.42)
              : Math.min(baseSceneWeight, 0.38);
      const sceneEndAtByCount =
        refsSlice.length === 1
          ? Math.min(defaultEndAt, 0.76)
          : refsSlice.length === 2
            ? Math.min(defaultEndAt, 0.70)
            : refsSlice.length === 3
              ? Math.min(defaultEndAt, 0.66)
              : Math.min(defaultEndAt, 0.62);
      let nextIpId = 400;

      refsSlice.forEach((entry, idx) => {
        const loadId = String(nextIpId++);
        graph[loadId] = { class_type: 'LoadImage', inputs: { image: entry.bodyRef } };
        const isTryOnFromBody = Boolean(compiled.isOutfitTryOn && entry.sourceType === 'body_ref');

        const buildUpperIdentityCrop512 = (cropW = 304, cropH = 304, cropX = 104): [string, number] => {
          const scalePortraitId = String(nextIpId++);
          const cropHeadId = String(nextIpId++);
          const scaleHeadSqId = String(nextIpId++);
          graph[scalePortraitId] = {
            class_type: 'ImageScale',
            inputs: { image: [loadId, 0], upscale_method: 'lanczos', width: 512, height: 768, crop: 'center' },
          };
          graph[cropHeadId] = {
            class_type: 'ImageCrop',
            inputs: { image: [scalePortraitId, 0], width: cropW, height: cropH, x: cropX, y: 0 },
          };
          graph[scaleHeadSqId] = {
            class_type: 'ImageScale',
            inputs: { image: [cropHeadId, 0], upscale_method: 'lanczos', width: 512, height: 512, crop: 'disabled' },
          };
          return [scaleHeadSqId, 0];
        };

        const imageSocket: [string, number] = isTryOnFromBody
          ? buildUpperIdentityCrop512(352, 420, 80)
          : buildUpperIdentityCrop512(352, 384, 80);

        const ipaId = String(nextIpId++);
        const attnMaskSocket = totalSpatialSlots >= 2
          ? (maskByCharName.get(String(entry.name || '').trim()) || spatialMaskSockets[idx] || null)
          : null;
        const ipaInputs: Record<string, unknown> = {
          model: modelOut,
          ipadapter: ['13', 0],
          clip_vision: ['14', 0],
          image: imageSocket,
          weight: isTryOnFromBody
            ? Math.max(0.76, baseSoloWeight)
            : isCardGen
              ? baseSoloWeight
              : sceneWeightByCount,
          weight_type: isTryOnFromBody ? 'weak input' : weightType,
          combine_embeds: 'concat',
          start_at: 0.0,
          end_at: isTryOnFromBody ? Math.max(defaultEndAt, 0.88) : isCardGen ? defaultEndAt : sceneEndAtByCount,
          embeds_scaling: 'K+V w/ C penalty',
        };
        if (attnMaskSocket) {
          ipaInputs.attn_mask = attnMaskSocket;
        }
        graph[ipaId] = { class_type: 'IPAdapterAdvanced', inputs: ipaInputs };
        modelOut = [ipaId, 0];
      });
    }

    graph['6'] = {
      class_type: 'KSampler',
      inputs: {
        seed,
        steps: stepsOverride || compiled.steps || cfg.steps || 28,
        cfg: waiCfg,
        sampler_name: cfg.samplerName && cfg.samplerName !== 'euler' ? cfg.samplerName : 'euler_ancestral',
        scheduler: cfg.scheduler && cfg.scheduler !== 'simple' ? cfg.scheduler : 'normal',
        denoise: compiled.denoise ?? 1,
        model: modelOut,
        positive: positiveOut,
        negative: ['9', 0],
        latent_image: ['5', 0],
      },
    };
    graph['7'] = { class_type: 'VAEDecode', inputs: { samples: ['6', 0], vae: vaeOut } };
    graph['8'] = { class_type: 'SaveImage', inputs: { filename_prefix: 'WebtoonRP', images: ['7', 0] } };
    return graph;
  }

  if (isQwenOmni) {
    const isGguf = /\.gguf$/i.test(cfg.unetName || '');
    const useTurbo = Boolean(cfg.useTurboLora && cfg.turboLoraName);
    const refsSlice = entries.slice(0, 4);
    const refCount = refsSlice.length;
    const baseSteps = stepsOverride || compiled.steps || cfg.steps || (useTurbo ? 8 : 30);
    const multiRefStepCap = refCount >= 3 ? Math.max(baseSteps, 30) : refCount === 2 ? Math.max(baseSteps, 28) : baseSteps;
    const effectiveSteps = useTurbo
      ? Math.max(4, Math.min(baseSteps, 12))
      : Math.max(20, Math.min(36, multiRefStepCap < 18 ? 28 : multiRefStepCap));
    const userCfg = Number.isFinite(Number(compiled.cfg)) ? Number(compiled.cfg) : (cfg.cfg > 1.5 ? cfg.cfg : 3.6);
    const effectiveCfg = useTurbo
      ? 1.0
      : refCount >= 3
        ? Math.min(userCfg, 3.2)
        : refCount === 2
          ? Math.min(userCfg, 3.5)
          : Math.min(userCfg, 4.0);

    const graph: Record<string, unknown> = {
      '1': isGguf
        ? { class_type: 'UnetLoaderGGUF', inputs: { unet_name: cfg.unetName } }
        : { class_type: 'UNETLoader', inputs: { unet_name: cfg.unetName, weight_dtype: 'default' } },
      '2': {
        class_type: 'CLIPLoader',
        inputs: {
          clip_name: cfg.clipName,
          type: 'qwen_image',
          device: 'default',
        },
      },
      '3': {
        class_type: 'VAELoader',
        inputs: {
          vae_name: cfg.vaeName,
        },
      },
    };

    let modelOut: [string, number] = ['1', 0];
    let clipOut: [string, number] = ['2', 0];
    if (useTurbo) {
      graph['10'] = {
        class_type: 'LoraLoaderModelOnly',
        inputs: {
          model: modelOut,
          lora_name: cfg.turboLoraName,
          strength_model: 1.0,
        },
      };
      modelOut = ['10', 0];
    }

    let nextLoraId = 100;
    for (const lora of activeCustomLoras) {
      const loraNodeId = String(nextLoraId++);
      if (lora.strengthClip !== 0) {
        graph[loraNodeId] = {
          class_type: 'LoraLoader',
          inputs: {
            model: modelOut,
            clip: clipOut,
            lora_name: lora.name,
            strength_model: lora.strengthModel,
            strength_clip: lora.strengthClip,
          },
        };
        modelOut = [loraNodeId, 0];
        clipOut = [loraNodeId, 1];
      } else {
        graph[loraNodeId] = {
          class_type: 'LoraLoaderModelOnly',
          inputs: {
            model: modelOut,
            lora_name: lora.name,
            strength_model: lora.strengthModel,
          },
        };
        modelOut = [loraNodeId, 0];
      }
    }

    const baseAuraShift = Number.isFinite(compiled.auraFlowShift)
      ? Number(compiled.auraFlowShift)
      : Number.isFinite(cfg.auraFlowShift)
        ? cfg.auraFlowShift
        : 3.0;
    const effectiveAuraShift = compiled.isQcDirectEdit
      ? 3.0
      : !useTurbo && refCount >= 3
        ? Math.max(baseAuraShift, 3.4)
        : !useTurbo && refCount === 2
          ? Math.max(baseAuraShift, 3.2)
          : baseAuraShift;

    graph['11'] = {
      class_type: 'ModelSamplingAuraFlow',
      inputs: {
        model: modelOut,
        shift: effectiveAuraShift,
      },
    };

    const qwenEncInputs: Record<string, unknown> = {
      clip: clipOut,
      prompt: compiled.prompt,
      negative_prompt: useTurbo ? ' ' : (compiled.negativePrompt || ' '),
      vae: ['3', 0],
      resolution: (compiled.isDirectEdit || compiled.isQcDirectEdit) ? 768 : refCount <= 2 ? 640 : 576,
    };

    let nextId = 20;
    refsSlice.forEach((entry, idx) => {
      const loadId = String(nextId++);
      graph[loadId] = {
        class_type: 'LoadImage',
        inputs: { image: entry.bodyRef },
      };
      qwenEncInputs[`images.image_${idx + 1}`] = [loadId, 0];
    });

    graph['4'] = {
      class_type: 'TextEncodeQwenImage21',
      inputs: qwenEncInputs,
    };

    const useEncoderLatent = Boolean(compiled.isDirectEdit && !compiled.isQcDirectEdit && refsSlice.length > 0);
    if (!useEncoderLatent) {
      graph['5'] = {
        class_type: 'EmptyLatentImage',
        inputs: {
          width: compiled.width,
          height: compiled.height,
          batch_size: 1,
        },
      };
    }

    graph['6'] = {
      class_type: 'KSampler',
      inputs: {
        seed,
        steps: effectiveSteps,
        cfg: effectiveCfg,
        sampler_name: cfg.samplerName || 'euler',
        scheduler: cfg.scheduler || 'simple',
        denoise: 1,
        model: ['11', 0],
        positive: ['4', 0],
        negative: ['4', 1],
        latent_image: useEncoderLatent ? ['4', 2] : ['5', 0],
      },
    };
    graph['7'] = {
      class_type: 'VAEDecode',
      inputs: {
        samples: ['6', 0],
        vae: ['3', 0],
      },
    };
    graph['8'] = {
      class_type: 'SaveImage',
      inputs: {
        filename_prefix: 'WebtoonRP',
        images: ['7', 0],
      },
    };

    return graph;
  }

  // Legacy Anima v1.1 + AnimaRefAdapter workflow (supports up to 4 characters via chained ImageStitch)
  const hasRefs = entries.length > 0;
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
  };

  let animaModelOut: [string, number] = ['1', 0];
  let animaClipOut: [string, number] = ['2', 0];
  let nextAnimaLoraId = 100;
  for (const lora of activeCustomLoras) {
    const loraNodeId = String(nextAnimaLoraId++);
    if (lora.strengthClip !== 0) {
      graph[loraNodeId] = {
        class_type: 'LoraLoader',
        inputs: {
          model: animaModelOut,
          clip: animaClipOut,
          lora_name: lora.name,
          strength_model: lora.strengthModel,
          strength_clip: lora.strengthClip,
        },
      };
      animaModelOut = [loraNodeId, 0];
      animaClipOut = [loraNodeId, 1];
    } else {
      graph[loraNodeId] = {
        class_type: 'LoraLoaderModelOnly',
        inputs: {
          model: animaModelOut,
          lora_name: lora.name,
          strength_model: lora.strengthModel,
        },
      };
      animaModelOut = [loraNodeId, 0];
    }
  }

  graph['4'] = {
    class_type: 'CLIPTextEncode',
    inputs: {
      text: compiled.prompt,
      clip: animaClipOut,
    },
  };
  graph['5'] = {
    class_type: 'EmptySD3LatentImage',
    inputs: {
      width: compiled.width,
      height: compiled.height,
      batch_size: 1,
    },
  };
  graph['6'] = {
    class_type: 'KSampler',
    inputs: {
      seed,
      steps: stepsOverride || compiled.steps || cfg.steps || 28,
      cfg: Number.isFinite(Number(compiled.cfg)) ? Number(compiled.cfg) : (cfg.cfg || 4.0),
      sampler_name: cfg.samplerName,
      scheduler: cfg.scheduler,
      denoise: 1,
      model: hasRefs ? ['12', 0] : animaModelOut,
      positive: ['4', 0],
      negative: ['9', 0],
      latent_image: ['5', 0],
    },
  };
  graph['7'] = {
    class_type: 'VAEDecode',
    inputs: {
      samples: ['6', 0],
      vae: ['3', 0],
    },
  };
  graph['8'] = {
    class_type: 'SaveImage',
    inputs: {
      filename_prefix: 'WebtoonRP',
      images: ['7', 0],
    },
  };
  graph['9'] = {
    class_type: 'CLIPTextEncode',
    inputs: {
      text: compiled.negativePrompt,
      clip: animaClipOut,
    },
  };

  if (!hasRefs) return graph;

  let nextId = 20;
  const perCharOutputs: [string, number][] = [];

  for (const entry of entries.slice(0, 4)) {
    const refNodeId = String(nextId++);
    graph[refNodeId] = {
      class_type: 'LoadImage',
      inputs: { image: entry.bodyRef },
    };
    perCharOutputs.push([refNodeId, 0]);
  }

  let finalImageRef: [string, number] = perCharOutputs[0];
  for (let i = 1; i < perCharOutputs.length; i++) {
    const stitchId = String(nextId++);
    graph[stitchId] = {
      class_type: 'ImageStitch',
      inputs: {
        image1: finalImageRef,
        image2: perCharOutputs[i],
        direction: 'right',
        match_image_size: true,
        spacing_width: 24,
        spacing_color: 'white',
      },
    };
    finalImageRef = [stitchId, 0];
  }

  const effectiveAnimaGuidance = perCharOutputs.length >= 2
    ? Math.max(compiled.refGuidance || 3.5, 3.5)
    : (compiled.refGuidance || 3.2);
  const effectiveAnimaStrength = perCharOutputs.length >= 2
    ? Math.max(compiled.refStrength || 0.72, 0.72)
    : (compiled.refStrength || 0.70);
  const effectiveAnimaRefEnd = perCharOutputs.length >= 2
    ? Math.max(cfg.refEnd || 0.60, 0.60)
    : (cfg.refEnd || 0.55);

  graph['12'] = {
    class_type: 'AnimaRefAdapter',
    inputs: {
      model: animaModelOut,
      vae: ['3', 0],
      image: finalImageRef,
      lora_name: cfg.refAdapterLora,
      ref_guidance: effectiveAnimaGuidance,
      correction: 'apg',
      strength: effectiveAnimaStrength,
      ref_end: effectiveAnimaRefEnd,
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
        required: ['shot_type', 'safety', 'characters', 'character_placements', 'spatial_layout', 'action_expression', 'background_details', 'lighting_env'],
        properties: {
          shot_type: { type: 'string', enum: ['wide', 'medium', 'close-up'] },
          safety: { type: 'string', enum: ['safe', 'sensitive', 'nsfw', 'explicit'] },
          characters: { type: 'array', items: { type: 'string' }, minItems: 1, maxItems: 4 },
          character_placements: {
            type: 'array',
            minItems: 1,
            maxItems: 4,
            items: {
              type: 'object',
              additionalProperties: false,
              required: ['name', 'position_and_posture', 'expression_and_gaze'],
              properties: {
                name: { type: 'string' },
                position_and_posture: { type: 'string' },
                expression_and_gaze: { type: 'string' },
              },
            },
          },
          spatial_layout: { type: 'string' },
          action_expression: { type: 'string' },
          background_details: { type: 'string' },
          lighting_env: { type: 'string' },
        },
      },
    },
  },
};

export function getQcThresholdForStrictness(strictness: QcStrictness = 'medium'): number {
  if (strictness === 'low') return 60;
  if (strictness === 'high') return 88;
  return 75;
}

export function evaluateQcPass(
  rawResult: {
    score?: number;
    person_count_detected?: number;
    has_wrong_character_count?: boolean;
    has_cloned_character?: boolean;
    has_fused_or_double_torso?: boolean;
    has_extra_or_missing_limbs?: boolean;
    has_twisted_anatomy?: boolean;
    has_wrong_hair_color?: boolean;
    has_hand_or_finger_flaw?: boolean;
    defects?: QcDefectType[];
    summary_tr?: string;
    prompt_issue_en?: string;
    edit_instruction_en?: string;
    corrected_scene_layout_en?: string;
  },
  expectedPersonCount: number,
  strictness: QcStrictness = 'medium'
): QcEvaluationResult {
  const rawScore = Math.max(0, Math.min(100, Number(rawResult?.score ?? 82)));
  const personCountDetected = Number.isFinite(Number(rawResult?.person_count_detected))
    ? Number(rawResult.person_count_detected)
    : expectedPersonCount;
  const rawDefects = Array.isArray(rawResult?.defects) ? rawResult.defects : [];
  const defectsSet = new Set<QcDefectType>(rawDefects);

  if (rawResult?.has_wrong_character_count === true || (expectedPersonCount > 0 && personCountDetected !== expectedPersonCount)) {
    defectsSet.add('wrong_character_count');
  }
  if (rawResult?.has_cloned_character === true) {
    defectsSet.add('cloned_character');
  }
  if (rawResult?.has_fused_or_double_torso === true) {
    defectsSet.add('fused_or_double_torso');
  }
  if (rawResult?.has_extra_or_missing_limbs === true) {
    defectsSet.add('extra_limbs');
  }
  if (rawResult?.has_twisted_anatomy === true) {
    defectsSet.add('twisted_anatomy');
  }
  if (rawResult?.has_wrong_hair_color === true) {
    defectsSet.add('wrong_hair_color');
  }
  if (rawResult?.has_hand_or_finger_flaw === true) {
    defectsSet.add('minor_hand_flaw');
  }

  let rubricCap = 100;
  let penaltySum = 0;
  if (defectsSet.has('fused_or_double_torso')) {
    penaltySum += 50;
    rubricCap = Math.min(rubricCap, 45);
  }
  if (defectsSet.has('cloned_character')) {
    penaltySum += 50;
    rubricCap = Math.min(rubricCap, 45);
  }
  if (defectsSet.has('wrong_character_count')) {
    penaltySum += 45;
    rubricCap = Math.min(rubricCap, 50);
  }
  if (defectsSet.has('twisted_anatomy')) {
    penaltySum += 45;
    rubricCap = Math.min(rubricCap, 50);
  }
  if (defectsSet.has('extra_limbs')) {
    penaltySum += 35;
    rubricCap = Math.min(rubricCap, 62);
  }
  if (defectsSet.has('wrong_hair_color')) {
    penaltySum += 28;
    rubricCap = Math.min(rubricCap, 68);
  }
  if (defectsSet.has('minor_hand_flaw')) {
    penaltySum += 20;
    rubricCap = Math.min(rubricCap, 78);
  }

  const score = Math.max(0, Math.min(rawScore, rubricCap, 100 - penaltySum));

  const blockingDefects: QcDefectType[] = [];
  for (const d of defectsSet) {
    if (d === 'fused_or_double_torso' || d === 'cloned_character' || d === 'wrong_character_count' || d === 'twisted_anatomy') {
      blockingDefects.push(d);
    } else if (d === 'extra_limbs') {
      if (strictness !== 'low' || score < 72) {
        blockingDefects.push(d);
      }
    } else if (d === 'wrong_hair_color') {
      if (strictness !== 'low') {
        blockingDefects.push(d);
      }
    } else if (d === 'minor_hand_flaw') {
      if (strictness === 'high') {
        blockingDefects.push(d);
      }
    }
  }

  const threshold = getQcThresholdForStrictness(strictness);
  const passed = score >= threshold && blockingDefects.length === 0;
  return {
    passed,
    score,
    threshold,
    personCountDetected,
    expectedPersonCount,
    defects: [...defectsSet],
    blockingDefects,
    summaryTr: String(rawResult?.summary_tr || (passed ? 'Anatomi ve karakterler uygun' : `Kusur tespit edildi: ${[...defectsSet].join(', ')}`)).trim(),
    promptIssueEn: String(rawResult?.prompt_issue_en || '').trim(),
    editInstructionEn: String(rawResult?.edit_instruction_en || '').trim(),
    correctedSceneLayoutEn: String(rawResult?.corrected_scene_layout_en || '').trim(),
  };
}

export function buildQcDirectEditCompiledScene(
  baseCompiled: CompiledScenePrompt,
  sourceComfyImageName: string,
  qcEval: QcEvaluationResult,
  cfg: EngineConfig = DEFAULT_ENGINE_CONFIG
): CompiledScenePrompt {
  const rawEdit = String(qcEval?.editInstructionEn || '')
    .replace(/<image\d+>/gi, '<image1>')
    .replace(/\s+/g, ' ')
    .trim();
  const editBody = rawEdit.length >= 16
    ? rawEdit
    : 'Fix the detected anatomical and visual flaw cleanly in place while keeping every other part of the image identical.';
  const cleanEditSentence = /[.!?]$/.test(editBody) ? editBody : `${editBody}.`;
  const directEditPrompt = `Edit <image1> by applying ONLY these exact visual fixes: ${cleanEditSentence} Keep everything else in <image1> strictly identical — preserve the exact anime/webtoon art style, composition, camera angle, lighting, background, and all already-correct character faces, hair colors, outfits, and poses.`;

  const canUseTurbo = Boolean(cfg?.useTurboLora);
  const baseSteps = Number(cfg?.steps) || (canUseTurbo ? 8 : 28);
  const trimmed = trimPromptCleanly(directEditPrompt, 4000);

  return {
    ...baseCompiled,
    prompt: trimmed,
    negativePrompt: 'deformed anatomy, extra arms, extra legs, extra limbs, extra fingers, missing fingers, fused fingers, mutated hands, double torso, duplicate person, cloned character, blurry, low quality, changed background, changed art style',
    characterRefs: [sourceComfyImageName],
    characterRefEntries: [{ name: '__qc_edit_source__', bodyRef: sourceComfyImageName, outfitRef: null }],
    isDirectEdit: true,
    isQcDirectEdit: true,
    cfg: canUseTurbo ? 1.0 : 3.5,
    auraFlowShift: 3.0,
    steps: canUseTurbo ? Math.max(4, Math.min(baseSteps, 12)) : Math.max(24, Math.min(baseSteps, 30)),
    approxTokens: Math.ceil(trimmed.length / 4),
  };
}

export function applyQcRemediationToCompiledScene(
  compiled: CompiledScenePrompt,
  qcEval: QcEvaluationResult,
  reg: RpRegistry,
  activeNames: string[] = [],
  attemptIndex = 1,
  workingScene?: SceneBeat,
  cfg: EngineConfig = DEFAULT_ENGINE_CONFIG
): CompiledScenePrompt {
  const defects = new Set<QcDefectType>(qcEval?.defects || []);
  const negativeFixes: string[] = [];

  if (workingScene) {
    const vlmRewrite = normalizeAnimaFragment(qcEval?.correctedSceneLayoutEn || '');
    if (vlmRewrite.length >= 24) {
      workingScene.spatial_layout = vlmRewrite;
      workingScene.character_placements = [];
      workingScene.action_expression = '';
      workingScene.gaze_direction = '';
    }
    if (
      (defects.has('extra_limbs') || defects.has('fused_or_double_torso') || defects.has('twisted_anatomy')) &&
      (workingScene.camera_angle === 'eye-level-profile' ||
        workingScene.camera_angle === 'low-angle' ||
        workingScene.camera_angle === 'dutch-tilt' ||
        workingScene.camera_angle === 'from-behind' ||
        workingScene.camera_angle === 'top-down')
    ) {
      workingScene.camera_angle = 'three-quarter-side';
    }
    const recompiled = compileAnimaScenePrompt(workingScene, reg, cfg, compiled.characterRefEntries.length > 0);
    const next: CompiledScenePrompt = { ...recompiled };
    if (defects.has('cloned_character') || defects.has('wrong_character_count')) {
      const count = activeNames.length || 1;
      negativeFixes.push('(cloned character:1.45)', '(duplicate person:1.45)', count === 1 ? '(2people:1.45)' : `(${count + 1}people:1.45)`);
      next.refGuidance = Math.min(4.2, Number((compiled.refGuidance + 0.4).toFixed(2)));
    }
    if (defects.has('extra_limbs') || defects.has('fused_or_double_torso') || defects.has('twisted_anatomy')) {
      negativeFixes.push('(extra arms:1.4)', '(extra legs:1.4)', '(double torso:1.5)', '(fused limbs:1.4)');
    }
    if (defects.has('minor_hand_flaw')) {
      negativeFixes.push('(bad hands:1.35)', '(extra fingers:1.35)', '(fused fingers:1.35)');
    }
    if (negativeFixes.length > 0) {
      next.negativePrompt = `${negativeFixes.join(', ')}, ${next.negativePrompt}`;
    }
    void attemptIndex;
    return next;
  }

  const next: CompiledScenePrompt = { ...compiled };
  if (defects.has('extra_limbs') || defects.has('fused_or_double_torso') || defects.has('twisted_anatomy')) {
    negativeFixes.push('(extra arms:1.4)', '(extra legs:1.4)', '(double torso:1.5)', '(fused limbs:1.4)');
  }
  if (defects.has('cloned_character') || defects.has('wrong_character_count')) {
    const count = activeNames.length || 1;
    negativeFixes.push('(cloned character:1.45)', '(duplicate person:1.45)', count === 1 ? '(2people:1.45)' : `(${count + 1}people:1.45)`);
    next.refGuidance = Math.min(4.2, Number((next.refGuidance + 0.4).toFixed(2)));
  }
  if (defects.has('minor_hand_flaw')) {
    negativeFixes.push('(bad hands:1.35)', '(extra fingers:1.35)', '(fused fingers:1.35)');
  }
  if (negativeFixes.length > 0) {
    next.negativePrompt = `${negativeFixes.join(', ')}, ${next.negativePrompt}`;
  }
  void attemptIndex;
  return next;
}

