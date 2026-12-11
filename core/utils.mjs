export const normTxt = (t) => String(t || '').replace(/\r?\n/g, ' ').replace(/\s+/g, ' ').replace(/^[\s,.;]+|[\s,;]+$/g, '').trim();
export const stripPunct = (t) => normTxt(t).replace(/[.!?]+$/, '').trim();
export const clampNum = (v, min, max, fb) => (Number.isFinite(Number(v)) ? Math.max(min, Math.min(max, Number(v))) : fb);
export const slugifyId = (s, fb = 'item') => String(s || '').toLowerCase().replace(/[^a-z0-9]+/g, '_').replace(/^_+|_+$/g, '').slice(0, 36) || fb;
export const escapeRegex = (s) => String(s || '').replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
export const buildUnicodeWordRe = (pattern, flags = 'giu') => new RegExp(`(?<![\\p{L}\\p{N}_])${pattern}(?![\\p{L}\\p{N}_])`, flags);
export const HONORIFIC_PREFIX_RE = /^(?:captain|kaptan|sir|lady|lord|guard|muhaf[ıi]z|dr|doctor|prof|professor|unit|birim|dark|komutan|commander|kral|king|krali[çc]e|queen|general|agent|ajan|master|usta|elder|chief|saint|aziz|azize|bay|bayan|mr|mrs|ms|miss|detective|officer|lieutenant|sergeant|major|colonel)$/i;
export const isClipFp8 = (n) => /(?:^|[-_.\s])(fp8|e4m3|e5m2|int8|nf4|nvfp4|q4|q5|q6|q8)(?:$|[-_.\s])/i.test(String(n || ''));

export const isPlaceholderPersonaName = (raw) => {
  const s = String(raw || '').replace(/[\[\]()]/g, '').trim().toLowerCase().replace(/[\s_-]+/g, ' ');
  return !s || /^(unnamed persona|unnamed|default persona|player|user|oyuncu|assistant|system|none|null|unknown)$/.test(s);
};

export function extractBalancedJson(raw) {
  let s = String(raw || '').replace(/<think>[\s\S]*?<\/think>/gi, '');
  if (/<\/think>/i.test(s)) s = s.slice(s.lastIndexOf('</think>') + 8);
  s = s.replace(/```(?:json)?\s*/gi, '').replace(/\s*```/gi, '').trim();
  const a = s.indexOf('{');
  const b = s.lastIndexOf('}');
  return (a !== -1 && b > a ? s.slice(a, b + 1) : s).replace(/,\s*([}\]])/g, '$1');
}

export async function fetchWithTimeout(url, options = {}, timeoutMs = 4500) {
  const ac = new AbortController();
  const t = setTimeout(() => ac.abort(), timeoutMs);
  try {
    return await fetch(url, { ...options, signal: ac.signal });
  } finally {
    clearTimeout(t);
  }
}
