import {
  eventSource,
  event_types,
  saveSettingsDebounced,
  setExtensionPrompt,
  extension_prompt_types,
  extension_prompt_roles
} from '../../../../script.js';

const EXT_ID = 'rp_state_injector';
const SNAP_KEY = 'rp_state';
const PROMPT_TAG = 'RP_CURRENT_STATE_INJECT';
const DEFAULT_STYLE_PREFIX = 'masterpiece, best quality, newest, safe';
const DEFAULT_SAFETY_TAG = 'safe';
const DEFAULT_NEGATIVE_PROMPT = '3d, cgi, realistic, photorealistic, oil painting, watercolor, rough sketch, lowres, bad anatomy, extra fingers, worst quality, low quality, text, watermark, signature, blurry';
const COMFY_BASE_URL = 'http://127.0.0.1:8188';
const LM_CHAT_URL = 'http://127.0.0.1:1234/v1/chat/completions';
const VALID_SHOTS = new Set(['wide', 'medium', 'close-up']);
const MAX_AUTO_REGEN = 2;

let autoRegenCount = 0;

function createEmptyRegistry() {
  return {
    world: {
      genre: '',
      tone: '',
      lore: '',
      locations: [],
      mystery: ''
    },
    style_prefix: DEFAULT_STYLE_PREFIX,
    safety_tag: DEFAULT_SAFETY_TAG,
    negative_prompt: DEFAULT_NEGATIVE_PROMPT,
    loc: '',
    pose: '',
    beats: [],
    images: [],
    characters: {}
  };
}

function createEmptyCharacter(name, partial = {}) {
  const isOther = partial.species === 'other';
  return {
    name,
    species: isOther ? 'other' : 'human',
    gender_tag: partial.gender_tag || '',
    personality: String(partial.personality || '').trim(),
    secret: String(partial.secret || '').trim(),
    base_tags: String(partial.base_tags || '').trim(),
    wear: Array.isArray(partial.wear) ? [...partial.wear] : [],
    marks: Array.isArray(partial.marks) ? [...partial.marks] : [],
    props: Array.isArray(partial.props) ? [...partial.props] : [],
    visible_parts: Array.isArray(partial.visible_parts) && partial.visible_parts.length
      ? [...partial.visible_parts]
      : ['face', 'hair', 'eyes'],
    form: {
      appearing: String(partial.form?.appearing || '').trim(),
      true: String(partial.form?.true || '').trim(),
      revealed: Boolean(partial.form?.revealed)
    },
    ref_image: partial.ref_image || null,
    status: partial.status === 'offscreen' ? 'offscreen' : 'present'
  };
}

function cloneRegistry(src) {
  const base = createEmptyRegistry();
  if (!src || typeof src !== 'object') return base;
  const copy = JSON.parse(JSON.stringify(src));
  copy.world = copy.world && typeof copy.world === 'object' ? copy.world : base.world;
  copy.style_prefix = copy.style_prefix || DEFAULT_STYLE_PREFIX;
  copy.safety_tag = copy.safety_tag || DEFAULT_SAFETY_TAG;
  copy.negative_prompt = copy.negative_prompt || DEFAULT_NEGATIVE_PROMPT;
  copy.loc = copy.loc || '';
  copy.pose = copy.pose || '';
  copy.beats = Array.isArray(copy.beats) ? copy.beats : [];
  copy.images = Array.isArray(copy.images) ? copy.images : [];
  copy.characters = copy.characters && typeof copy.characters === 'object' ? copy.characters : {};
  return copy;
}

