import { afterEach, describe, expect, it, vi } from "vitest";
import { aiFromEnv, buildPrompt } from "@/lib/ai";
import { review } from "@/lib/pipeline";

const TEXT = "We need a booking website for our salon in Delhi. Maybe add payments later.";
const ITEMS = {
  items: [
    { decision: 1, label: "Deliverable", value: "booking website", quote: "a booking website", hedged: false },
    { decision: 3, label: "Feature", value: "payments", quote: "Maybe add payments later", hedged: true },
    { decision: 3, label: "Feature", value: "loyalty points", quote: "loyalty points for regulars", hedged: false },
  ],
};

afterEach(() => vi.unstubAllGlobals());

describe("AI layer", () => {
  it("prompt fences the request as data", () => {
    expect(buildPrompt("hello")).toContain("<<<REQUEST\nhello\nREQUEST>>>");
  });

  it("uses Gemini, then code checks every quote", async () => {
    const fetchMock = vi.fn(async (_url: string) => new Response(JSON.stringify({ candidates: [{ content: { parts: [{ text: JSON.stringify(ITEMS) }] } }] }), { status: 200 }));
    vi.stubGlobal("fetch", fetchMock);
    const ai = aiFromEnv({ GEMINI_API_KEY: "k" })!;
    const r = await review(TEXT, { mask: false, ai });
    expect(r.mode).toBe("ai");
    expect(r.model).toBe("gemini-3.8-flash");
    expect(String(fetchMock.mock.calls[0][0])).toContain("gemini-3.8-flash:generateContent");
    expect(r.dropped.map((d) => d.value)).toEqual(["loyalty points"]);
    expect(r.items.find((i) => i.value === "payments")?.status).toBe("unclear");
  });

  it("falls back to Groq when Gemini fails", async () => {
    vi.stubGlobal("fetch", vi.fn(async (url: string) =>
      String(url).includes("groq")
        ? new Response(JSON.stringify({ choices: [{ message: { content: JSON.stringify(ITEMS) } }] }), { status: 200 })
        : new Response("down", { status: 503 }),
    ));
    const ai = aiFromEnv({ GEMINI_API_KEY: "k", GROQ_API_KEY: "g" })!;
    const r = await review(TEXT, { mask: false, ai });
    expect(r.mode).toBe("ai-fallback");
    expect(r.model).toBe("openai/gpt-oss-120b");
  });

  it("drops to rules-only when every model fails", async () => {
    vi.stubGlobal("fetch", vi.fn(async () => new Response("down", { status: 500 })));
    const ai = aiFromEnv({ GEMINI_API_KEY: "k", GROQ_API_KEY: "g" })!;
    const r = await review(TEXT, { mask: false, ai });
    expect(r.mode).toBe("rules");
    expect(r.items.length).toBeGreaterThan(0);
  });

  it("no keys → rules only", () => expect(aiFromEnv({})).toBeNull());
});
