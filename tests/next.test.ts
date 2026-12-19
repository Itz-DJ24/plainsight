import { describe, expect, it } from "vitest";
import { reply, review } from "@/lib/pipeline";
import { DEFAULT_RATES, buildQuote, parseMoney, parseMonths } from "@/lib/quote";
import { answerLink, answersText, compareScope, readAnswerPack } from "@/lib/scope";

const BAKERY =
  "Hi! We run a small bakery in Pune. We need a modern website quickly — a home page, a menu page and a contact form. Maybe online orders later. We'll send you our logo. Keep it simple, and can it be done by next week? Budget is flexible.";
const REPLY =
  "Thanks! Done means the site is live with all pages working, and 2 rounds of changes are included. We'll send the menu text, prices and photos by Friday. Online orders can wait for phase 2. We need it live by 20 December. Our budget is ₹25,000. We don't have hosting or a domain, please arrange them. Support for 3 months after launch would be great. We like the look of theobroma.in.";

describe("conflicting answers", () => {
  it("a reply that changes a confirmed date is used and flagged", async () => {
    const v1 = await review("We need a website by 15 December. Budget is ₹20,000.", { mask: true });
    expect(v1.items.find((i) => i.decision === 6)?.value).toBe("15 December");
    const v2 = await reply(v1, "Sorry, make it 20 December. Budget is ₹25,000 now.", { mask: true });
    expect(v2.items.find((i) => i.decision === 6)?.value).toBe("20 December");
    expect(v2.items.find((i) => i.decision === 7)?.value).toBe("₹25,000");
    expect(v2.conflicts?.map((c) => c.decision).sort()).toEqual([6, 7]);
  });
  it("no conflict when the reply only settles an unclear value", async () => {
    const v1 = await review(BAKERY, { mask: true });
    const v2 = await reply(v1, REPLY, { mask: true });
    expect(v2.conflicts ?? []).toHaveLength(0);
  });
  it("a price mentioned after the budget is not taken as the budget", async () => {
    const r = await review("Budget is ₹30,000. Our cakes cost ₹500 each.", { mask: true });
    expect(r.items.find((i) => i.decision === 7)?.value).toBe("₹30,000");
  });
});

describe("quote helper", () => {
  it("parses money and durations", () => {
    expect(parseMoney("₹25,000")).toBe(25000);
    expect(parseMoney("1.5 lakh")).toBe(150000);
    expect(parseMoney("60k")).toBe(60000);
    expect(parseMonths("3 months")).toBe(3);
    expect(parseMonths("1 year")).toBe(12);
  });
  it("prices only confirmed items and compares with the budget", async () => {
    const v2 = await reply(await review(BAKERY, { mask: true }), REPLY, { mask: true });
    const q = buildQuote(v2, DEFAULT_RATES);
    const labels = q.lines.map((l) => l.label);
    expect(labels.some((l) => /^Pages/.test(l))).toBe(true);
    expect(q.lines.find((l) => /^Pages/.test(l.label))?.qty).toBe(2);
    expect(labels).toContain("Contact form");
    expect(labels.some((l) => /online orders/i.test(l))).toBe(false); // excluded
    expect(labels).toContain("Hosting & domain setup");
    expect(q.lines.find((l) => /Support/.test(l.label))?.qty).toBe(3);
    expect(q.notIncluded[0]).toMatch(/Online orders/);
    expect(q.total).toBe(q.lines.reduce((s, l) => s + l.amount, 0));
    expect(q.budget).toBe(25000);
    expect(q.diff).toBe(25000 - q.total);
  });
  it("v1 keeps unclear items as assumptions and gaps as to-confirm", async () => {
    const q = buildQuote(await review(BAKERY, { mask: true }), DEFAULT_RATES);
    expect(q.budget).toBeNull();
    expect(q.assumptions.length).toBeGreaterThan(0);
    expect(q.toConfirm.length).toBe(4);
  });
});