export function normalizeAnimaTag(raw) {
  return String(raw || '')
    .toLowerCase()
    .replace(/_/g, ' ')
    .replace(/[^\p{L}\p{N}\s,.-]/gu, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function splitList(val) {
  return String(val || '')
    .split(',')
    .map(s => normalizeAnimaTag(s))
    .filter(Boolean);
}

function mergeAddList(target, items) {
  const next = [...target];
  for (const raw of items) {
    const item = normalizeAnimaTag(raw);
    if (!item) continue;
    if (!next.some(x => x.toLowerCase() === item.toLowerCase())) {
      next.push(item);
    }
  }
  return next;
}

function mergeRemoveList(target, items) {
  const lowerRems = items.map(s => normalizeAnimaTag(s)).filter(Boolean);
  if (!lowerRems.length) return [...target];
  return target.filter(
    item => !lowerRems.some(r => item.toLowerCase().includes(r) || r.includes(item.toLowerCase()))
  );
}

export function normalizeStateOutput(raw) {
  let text = String(raw || '').replace(/\r\n/g, '\n');

  text = text.replace(/^\s*[-*•]\s*$/gm, '');
  text = text.replace(/^\s*[*•]\s*(?=\S)/gm, '');
  text = text.replace(/^\s*-\s*(?=(?:<\/?state>|LOC:|POSE:|BEATS:))/gim, '');

  const openMatch = text.match(/<state>/i);
  const closeMatch = text.match(/<\/state>/i);

  if (openMatch && !closeMatch) {
    const beatsMatch = text.match(/^(BEATS:.*)$/m);
    if (beatsMatch) {
      text = text.replace(beatsMatch[0], `${beatsMatch[0]}\n</state>`);
    } else {
      text = `${text.trim()}\n</state>`;
    }
  }

  return text;
}

export function parseBeatsLine(beatsRaw) {
  const cleaned = String(beatsRaw || '').replace(/^BEATS:\s*/i, '').trim();
  if (!cleaned) return [];

  const rawSteps = cleaned.split(/\s*->\s*/).map(s => s.trim()).filter(Boolean);
  return rawSteps.map((step, idx) => {
    const bracketMatch = step.match(/^\[([^\]]+)\]\s*(.*)$/);
    if (!bracketMatch) {
      return {
        index: idx + 1,
        shot: '',
        names: [],
        action: step,
        raw: step
      };
    }

    const metaParts = bracketMatch[1].split('|').map(p => p.trim()).filter(Boolean);
    const shot = (metaParts[0] || '').toLowerCase();
    const names = metaParts[1]
      ? metaParts[1].split(',').map(n => n.trim().replace(/^@+/, '')).filter(Boolean)
      : [];
    const action = (bracketMatch[2] || '').trim();

    return {
      index: idx + 1,
      shot,
      names,
      action,
      raw: step
    };
  });
}

export function parseStateBlock(text) {
  const result = {
    hasOpen: /<state>/i.test(text),
    hasClose: /<\/state>/i.test(text),
    hasBlock: false,
    loc: '',
    pose: '',
    beatsRaw: '',
    beats: [],
    cast: []
  };

  const match = text.match(/<state>([\s\S]*?)<\/state>/i);
  if (!match) return result;

  result.hasBlock = true;
  const body = match[1];

  const locMatch = body.match(/^LOC:\s*(.+)$/m);
  if (locMatch) result.loc = locMatch[1].trim();

  const poseMatch = body.match(/^POSE:\s*(.+)$/m);
  if (poseMatch) result.pose = poseMatch[1].trim();

  const beatsMatch = body.match(/^BEATS:\s*(.+)$/m);
  if (beatsMatch) {
    result.beatsRaw = beatsMatch[1].trim();
    result.beats = parseBeatsLine(result.beatsRaw);
  }

  const castLines = body.match(/^- .+$/gm) || [];
  for (const line of castLines) {
    const parts = line.slice(2).split('|').map(p => p.trim());
    if (!parts.length) continue;

    const nameMatch = parts[0].match(/^([\p{L}\p{N}_]+)(?:\s*\(([^)]+)\))?$/u);
    const rawName = nameMatch ? nameMatch[1] : parts[0].replace(/\s+/g, '_');
    const hint = (nameMatch && nameMatch[2] ? nameMatch[2] : '').toLowerCase();

    const entry = {
      name: rawName,
      speciesHint: hint.includes('other') || hint.includes('creature') || hint.includes('monster') ? 'other' : '',
      base: null,
      wearSet: null,
      wearAdd: [],
      wearRem: [],
      markAdd: [],
      markRem: [],
      propsAdd: [],
      propsRem: [],
      formRevealed: null,
      state: null
    };

    for (const seg of parts.slice(1)) {
      if (/^BASE:/i.test(seg)) {
        entry.base = normalizeAnimaTag(seg.replace(/^BASE:\s*/i, ''));
      } else if (/^WEAR(?:\s*=|\s*:)/i.test(seg)) {
        const val = seg.replace(/^WEAR(?:\s*=|\s*:)\s*/i, '').trim();
        entry.wearSet = /^(none|clear)$/i.test(val) ? [] : splitList(val);
      } else if (/^WEAR\+:/i.test(seg)) {
        entry.wearAdd = mergeAddList(entry.wearAdd, splitList(seg.replace(/^WEAR\+:\s*/i, '')));
      } else if (/^WEAR-:/i.test(seg)) {
        entry.wearRem = mergeRemoveList(entry.wearRem, splitList(seg.replace(/^WEAR-:\s*/i, '')));
      } else if (/^MARK\+:/i.test(seg)) {
        entry.markAdd = mergeAddList(entry.markAdd, splitList(seg.replace(/^MARK\+:\s*/i, '')));
      } else if (/^MARK-:/i.test(seg)) {
        entry.markRem = mergeRemoveList(entry.markRem, splitList(seg.replace(/^MARK-:\s*/i, '')));
      } else if (/^PROPS\+:/i.test(seg)) {
        entry.propsAdd = mergeAddList(entry.propsAdd, splitList(seg.replace(/^PROPS\+:\s*/i, '')));
      } else if (/^PROPS-:/i.test(seg)) {
        entry.propsRem = mergeRemoveList(entry.propsRem, splitList(seg.replace(/^PROPS-:\s*/i, '')));
      } else if (/^FORM:\s*true$/i.test(seg)) {
        entry.formRevealed = true;
      } else if (/^STATE:/i.test(seg)) {
        entry.state = seg.replace(/^STATE:\s*/i, '').trim();
      }
    }

    result.cast.push(entry);
  }

  return result;
}

