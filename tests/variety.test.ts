import { describe, expect, it } from "vitest";
import { review } from "@/lib/pipeline";

const get = async (t: string) => {
  const r = await review(t, { mask: true });
  const st = (label: string, value?: string) =>
    r.items.find((i) => i.label === label && (!value || i.value.toLowerCase() === value.toLowerCase()))?.status;
  return { r, st };
};

describe("different kinds of requests (rules only)", () => {
  it("mobile app with dates, money and owned domain", async () => {
    const { r, st } = await get("Hello, I'm Riya and I own a yoga studio in Bangalore. I need a mobile app where students can book classes and pay online. Should have login and notifications. Launch before 15 January. Budget around ₹1.5 lakh. We already have a domain.");
    expect(r.text).toContain("[name]");
    expect(st("Deliverable", "mobile app")).toBe("confirmed");
    expect(st("Feature", "pay online")).toBe("confirmed");
    expect(st("Deadline")).toBe("confirmed");
    expect(st("Budget")).toBe("confirmed");
    expect(st("Hosting & domain")).toBe("confirmed");
    expect(r.template).toBe("app");
    expect(r.coverage.byDecision[12]).toBe("confirmed"); // login → accounts
    expect(r.questions[0].text).toBe("Should the app be on Android, iOS, or both?");
    expect(r.questions.map((q) => q.text)).toContain("Which screens does the app need?");
  });
  it("ASAP is the deadline, not the support period", async () => {
    const { r, st } = await get("need an ecommerce site for my clothing brand asap. payment gateway + cart. we will provide product photos and descriptions. 3 rounds of revisions pls. also need 6 months maintenance");
    expect(r.items.find((i) => i.decision === 6)?.value.toLowerCase()).toBe("asap");
    expect(st("Deadline")).toBe("unclear");
    expect(st("Support")).toBe("confirmed");
    expect(st("Revisions")).toBe("confirmed");
    expect(r.coverage.byDecision[4]).toBe("confirmed");
  });
  it("a logo request with colours", async () => {
    const { st } = await get("Can you make a logo for my cafe? Something minimal and modern, colours blue and white. Need it in 2 weeks.");
    expect(st("Deliverable", "logo")).toBe("confirmed");
    expect(st("Design reference")).toBe("confirmed");
    expect(st("Design direction")).toBe("unclear");
  });
  it("reference site and hosting owner", async () => {
    const { st } = await get("We are a startup building an AI tool. Want a landing page, about page and pricing page. Look like stripe.com. Budget $800. Hosting on Vercel, you can set it up.");
    expect(st("Design reference")).toBe("confirmed");
    expect(st("Hosting & domain")).toBe("confirmed");
    expect(st("Page", "pricing")).toBe("confirmed");
  });
  it("content promised later stays unclear", async () => {
    const { st } = await get("Need a website for my CA firm. Few pages. Should look professional. Contact form and WhatsApp button. Content we will send later.");
    expect(st("Asset from client")).toBe("unclear");
    expect(st("Pages")).toBe("unclear");
  });
});
