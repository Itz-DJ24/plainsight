import { describe, expect, it } from "vitest";
import { reply, review } from "@/lib/pipeline";
import { applyTemplate } from "@/lib/engine";
import { clientMessage } from "@/lib/compose";
import { detectLang } from "@/lib/text";

const BAKERY =
  "Hi! We run a small bakery in Pune. We need a modern website quickly — a home page, a menu page and a contact form. Maybe online orders later. We'll send you our logo. Keep it simple, and can it be done by next week? Budget is flexible.";
const REPLY =
  "Thanks! Done means the site is live with all pages working, and 2 rounds of changes are included. We'll send the menu text, prices and photos by Friday. Online orders can wait for phase 2. We need it live by 20 December. Our budget is ₹25,000. We don't have hosting or a domain, please arrange them. Support for 3 months after launch would be great. We like the look of theobroma.in.";
const HINGLISH =
  "Hi! Hamari Pune mein ek chhoti bakery hai. Ek modern website chahiye jaldi — home page, menu page aur ek contact form. Online order shayad baad mein. Logo hum bhej denge. Simple rakhna, aur kya agle hafte tak ho jayega? Budget flexible hai.";

describe("Improvement 1: client answer loop", () => {
  it("bakery + sample reply reaches 10 of 10 with reply receipts", async () => {
    const v1 = await review(BAKERY, { mask: true });
    expect(v1.coverage.answered).toBe(3);
    const v2 = await reply(v1, REPLY, { mask: true });
    expect(v2.version).toBe(2);
    expect(v2.parentId).toBe(v1.id);
    expect(v2.coverage.answered).toBe(10);
    expect(v2.questions).toHaveLength(0);
    const deadline = v2.items.find((i) => i.decision === 6)!;
    expect(deadline.value).toBe("20 December");
    expect(deadline.receipts[0].from).toBe("reply");
    // every receipt still quotes the conversation exactly
    for (const i of v2.items) for (const r of i.receipts) expect(v2.text.slice(r.start, r.end)).toBe(r.quote);
  });
  it("'can wait for phase 2' settles the item as not in this version", async () => {
    const v1 = await review(BAKERY, { mask: true });
    const v2 = await reply(v1, "Online orders can wait for phase 2.", { mask: true });
    const oo = v2.items.find((i) => /online orders/i.test(i.value))!;
    expect(oo.status).toBe("confirmed");
    expect(oo.excluded).toBe(true);
  });
  it("a second reply builds version 3 on the same request", async () => {
    const v1 = await review(BAKERY, { mask: true });
    const v2 = await reply(v1, "Budget is ₹25,000.", { mask: true });
    const v3 = await reply(v2, "We need it live by 20 December.", { mask: true });
    expect(v3.version).toBe(3);
    expect(v3.replies).toHaveLength(2);
    expect(v3.text.startsWith(BAKERY)).toBe(true);
    expect(v3.coverage.byDecision[6]).toBe("confirmed");
    expect(v3.coverage.byDecision[7]).toBe("confirmed");
  });
  it("a vague reply stays Unclear", async () => {
    const v1 = await review(BAKERY, { mask: true });
    const v2 = await reply(v1, "Budget is reasonable, and soon is fine.", { mask: true });
    expect(v2.coverage.byDecision[7]).toBe("unclear");
  });
});

describe("Improvement 2: project-type templates", () => {
  it("detects logo, store and app requests", async () => {
    expect((await review("Need a logo for my cafe called Brew Theory. 3 concepts please.", { mask: true })).template).toBe("logo");
    expect((await review("I want to sell my handmade candles online. Around 40 products. Need UPI.", { mask: true })).template).toBe("ecommerce");
    expect((await review("We need an Android app for our gym with login.", { mask: true })).template).toBe("app");
    expect((await review(BAKERY, { mask: true })).template).toBe("website");
  });
  it("logo template uses its own decisions", async () => {
    const r = await review("Need a logo for my cafe called Brew Theory. Colours green and cream. SVG and PNG for signage. 3 concepts please. Budget ₹8,000, by 5 January.", { mask: true });
    expect(Object.keys(r.coverage.byDecision)).toHaveLength(9);
    expect(r.coverage.byDecision[13]).toBe("confirmed"); // brand name
    expect(r.coverage.byDecision[14]).toBe("confirmed"); // colours
    expect(r.coverage.byDecision[16]).toBe("missing"); // rights
    expect(r.questions[0].text).toMatch(/ownership/i);
  });
  it("e-commerce: specific payments confirm, generic delivery stays unclear", async () => {
    const r = await review("Online store for sarees. 120 products. UPI and cash on delivery. We also need delivery.", { mask: true });
    expect(r.coverage.byDecision[17]).toBe("confirmed");
    expect(r.coverage.byDecision[18]).toBe("confirmed");
    expect(r.coverage.byDecision[19]).toBe("unclear");
  });
  it("switching template is pure and needs no new request", async () => {
    const r = await review(BAKERY, { mask: true });
    const app = applyTemplate(r, "app");
    expect(Object.keys(app.coverage.byDecision)).toHaveLength(12);
    expect(app.questions[0].text).toMatch(/Android, iOS/);
    const back = applyTemplate(app, "website");
    expect(back.coverage).toEqual(r.coverage);
    expect(back.questions.map((q) => q.text)).toEqual(r.questions.map((q) => q.text));
  });
});

describe("Improvement 3: Hindi / Hinglish", () => {
  it("detects the language", () => {
    expect(detectLang(HINGLISH)).toBe("hinglish");
    expect(detectLang("हमें एक वेबसाइट चाहिए।")).toBe("hindi");
    expect(detectLang(BAKERY)).toBe("en");
  });
  it("Hinglish bakery gives the same coverage as the English one", async () => {
    const en = await review(BAKERY, { mask: true });
    const hi = await review(HINGLISH, { mask: true });
    expect(hi.lang).toBe("hinglish");
    expect(hi.coverage).toEqual(en.coverage);
    expect(hi.items.find((i) => i.decision === 6)?.status).toBe("unclear"); // "agle hafte tak"
    expect(hi.items.find((i) => /online order/i.test(i.value))?.status).toBe("unclear"); // "shayad"
    expect(clientMessage(hi, hi.questions.slice(0, 2))).toMatch(/Quote bhejne se pehle/);
  });
  it("Devanagari: digits and danda are handled, vague words stay Unclear", async () => {
    const r = await review("हमें एक वेबसाइट चाहिए। बजट ₹२०,००० है। जल्दी चाहिए।", { mask: true });
    expect(r.items.find((i) => i.decision === 1)?.status).toBe("confirmed");
    expect(r.items.find((i) => i.decision === 7)?.value).toBe("₹20,000");
    expect(r.items.find((i) => i.decision === 6)?.status).toBe("unclear");
  });
});

describe("Robustness", () => {
  it("empty-ish and noisy input does not crash", async () => {
    for (const t of ["??", "   hi   ", "🙂🙂🙂", "a".repeat(5000), "<script>alert(1)</script> website"]) {
      const r = await review(t, { mask: true });
      expect(r.coverage.answered + r.coverage.unclear + r.coverage.missing).toBe(10);
    }
  });
});
