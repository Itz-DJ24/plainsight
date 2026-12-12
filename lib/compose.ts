// Brief and message templates (G3: the brief is filled by a template, not free text).
import type { Item, Question, Review } from "./types";
import { capitalise } from "./text";

export const itemValue = (i: Item) => i.edited?.value ?? i.value;

export function briefMarkdown(r: Review): string {
  const conf = r.items.filter((i) => i.status === "confirmed");
  const unc = r.items.filter((i) => i.status === "unclear");
  const line = (i: Item) =>
    `| ${i.label} | ${capitalise(itemValue(i))}${i.edited ? " _(edited by you)_" : ""} | ${i.receipts.map((x) => `“${x.quote}”`).join(" · ")} |`;
  const out: string[] = [];
  out.push(`# Project brief — ${r.title}`, "");
  out.push(
    `Coverage across 10 decisions: **${r.coverage.answered} answered · ${r.coverage.unclear} unclear · ${r.coverage.missing} missing**.`,
    "",
  );
  out.push(`## Confirmed (${conf.length})`, "", "| Item | Value | Client's words |", "|---|---|---|", ...conf.map(line), "");
  out.push(`## Unclear (${unc.length})`, "", "| Item | Value | Client's words |", "|---|---|---|", ...unc.map(line), "");
  out.push(`## Missing (${r.gaps.length})`, "", ...r.gaps.map((g) => `- **${g.label}** — ${g.note}`), "");
  out.push(`## Questions for the client`, "", ...r.questions.map((q, n) => `${n + 1}. ${q.text} _(priority ${q.score})_`), "");
  out.push("---", `_Made with Plainsight. Every Confirmed and Unclear item quotes the client's own words._`);
  return out.join("\n");
}

export function clientMessage(r: Review, qs: Question[]): string {
  const thing = r.items.find((i) => i.decision === 1)?.value.toLowerCase() ?? "project";
  return [
    `Hi! Thanks for reaching out about the ${thing}. Before I share a quote, a few quick questions:`,
    "",
    ...qs.map((q, n) => `${n + 1}. ${q.text}`),
    "",
    "Thanks!",
  ].join("\n");
}

export function questionsMarkdown(qs: Question[]): string {
  return qs.map((q, n) => `${n + 1}. ${q.text} — _${q.category} ${q.impact} × ${q.status} ${q.uncertainty} = ${q.score}_`).join("\n");
}
