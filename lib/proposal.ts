// Proposal: the quote and the checked brief as a client-ready document. Pure, so it can be tested.
import type { Review } from "./types";
import { buildQuote, inr, type Rates } from "./quote";
import { capitalise } from "./text";
import { TEMPLATES } from "./templates";

export interface ProposalSettings {
  studio: string;
  client: string;
  gst: boolean;
  gstRate: number; // percent
  milestones: number[]; // percents, should add to 100
  validDays: number;
}

export const DEFAULT_PROPOSAL: ProposalSettings = { studio: "", client: "", gst: false, gstRate: 18, milestones: [40, 40, 20], validDays: 14 };

export interface ProposalDoc {
  title: string;
  type: string;
  scope: string[];
  notIncluded: string[];
  assumptions: string[];
  toConfirm: string[];
  lines: { label: string; amount: number }[];
  subtotal: number;
  gst: number;
  total: number;
  schedule: { label: string; percent: number; amount: number }[];
  terms: string[];
  milestonesOk: boolean;
}

const MILESTONE_NAMES = ["On signing", "On design approval", "On launch", "Final", "Extra"];

export function buildProposal(r: Review, rates: Rates, s: ProposalSettings): ProposalDoc {
  const q = buildQuote(r, rates);
  const subtotal = q.total;
  const gst = s.gst ? Math.round((subtotal * s.gstRate) / 100) : 0;
  const total = subtotal + gst;
  const ms = s.milestones.filter((m) => m > 0);
  const sum = ms.reduce((a, b) => a + b, 0);
  let given = 0;
  const schedule = ms.map((p, k) => {
    const amount = k === ms.length - 1 ? total - given : Math.round((total * p) / 100);
    given += amount;
    return { label: ms.length === 1 ? "On signing" : k === ms.length - 1 ? "On launch" : MILESTONE_NAMES[k], percent: p, amount };
  });
  const scope = r.items
    .filter((i) => i.decision !== null && (i.status === "confirmed" || i.edited) && !i.excluded)
    .map((i) => `${i.label}: ${capitalise(i.edited?.value ?? i.value)}`);
  return {
    title: r.title,
    type: (TEMPLATES[r.template] ?? TEMPLATES.website).name,
    scope,
    notIncluded: q.notIncluded,
    assumptions: q.assumptions,
    toConfirm: q.toConfirm,
    lines: q.lines.map((l) => ({ label: l.qty > 1 ? `${l.label} (${l.qty} × ${inr(l.rate)})` : l.label, amount: l.amount })),
    subtotal,
    gst,
    total,
    schedule,
    terms: [
      ...q.terms,
      `This proposal is valid for ${s.validDays} days.`,
      "Work outside the scope above is quoted separately before it starts.",
    ],
    milestonesOk: sum === 100,
  };
}
