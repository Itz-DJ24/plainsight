// Project-type templates. Each template is a list of decisions with its own names and questions.
// Core decisions 1–10 reuse the shared extractor; 11–20 are template-specific rules (lib/extras.ts).
import type { BuiltInTemplateId, Category, DecisionId, Item, TemplateId } from "./types";

export interface TDecision {
  id: DecisionId;
  name: string;
  short: string;
  category: Category;
  gap?: string; // label when missing
  note?: string; // one-line note when missing
  ask?: string; // question when missing
  askUnclear?: string; // question when unclear
}

export interface Template {
  id: TemplateId;
  base?: BuiltInTemplateId; // custom templates: the built-in they started from
  name: string;
  noun: string; // "website", "app" …
  decisions: TDecision[];
}

const core = {
  deliverable: { id: 1, name: "Deliverable type", short: "Deliverable", category: "Scope" },
  pages: { id: 2, name: "Pages / screens", short: "Pages", category: "Scope" },
  features: { id: 3, name: "Core features", short: "Features", category: "Scope" },
  content: { id: 4, name: "Content & assets owner", short: "Content & assets", category: "Content" },
  design: { id: 5, name: "Design direction", short: "Design", category: "Style" },
  deadline: { id: 6, name: "Deadline", short: "Deadline", category: "Time" },
  budget: { id: 7, name: "Budget", short: "Budget", category: "Money" },
  hosting: { id: 8, name: "Hosting & domain", short: "Hosting & domain", category: "Platform" },
  done: { id: 9, name: "Definition of done & revisions", short: "Done & revisions", category: "Scope" },
  support: { id: 10, name: "Support after launch", short: "Support", category: "Platform" },
} satisfies Record<string, TDecision>;

export const TEMPLATES: Record<BuiltInTemplateId, Template> = {
  website: {
    id: "website",
    name: "Website",
    noun: "website",
    decisions: [core.deliverable, core.pages, core.features, core.content, core.design, core.deadline, core.budget, core.hosting, core.done, core.support],
  },
  app: {
    id: "app",
    name: "Mobile app",
    noun: "app",
    decisions: [
      { ...core.deliverable, name: "App type", short: "App type", ask: "What kind of app is it — what should it let people do?" },
      { id: 11, name: "Platforms", short: "Platforms", category: "Scope", gap: "Platforms", note: "Android, iOS, or both?", ask: "Should the app be on Android, iOS, or both?", askUnclear: "Which platforms exactly — Android, iOS, or both?" },
      { ...core.pages, name: "Screens & flows", short: "Screens", gap: "Screens & flows", note: "Which screens, and how many?", ask: "Which screens does the app need?", askUnclear: "Which screens exactly, and how many?" },
      core.features,
      { id: 12, name: "Accounts & user data", short: "Accounts", category: "Scope", gap: "Accounts & user data", note: "Do users log in? What is stored?", ask: "Do users need to sign up or log in, and what data do you store about them?", askUnclear: "How should sign-up and login work (phone OTP, email, Google)?" },
      { ...core.content, gap: "Text, images & data", note: "Who supplies them?", ask: "Who will provide the text, images and data inside the app?" },
      { ...core.design, ask: "Do you have a style in mind? 2–3 apps whose look you like would help.", askUnclear: "Could you share 2–3 apps whose look you like?" },
      core.deadline,
      core.budget,
      { ...core.hosting, name: "Store publishing & backend", short: "Store & backend", gap: "Store publishing & backend", note: "Who publishes it and runs the server?", ask: "Who will publish the app on the Play Store / App Store, and who runs the backend?", askUnclear: "Who owns the store accounts and the backend server?" },
      core.done,
      core.support,
    ],
  },
  logo: {
    id: "logo",
    name: "Logo & branding",
    noun: "logo",
    decisions: [
      { ...core.deliverable, name: "Deliverables", short: "Deliverables", gap: "Deliverables", note: "Logo only, or a full brand kit?", ask: "Is this just the logo, or a full brand kit (colours, fonts, business card, social templates)?" },
      { id: 13, name: "Brand name & tagline", short: "Name & tagline", category: "Content", gap: "Brand name & tagline", note: "The exact name to design.", ask: "What is the exact brand name, and is there a tagline?", askUnclear: "Is the name final, and should the tagline appear in the logo?" },
      { ...core.done, name: "Concepts & revision rounds", short: "Concepts & rounds", gap: "Concepts & revision rounds", note: "How many concepts and rounds?", ask: "How many initial concepts would you like, and how many rounds of changes?", askUnclear: "How many concepts, and how many rounds of changes are included?" },
      { ...core.design, name: "Style direction", short: "Style", ask: "Any style in mind? 2–3 logos or brands you like would help.", askUnclear: "Could you share 2–3 logos or brands whose style you like?" },
      { id: 14, name: "Colours", short: "Colours", category: "Style", gap: "Colours", note: "Any colours to use or avoid?", ask: "Are there colours you want to use or avoid?", askUnclear: "Which exact colours — any shades or brand colours to match?" },
      { id: 15, name: "File formats & usage", short: "Files & usage", category: "Scope", gap: "File formats & usage", note: "Where will it be used?", ask: "Where will the logo be used (print, signage, social media), and which files do you need (SVG, PNG, PDF)?", askUnclear: "Which file formats do you need, and for which uses?" },
      core.deadline,
      core.budget,
      { id: 16, name: "Ownership & rights", short: "Rights", category: "Money", gap: "Ownership & rights", note: "Who owns the final files?", ask: "Should full ownership and the source files be handed over at the end?", askUnclear: "Do you need full rights and the editable source files?" },
    ],
  },
  ecommerce: {
    id: "ecommerce",
    name: "E-commerce store",
    noun: "online store",
    decisions: [
      { ...core.deliverable, name: "Store type", short: "Store type", ask: "What kind of store is it — what will you sell, and to whom?" },
      core.pages,
      { id: 17, name: "Product count & catalogue", short: "Catalogue", category: "Scope", gap: "Product count & catalogue", note: "How many products at launch?", ask: "Roughly how many products will you list at launch, and do they have sizes or variants?", askUnclear: "How many products exactly, and do they have variants?" },
      { id: 18, name: "Payments", short: "Payments", category: "Scope", gap: "Payments", note: "UPI, cards, cash on delivery?", ask: "Which payment options do you need — UPI, cards, cash on delivery?", askUnclear: "Which payment methods exactly (UPI, cards, COD), and do you have a payment gateway account?" },
      { id: 19, name: "Shipping & delivery", short: "Shipping", category: "Platform", gap: "Shipping & delivery", note: "Where do you deliver, and how?", ask: "Where will you deliver, and who handles shipping?", askUnclear: "Which areas do you deliver to, and through which courier?" },
      { ...core.content, name: "Product content & photos", short: "Product content", gap: "Product content & photos", note: "Who writes descriptions and shoots photos?", ask: "Who will provide product descriptions, prices and photos?" },
      core.design,
      core.deadline,
      core.budget,
      { ...core.hosting, name: "Hosting, domain & platform", short: "Platform", gap: "Hosting, domain & platform", note: "Shopify, WooCommerce or custom?", ask: "Do you have a preferred platform (Shopify, WooCommerce, custom), and a domain?", askUnclear: "Which platform should the store run on, and who owns the domain?" },
      { id: 20, name: "Admin & order handling", short: "Admin", category: "Scope", gap: "Admin & order handling", note: "Who manages orders and stock?", ask: "Who will manage orders and stock, and what do they need to see?", askUnclear: "What should the admin side let you do — orders, stock, refunds?" },
      core.done,
      core.support,
    ],
  },
};

