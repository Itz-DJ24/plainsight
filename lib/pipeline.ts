// Orchestrates one review: mask → rules + AI proposals → engine.
import type { Mode, Proposal, Review } from "./types";
import { maskPersonal } from "./text";
import { rulesExtract } from "./rules";
import { runEngine } from "./engine";

export type AiExtractor = (text: string) => Promise<{ proposals: Proposal[]; model: string; fallback: boolean } | null>;

export async function review(raw: string, opts: { mask: boolean; ai?: AiExtractor | null }): Promise<Review> {
  const masked = opts.mask ? maskPersonal(raw) : { text: raw, count: 0 };
  const text = masked.text.trim();
  const rules = rulesExtract(text);
  let mode: Mode = "rules";
  let model: string | null = null;
  let ai: Proposal[] = [];
  const notes: string[] = [];
  if (opts.ai) {
    try {
      const res = await opts.ai(text);
      if (res) {
        ai = res.proposals;
        model = res.model;
        mode = res.fallback ? "ai-fallback" : "ai";
      } else notes.push("AI was unavailable, so this review used rules only.");
    } catch {
      notes.push("AI was unavailable, so this review used rules only.");
    }
  } else notes.push("No AI key is configured, so this review used rules only.");
  return runEngine({ text, proposals: [...rules, ...ai], mode, model, masked: opts.mask, maskedCount: masked.count, notes });
}