export function applyStateToRegistry(prevRegistry, parsed) {
  const reg = cloneRegistry(prevRegistry);
  if (!parsed || !parsed.hasBlock) return reg;

  if (parsed.loc) reg.loc = parsed.loc;
  if (parsed.pose) reg.pose = parsed.pose;
  if (parsed.beats.length) reg.beats = parsed.beats;
  reg.images = [];

  const seenNames = new Set();

  for (const item of parsed.cast) {
    const name = item.name;
    if (!name) continue;
    seenNames.add(name);

    let charObj = reg.characters[name];
    if (!charObj) {
      charObj = createEmptyCharacter(name, {
        species: item.speciesHint || 'human',
        base_tags: item.base || '',
        wear: item.wearSet || []
      });
      reg.characters[name] = charObj;
    } else {
      if (!charObj.base_tags && item.base) {
        charObj.base_tags = item.base;
      }
      if (item.wearSet !== null) {
        charObj.wear = [...item.wearSet];
      }
    }

    charObj.status = 'present';

    if (item.wearAdd.length) {
      charObj.wear = mergeAddList(charObj.wear, item.wearAdd);
    }
    if (item.wearRem.length) {
      charObj.wear = mergeRemoveList(charObj.wear, item.wearRem);
    }
    if (item.markAdd.length) {
      charObj.marks = mergeAddList(charObj.marks, item.markAdd);
    }
    if (item.markRem.length) {
      charObj.marks = mergeRemoveList(charObj.marks, item.markRem);
    }
    if (item.propsAdd.length) {
      charObj.props = mergeAddList(charObj.props, item.propsAdd);
    }
    if (item.propsRem.length) {
      charObj.props = mergeRemoveList(charObj.props, item.propsRem);
    }
    if (item.formRevealed === true) {
      charObj.form = {
        appearing: charObj.form?.appearing || '',
        true: charObj.form?.true || '',
        revealed: true
      };
    }
  }

  for (const [name, charObj] of Object.entries(reg.characters)) {
    if (!seenNames.has(name)) {
      charObj.status = 'offscreen';
    }
  }

  return reg;
}

function getShotTags(shot) {
  if (shot === 'wide') return ['wide shot', 'scenery', 'full body'];
  if (shot === 'close-up') return ['close-up', 'portrait', 'upper face', 'detailed eyes'];
  return ['medium shot', 'cowboy shot'];
}

function buildGenderCounts(beatNames, characters) {
  const counts = {};
  for (const rawName of beatNames || []) {
    const c = characters?.[rawName];
    const gTag = normalizeAnimaTag(c?.gender_tag || '');
    const match = gTag.match(/^(\d+)\s*(.+)$/);
    if (match) {
      const n = parseInt(match[1], 10) || 1;
      const label = match[2].trim();
      counts[label] = (counts[label] || 0) + n;
    } else if (gTag) {
      counts[gTag] = (counts[gTag] || 0) + 1;
    }
  }
  return Object.entries(counts).map(([label, count]) => `${count}${label}`);
}