describe("scope tracker", () => {
  it("finds new and changed requests after sign-off", async () => {
    const signed = await reply(await review(BAKERY, { mask: true }), REPLY, { mask: true });
    const next = await review("Can we also add a blog page and online orders? And we need it by 10 December now. The contact form is fine.", { mask: true, template: "website" });
    const rows = compareScope(signed, next);
    const find = (re: RegExp) => rows.find((r) => re.test(r.value));
    expect(find(/blog/i)?.kind).toBe("new");
    expect(find(/online orders/i)?.kind).toBe("new");
    expect(find(/10 December/)?.kind).toBe("changed");
    expect(find(/10 December/)?.was).toBe("20 December");
    expect(find(/contact form/i)?.kind).toBe("covered");
  });
});

describe("client answer link", () => {
  it("round-trips questions through the link and turns answers into a reply", async () => {
    const pack = { t: "Website for small bakery in Pune", l: "en" as const, q: [{ s: "Deadline", x: "What exact date do you need it live by?" }, { s: "Budget", x: "Could you share a budget range?" }, { s: "Support", x: "Will you need support?" }] };
    const url = answerLink("https://x.test", pack);
    const back = readAnswerPack(new URL(url).hash);
    expect(back).toEqual(pack);
    const text = answersText(pack, ["20 December", "₹25,000", ""]);
    expect(text).toBe("Deadline: 20 December.\nBudget: ₹25,000.");
    const v1 = await review(BAKERY, { mask: true });
    const v2 = await reply(v1, text, { mask: true });
    expect(v2.coverage.byDecision[6]).toBe("confirmed");
    expect(v2.coverage.byDecision[7]).toBe("confirmed");
  });
  it("rejects broken links", () => {
    expect(readAnswerPack("")).toBeNull();
    expect(readAnswerPack("#%7Bbroken")).toBeNull();
    expect(readAnswerPack("#" + encodeURIComponent(JSON.stringify({ t: "x", q: [] })))).toBeNull();
  });
});

describe("conflict flags for revisions and support", () => {
  it("flags a changed number of revision rounds and support period", async () => {
    const v1 = await review("We need a website. 2 rounds of revisions. Support for 3 months.", { mask: true });
    const v2 = await reply(v1, "Actually make it 3 rounds of revisions, and support for 6 months.", { mask: true });
    expect(v2.items.find((i) => i.decision === 9)?.value).toBe("3 rounds of revisions");
    expect(v2.items.find((i) => i.decision === 10)?.value).toBe("6 months");
    expect(v2.conflicts?.map((c) => c.decision).sort()).toEqual([10, 9]);
  });
  it("concepts and revision rounds are different answers, not a conflict", async () => {
    const r = await review("Need a logo for my cafe called Brew Theory. 3 concepts please, and 2 rounds of revisions.", { mask: true });
    expect(r.conflicts ?? []).toHaveLength(0);
  });
});

describe("proposal", async () => {
  const { buildProposal, DEFAULT_PROPOSAL } = await import("@/lib/proposal");
  it("adds GST and splits the total into milestones that sum exactly", async () => {
    const v2 = await reply(await review(BAKERY, { mask: true }), REPLY, { mask: true });
    const doc = buildProposal(v2, DEFAULT_RATES, { ...DEFAULT_PROPOSAL, gst: true, gstRate: 18, milestones: [40, 40, 20] });
    expect(doc.gst).toBe(Math.round(doc.subtotal * 0.18));
    expect(doc.total).toBe(doc.subtotal + doc.gst);
    expect(doc.schedule.reduce((s, m) => s + m.amount, 0)).toBe(doc.total);
    expect(doc.milestonesOk).toBe(true);
    expect(doc.scope.some((x) => /Contact form/i.test(x))).toBe(true);
    expect(doc.scope.some((x) => /online orders/i.test(x))).toBe(false);
  });
  it("flags milestones that do not add to 100", async () => {
    const doc = buildProposal(await review(BAKERY, { mask: true }), DEFAULT_RATES, { ...DEFAULT_PROPOSAL, milestones: [50, 30] });
    expect(doc.milestonesOk).toBe(false);
    expect(doc.schedule.reduce((s, m) => s + m.amount, 0)).toBe(doc.total);
  });
});

