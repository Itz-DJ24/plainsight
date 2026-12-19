// Shared types for the Plainsight pipeline.

export type Status = "confirmed" | "unclear" | "missing";
export type Category = "Scope" | "Time" | "Money" | "Content" | "Platform" | "Style";
/** 1–10 are the core decisions; 11+ are template-specific decisions. */
export type DecisionId = number;
export type BuiltInTemplateId = "website" | "app" | "logo" | "ecommerce";
/** A built-in template, or a custom one ("custom-…") made in the template editor. */
export type TemplateId = BuiltInTemplateId | `custom-${string}`;
export type Lang = "en" | "hinglish" | "hindi";
export type Source = "rules" | "ai";
export type Mode = "ai" | "ai-fallback" | "rules";

/** A phrase found in the request text, with its exact position. */
export interface Receipt {
  quote: string; // copied from the request text, never generated
  start: number;
  end: number;
  sentence: number; // 1-based sentence index
  match: "exact" | "approximate";
  from?: "request" | "reply"; // which message the quote came from (answer loop)
}

/** One requirement-like item shown to the user. */
export interface Item {
  id: string;
  decision: DecisionId | null; // null = context item (e.g. who the client is)
  label: string; // field name, e.g. "Page", "Deadline"
  value: string; // copied from the receipt quote (G1)
  status: Exclude<Status, "missing">;
  receipts: Receipt[];
  reasons: string[]; // why this label, in plain words
  source: Source;
  edited?: { value: string; at: string };
  excluded?: boolean; // client said "not in this version"
}

/** A checklist decision with nothing in the request. */
export interface Gap {
  id: string;
  decision: DecisionId;
  label: string;
  note: string;
  checkedBy: Mode; // in rules-only mode a gap is "not checked by AI"
}

export interface Question {
  id: string;
  text: string;
  decision: DecisionId;
  status: Exclude<Status, "confirmed">;
  impact: number;
  uncertainty: number;
  score: number;
  category: Category;
  basis: string; // the quote or the missing decision it comes from
  itemId?: string;
}

export interface Coverage {
  answered: number;
  unclear: number;
  missing: number;
  byDecision: Record<number, Status>;
}

export interface DroppedProposal {
  label: string;
  value: string;
  quote: string;
  reason: string;
}

export interface Review {
  id: string;
  createdAt: string;
  title: string;
  text: string; // the text that was analysed (masked if masking was on)
  masked: boolean;
  maskedCount: number;
  wordCount: number;
  sentences: string[];
  mode: Mode;
  model: string | null;
  items: Item[];
  gaps: Gap[];
  questions: Question[];
  coverage: Coverage;
  dropped: DroppedProposal[];
  proposedByAi: number;
  notes: string[];
  template: TemplateId;
  templateAuto: TemplateId; // what detection picked
  allItems: Item[]; // items for every template; `items` is the view for `template`
  lang: Lang;
  version: number; // 1 = first request, 2+ = after client replies
  parentId?: string;
  replyFrom?: number; // offset in `text` where the client's reply starts
  replies?: string[];
  conflicts?: Conflict[]; // an answer that changed an earlier confirmed value
  signedAt?: string; // the freelancer marked this brief as agreed (scope tracking starts here)
}

export interface Conflict {
  decision: DecisionId;
  label: string;
  before: string;
  after: string;
  beforeQuote: string;
  afterQuote: string;
}

/** What the extractor (rules or AI) proposes before the Receipt Check. */
export interface Proposal {
  decision: DecisionId | null;
  label: string;
  value: string;
  quote: string;
  hedged?: boolean;
  why?: string; // rules can explain why an item is Unclear
  source: Source;
}