function compactActionToTags(actionText) {
  const cleaned = normalizeAnimaTag(actionText)
    .replace(/\b(the|a|an|his|her|their|its|with|into|through|from|towards|toward|on|in|at|of|and|as)\b/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
  return cleaned
    .split(/[,.]/)
    .map(s => normalizeAnimaTag(s))
    .filter(Boolean)
    .slice(0, 4);
}

function buildCharacterVisualTags(charObj, shot) {
  if (!charObj) return '';
  const tags = [];
  const isCloseUp = shot === 'close-up';
  const isOther = charObj.species === 'other';

  const activeForm = charObj.form?.revealed
    ? charObj.form?.true
    : charObj.form?.appearing;

  if (isCloseUp) {
    if (charObj.base_tags) {
      for (const bt of splitList(charObj.base_tags)) {
        if (/\b(hair|eye|eyes|skin|complexion|pale|tan|freckles|scar|ear|ears|horn|horns|tail|fangs)\b/i.test(bt)) {
          tags.push(bt);
        }
      }
    }
    if (activeForm) tags.push(normalizeAnimaTag(activeForm));
    for (const w of charObj.wear || []) {
      const norm = normalizeAnimaTag(w);
      if (/\b(jewelry|necklace|earrings|circlet|crown|glasses|eyepatch|mask|choker|collar|veil)\b/i.test(norm)) {
        tags.push(norm);
      }
    }
  } else {
    if (charObj.base_tags) tags.push(normalizeAnimaTag(charObj.base_tags));
    if (activeForm) tags.push(normalizeAnimaTag(activeForm));
    if (!isOther) {
      for (const w of charObj.wear || []) {
        const norm = normalizeAnimaTag(w);
        if (norm) tags.push(norm);
      }
    }
    for (const m of charObj.marks || []) {
      const norm = normalizeAnimaTag(m);
      if (norm && norm.length <= 32) tags.push(norm);
    }
    for (const pr of charObj.props || []) {
      const norm = normalizeAnimaTag(pr);
      if (norm && norm.length <= 32) tags.push(norm);
    }
  }

  return tags
    .join(', ')
    .split(',')
    .map(s => normalizeAnimaTag(s))
    .filter(Boolean)
    .filter((v, idx, arr) => arr.indexOf(v) === idx)
    .join(', ');
}

export function getResolutionForShot(shot) {
  if (shot === 'wide') {
    return { width: 1152, height: 896 };
  }
  return { width: 896, height: 1152 };
}

export function buildAnimaPromptsForRegistry(reg) {
  const stylePrefix = normalizeAnimaTag(reg.style_prefix || DEFAULT_STYLE_PREFIX);
  const safetyTag = normalizeAnimaTag(reg.safety_tag || DEFAULT_SAFETY_TAG);
  const locTags = splitList(reg.loc || '').slice(0, 3);
  const beats = Array.isArray(reg.beats) ? reg.beats : [];

  return beats.map((beat) => {
    const shot = VALID_SHOTS.has(beat.shot) ? beat.shot : 'medium';
    const beatNames = Array.isArray(beat.names) && beat.names.length
      ? beat.names
      : Object.entries(reg.characters || {})
        .filter(([, c]) => c.status === 'present')
        .map(([name]) => name);

    const genderCounts = buildGenderCounts(beatNames, reg.characters);
    const charBlocks = beatNames
      .map(name => buildCharacterVisualTags(reg.characters?.[name], shot))
      .filter(Boolean);
    const actionTags = compactActionToTags(beat.action || '');

    const parts = [
      stylePrefix,
      safetyTag,
      ...genderCounts,
      ...getShotTags(shot),
      ...charBlocks,
      ...actionTags,
      ...locTags
    ].filter(Boolean);

    const prompt = parts
      .join(', ')
      .split(',')
      .map(s => normalizeAnimaTag(s))
      .filter(Boolean)
      .filter((v, idx, arr) => arr.indexOf(v) === idx)
      .join(', ');

    const res = getResolutionForShot(shot);

    return {
      beatIndex: beat.index,
      shot,
      width: res.width,
      height: res.height,
      prompt,
      negativePrompt: normalizeAnimaTag(reg.negative_prompt || DEFAULT_NEGATIVE_PROMPT)
    };
  });
}

function buildComfyWorkflowGraph(positivePrompt, negativePrompt, width, height, seed) {
  return {
    "1": {
      "class_type": "UNETLoader",
      "inputs": {
        "unet_name": "anima-aesthetic-v1.1.safetensors",
        "weight_dtype": "default"
      }
    },
    "2": {
      "class_type": "CLIPLoader",
      "inputs": {
        "clip_name": "qwen_3_06b_base.safetensors",
        "type": "lumina2",
        "device": "default"
      }
    },
    "3": {
      "class_type": "VAELoader",
      "inputs": {
        "vae_name": "qwen_image_vae.safetensors"
      }
    },
    "4": {
      "class_type": "CLIPTextEncode",
      "inputs": {
        "text": positivePrompt,
        "clip": ["2", 0]
      }
    },
    "5": {
      "class_type": "EmptySD3LatentImage",
      "inputs": {
        "width": width,
        "height": height,
        "batch_size": 1
      }
    },
    "6": {
      "class_type": "KSampler",
      "inputs": {
        "seed": seed,
        "control_after_generate": "randomize",
        "steps": 12,
        "cfg": 1.5,
        "sampler_name": "euler",
        "scheduler": "simple",
        "denoise": 1,
        "model": ["1", 0],
        "positive": ["4", 0],
        "negative": ["9", 0],
        "latent_image": ["5", 0]
      }
    },
    "7": {
      "class_type": "VAEDecode",
      "inputs": {
        "samples": ["6", 0],
        "vae": ["3", 0]
      }
    },
    "8": {
      "class_type": "SaveImage",
      "inputs": {
        "filename_prefix": "ComfyUI",
        "images": ["7", 0]
      }
    },
    "9": {
      "class_type": "CLIPTextEncode",
      "inputs": {
        "text": negativePrompt,
        "clip": ["2", 0]
      }
    }
  };
}

async function waitForComfyResult(promptId, timeoutMs = 180000) {
  const start = Date.now();
  while (Date.now() - start < timeoutMs) {
    const res = await fetch(`${COMFY_BASE_URL}/history/${encodeURIComponent(promptId)}`);
    if (res.ok) {
      const hist = await res.json();
      const entry = hist?.[promptId];
      if (entry && entry.outputs) {
        for (const out of Object.values(entry.outputs)) {
          if (Array.isArray(out.images) && out.images.length > 0) {
            return out.images[0];
          }
        }
      }
    }
    await new Promise(r => setTimeout(r, 700));
  }
  throw new Error(`ComfyUI timeout for prompt ${promptId}`);
}

async function generateSingleComfyImage(item) {
  const seed = Math.floor(Math.random() * 1e15);
  const graph = buildComfyWorkflowGraph(
    item.prompt,
    item.negativePrompt,
    item.width,
    item.height,
    seed
  );

  const submitRes = await fetch(`${COMFY_BASE_URL}/prompt`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ prompt: graph })
  });

  if (!submitRes.ok) {
    const errText = await submitRes.text().catch(() => '');
    throw new Error(`ComfyUI /prompt failed (${submitRes.status}): ${errText}`);
  }

  const submitData = await submitRes.json();
  const promptId = submitData?.prompt_id;
  if (!promptId) {
    throw new Error('ComfyUI did not return prompt_id');
  }

  const imgInfo = await waitForComfyResult(promptId);
  const params = new URLSearchParams({
    filename: imgInfo.filename,
    subfolder: imgInfo.subfolder || '',
    type: imgInfo.type || 'output'
  });

  const imgRes = await fetch(`${COMFY_BASE_URL}/view?${params.toString()}`);
  if (!imgRes.ok) {
    throw new Error(`ComfyUI /view failed (${imgRes.status})`);
  }

  const blob = await imgRes.blob();
  const dataUrl = await new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onloadend = () => resolve(reader.result);
    reader.onerror = () => reject(new Error('Failed to encode image as Base64'));
    reader.readAsDataURL(blob);
  });

  return dataUrl;
}

function getChatStorageKey(ctx, messageId) {
  const chatId = ctx?.chatId || ctx?.getCurrentChatId?.() || 'default_chat';
  return `${EXT_ID}_imgs_${chatId}_${messageId}`;
}

function saveImagesPersistent(ctx, messageId, images) {
  try {
    const key = getChatStorageKey(ctx, messageId);
    localStorage.setItem(key, JSON.stringify(images));
  } catch (_) {}

  if (ctx?.chatMetadata && typeof ctx.chatMetadata === 'object') {
    ctx.chatMetadata[`${EXT_ID}_images`] = ctx.chatMetadata[`${EXT_ID}_images`] || {};
    ctx.chatMetadata[`${EXT_ID}_images`][String(messageId)] = images;
  }
}

