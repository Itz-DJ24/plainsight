// Sign-off link: the agreed brief travels inside the link (nothing stored on a server).
// The client taps "I agree" and sends back a message with a 6-character code made from the brief.
// Pasting that message back confirms which version they agreed to. It is a record, not a legal signature.
import type { Review } from "./types";
import { itemValue } from "./compose";
import { getTemplate } from "./templates";

export interface SignPack {
  t: string; // title
  r: { n: string; v: string }[]; // agreed rows: label, value
  o: string[]; // still to confirm
  x: string[]; // not in this version
}

export function packFrom(r: Review): SignPack {
  const tpl = getTemplate(r.template ?? "website");
  const name = (d: number | null, label: string) => (d == null ? label : tpl.decisions.find((x) => x.id === d)?.name ?? label);
  const items = r.items.filter((i) => i.decision != null || i.status === "confirmed");
  return {
    t: r.title.slice(0, 120),
    r: items
      .filter((i) => (i.status === "confirmed" || i.edited) && !i.excluded)
      .map((i) => ({ n: name(i.decision, i.label), v: itemValue(i) }))
      .reduce<{ n: string; v: string }[]>((acc, x) => {
        const same = acc.find((y) => y.n === x.n);
        if (same) same.v = `${same.v}, ${x.v}`;
        else acc.push({ ...x });
        return acc;
      }, []),
    o: items.filter((i) => i.status === "unclear" && !i.edited && !i.excluded).map((i) => `${name(i.decision, i.label)}: ${itemValue(i)}`),
    x: items.filter((i) => i.excluded).map((i) => itemValue(i)),
  };
}

/** FNV-1a over the canonical brief, shown as 6 characters. Same brief → same code. */
export function signCode(p: SignPack): string {
  const s = JSON.stringify([p.t, p.r.map((x) => [x.n.toLowerCase(), x.v.toLowerCase()]), p.o.map((x) => x.toLowerCase()), p.x.map((x) => x.toLowerCase())]);
  let h = 0x811c9dc5;
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 0x01000193) >>> 0;
  }
  return h.toString(36).toUpperCase().padStart(6, "0").slice(-6);
}

export function signLink(origin: string, p: SignPack): string {
  return `${origin}/agree#${encodeURIComponent(JSON.stringify(p))}`;
}

export function readSignPack(hash: string): SignPack | null {
  try {
    const raw = hash.replace(/^#/, "");
    if (!raw) return null;
    const p = JSON.parse(decodeURIComponent(raw)) as SignPack;
    const strs = (a: unknown, n: number) => Array.isArray(a) && a.length <= n && a.every((x) => typeof x === "string" && x.length < 400);
    if (!p || typeof p.t !== "string" || !Array.isArray(p.r) || p.r.length > 40) return null;
    if (!p.r.every((x) => x && typeof x.n === "string" && typeof x.v === "string" && x.v.length < 400)) return null;
    if (!strs(p.o, 30) || !strs(p.x, 30)) return null;
    return { t: p.t.slice(0, 120), r: p.r, o: p.o, x: p.x };
  } catch {
    return null;
  }
}

export function agreeText(p: SignPack, name: string): string {
  const who = name.trim() ? ` — ${name.trim()}` : "";
  const open = p.o.length ? ` The ${p.o.length} open point${p.o.length > 1 ? "s" : ""} will be confirmed before work starts.` : "";
  return `I agree to the brief "${p.t}" (agreement code ${signCode(p)}).${open}${who}`;
}

/** Returns "match", "other" (a code for a different version) or "none" (no code found). */
export function verifyReply(r: Review, text: string): "match" | "other" | "none" {
  const m = text.match(/code\s*[:\-]?\s*([A-Z0-9]{6})\b/i) ?? text.match(/\b([A-Z0-9]{6})\b/);
  if (!m) return "none";
  return m[1].toUpperCase() === signCode(packFrom(r)) ? "match" : "other";
}
