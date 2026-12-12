import { describe, expect, it } from "vitest";
import { review } from "@/lib/pipeline";
import { receiptCheck, maskPersonal, segment } from "@/lib/text";

const BAKERY =
  "Hi! We run a small bakery in Pune. We need a modern website quickly — a home page, a menu page and a contact form. Maybe online orders later. We'll send you our logo. Keep it simple, and can it be done by next week? Budget is flexible.";

describe("bakery sample (rules only)", async () => {
  const r = await review(BAKERY, { mask: false });
  const by = (s: string) => r.items.filter((i) => i.status === s);
  it("is 47 words", () => expect(r.wordCount).toBe(47));
  it("finds 6 confirmed, 4 unclear, 4 missing", () => {
    expect(by("confirmed").map((i) => i.value.toLowerCase())).toEqual([
      "small bakery in pune", "website", "home", "menu", "contact form", "logo",
    ]);
    expect(by("unclear").map((i) => i.label)).toEqual(["Design direction", "Feature", "Deadline", "Budget"]);
    expect(r.gaps.map((g) => g.decision)).toEqual([4, 8, 9, 10]);
  });
  it("covers 3 answered / 3 unclear / 4 missing", () => {
    expect([r.coverage.answered, r.coverage.unclear, r.coverage.missing]).toEqual([3, 3, 4]);
  });
  it("ranks 8 questions by impact × uncertainty", () => {
    expect(r.questions.map((q) => q.score)).toEqual([6, 4, 3, 3, 2, 2, 2, 1]);
    expect(r.questions.map((q) => q.decision)).toEqual([9, 4, 3, 6, 7, 8, 10, 5]);
    expect(r.questions[1].text).toBe("Who will provide the menu text, prices and photos?");
    expect(r.questions[2].text).toBe("Do you want online orders in this first version, or later?");
  });
  it("every item quotes the request (G1)", () => {
    for (const i of r.items) for (const rc of i.receipts) expect(BAKERY.slice(rc.start, rc.end)).toBe(rc.quote);
    for (const i of r.items) expect(i.receipts.some((rc) => rc.quote.toLowerCase().includes(i.value.split(",")[0].toLowerCase()))).toBe(true);
  });
  it("quotes match the deck", () => {
    const q = (v: string) => r.items.find((i) => i.value.toLowerCase().startsWith(v))!.receipts.map((x) => x.quote);
    expect(q("next week")).toEqual(["by next week"]);
    expect(q("flexible")).toEqual(["Budget is flexible"]);
    expect(q("online orders")).toEqual(["Maybe online orders later"]);
    expect(q("logo")).toEqual(["We'll send you our logo"]);
    expect(q("modern")).toEqual(["modern", "simple"]);
  });
});

describe("one-line request", async () => {
  const r = await review("Build a modern website quickly", { mask: false });
  it("1 confirmed, 2 unclear, 7 missing, 9 questions", () => {
    expect(r.items.filter((i) => i.status === "confirmed").length).toBe(1);
    expect(r.items.filter((i) => i.status === "unclear").length).toBe(2);
    expect(r.gaps.length).toBe(7);
    expect(r.questions.length).toBe(9);
    expect(r.questions[0].text).toBe("How many pages do you need, and which ones?");
    expect(r.questions[0].score).toBe(6);
  });
});

describe("guarantees", async () => {
  it("G2: a vague word is never Confirmed", async () => {
    const r = await review("We need a website. Deadline is ASAP and the budget is reasonable. Make it sleek.", { mask: false });
    for (const i of r.items) if (/asap|reasonable|sleek/i.test(i.receipts.map((x) => x.quote).join(" "))) expect(i.status).toBe("unclear");
  });
  it("confirms a calendar date and an amount", async () => {
    const r = await review("We need an online store by 20 January. Budget is ₹40,000. Two rounds of revisions. Support for 3 months.", { mask: false });
    const st = (d: number) => r.items.find((i) => i.decision === d)?.status;
    expect(st(6)).toBe("confirmed");
    expect(st(7)).toBe("confirmed");
    expect(st(9)).toBe("confirmed");
    expect(st(10)).toBe("confirmed");
  });
  it("drops AI proposals whose quote is not in the request", async () => {
    const r = await review(BAKERY, {
      mask: false,
      ai: async () => ({
        model: "test",
        fallback: false,
        proposals: [
          { decision: 3, label: "Feature", value: "delivery", quote: "delivery across Pune", source: "ai" },
          { decision: 2, label: "Page", value: "home", quote: "a hom page", source: "ai" },
        ],
      }),
    });
    expect(r.dropped.map((d) => d.quote)).toEqual(["delivery across Pune"]);
    expect(r.mode).toBe("ai");
  });
});

describe("receipt check", () => {
  const t = "Please build a booking system for our yoga studio.";
  it("exact", () => expect(receiptCheck(t, "booking system")?.match).toBe("exact"));
  it("approximate within 10%", () => {
    const rc = receiptCheck(t, "a bookng system for our yoga studio");
    expect(rc?.match).toBe("approximate");
    expect(t.slice(rc!.start, rc!.end)).toBe(rc!.quote);
  });
  it("rejects far matches", () => expect(receiptCheck(t, "online payments")).toBeNull());
  it("segments with offsets", () => expect(segment(t)[0].start).toBe(0));
});

describe("masking", () => {
  it("masks email, phone and names", () => {
    const m = maskPersonal("Hi, my name is Riya Sharma. Mail riya@cafe.in or call +91 98765 43210.");
    expect(m.text).toBe("Hi, my name is [name]. Mail [email] or call [phone].");
    expect(m.count).toBe(3);
  });
});