function loadImagesPersistent(ctx, messageId, msg) {
  if (Array.isArray(msg?.extra?.[SNAP_KEY]?.images) && msg.extra[SNAP_KEY].images.length) {
    return msg.extra[SNAP_KEY].images;
  }
  const metaImgs = ctx?.chatMetadata?.[`${EXT_ID}_images`]?.[String(messageId)];
  if (Array.isArray(metaImgs) && metaImgs.length) {
    return metaImgs;
  }
  try {
    const key = getChatStorageKey(ctx, messageId);
    const raw = localStorage.getItem(key);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed) && parsed.length) return parsed;
    }
  } catch (_) {}
  return [];
}

function renderImagesInDom(messageId, images) {
  if (!Array.isArray(images) || !images.length) return;
  const mesEl = document.querySelector(`#chat .mes[mesid="${messageId}"]`);
  if (!mesEl) return;

  const textContainer = mesEl.querySelector('.mes_text');
  if (!textContainer) return;

  let gallery = textContainer.querySelector(`.rp-injected-gallery[data-mesid="${messageId}"]`);
  if (!gallery) {
    gallery = document.createElement('div');
    gallery.className = 'rp-injected-gallery';
    gallery.dataset.mesid = String(messageId);
    gallery.style.display = 'flex';
    gallery.style.flexDirection = 'column';
    gallery.style.gap = '10px';
    gallery.style.marginTop = '10px';
    textContainer.appendChild(gallery);
  }

  if (gallery.children.length === images.length) return;

  gallery.innerHTML = '';
  for (let i = 0; i < images.length; i++) {
    const img = document.createElement('img');
    img.src = images[i];
    img.alt = `Beat ${i + 1}`;
    img.style.maxWidth = '100%';
    img.style.borderRadius = '8px';
    img.style.display = 'block';
    gallery.appendChild(img);
  }
}

function restoreAllChatImages() {
  const ctx = getContextSafe();
  const chat = ctx?.chat;
  if (!Array.isArray(chat)) return;

  for (let i = 0; i < chat.length; i++) {
    const m = chat[i];
    if (!m || m.is_user) continue;
    const imgs = loadImagesPersistent(ctx, i, m);
    if (imgs.length > 0) {
      renderImagesInDom(i, imgs);
    }
  }
}

async function runImageBatchForMessage(ctx, messageId, reg) {
  const prompts = buildAnimaPromptsForRegistry(reg);
  if (!prompts.length) return [];

  console.info(`[${EXT_ID}] Starting ComfyUI batch (${prompts.length} beats):`, prompts);

  const images = [];
  for (const item of prompts) {
    const dataUrl = await generateSingleComfyImage(item);
    images.push(dataUrl);
  }

  const chat = ctx?.chat;
  const msg = Array.isArray(chat) ? chat[messageId] : null;
  if (msg && images.length > 0) {
    msg.extra = msg.extra || {};
    msg.extra[SNAP_KEY] = {
      ...(msg.extra[SNAP_KEY] || reg),
      prompts,
      images
    };

    saveImagesPersistent(ctx, messageId, images);

    if (typeof saveSettingsDebounced === 'function') {
      saveSettingsDebounced();
    }

    renderImagesInDom(messageId, images);
  }

  return images;
}

// Faz 4: Director JSON Schema Çağrısı ve Sıfır Hazırlık Başlangıç (/story <fikir>)
const DIRECTOR_JSON_SCHEMA = {
  type: 'object',
  additionalProperties: false,
  required: ['world', 'cast', 'opening', 'style'],
  properties: {
    world: {
      type: 'object',
      additionalProperties: false,
      required: ['genre', 'tone', 'lore', 'locations', 'mystery'],
      properties: {
        genre: { type: 'string' },
        tone: { type: 'string' },
        lore: { type: 'string' },
        locations: {
          type: 'array',
          items: { type: 'string' },
          minItems: 3,
          maxItems: 5
        },
        mystery: { type: 'string' }
      }
    },
    cast: {
      type: 'array',
      minItems: 1,
      maxItems: 4,
      items: {
        type: 'object',
        additionalProperties: false,
        required: ['name', 'gender_tag', 'personality', 'secret', 'base_tags', 'wear'],
        properties: {
          name: { type: 'string' },
          gender_tag: { type: 'string' },
          personality: { type: 'string' },
          secret: { type: 'string' },
          base_tags: { type: 'string' },
          wear: {
            type: 'array',
            items: { type: 'string' }
          }
        }
      }
    },
    opening: {
      type: 'object',
      additionalProperties: false,
      required: ['loc', 'scene'],
      properties: {
        loc: { type: 'string' },
        scene: { type: 'string' }
      }
    },
    style: {
      type: 'object',
      additionalProperties: false,
      required: ['style_prefix'],
      properties: {
        style_prefix: { type: 'string' }
      }
    }
  }
};

function sanitizeDirectorStylePrefix(rawPrefix) {
  const norm = normalizeAnimaTag(rawPrefix || '');
  const photorealisticHit = /\b(photorealistic|photo realistic|realistic photo|hyperrealistic|photograph|live action|raw photo)\b/i.test(norm);
  if (photorealisticHit) {
    console.info(`[${EXT_ID}] Photorealistic style requested; using closest illustration style.`);
    return DEFAULT_STYLE_PREFIX;
  }
  return norm || DEFAULT_STYLE_PREFIX;
}

