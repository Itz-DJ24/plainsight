// Text helpers: segmentation, normalisation and the Receipt Check.
import type { Receipt } from "./types";

export interface Sentence {
  text: string;
  start: number;
  end: number;
}

/** Split text into sentences, keeping exact character offsets. */
export function segment(text: string): Sentence[] {
  const out: Sentence[] = [];
  const re = /[^.!?।॥\n]+(?:[.!?।॥]+|\n|$)/g;
  let m: RegExpExecArray | null;
  while ((m = re.exec(text)) !== null) {
    if (m[0].length === 0) {
      re.lastIndex++;
      continue;
    }
    const raw = m[0];
    const lead = raw.length - raw.trimStart().length;
    const trimmed = raw.trim();
    if (!trimmed || !/[\p{L}\p{N}]/u.test(trimmed)) continue;
    const start = m.index + lead;
    out.push({ text: trimmed, start, end: start + trimmed.length });
  }
  return out;
}

export function wordCount(text: string): number {
  const w = text.trim().match(/[\p{L}\p{N}][\p{L}\p{N}'’\-]*/gu);
  return w ? w.length : 0;
}

/** Lower-case, straighten quotes, unify dashes, collapse spaces — with a map back to the original. */
export function normalise(text: string): { norm: string; map: number[] } {
  let norm = "";
  const map: number[] = [];
  let lastSpace = false;
  for (let i = 0; i < text.length; i++) {
    let c = text[i];
    if (/[‘’`´]/.test(c)) c = "'";
    else if (/[“”«»]/.test(c)) c = '"';
    else if (/[–—―]/.test(c)) c = "-";
    if (/\s/.test(c)) {
      if (lastSpace) continue;
      c = " ";
      lastSpace = true;
    } else lastSpace = false;
    norm += c.toLowerCase();
    map.push(i);
  }
  return { norm, map };
}

function sentenceIndex(sentences: Sentence[], pos: number): number {
  for (let i = 0; i < sentences.length; i++) {
    if (pos >= sentences[i].start && pos < sentences[i].end + 1) return i + 1;
  }
  return sentences.length;
}

/** Approximate substring search (Sellers). Returns best [start,end) in t with distance ≤ k. */
function approxFind(t: string, q: string, k: number): { start: number; end: number; dist: number } | null {
  const m = q.length;
  const n = t.length;
  if (m === 0 || n === 0) return null;
  let prevD = new Array<number>(m + 1);
  let prevS = new Array<number>(m + 1);
  // column for j = 0 (empty text prefix)
  for (let i = 0; i <= m; i++) {
    prevD[i] = i;
    prevS[i] = 0;
  }
  let best: { start: number; end: number; dist: number } | null = null;
  for (let j = 1; j <= n; j++) {
    const curD = new Array<number>(m + 1);
    const curS = new Array<number>(m + 1);
    curD[0] = 0;
    curS[0] = j;
    for (let i = 1; i <= m; i++) {
      const cost = q[i - 1] === t[j - 1] ? 0 : 1;
      let d = prevD[i - 1] + cost;
      let s = prevS[i - 1];
      if (prevD[i] + 1 < d) {
        d = prevD[i] + 1;
        s = prevS[i];
      }
      if (curD[i - 1] + 1 < d) {
        d = curD[i - 1] + 1;
        s = curS[i - 1];
      }
      curD[i] = d;
      curS[i] = s;
    }
    if (curD[m] <= k && (!best || curD[m] < best.dist)) best = { start: curS[m], end: j, dist: curD[m] };
    prevD = curD;
    prevS = curS;
  }
  return best;
}

/**
 * The Receipt Check. Looks for a proposed quote in the request.
 * exact → kept; near match (≤10% edits) → kept as "approximate"; otherwise null (dropped).
 * The returned quote is always the request's own text.
 */
export function receiptCheck(text: string, quote: string, sentences = segment(text)): Receipt | null {
  const q = quote.trim().replace(/^["'“”‘’]+|["'“”‘’.,;:!?]+$/g, "");
  if (q.length < 2) return null;
  const T = normalise(text);
  const Q = normalise(q).norm.trim();
  if (!Q) return null;
  // exact (word-boundary preferred, then any)
  let idx = -1;
  const wordRe = new RegExp(`(^|[^\\p{L}\\p{N}])${escapeRe(Q)}(?=$|[^\\p{L}\\p{N}])`, "u");
  const wm = wordRe.exec(T.norm);
  if (wm) idx = wm.index + wm[1].length;
  else idx = T.norm.indexOf(Q);
  if (idx >= 0) {
    const start = T.map[idx];
    const end = T.map[idx + Q.length - 1] + 1;
    return { quote: text.slice(start, end), start, end, sentence: sentenceIndex(sentences, start), match: "exact" };
  }
  const k = Math.floor(Q.length * 0.1);
  if (k < 1) return null;
  const hit = approxFind(T.norm, Q, k);
  if (!hit || hit.end <= hit.start) return null;
  const start = T.map[hit.start];
  const end = T.map[hit.end - 1] + 1;
  return { quote: text.slice(start, end), start, end, sentence: sentenceIndex(sentences, start), match: "approximate" };
}

export function escapeRe(s: string): string {
  return s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

/** Is `value` copied from `quote`? (G1) */
export function isCopiedFrom(value: string, quote: string): boolean {
  const v = normalise(value).norm.trim();
  return v.length > 0 && normalise(quote).norm.includes(v);
}

export function capitalise(s: string): string {
  return s ? s[0].toUpperCase() + s.slice(1) : s;
}

/** Mask emails, phone numbers and self-introduced names before text leaves the browser's request. */
export function maskPersonal(text: string): { text: string; count: number } {
  let count = 0;
  let t = text.replace(/[\w.+-]+@[\w-]+\.[\w.-]+/g, () => {
    count++;
    return "[email]";
  });
  t = t.replace(/(?<![\w])(\+?\d[\d\s-]{8,}\d)(?![\w])/g, (m) => {
    const digits = m.replace(/\D/g, "");
    if (digits.length < 10 || digits.length > 13) return m;
    count++;
    return "[phone]";
  });
  t = t.replace(
    /\b([Mm]y name is|I am|I'm|I’m|[Tt]his is)\s+([A-Z][a-z]+(?:\s[A-Z][a-z]+)?)\b/g,
    (m, lead: string, name: string) => {
      // keep "I am a ..." / "This is a ..." — only capitalised names
      if (/^(A|An|The|We|It|In|On)$/.test(name.split(" ")[0])) return m;
      count++;
      return `${lead} [name]`;
    },
  );
  t = t.replace(/\b(regards|thanks|thank you|cheers|best)(,?\s*\n\s*)([A-Z][a-z]+(?:\s[A-Z][a-z]+)?)\s*$/gim, (_m, a: string, b: string) => {
    count++;
    return `${a}${b}[name]`;
  });
  return { text: t, count };
}

/** Devanagari digits → ASCII digits (one character each, so offsets do not move). */
export function asciiDigits(text: string): string {
  return text.replace(/[०-९]/g, (d) => String(d.charCodeAt(0) - 0x0966));
}

const HINGLISH = /\b(hai|hain|chahiye|chahte|hum|hamari|hamara|hamare|aur|mein|kya|nahi|nahin|bhi|karna|karo|tak|jaldi|jayega|jaega|denge|rakhna|aap|abhi|baad|shayad|wala|wali|kaise|kitna|thoda)\b/gi;

/** Which language the request is in: Hindi (Devanagari), Hinglish (Hindi in Roman letters) or English. */
export function detectLang(text: string): "en" | "hinglish" | "hindi" {
  const dev = (text.match(/[\u0900-\u097F]/g) ?? []).length;
  const letters = (text.match(/\p{L}/gu) ?? []).length || 1;
  if (dev / letters > 0.3) return "hindi";
  const hits = new Set((text.match(HINGLISH) ?? []).map((w) => w.toLowerCase()));
  return hits.size >= 3 ? "hinglish" : "en";
}