describe("Hindi (Devanagari) coverage", async () => {
  const { clientMessage } = await import("@/lib/compose");
  const HINDI = "नमस्ते! पुणे में हमारी एक छोटी बेकरी है। हमें एक मॉडर्न वेबसाइट चाहिए जल्दी — होम पेज, मेनू पेज और एक कॉन्टैक्ट फॉर्म। ऑनलाइन ऑर्डर शायद बाद में। लोगो हम भेज देंगे। सिंपल रखना, क्या अगले हफ्ते तक हो जाएगा? बजट फ्लेक्सिबल है।";
  it("the Hindi bakery gets the same coverage as the English one", async () => {
    const en = await review(BAKERY, { mask: true });
    const hi = await review(HINDI, { mask: true });
    expect(hi.lang).toBe("hindi");
    expect(hi.coverage).toEqual(en.coverage);
    expect(hi.items.find((i) => /ऑनलाइन ऑर्डर/.test(i.value))?.status).toBe("unclear");
    expect(clientMessage(hi, hi.questions.slice(0, 2))).toMatch(/कोटेशन भेजने से पहले/);
  });
  it("Hindi dates, amounts, rounds and support periods confirm", async () => {
    const r = await review("हमें एक वेबसाइट चाहिए। 20 दिसंबर तक लाइव करनी है। बजट 25000 रुपये है। 2 बार बदलाव। 3 महीने सपोर्ट चाहिए।", { mask: true });
    const st = (d: number) => r.coverage.byDecision[d];
    expect(st(6)).toBe("confirmed");
    expect(st(7)).toBe("confirmed");
    expect(st(9)).toBe("confirmed");
    expect(st(10)).toBe("confirmed");
  });
});

describe("custom project types", async () => {
  const { registerTemplates, getTemplate, baseOf, TEMPLATES } = await import("@/lib/templates");
  const { applyTemplate } = await import("@/lib/engine");
  it("a custom type re-scores a review with only its decisions and its own questions", async () => {
    registerTemplates([{ id: "custom-test1", base: "website", name: "Lean website", noun: "website", decisions: TEMPLATES.website.decisions.filter((d) => [1, 2, 6, 7].includes(d.id)).map((d) => (d.id === 7 ? { ...d, ask: "Rough budget?" } : d)) }]);
    const r = applyTemplate(await review(BAKERY, { mask: true }), "custom-test1");
    expect(getTemplate("custom-test1").name).toBe("Lean website");
    expect(baseOf("custom-test1")).toBe("website");
    expect(Object.keys(r.coverage.byDecision).map(Number).sort()).toEqual([1, 2, 6, 7]);
    expect(r.questions.every((q) => [6, 7].includes(q.decision))).toBe(true);
    expect(getTemplate("custom-missing").id).toBe("website");
  });
  it("a missing question uses the custom wording", async () => {
    registerTemplates([{ id: "custom-test2", base: "website", name: "Budget only", noun: "website", decisions: [{ ...TEMPLATES.website.decisions[6], ask: "Rough budget?" }, { id: 8, name: "Hosting", short: "Hosting", category: "Platform", ask: "Who hosts it?" }] }]);
    const r = applyTemplate(await review("We need a website.", { mask: true }), "custom-test2");
    expect(r.questions.map((q) => q.text)).toEqual(["Rough budget?", "Who hosts it?"]);
  });
});

describe("learning from edits", async () => {
  const { addTo, suggestFor } = await import("@/lib/learn");
  const item = (decision: number, value: string, quote = "") => ({ id: "x", decision, label: "", value, receipts: [{ quote }], status: "unclear" }) as never;
  it("remembers a correction and offers it for the same decision and value only", () => {
    let l = addTo([], { decision: 6, from: "ASAP", to: "15 Jan", at: "t" });
    l = addTo(l, { decision: 6, from: "asap", to: "20 Jan", at: "t2" });
    expect(l).toHaveLength(1);
    expect(suggestFor(item(6, "Asap!"), l)?.to).toBe("20 Jan");
    expect(suggestFor(item(7, "ASAP"), l)).toBeUndefined();
    expect(addTo(l, { decision: 6, from: "x", to: "X", at: "t" })).toHaveLength(1);
  });
});

