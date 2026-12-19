// Brief and message templates (G3: the brief is filled by a template, not free text).
import type { Item, Question, Review } from "./types";
import { capitalise } from "./text";
import { TEMPLATES } from "./templates";

export const itemValue = (i: Item) => i.edited?.value ?? i.value;

export function briefMarkdown(r: Review): string {
  const tpl = TEMPLATES[r.template ?? "website"] ?? TEMPLATES.website;
  const settled = r.items.filter((i) => i.excluded);
  const conf = r.items.filter((i) => (i.status === "confirmed" || i.edited) && !i.excluded);
  const unc = r.items.filter((i) => i.status === "unclear" && !i.edited);
  const line = (i: Item) =>
    `| ${i.label} | ${capitalise(itemValue(i))}${i.edited ? " _(confirmed by you)_" : ""} | ${i.receipts.map((x) => `“${x.quote}”${x.from === "reply" ? " (reply)" : ""}`).join(" · ")} |`;
  const n = tpl.decisions.length;
  const out: string[] = [];
  out.push(`# Project brief — ${r.title}`, "");
  out.push(`Project type: **${tpl.name}**${r.version > 1 ? ` · version ${r.version} (after ${r.version - 1} client repl${r.version > 2 ? "ies" : "y"})` : ""}`, "");
  out.push(`Coverage across ${n} decisions: **${r.coverage.answered} answered · ${r.coverage.unclear} unclear · ${r.coverage.missing} missing**.`, "");
  out.push(`## Confirmed (${conf.length})`, "", "| Item | Value | Client's words |", "|---|---|---|", ...conf.map(line), "");
  if (settled.length) out.push(`## Not in this version (${settled.length})`, "", ...settled.map((i) => `- **${capitalise(i.value)}** — ${i.receipts.map((x) => `“${x.quote}”`).join(" · ")}`), "");
  out.push(`## Unclear (${unc.length})`, "", "| Item | Value | Client's words |", "|---|---|---|", ...unc.map(line), "");
  out.push(`## To be confirmed (${r.gaps.length})`, "", ...r.gaps.map((g) => `- **${g.label}** — ${g.note || "To be confirmed with the client."}`), "");
  out.push(`## Questions for the client`, "", ...r.questions.map((q, k) => `${k + 1}. ${q.text} _(priority ${q.score})_`), "");
  out.push("---", `_Made with Plainsight. Every Confirmed and Unclear item quotes the client's own words._`);
  return out.join("\n");
}

/** Hinglish versions of the standard questions, keyed by the English text. */
const HINGLISH_Q: [RegExp, string][] = [
  [/^What counts as “done” for you, and how many rounds of changes are included\?$/, "Aapke liye kaam “done” kab maana jayega, aur kitne rounds ke changes included hain?"],
  [/^Who will provide the menu text, prices and photos\?$/, "Menu ka text, prices aur photos kaun dega?"],
  [/^Who will provide the text and photos for each page\?$/, "Har page ka text aur photos kaun dega?"],
  [/^Do you want (.+) in this first version, or later\?$/, "Kya $1 pehle version mein chahiye, ya baad mein?"],
  [/^What exact date do you need it live by\?$/, "Aapko yeh kis exact date tak live chahiye?"],
  [/^When do you need this live\? An exact date helps\.$/, "Yeh kab tak live chahiye? Ek exact date bata dein."],
  [/^Could you share a budget range\?$/, "Kya aap ek budget range bata sakte hain?"],
  [/^What budget range do you have in mind\?$/, "Aapka budget range kya hai?"],
  [/^Do you already have hosting and a domain name\?$/, "Kya aapke paas pehle se hosting aur domain hai?"],
  [/^Who will buy and manage the hosting and domain\?$/, "Hosting aur domain kaun lega aur manage karega?"],
  [/^Will you need support after launch, and for how long\?$/, "Launch ke baad support chahiye? Kitne time ke liye?"],
  [/^How long should support last after launch, and what does it cover\?$/, "Launch ke baad support kitne time tak, aur usme kya cover hoga?"],
  [/^Could you share 2–3 websites whose look you like\?$/, "Kya aap 2–3 websites bata sakte hain jinka look aapko pasand hai?"],
  [/^Do you have a style in mind\? 2–3 websites whose look you like would help\.$/, "Koi style dimaag mein hai? 2–3 websites jinka look pasand ho, bata dein."],
  [/^How many pages do you need, and which ones\?$/, "Kitne pages chahiye, aur kaun-kaun se?"],
  [/^Which features must the first version have\?$/, "Pehle version mein kaun se features zaroori hain?"],
  [/^What exactly should be built — a website, an app, or something else\?$/, "Exactly kya banana hai — website, app, ya kuch aur?"],
];

