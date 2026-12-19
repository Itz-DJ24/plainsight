// Orchestrates one review: mask → rules + AI proposals → engine.
import type { Mode, Proposal, Review, TemplateId } from "./types";
import { asciiDigits, detectLang, maskPersonal } from "./text";
import { rulesExtract } from "./rules";
import { extrasExtract } from "./extras";
import { runEngine } from "./engine";

export type AiExtractor = (text: string) => Promise<{ proposals: Proposal[]; model: string; fallback: boolean } | null>;

export interface ReviewOpts {
  mask: boolean;
  ai?: AiExtractor | null;
  template?: TemplateId;
}

async function propose(text: string, ai: AiExtractor | null | undefined) {
  const rules = [...rulesExtract(text), ...extrasExtract(text)];
  let mode: Mode = "rules";
  let model: string | null = null;
  let aiProps: Proposal[] = [];
  const notes: string[] = [];
  if (ai) {
    try {
      const res = await ai(text);
      if (res) {
        aiProps = res.proposals;
        model = res.model;
        mode = res.fallback ? "ai-fallback" : "ai";
      } else notes.push("AI was unavailable, so this review used rules only.");
    } catch (e) {
      const why = (e as Error).message;
      notes.push(`The AI was skipped this time${why ? ` (${why})` : ""}, so the rules finished the review. Results are complete; Missing items are marked “not checked by AI”.`);
    }
  } else notes.push("No AI key is configured, so this review used rules only.");
  return { proposals: [...rules, ...aiProps], mode, model, notes };
}

export async function review(raw: string, opts: ReviewOpts): Promise<Review> {
  const masked = opts.mask ? maskPersonal(raw) : { text: raw, count: 0 };
  const text = asciiDigits(masked.text.trim());
  const lang = detectLang(text);
  const p = await propose(text, opts.ai);
  if (lang !== "en") p.notes.push(lang === "hindi" ? "Hindi request: checked with Hindi word lists; questions are written in Hinglish." : "Hinglish request: checked with Hinglish word lists; the client message is in Hinglish.");
  return runEngine({ text, ...p, masked: opts.mask, maskedCount: masked.count, template: opts.template, lang });
}

/**
 * Answer loop: the client's reply is appended to the request and the whole conversation is checked again.
 * Quotes from the reply are tagged "reply"; a clearer later answer settles an earlier Unclear item.
 */
export async function reply(
  prev: { text: string; replies?: string[]; template: TemplateId; version: number; id: string; replyFrom?: number },
  raw: string,
  opts: ReviewOpts,
): Promise<Review> {
  const masked = opts.mask ? maskPersonal(raw) : { text: raw, count: 0 };
  const answer = asciiDigits(masked.text.trim());
  const original = prev.replyFrom !== undefined ? prev.text.slice(0, prev.replyFrom).trimEnd() : prev.text;
  const replies = [...(prev.replies ?? []), answer];
  const sep = "\n\n";
  const text = original + sep + replies.join(sep);
  const replyFrom = original.length + sep.length;
  const lang = detectLang(original);
  const p = await propose(text, opts.ai);
  return runEngine({
    text,
    ...p,
    masked: opts.mask,
    maskedCount: masked.count,
    template: prev.template,
    lang,
    replyFrom,
    replies,
    version: prev.version + 1,
    parentId: prev.id,
  });
}