async function callDirectorLlm(ideaText) {
  const promptText = ideaText && ideaText.trim()
    ? `Create a roleplay world and opening scene for this idea: ${ideaText.trim()}`
    : 'Create a random genre roleplay world and opening scene with an interesting twist.';

  const payload = {
    temperature: 0.7,
    max_tokens: 1800,
    messages: [
      {
        role: 'system',
        content: [
          'You are a worldbuilding and RPG Director.',
          'Output strictly valid JSON matching the schema.',
          'Write world.lore in Turkish (300-400 words) covering world rules, main goal, and each character.',
          'Write opening.scene in Turkish (2 short paragraphs) without writing dialogue or actions for the user.',
          'Keep character names as single words without spaces (use underscore if needed).',
          'Keep gender_tag as Danbooru tags such as 1girl, 1boy, or 1other.',
          'Keep base_tags and wear items in English lowercase Danbooru-style tags without underscores.',
          'Never leak secret into base_tags or wear; if secret involves a hidden form, keep secret in its own field.'
        ].join(' ')
      },
      { role: 'user', content: promptText }
    ],
    response_format: {
      type: 'json_schema',
      json_schema: {
        name: 'rp_director_setup',
        strict: true,
        schema: DIRECTOR_JSON_SCHEMA
      }
    }
  };

  const res = await fetch(LM_CHAT_URL, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload)
  });

  if (!res.ok) {
    const errText = await res.text().catch(() => '');
    throw new Error(`Director LLM request failed (${res.status}): ${errText}`);
  }

  const data = await res.json();
  const content = data?.choices?.[0]?.message?.content;
  if (!content) {
    throw new Error('Director LLM returned empty content');
  }

  const cleaned = String(content).replace(/^```json\s*/i, '').replace(/\s*```$/i, '').trim();
  return JSON.parse(cleaned);
}

function tryInjectWorldInfo(worldObj) {
  try {
    if (!worldObj || !worldObj.lore) return;
    const entryText = [
      `Genre: ${worldObj.genre || ''}`,
      `Tone: ${worldObj.tone || ''}`,
      `Mystery: ${worldObj.mystery || ''}`,
      `Locations: ${(worldObj.locations || []).join(', ')}`,
      '',
      worldObj.lore
    ].join('\n');

    setExtensionPrompt(
      'RP_DIRECTOR_WORLD_LORE',
      entryText,
      extension_prompt_types.IN_CHAT,
      2,
      false,
      extension_prompt_roles.SYSTEM
    );
  } catch (_) {}
}

async function runStoryDirectorCommand(rawArgs) {
  const ctx = getContextSafe();
  if (!ctx) return;

  const statusId = 'rp-director-status';
  const existingNotice = document.getElementById(statusId);
  if (existingNotice) existingNotice.remove();

  const notice = document.createElement('div');
  notice.id = statusId;
  notice.textContent = 'Hazırlanıyor...';
  notice.style.cssText = 'position:fixed;bottom:76px;right:24px;background:#222;color:#fff;padding:8px 14px;border-radius:8px;z-index:9999;font-size:13px;';
  document.body.appendChild(notice);

  try {
    const dirData = await callDirectorLlm(String(rawArgs || ''));
    const nextReg = createEmptyRegistry();

    nextReg.world = {
      genre: String(dirData.world?.genre || '').trim(),
      tone: String(dirData.world?.tone || '').trim(),
      lore: String(dirData.world?.lore || '').trim(),
      locations: Array.isArray(dirData.world?.locations) ? dirData.world.locations : [],
      mystery: String(dirData.world?.mystery || '').trim()
    };

    nextReg.style_prefix = sanitizeDirectorStylePrefix(dirData.style?.style_prefix);
    nextReg.loc = String(dirData.opening?.loc || (nextReg.world.locations[0] || '')).trim();

    for (const c of dirData.cast || []) {
      const safeName = String(c.name || 'Character').trim().replace(/\s+/g, '_');
      const secretNote = c.secret ? `${String(c.secret).trim()} (kullanıcıya doğrudan söyleme, ima et)` : '';
      nextReg.characters[safeName] = createEmptyCharacter(safeName, {
        species: 'human',
        gender_tag: normalizeAnimaTag(c.gender_tag || ''),
        personality: String(c.personality || '').trim(),
        secret: secretNote,
        base_tags: normalizeAnimaTag(c.base_tags || ''),
        wear: Array.isArray(c.wear) ? c.wear.map(w => normalizeAnimaTag(w)).filter(Boolean) : [],
        status: 'present'
      });
    }

    const firstNames = Object.keys(nextReg.characters).slice(0, 2);
    nextReg.beats = [{
      index: 1,
      shot: 'wide',
      names: firstNames,
      action: 'opening scene begins',
      raw: `[wide | ${firstNames.join(', ')}] opening scene begins`
    }];

    persistRegistryToMetadata(ctx, nextReg);
    tryInjectWorldInfo(nextReg.world);

    const loreBlock = nextReg.world.lore ? `**Evren ve Lore**\n\n${nextReg.world.lore}\n\n---\n\n` : '';
    const openingScene = String(dirData.opening?.scene || '').trim();
    const fullOpening = `${loreBlock}${openingScene}`.trim();

    if (Array.isArray(ctx.chat)) {
      const newMsg = {
        name: ctx.name2 || 'Narrator',
        is_user: false,
        send_date: new Date().toISOString(),
        mes: fullOpening,
        extra: {
          [SNAP_KEY]: cloneRegistry(nextReg)
        }
      };
      ctx.chat.push(newMsg);
      const msgIndex = ctx.chat.length - 1;

      if (typeof ctx.addOneMessage === 'function') {
        ctx.addOneMessage(newMsg);
      } else if (typeof ctx.printMessages === 'function') {
        ctx.printMessages();
      }

      if (typeof saveSettingsDebounced === 'function') {
        saveSettingsDebounced();
      }

      if (nextReg.beats.length > 0) {
        try {
          await runImageBatchForMessage(ctx, msgIndex, nextReg);
        } catch (imgErr) {
          console.error(`[${EXT_ID}] Opening image error:`, imgErr?.message || imgErr);
        }
      }
    }
  } catch (err) {
    console.error(`[${EXT_ID}] Director error:`, err?.message || err);
  } finally {
    const el = document.getElementById(statusId);
    if (el) el.remove();
  }
}