describe("sign-off link", async () => {
  const { packFrom, signCode, agreeText, verifyReply, readSignPack, signLink } = await import("@/lib/signoff");
  it("the client's confirmation carries a code that matches only this version", async () => {
    const r = await review(BAKERY, { mask: true });
    const pack = packFrom(r);
    const back = readSignPack(signLink("https://x", pack).split("/agree")[1]);
    expect(back).toEqual(pack);
    const msg = agreeText(pack, "Asha");
    expect(signCode(pack)).toMatch(/^[0-9A-Z]{6}$/);
    expect(verifyReply(r, msg)).toBe("match");
    const changed = { ...r, items: r.items.map((i, n) => (n === 0 ? { ...i, edited: { value: "something else", at: "t" } } : i)) };
    expect(verifyReply(changed, msg)).toBe("other");
    expect(verifyReply(r, "ok fine")).toBe("none");
    expect(readSignPack("#%7Bbroken")).toBeNull();
  });
});

describe("voice notes and screenshots", async () => {
  const { transcriberFromEnv } = await import("@/lib/transcribe");
  const { vi } = await import("vitest");
  it("Gemini reads audio; Claude is the backup for images only; no key means null", async () => {
    expect(transcriberFromEnv({})).toBeNull();
    const fetchMock = vi.fn(async (url: string) => {
      if (url.includes("googleapis")) return new Response("busy", { status: 503 });
      return new Response(JSON.stringify({ content: [{ type: "text", text: "Need a logo by Friday" }] }), { status: 200 });
    });
    vi.stubGlobal("fetch", fetchMock);
    const t = transcriberFromEnv({ GEMINI_API_KEY: "g", ANTHROPIC_API_KEY: "c" })!;
    expect(await t("aGVsbG8gd29ybGQh", "image/jpeg")).toEqual({ text: "Need a logo by Friday", model: "claude-haiku-5-5" });
    await expect(t("aGVsbG8gd29ybGQh", "audio/ogg")).rejects.toThrow(/Gemini temporarily overloaded/);
    const onlyClaude = transcriberFromEnv({ ANTHROPIC_API_KEY: "c" })!;
    await expect(onlyClaude("aGVsbG8gd29ybGQh", "audio/ogg")).rejects.toThrow(/need a Gemini key/);
    vi.unstubAllGlobals();
  });
});

describe("optional cloud (synced answers, backup code)", async () => {
  const { cloudFromEnv, newId, ID } = await import("@/lib/cloud");
  const { readAnswerPack, answerLink } = await import("@/lib/scope");
  const { vi } = await import("vitest");
  it("is off without keys, upserts and reads by id with the service key", async () => {
    expect(cloudFromEnv({})).toBeNull();
    const calls: { url: string; init: RequestInit }[] = [];
    vi.stubGlobal("fetch", vi.fn(async (url: string, init: RequestInit) => {
      calls.push({ url, init });
      return init.method === "POST" ? new Response(null, { status: 201 }) : new Response(JSON.stringify([{ payload: { text: "Budget 30k" } }]), { status: 200 });
    }));
    const c = cloudFromEnv({ SUPABASE_URL: "https://x.supabase.co/", SUPABASE_SERVICE_KEY: "s" })!;
    const id = newId();
    expect(ID.test(id)).toBe(true);
    await c.put("plainsight_answers", id, { text: "Budget 30k" });
    expect(await c.get("plainsight_answers", id)).toEqual({ text: "Budget 30k" });
    expect(calls[0].url).toBe("https://x.supabase.co/rest/v1/plainsight_answers");
    expect((calls[0].init.headers as Record<string, string>).Prefer).toMatch(/merge-duplicates/);
    expect(calls[1].url).toContain(`id=eq.${id}`);
    vi.unstubAllGlobals();
  });
  it("answer links keep a valid sync id and drop a bad one", () => {
    const base = { t: "T", l: "en" as const, q: [{ s: "Budget", x: "What is the budget?" }] };
    const good = newId();
    expect(readAnswerPack(answerLink("https://x", { ...base, k: good }).split("/answer")[1])?.k).toBe(good);
    expect(readAnswerPack(answerLink("https://x", { ...base, k: "short" }).split("/answer")[1])?.k).toBeUndefined();
  });
});
