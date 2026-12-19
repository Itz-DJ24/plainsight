"use client";
// Browser-only storage. No account, no database.
import type { Review } from "./types";

const REVIEWS = "plainsight.reviews.v1";
const SETTINGS = "plainsight.settings.v1";
const SELECTION = "plainsight.selection.v1";

export interface Settings {
  mask: boolean;
  mode: "auto" | "rules";
}
export const DEFAULT_SETTINGS: Settings = { mask: true, mode: "auto" };

function read<T>(k: string, fallback: T): T {
  try {
    const v = localStorage.getItem(k);
    return v ? (JSON.parse(v) as T) : fallback;
  } catch {
    return fallback;
  }
}
function write(k: string, v: unknown) {
  try {
    localStorage.setItem(k, JSON.stringify(v));
    window.dispatchEvent(new Event("plainsight:store"));
  } catch {
    /* storage full or blocked: keep working in memory */
  }
}

/** Reviews saved by older versions lack template/version fields: fill them in. */
function migrate(r: Review): Review {
  if (r.template && r.allItems) return r;
  return { ...r, template: r.template ?? "website", templateAuto: r.templateAuto ?? "website", allItems: r.allItems ?? r.items, lang: r.lang ?? "en", version: r.version ?? 1 };
}

export const getReviews = () => {
  const all = read<Review[]>(REVIEWS, []);
  return Array.isArray(all) ? all.filter((r) => r && typeof r === "object" && Array.isArray(r.items)).map(migrate) : [];
};
export const getReview = (id: string) => getReviews().find((r) => r.id === id) ?? null;
export function saveReview(r: Review) {
  const all = getReviews().filter((x) => x.id !== r.id);
  write(REVIEWS, [r, ...all].slice(0, 50));
}
export const deleteReview = (id: string) => write(REVIEWS, getReviews().filter((r) => r.id !== id));
export const clearReviews = () => write(REVIEWS, []);
export const getSettings = () => ({ ...DEFAULT_SETTINGS, ...read<Partial<Settings>>(SETTINGS, {}) });
export const saveSettings = (s: Settings) => write(SETTINGS, s);
export function clearAll() {
  try {
    localStorage.removeItem(REVIEWS);
    localStorage.removeItem(SETTINGS);
    localStorage.removeItem(SELECTION);
    window.dispatchEvent(new Event("plainsight:store"));
  } catch {
    /* ignore */
  }
}
export function getSelection(id: string): string[] | null {
  return read<Record<string, string[]>>(SELECTION, {})[id] ?? null;
}
export function saveSelection(id: string, ids: string[]) {
  const all = read<Record<string, string[]>>(SELECTION, {});
  all[id] = ids;
  write(SELECTION, all);
}

const RATES = "plainsight.rates.v1";
export function getRates<T extends object>(fallback: T): T {
  const r = read<Partial<T>>(RATES, {});
  const out = { ...fallback };
  for (const k of Object.keys(fallback) as (keyof T)[]) {
    const v = r[k];
    if (typeof v === "number" && Number.isFinite(v) && v >= 0) out[k] = v as T[keyof T];
  }
  return out;
}
export const saveRates = (r: object) => write(RATES, r);

// Custom project types made in the template editor.
import type { Template } from "./templates";
import { registerTemplates } from "./templates";
const CUSTOM_T = "plainsight.templates.v1";
export function getCustomTemplates(): Template[] {
  const list = read<Template[]>(CUSTOM_T, []);
  return Array.isArray(list) ? list.filter((t) => t && typeof t.id === "string" && t.id.startsWith("custom-") && Array.isArray(t.decisions)) : [];
}
export function loadCustomTemplates() {
  registerTemplates(getCustomTemplates());
}
export function saveCustomTemplates(list: Template[]) {
  registerTemplates(list);
  write(CUSTOM_T, list);
}

// Corrections you made (learning from edits).
import { addTo, type Correction } from "./learn";
const LEARN = "plainsight.corrections.v1";
export function getCorrections(): Correction[] {
  const l = read<Correction[]>(LEARN, []);
  return Array.isArray(l) ? l : [];
}
export function addCorrection(c: Correction) {
  write(LEARN, addTo(getCorrections(), c));
}
export function removeCorrection(i: number) {
  const l = getCorrections();
  l.splice(i, 1);
  write(LEARN, l);
}
export function clearCorrections() {
  write(LEARN, []);
}
