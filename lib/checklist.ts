import type { Category, DecisionId } from "./types";

export interface Decision {
  id: DecisionId;
  name: string;
  short: string;
  category: Category;
}

/** The 10-point Decision Checklist. Impact comes from the category. */
export const CHECKLIST: Decision[] = [
  { id: 1, name: "Deliverable type", short: "Deliverable", category: "Scope" },
  { id: 2, name: "Pages / screens", short: "Pages", category: "Scope" },
  { id: 3, name: "Core features", short: "Features", category: "Scope" },
  { id: 4, name: "Content & assets owner", short: "Content & assets", category: "Content" },
  { id: 5, name: "Design direction", short: "Design", category: "Style" },
  { id: 6, name: "Deadline", short: "Deadline", category: "Time" },
  { id: 7, name: "Budget", short: "Budget", category: "Money" },
  { id: 8, name: "Hosting & domain", short: "Hosting & domain", category: "Platform" },
  { id: 9, name: "Definition of done & revisions", short: "Done & revisions", category: "Scope" },
  { id: 10, name: "Support after launch", short: "Support", category: "Platform" },
];

export const IMPACT: Record<Category, number> = {
  Scope: 3,
  Time: 3,
  Money: 2,
  Content: 2,
  Platform: 1,
  Style: 1,
};

/** Tie-break order when two questions have the same score. */
export const CATEGORY_ORDER: Category[] = ["Scope", "Time", "Money", "Content", "Platform", "Style"];

export const UNCERTAINTY = { missing: 2, unclear: 1 } as const;

export function decision(id: number): Decision {
  const d = CHECKLIST.find((x) => x.id === id);
  if (!d) throw new Error(`Unknown decision ${id}`);
  return d;
}