export const TEMPLATE_LIST: Template[] = [TEMPLATES.website, TEMPLATES.app, TEMPLATES.logo, TEMPLATES.ecommerce];

const CUSTOM: Record<string, Template> = {};

/** Custom templates live in the browser; the app registers them on load. */
export function registerTemplates(list: Template[]) {
  for (const k of Object.keys(CUSTOM)) delete CUSTOM[k];
  for (const t of list) if (t.id.startsWith("custom-") && t.decisions.length) CUSTOM[t.id] = t;
}

export function getTemplate(id: string | undefined | null): Template {
  if (!id) return TEMPLATES.website;
  return (TEMPLATES as Record<string, Template>)[id] ?? CUSTOM[id] ?? TEMPLATES[(id.startsWith("custom-") ? "website" : id) as BuiltInTemplateId] ?? TEMPLATES.website;
}

export function allTemplates(): Template[] {
  return [...TEMPLATE_LIST, ...Object.values(CUSTOM)];
}

/** The built-in a template is based on (used when the server needs a template it knows). */
export function baseOf(id: TemplateId): BuiltInTemplateId {
  if (!id.startsWith("custom-")) return id as BuiltInTemplateId;
  return CUSTOM[id]?.base ?? "website";
}

export function templateDecision(t: TemplateId, id: number): TDecision | undefined {
  return getTemplate(t).decisions.find((d) => d.id === id);
}

/** Every decision any built-in template knows, for the editor. */
export function decisionPool(): TDecision[] {
  const seen = new Map<number, TDecision>();
  for (const t of TEMPLATE_LIST) for (const d of t.decisions) if (!seen.has(d.id)) seen.set(d.id, d);
  return [...seen.values()].sort((a, b) => a.id - b.id);
}

/** Pick a template from the request by code (no AI): deliverable words first, then context. */
export function detectTemplate(text: string, items: Item[]): BuiltInTemplateId {
  const deliv = items.filter((i) => i.decision === 1).map((i) => i.value.toLowerCase()).join(" | ");
  const t = text.toLowerCase();
  const shop = /\b(e-?commerce|online (?:store|shop)|shopify|woocommerce|sell (?:\w+ ){0,3}online|online (?:dukaan|dukan)|products? (?:catalog(?:ue)?|listing)|add to cart|shopping cart)\b/;
  const app = /\b(mobile app|android app|ios app|app\b|play ?store|app ?store)/;
  const logo = /\b(logo|brand identity|branding|brand kit)\b/;
  const site = /\b(website|web site|site|landing page|webpage|web ?app)\b/;
  if (shop.test(deliv) || shop.test(t)) return "ecommerce";
  if (app.test(deliv) && !site.test(deliv)) return "app";
  if (logo.test(deliv) && !site.test(deliv) && !app.test(deliv)) return "logo";
  if (!deliv && logo.test(t) && !site.test(t)) return "logo";
  if (!deliv && /\b(app|android|ios)\b/.test(t) && !site.test(t)) return "app";
  return "website";
}