function registerStorySlashCommand() {
  try {
    if (typeof SlashCommandParser !== 'undefined' && typeof SlashCommandParser.addCommandObject === 'function') {
      SlashCommandParser.addCommandObject(SlashCommandParser.Command.fromProps({
        name: 'story',
        callback: async (_args, value) => {
          await runStoryDirectorCommand(value || '');
          return '';
        },
        helpString: 'Sıfır hazırlıkla yeni bir roleplay dünyası ve açılış sahnesi kurar: /story <fikir>'
      }));
    }
  } catch (_) {}

  // Kullanıcının mesaj kutusuna doğrudan "/story ..." yazıp göndermesi için yedek yakalayıcı
  if (typeof eventSource !== 'undefined' && event_types?.MESSAGE_SENT) {
    eventSource.on(event_types.MESSAGE_SENT, (messageId) => {
      const ctx = getContextSafe();
      const msg = ctx?.chat?.[messageId];
      if (!msg || !msg.is_user || typeof msg.mes !== 'string') return;
      const trimmed = msg.mes.trim();
      if (/^\/story(?:\s|$)/i.test(trimmed)) {
        const idea = trimmed.replace(/^\/story\s*/i, '');
        msg.mes = `*(Senaryo başlatıldı: ${idea || 'Rastgele Tür'})*`;
        if (typeof ctx.updateMessageBlock === 'function') {
          ctx.updateMessageBlock(messageId, msg);
        }
        runStoryDirectorCommand(idea);
      }
    });
  }
}

export function validateStateAndBeats(parsed) {
  const issues = [];
  const castNames = new Set((parsed.cast || []).map(c => c.name));

  if (!parsed.hasBlock) {
    issues.push('missing_state_block');
  }
  if (!parsed.beats || parsed.beats.length < 1 || parsed.beats.length > 3) {
    issues.push('invalid_beats_count');
  }

  for (const beat of parsed.beats || []) {
    if (!VALID_SHOTS.has(beat.shot)) {
      issues.push(`invalid_shot_at_t${beat.index}`);
    }
    if (!beat.names.length) {
      issues.push(`missing_beat_names_at_t${beat.index}`);
    } else {
      for (const n of beat.names) {
        if (!castNames.has(n)) {
          issues.push(`unknown_beat_name_${n}_at_t${beat.index}`);
        }
      }
    }
  }

  return {
    valid: issues.length === 0,
    issues
  };
}

export function repairParsedState(parsed) {
  const repaired = {
    ...parsed,
    beats: Array.isArray(parsed.beats) ? [...parsed.beats] : [],
    cast: Array.isArray(parsed.cast) ? [...parsed.cast] : []
  };

  if (repaired.beats.length > 3) {
    repaired.beats = repaired.beats.slice(0, 3);
  }

  const fallbackNames = repaired.cast.map(c => c.name).filter(Boolean);
  repaired.beats = repaired.beats.map((b, i) => {
    const shot = VALID_SHOTS.has(b.shot) ? b.shot : (i === 0 ? 'wide' : 'medium');
    let names = (b.names || []).filter(n => fallbackNames.includes(n));
    if (!names.length && fallbackNames.length) {
      names = [fallbackNames[0]];
    }
    return {
      ...b,
      shot,
      names
    };
  });

  if (repaired.beats.length === 0 && fallbackNames.length > 0) {
    repaired.beats = [{
      index: 1,
      shot: 'wide',
      names: [fallbackNames[0]],
      action: repaired.pose || 'scene continues',
      raw: `[wide | ${fallbackNames[0]}] ${repaired.pose || 'scene continues'}`
    }];
  }

  return repaired;
}

function getContextSafe() {
  if (typeof SillyTavern !== 'undefined' && typeof SillyTavern.getContext === 'function') {
    return SillyTavern.getContext();
  }
  return null;
}

function getPreviousSnapshot(chat, targetIndex) {
  if (!Array.isArray(chat)) return createEmptyRegistry();
  for (let i = targetIndex - 1; i >= 0; i--) {
    const m = chat[i];
    if (m && !m.is_user && m.extra && m.extra[SNAP_KEY]) {
      return cloneRegistry(m.extra[SNAP_KEY]);
    }
  }
  const ctx = getContextSafe();
  if (ctx && ctx.chatMetadata && ctx.chatMetadata[EXT_ID]) {
    return cloneRegistry(ctx.chatMetadata[EXT_ID]);
  }
  return createEmptyRegistry();
}

