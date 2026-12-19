// Rules extractor: a deterministic baseline that proposes items with exact quotes.
// It runs on every review. In AI mode the model's proposals are added on top.
import type { DecisionId, Proposal } from "./types";
import { segment } from "./text";

export const HEDGE = /\b(maybe|might|possibly|perhaps|later|in (?:the )?future|eventually|if possible|nice to have|optional(?:ly)?|not sure|someday|down the line|phase 2|could also|shayad|shaayad|ho sake to|dekhte hain|baad (?:mein|me|main)|abhi nahi|zaroori nahi)\b|(?<![\p{L}\p{M}])(?:शायद|बाद में|देखते हैं)(?![\p{L}\p{M}])/iu;

export const VAGUE_WORDS = [
  "modern", "simple", "clean", "minimal", "minimalist", "elegant", "professional", "attractive", "beautiful", "sleek",
  "premium", "fresh", "cool", "colourful", "colorful", "stylish", "trendy", "catchy", "eye-catching", "unique",
  "good-looking", "classy", "luxurious", "fancy", "vibrant", "aesthetic", "nice", "good", "great", "amazing", "awesome",
  "quickly", "quick", "asap", "soon", "fast", "urgent", "urgently", "flexible", "reasonable", "affordable", "cheap",
  "few", "some", "several", "multiple", "many", "couple", "basic", "etc", "everything", "user-friendly", "responsive-ish",
  // Hinglish
  "jaldi", "achha", "accha", "acha", "sundar", "badhiya", "badiya", "mast", "thoda", "kuch", "sasta", "zabardast",
];
const VAGUE_RE = new RegExp(`\\b(${VAGUE_WORDS.map((w) => w.replace(/-/g, "\\-")).join("|")})\\b`, "i");

const VAGUE_DEV = /(?<![\p{L}\p{M}])(जल्दी|अच्छा|अच्छी|सुंदर|बढ़िया|सिंपल|मॉडर्न|सस्ता|कुछ)(?![\p{L}\p{M}])/u;

export function vagueWord(s: string): string | null {
  if (/nice to have/i.test(s)) return null;
  const m = VAGUE_RE.exec(s) ?? VAGUE_DEV.exec(s);
  return m ? m[1] : null;
}