/** Hindi (Devanagari) versions of the standard questions. */
const HINDI_Q: [RegExp, string][] = [
  [/^What counts as “done” for you, and how many rounds of changes are included\?$/, "आपके लिए काम “पूरा” कब माना जाएगा, और कितने राउंड के बदलाव शामिल हैं?"],
  [/^Who will provide the menu text, prices and photos\?$/, "मेनू का टेक्स्ट, कीमतें और फोटो कौन देगा?"],
  [/^Who will provide the text and photos for each page\?$/, "हर पेज का टेक्स्ट और फोटो कौन देगा?"],
  [/^Do you want (.+) in this first version, or later\?$/, "क्या $1 पहले वर्ज़न में चाहिए, या बाद में?"],
  [/^What exact date do you need it live by\?$/, "आपको यह किस तारीख तक लाइव चाहिए?"],
  [/^When do you need this live\? An exact date helps\.$/, "यह कब तक लाइव चाहिए? एक तारीख बता दें।"],
  [/^Could you share a budget range\?$/, "क्या आप बजट की एक रेंज बता सकते हैं?"],
  [/^What budget range do you have in mind\?$/, "आपका बजट कितना है?"],
  [/^Do you already have hosting and a domain name\?$/, "क्या आपके पास पहले से होस्टिंग और डोमेन है?"],
  [/^Who will buy and manage the hosting and domain\?$/, "होस्टिंग और डोमेन कौन लेगा और संभालेगा?"],
  [/^Will you need support after launch, and for how long\?$/, "लॉन्च के बाद सपोर्ट चाहिए? कितने समय के लिए?"],
  [/^Could you share 2–3 websites whose look you like\?$/, "क्या आप 2–3 वेबसाइट बता सकते हैं जिनका लुक आपको पसंद है?"],
  [/^Do you have a style in mind\? 2–3 websites whose look you like would help\.$/, "कोई स्टाइल पसंद है? 2–3 वेबसाइट बता दें जिनका लुक अच्छा लगे।"],
  [/^How many pages do you need, and which ones\?$/, "कितने पेज चाहिए, और कौन-कौन से?"],
  [/^Which features must the first version have\?$/, "पहले वर्ज़न में कौन-से फ़ीचर ज़रूरी हैं?"],
  [/^What exactly should be built — a website, an app, or something else\?$/, "ठीक-ठीक क्या बनाना है — वेबसाइट, ऐप, या कुछ और?"],
];

export function toHindi(q: string): string {
  for (const [re, h] of HINDI_Q) if (re.test(q)) return q.replace(re, h);
  return toHinglish(q);
}

export function toHinglish(q: string): string {
  for (const [re, h] of HINGLISH_Q) if (re.test(q)) return q.replace(re, h);
  return q;
}

export function clientMessage(r: Review, qs: Question[]): string {
  const thing = r.items.find((i) => i.decision === 1)?.value.toLowerCase() ?? TEMPLATES[r.template ?? "website"]?.noun ?? "project";
  if (r.lang === "hindi") {
    return [
      `नमस्ते! ${thing} के बारे में संपर्क करने के लिए धन्यवाद। कोटेशन भेजने से पहले कुछ छोटे सवाल:`,
      "",
      ...qs.map((q, n) => `${n + 1}. ${toHindi(q.text)}`),
      "",
      "धन्यवाद!",
    ].join("\n");
  }
  if (r.lang === "hinglish") {
    return [
      `Hi! ${capitalise(thing)} ke baare mein message karne ke liye thanks. Quote bhejne se pehle kuch chhote sawaal:`,
      "",
      ...qs.map((q, n) => `${n + 1}. ${toHinglish(q.text)}`),
      "",
      "Thank you!",
    ].join("\n");
  }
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