function persistRegistryToMetadata(ctx, reg) {
  if (!ctx) return;
  if (ctx.chatMetadata && typeof ctx.chatMetadata === 'object') {
    ctx.chatMetadata[EXT_ID] = cloneRegistry(reg);
  }
  if (typeof saveSettingsDebounced === 'function') {
    saveSettingsDebounced();
  }
}

export function buildCurrentStateBlock(reg) {
  const present = [];
  const offscreen = [];

  for (const [name, c] of Object.entries(reg.characters || {})) {
    const tags = [c.base_tags, ...(c.wear || []), ...(c.marks || []), ...(c.props || [])]
      .filter(Boolean)
      .join(', ');
    if (c.status === 'offscreen') {
      const lastWear = (c.wear && c.wear.length) ? c.wear.join(', ') : 'none';
      offscreen.push(`${name} (last seen: ${reg.loc || 'unknown'}, ${lastWear})`);
    } else {
      present.push(`${name} (${tags || 'no details'})`);
    }
  }

  if (!reg.loc && !present.length && !offscreen.length) {
    return '';
  }

  return [
    '[CURRENT STATE]',
    `LOC: ${reg.loc || 'current scene'}`,
    `PRESENT: ${present.length ? present.join(', ') : 'none'}`,
    `OFFSCREEN: ${offscreen.length ? offscreen.join(', ') : 'none'}`
  ].join('\n');
}

function syncCurrentStatePrompt(chat, targetIndex) {
  if (typeof setExtensionPrompt !== 'function') return;
  const snap = getPreviousSnapshot(chat, targetIndex);
  const block = buildCurrentStateBlock(snap);
  setExtensionPrompt(
    PROMPT_TAG,
    block,
    extension_prompt_types.IN_CHAT,
    1,
    false,
    extension_prompt_roles.SYSTEM
  );
}

function triggerRegenerateIfPossible(ctx, reason) {
  if (autoRegenCount >= MAX_AUTO_REGEN) {
    console.warn(`[${EXT_ID}] Validation warning after max regenerations:`, reason);
    autoRegenCount = 0;
    return false;
  }
  autoRegenCount += 1;
  console.warn(`[${EXT_ID}] Auto-regenerating (${autoRegenCount}/${MAX_AUTO_REGEN}) due to:`, reason);

  if (ctx && typeof ctx.regenerate === 'function') {
    ctx.regenerate();
    return true;
  }
  if (typeof SlashCommandParser !== 'undefined' && SlashCommandParser?.commands?.regen?.callback) {
    SlashCommandParser.commands.regen.callback({}, '');
    return true;
  }
  return false;
}

async function processAssistantMessageAt(messageId) {
  const ctx = getContextSafe();
  const chat = ctx?.chat;
  if (!Array.isArray(chat) || messageId < 0 || messageId >= chat.length) return;

  const msg = chat[messageId];
  if (!msg || msg.is_user || typeof msg.mes !== 'string' || !msg.mes.trim()) return;

  const prevSnap = getPreviousSnapshot(chat, messageId);
  const normalized = normalizeStateOutput(msg.mes);
  let parsed = parseStateBlock(normalized);
  let check = validateStateAndBeats(parsed);

  if (!check.valid) {
    parsed = repairParsedState(parsed);
    check = validateStateAndBeats(parsed);
    if (!check.valid) {
      const didRegen = triggerRegenerateIfPossible(ctx, check.issues.join(', '));
      if (didRegen) return;
      console.warn(`[${EXT_ID}] Soft warning on message ${messageId}:`, check.issues.join(', '));
    }
  }

  autoRegenCount = 0;
  const nextSnap = applyStateToRegistry(prevSnap, parsed);

  msg.extra = msg.extra || {};
  msg.extra[SNAP_KEY] = cloneRegistry(nextSnap);
  persistRegistryToMetadata(ctx, nextSnap);

  if (nextSnap.beats && nextSnap.beats.length > 0) {
    try {
      await runImageBatchForMessage(ctx, messageId, nextSnap);
    } catch (err) {
      console.error(`[${EXT_ID}] Image pipeline error:`, err?.message || err);
    }
  }
}

function scheduleImageRestore() {
  restoreAllChatImages();
  setTimeout(() => restoreAllChatImages(), 400);
  setTimeout(() => restoreAllChatImages(), 1200);
}

function initExtension() {
  if (typeof eventSource === 'undefined' || !event_types) return;

  registerStorySlashCommand();

  eventSource.on(event_types.GENERATION_STARTED, () => {
    const ctx = getContextSafe();
    if (ctx && Array.isArray(ctx.chat)) {
      syncCurrentStatePrompt(ctx.chat, ctx.chat.length);
    }
  });

  if (event_types.CHAT_CHANGED) {
    eventSource.on(event_types.CHAT_CHANGED, () => {
      const ctx = getContextSafe();
      if (ctx && Array.isArray(ctx.chat)) {
        syncCurrentStatePrompt(ctx.chat, ctx.chat.length);
      }
      scheduleImageRestore();
    });
  }

  eventSource.on(event_types.MESSAGE_RECEIVED, (messageId) => {
    processAssistantMessageAt(messageId);
  });

  eventSource.on(event_types.MESSAGE_SWIPED, (messageId) => {
    processAssistantMessageAt(messageId);
  });

  eventSource.on(event_types.MESSAGE_UPDATED, (messageId) => {
    processAssistantMessageAt(messageId);
  });

  scheduleImageRestore();
}

initExtension();