const MONTH = "(?:jan(?:uary)?|feb(?:ruary)?|mar(?:ch)?|apr(?:il)?|may|june?|july?|aug(?:ust)?|sep(?:t(?:ember)?)?|oct(?:ober)?|nov(?:ember)?|dec(?:ember)?)";
const MONTH_HI = "(?:जनवरी|फ़रवरी|फरवरी|मार्च|अप्रैल|मई|जून|जुलाई|अगस्त|सितंबर|सितम्बर|अक्टूबर|अक्तूबर|नवंबर|नवम्बर|दिसंबर|दिसम्बर)";
export const CALENDAR_DATE = new RegExp(
  `\\b(?:\\d{1,2}(?:st|nd|rd|th)?\\s+(?:of\\s+)?${MONTH}\\b(?:\\s+\\d{4})?|${MONTH}\\s+\\d{1,2}(?:st|nd|rd|th)?\\b(?:,?\\s+\\d{4})?|\\d{1,2}[/.-]\\d{1,2}[/.-]\\d{2,4}|\\d{1,2}\\s+${MONTH_HI})`,
  "i",
);
export const MONEY_HI = /(?:₹\s?\d[\d,]*|\b\d[\d,]*(?:\.\d+)?\s?(?:रुपये|रुपए|हज़ार|हजार|लाख))/;
export const MONEY = /(?:₹|rs\.?|inr|\$|usd|€|£)\s?\d[\d,]*(?:\.\d+)?\s?(?:k|lakhs?|l|cr|crores?)?\b|\b\d[\d,]*(?:\.\d+)?\s?(?:k|lakhs?|crores?|rupees|rupaye|rupay|rs|inr|dollars|usd|hazaar|hazar|hajar)\b/i;
export const NUMBER = /\b(?:\d+|one|two|three|four|five|six|seven|eight|nine|ten|unlimited|do|teen|chaar|paanch)\b/i;
export const DURATION = /\b(?:\d+|one|two|three|four|six|twelve|ek|do|teen|chhe)\s+(?:days?|weeks?|months?|years?|din|hafte|mahine|mahina|saal)\b/i;
export const REFERENCE = /(https?:\/\/\S+|\b[\w-]+\.(?:com|in|co|org|io|net|app)\b\S*|\blike\s+[A-Z][\w&'.-]+|similar to\s+\S+|#[0-9a-f]{6}\b|\b(?:blue|green|red|white|black|yellow|orange|purple|pink|brown|beige|gold|grey|gray|pastel)\b)/i;

interface Hit {
  quote: string;
  start: number;
  value: string;
}

function* findAll(re: RegExp, text: string, valueGroup = 0, quoteGroup = 0): Generator<Hit> {
  const g = new RegExp(re.source, re.flags.includes("g") ? re.flags : re.flags + "g");
  let m: RegExpExecArray | null;
  while ((m = g.exec(text)) !== null) {
    if (m[0].length === 0) {
      g.lastIndex++;
      continue;
    }
    const quote = m[quoteGroup] ?? m[0];
    const offset = quoteGroup === 0 ? 0 : m[0].indexOf(quote);
    yield { quote, start: m.index + offset, value: (m[valueGroup] ?? m[0]).trim() };
  }
}

/** The clause (between , ; — and sentence ends) that contains position pos. */
export function clauseAt(text: string, pos: number): { text: string; start: number } {
  const sents = segment(text);
  const s = sents.find((x) => pos >= x.start && pos < x.end) ?? { text, start: 0, end: text.length };
  const rel = pos - s.start;
  const parts = s.text.split(/(?<=[,;—–:])\s+|\s+(?=—|–)/);
  let acc = 0;
  for (const p of parts) {
    const idx = s.text.indexOf(p, acc);
    if (rel >= idx && rel < idx + p.length) {
      const clean = p.replace(/^[—–\s]+|[,;.!?—–:\s]+$/g, "");
      const lead = p.indexOf(clean);
      return { text: clean, start: s.start + idx + lead };
    }
    acc = idx + p.length;
  }
  return { text: s.text.replace(/[.!?]+$/, ""), start: s.start };
}

const DELIVERABLE = /\b(e-?commerce (?:website|site|store)|online (?:store|shop)|shopify store|landing page|web ?app(?:lication)?|mobile app|android app|ios app|website|web site|webpage|dashboard|portal|chatbot|logo design|new logo|brand identity|app)\b|\b(?:make|design|create|need|want)\s+(?:me\s+)?(?:a|an|our|my)\s+(?:new\s+)?(logo)\b/gi;

const PAGE_NAMES = "home|landing|menu|about(?: us)?|contact(?: us)?|services?|gallery|blog|pricing|faq|shop|products?|checkout|login|team|careers|portfolio|testimonials|booking|events?|order";
const PAGE = new RegExp(`\\b(?:(?:a|an|the|our|one)\\s+)?(${PAGE_NAMES})\\s+(?:page|screen)s?\\b`, "gi");
const PAGE_LIST = new RegExp(`\\b((?:(?:${PAGE_NAMES}),\\s*)*(?:${PAGE_NAMES})\\s+(?:and|aur)\\s+(?:${PAGE_NAMES}))\\s+pages\\b`, "gi");
const PAGE_COUNT = /\b(\d+|one|two|three|four|five|six|seven|eight|nine|ten)[- ](?:page|screen)s?\b/gi;
const PAGE_VAGUE = /\b(?:a few|some|several|multiple|many|a couple of|few)\s+(?:pages|screens)\b/gi;

const FEATURE = /\b(?:(?:a|an|the|some)\s+)?(contact form|enquiry form|inquiry form|appointment booking|booking system|book (?:classes|appointments|tables|slots|sessions)|bookings?|online (?:orders?|ordering|payments?|booking)|pay online|payment gateway|payments?|shopping cart|cart|user accounts?|login|sign[- ]?up|search|live chat|chat|newsletter(?: signup)?|reviews|admin panel|inventory|notifications?|whatsapp (?:button|integration|chat)|google maps?|multi[- ]?language|blog)(?!\s+(?:page|screen))\b/gi;

const ASSET_FROM_CLIENT = /\b((?:we|i)(?:'ll|’ll| will| can| shall|'d|’d| would| already)?\s+(?:send|share|provide|give|supply|write|handle|take|have)\b[^.,;!?\n]{0,40}?\b(logo|brand ?kit|photos?|images|pictures|content|text|copy|menu|prices|videos?|product details|descriptions?))\b/gi;
const ASSET_NOUN_FIRST = /\b((content|text|copy|photos?|images|pictures|logo|descriptions?)\s+(?:we|i)(?:'ll|’ll| will| can| shall)?\s+(?:send|share|provide|give|supply|write)\b(?:[^.,;!?\n]{0,20}?\blater\b)?)/gi;
const ASSET_HINGLISH = /\b((logo|photos?|images|content|text|menu|prices|tasveer(?:en|ein)?|details)\s+(?:hum|main|mai|ham)\s+(?:bhej|de|likh|bana)\w*(?:\s+(?:denge|dege|dunga|dungi|lenge))?)/gi;
const ASSET_FROM_YOU = /\b(you(?:'ll|’ll| will| can| should| need to| have to)?\s+(?:write|create|provide|handle|source|take|arrange|prepare)\b[^.,;!?\n]{0,30}?\b(content|text|copy|photos?|images|pictures|logo))\b/gi;
export const CONTENT_NOUN = /\b(content|text|copy|photos?|images|pictures|menu|prices|videos?|product details|descriptions?)\b/i;

const DEADLINE_RELATIVE = /\b(?:(?:by|before|until|till)\s+)?(?:next week|this week|next month|this month|end of (?:the )?(?:week|month|year))\b|\b(?:agle hafte|is hafte|agle mahine|is mahine|kal|parso|(?:\d+|do|teen|ek) (?:din|hafte|mahine)(?: mein| me)?)(?: tak)?\b|\b(?:by|before|within|in|until|till)\s+(?:(?:\d+|one|two|three|four|a couple of)\s+(?:days?|weeks?|months?)|(?:monday|tuesday|wednesday|thursday|friday|saturday|sunday)|diwali|christmas|new year)\b/gi;
const DEADLINE_DATE = new RegExp(`\\b(?:(?:by|before|on|until|till)\\s+)?${CALENDAR_DATE.source}`, "gi");
const DEADLINE_GENERIC = /\b(asap|as soon as possible|urgently|urgent|quickly|right away|immediately|soon|jaldi(?: se)?|turant)\b/gi;

const BUDGET_AMOUNT = new RegExp(`(?:\\b(?:budget|pay|price|cost)[^.;!?\\n]{0,25}?)?(?:${MONEY.source})`, "gi");
const BUDGET_VAGUE = /\b((?:our |the |my )?(?:budget|price|pricing|cost|payment)[^.;!?\n]{0,25}?\b(flexible|tight|limited|low|small|reasonable|open|not fixed|negotiable|decent|affordable|cheap|no issue|not an issue))\b|\b((?:low|small|tight|limited|decent|good) budget|affordable|reasonably priced|budget[- ]friendly)\b/gi;

const HOSTING = /\b(hosting|domain(?: name)?|server|godaddy|hostinger|bluehost|aws|vercel|netlify|shopify|woocommerce|wix|play store account|backend)\b/gi;
const REVISIONS = /\b((?:\d+|one|two|three|four|five|unlimited|do|teen)\s+(?:rounds?\s+of\s+|baar\s+)?(?:revisions?|changes|iterations|edits|concepts|badlav))\b|\b(revisions?|rounds of changes|sign[- ]?off|until we(?:'re| are) happy|approval)\b/gi;
const SUPPORT = /\b(support|maintenance|maintain|amc|bug fixes|after (?:the )?launch|post[- ]launch)\b/gi;
const CLIENT_HINGLISH = /\b(?:hamari|hamara|hamare|meri|mera)\s+(?:[A-Z][\w]+\s+(?:mein|me)\s+)?(?:ek\s+)?([^.,;!?\n]{3,40}?)\s+(?:hai|hain)\b/gi;
const CLIENT = /\b(?:we|i)(?:'re|’re| are| run| own| manage|'m|’m| am)\s+(?:a|an)\s+([^.,;!?\n]{3,60}?)(?=\s*(?:[.,;!?\n]|$|\s+and\s+(?:we|i)\b))/gi;

function propose(
  out: Proposal[],
  decision: DecisionId | null,
  label: string,
  value: string,
  quote: string,
  hedged = false,
) {
  // Same value in a different sentence is kept: a later mention (e.g. the client's reply) can settle it.
  const key = `${decision}|${label}|${value.toLowerCase()}|${quote.toLowerCase()}`;
  if (out.some((p) => `${p.decision}|${p.label}|${p.value.toLowerCase()}|${p.quote.toLowerCase()}` === key)) return;
  out.push({ decision, label, value, quote, hedged, source: "rules" });
}

function hedgedAt(text: string, pos: number): { hedged: boolean; clause: string } {
  const c = clauseAt(text, pos);
  return { hedged: HEDGE.test(c.text), clause: c.text };
}

export function rulesExtract(text: string): Proposal[] {
  const out: Proposal[] = [];

  // Context: who the client is
  for (const h of [...findAll(CLIENT, text, 1, 1), ...findAll(CLIENT_HINGLISH, text, 1, 1)]) {
    if (/\b(logo|budget|website|deadline|domain|paas)\b/i.test(h.value)) continue;
    propose(out, null, "Client", h.value, h.quote);
    break;
  }

  // 1 Deliverable
  const seenDeliv = new Set<string>();
  for (const h of findAll(DELIVERABLE, text)) {
    h.value = h.value.replace(/^(?:make|design|create|need|want)\s+(?:me\s+)?(?:a|an|our|my)\s+(?:new\s+)?/i, "");
    const v = h.value.toLowerCase().replace("web site", "website");
    if (v === "app" && seenDeliv.size > 0) continue;
    if (seenDeliv.has(v)) continue;
    // "landing page" listed as a page in a list of pages is still a deliverable here
    seenDeliv.add(v);
    const { hedged, clause } = hedgedAt(text, h.start);
    propose(out, 1, "Deliverable", h.value, hedged ? clause : h.value === "logo" ? h.quote.replace(/^(?:make|design|create|need|want)\s+(?:me\s+)?/i, "") : h.quote, hedged);
  }

  if (!seenDeliv.size) {
    const sell = /\b(sell(?:ing)?\s+(?:my|our|the)?\s*[\w\s-]{2,30}?\s+online|online (?:dukaan|dukan))\b/i.exec(text);
    if (sell) propose(out, 1, "Deliverable", sell[1], sell[1]);
  }

  // 2 Pages
  for (const h of findAll(PAGE_LIST, text, 1, 1)) {
    for (const name of h.value.split(/,\s*|\s+and\s+/)) {
      const n = name.trim();
      if (n) propose(out, 2, "Page", n, n);
    }
  }
  for (const h of findAll(PAGE, text, 1, 0)) {
    if (/^landing$/i.test(h.value) && seenDeliv.has("landing page")) continue;
    const { hedged, clause } = hedgedAt(text, h.start);
    propose(out, 2, "Page", h.value, hedged ? clause : h.quote, hedged);
  }
  for (const h of findAll(PAGE_COUNT, text)) propose(out, 2, "Pages", h.value, h.quote);
  for (const h of findAll(PAGE_VAGUE, text)) propose(out, 2, "Pages", h.value, h.quote);

  // 3 Features
  for (const h of findAll(FEATURE, text, 1, 0)) {
    // skip "contact" etc. already captured as pages, and "blog" if it was a page
    if (out.some((p) => p.decision === 2 && p.value.toLowerCase() === h.value.toLowerCase())) continue;
    const { hedged, clause } = hedgedAt(text, h.start);
    propose(out, 3, "Feature", h.value, hedged ? clause : h.quote, hedged);
  }

  // 4 Content & assets
  for (const h of findAll(ASSET_FROM_CLIENT, text, 2, 1)) {
    const { hedged } = hedgedAt(text, h.start);
    propose(out, 4, "Asset from client", h.value, h.quote, hedged);
  }
  for (const h of findAll(ASSET_NOUN_FIRST, text, 2, 1)) {
    const { hedged } = hedgedAt(text, h.start);
    propose(out, 4, "Asset from client", h.value, h.quote, hedged || /later/i.test(h.quote));
  }
  for (const h of findAll(ASSET_HINGLISH, text, 2, 1)) {
    const { hedged } = hedgedAt(text, h.start);
    propose(out, 4, "Asset from client", h.value, h.quote, hedged);
  }
  for (const h of findAll(ASSET_FROM_YOU, text, 2, 1)) {
    const { hedged } = hedgedAt(text, h.start);
    propose(out, 4, "Asset from you", h.value, h.quote, hedged);
  }

  // 5 Design direction — vague style words become one item; references confirm it
  const styleHits = [...findAll(/\b(modern|simple|clean|minimal(?:ist)?|elegant|professional|attractive|beautiful|sleek|premium|fresh|stylish|trendy|catchy|eye-catching|classy|luxurious|fancy|vibrant|colou?rful|good-looking|aesthetic)\b(?!\s+(?:photos?|images|pictures))/gi, text)];
  for (const h of styleHits) propose(out, 5, "Design direction", h.value, h.quote);
  for (const h of findAll(/\b(?:[Ll]ooks?|[Ll]ook|[Ff]eel|[Ss]tyle|[Dd]esign|[Ss]omething)\s+(like\s+(?:https?:\/\/\S+|[\w-]+\.(?:com|in|co|org|io)\S*|[A-Z][\w&'.-]+(?:\s[A-Z][\w&'.-]+)?)|similar to\s+\S+)/g, text, 1, 1)) {
    propose(out, 5, "Design reference", h.value.replace(/[.,;]+$/, ""), h.quote.replace(/[.,;]+$/, ""));
  }

  for (const h of findAll(/\b(?:look|style|feel|design|vibe)\s+of\s+((?:https?:\/\/)?[\w-]+\.(?:com|in|co|org|io|net)\S*)/gi, text, 1, 0)) {
    propose(out, 5, "Design reference", h.value.replace(/[.,;]+$/, ""), h.quote.replace(/[.,;]+$/, ""));
  }
  for (const h of findAll(/\b(colou?rs?\s*(?:are|is|:|should be|like)?\s*((?:blue|green|red|white|black|yellow|orange|purple|pink|brown|beige|gold|grey|gray|pastel|navy|maroon)(?:\s*(?:,|and|&)\s*(?:blue|green|red|white|black|yellow|orange|purple|pink|brown|beige|gold|grey|gray|pastel|navy|maroon))*))/gi, text, 2, 1)) {
    propose(out, 5, "Design reference", h.value, h.quote);
  }

  // 6 Deadline — keep only the most specific phrase
  const dDate = [...findAll(DEADLINE_DATE, text)];
  const dRel = [...findAll(DEADLINE_RELATIVE, text)];
  const dGen = [...findAll(DEADLINE_GENERIC, text)];
  // Every calendar date is proposed: the engine keeps the latest and flags a change.
  const dls = dDate.length ? dDate.slice(0, 3) : [dRel[0] ?? dGen[0]].filter(Boolean);
  for (const dl of dls) {
    const value = dl.quote.replace(/^(by|before|on|until|till|within|in)\s+/i, "");
    propose(out, 6, "Deadline", value, dl.quote);
  }

  // 7 Budget
  const amounts = [...findAll(BUDGET_AMOUNT, text)];
  // Amounts that say "budget/pay/cost" are budgets; a bare price only counts if it is the only amount.
  // A unit price ("₹500 each") is never the budget.
  const unit = (a: { quote: string; start: number }) => /^\s*(?:each|per|a piece|\/-?\s*(?:kg|piece|item))\b/i.test(text.slice(a.start + a.quote.length, a.start + a.quote.length + 12));
  const real = amounts.filter((a) => !unit(a));
  const named = real.filter((a) => /\bbudget\b/i.test(a.quote));
  const paid = real.filter((a) => /\b(pay|cost|spend)\b/i.test(a.quote));
  const picked = (named.length ? named : paid.length ? paid : real).slice(0, named.length || paid.length ? 3 : 1);
  if (picked.length) {
    for (const amount of picked) {
      const v = (MONEY.exec(amount.quote) ?? [amount.quote])[0];
      propose(out, 7, "Budget", v, amount.quote);
    }
  } else {
    const vb = [...findAll(BUDGET_VAGUE, text)][0];
    if (vb) {
      const adj = /(flexible|tight|limited|low|small|reasonable|open|not fixed|negotiable|decent|affordable|cheap|no issue|not an issue|good|budget[- ]friendly|reasonably priced)/i.exec(vb.quote);
      propose(out, 7, "Budget", adj ? adj[1] : vb.quote, vb.quote.replace(/^(our|the|my)\s+/i, (m) => m));
    }
  }

  // 8 Hosting & domain
  for (const h of findAll(HOSTING, text)) {
    const c = clauseAt(text, h.start);
    const sent = segment(text).find((x) => h.start >= x.start && h.start < x.end)?.text ?? c.text;
    const owned = /\b(we|i)\s+(already\s+)?(have|own|bought|purchased)\b|\byou\s+(will|can|should)\s+(buy|arrange|set (?:it )?up|handle)\b|\bplease\s+(arrange|buy|handle|set (?:it|them) up)\b|\b(hamare|mere)\s+paas\b|\baap\s+(?:hi\s+)?(arrange|le|kharid|handle)/i.test(sent);
    propose(out, 8, "Hosting & domain", h.value, owned ? sent.replace(/[.!?]+$/, "") : c.text, !owned);
    break;
  }

  // 9 Done & revisions
  // The first mention, plus later specific ones (a number), so a changed answer can be flagged.
  let firstRev = true;
  for (const h of findAll(REVISIONS, text)) {
    const c = clauseAt(text, h.start);
    const numbered = NUMBER.test(h.value) || /\b\d+\s+(?:rounds?|concepts?)\b/i.test(c.text);
    if (!firstRev && !NUMBER.test(h.value)) continue;
    propose(out, 9, "Revisions", h.value, NUMBER.test(h.value) ? h.quote : c.text, !numbered);
    firstRev = false;
  }

  // 10 Support after launch: the first mention, plus later ones that give a period.
  let firstSup = true;
  for (const h of findAll(SUPPORT, text)) {
    const c = clauseAt(text, h.start);
    const dur = DURATION.exec(c.text);
    if (!firstSup && !dur) continue;
    propose(out, 10, "Support", dur ? dur[0] : h.value, c.text, !dur);
    firstSup = false;
  }

  // Hindi (Devanagari). \b does not work for Devanagari, so edges are checked with \p{L}\p{M}.
  if (/[\u0900-\u097F]/.test(text)) devanagari(text, out);
  return out;
}

const E = (w: string) => `(?<![\\p{L}\\p{M}])(?:${w})(?![\\p{L}\\p{M}])`;
const HI = {
  deliv: E("वेबसाइट|ऐप|एप|लोगो|ऑनलाइन स्टोर|ऑनलाइन दुकान"),
  page: new RegExp(`(?<![\\p{L}\\p{M}])(होम|मेनू|मेन्यू|कॉन्टैक्ट|संपर्क|अबाउट|गैलरी|प्रोडक्ट|सर्विस)\\s+(?:पेज|पन्ना)(?![\\p{L}\\p{M}])`, "gu"),
  feature: new RegExp(E("कॉन्टैक्ट फॉर्म|संपर्क फॉर्म|ऑनलाइन ऑर्डर|ऑनलाइन पेमेंट|पेमेंट|बुकिंग|लॉगिन|व्हाट्सएप बटन"), "gu"),
  style: new RegExp(E("मॉडर्न|सिंपल|सुंदर|आकर्षक|अच्छा|अच्छी|बढ़िया|प्रोफेशनल"), "gu"),
  asset: new RegExp(`(?<![\\p{L}\\p{M}])((लोगो|फोटो|फ़ोटो|तस्वीरें|मेनू|टेक्स्ट|कंटेंट|कीमतें)[^।.!?\\n]{0,24}?(?:हम|मैं)\\s+(?:भेज|दे)[^।.!?\\n]{0,10})`, "gu"),
  deadline: new RegExp(`(?:${E("जल्दी|अगले हफ्ते(?: तक)?|अगले हफ़्ते(?: तक)?|अगले महीने(?: तक)?")}|\\d{1,2}\\s+${MONTH_HI}(?:\\s+तक)?)`, "gu"),
  budget: E("बजट|कीमत|खर्च"),
  revisions: new RegExp(`(?<![\\p{L}\\p{M}])((?:\\d+|दो|तीन|चार)\\s+(?:बार|राउंड)(?:\\s+(?:के\\s+)?(?:बदलाव|चेंज|सुधार))?)`, "gu"),
  support: E("सपोर्ट|मेंटेनेंस|रखरखाव"),
  hosting: E("डोमेन|होस्टिंग|सर्वर"),
  hedge: new RegExp(E("शायद|बाद में|देखते हैं|हो सके तो"), "u"),
  duration: /(\d+|एक|दो|तीन|छह)\s+(महीने|महीना|साल|हफ्ते|दिन)/u,
};

function devanagari(text: string, out: Proposal[]) {
  const clause = (pos: number) => clauseAt(text, pos);
  const hedged = (pos: number) => HI.hedge.test(clause(pos).text);
  if (!out.some((p) => p.decision === 1)) {
    const m = new RegExp(HI.deliv, "u").exec(text);
    if (m) propose(out, 1, "Deliverable", m[0], hedged(m.index) ? clause(m.index).text : m[0], hedged(m.index));
  }
  for (const m of text.matchAll(HI.page)) propose(out, 2, "Page", m[1], m[0], hedged(m.index ?? 0));
  for (const m of text.matchAll(HI.feature)) {
    const h = hedged(m.index ?? 0);
    propose(out, 3, "Feature", m[0], h ? clause(m.index ?? 0).text : m[0], h);
  }
  for (const m of text.matchAll(HI.style)) propose(out, 5, "Design direction", m[0], m[0]);
  for (const m of text.matchAll(HI.asset)) propose(out, 4, "Asset from client", m[2], m[1].trim(), hedged(m.index ?? 0));
  if (!out.some((p) => p.decision === 6)) {
    const ds = [...text.matchAll(HI.deadline)];
    const pick = ds.find((d) => /\d/.test(d[0])) ?? ds[0];
    if (pick) propose(out, 6, "Deadline", pick[0].replace(/\s+तक$/, ""), pick[0]);
  }
  if (!out.some((p) => p.decision === 7)) {
    const b = new RegExp(HI.budget, "u").exec(text);
    if (b) {
      const c = clause(b.index);
      const amt = MONEY_HI.exec(c.text) ?? MONEY.exec(c.text);
      out.push({ decision: 7, label: "Budget", value: amt ? amt[0].trim() : c.text, quote: amt ? amt[0].trim() : c.text, source: "rules", why: amt ? undefined : "No amount or range." });
    }
  }
  if (!out.some((p) => p.decision === 9)) {
    const m = HI.revisions.exec(text);
    HI.revisions.lastIndex = 0;
    if (m) propose(out, 9, "Revisions", m[1], m[1]);
  }
  if (!out.some((p) => p.decision === 10)) {
    const m = new RegExp(HI.support, "u").exec(text);
    if (m) {
      const c = clause(m.index);
      const dur = HI.duration.exec(c.text);
      out.push({ decision: 10, label: "Support", value: dur ? dur[0] : m[0], quote: c.text, source: "rules", why: dur ? undefined : "No support period." });
    }
  }
  if (!out.some((p) => p.decision === 8)) {
    const m = new RegExp(HI.hosting, "u").exec(text);
    if (m) {
      const c = clause(m.index);
      const owned = /(हमारे पास|मेरे पास|आप (?:ही )?(?:ले|खरीद|संभाल)|आप ले लीजिए)/u.test(c.text);
      out.push({ decision: 8, label: "Hosting & domain", value: m[0], quote: c.text, source: "rules", hedged: !owned });
    }
  }
}
