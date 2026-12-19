"use client";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useCallback, useEffect, useMemo, useState } from "react";
import type { Item, Question, Review, TemplateId } from "@/lib/types";
import { applyTemplate } from "@/lib/engine";
import { TEMPLATES, getTemplate, TEMPLATE_LIST, allTemplates, baseOf } from "@/lib/templates";
import { capitalise, wordCount } from "@/lib/text";
import { briefMarkdown, clientMessage, itemValue, questionsMarkdown } from "@/lib/compose";
import { getReview, getReviews, getSelection, getSettings, loadCustomTemplates, addCorrection, answerKeyFor, saveReview, saveSelection, type Settings } from "@/lib/store";
import { AppShell, MobileTabs, StepsBar, stepHref, type Step } from "./AppShell";
import { Chip, CoverageBar, Eyebrow, Icon, Quote, TONE, btnClass, type Tone } from "./ui";
import { WhyContent, WhyOverlay, type Selected } from "./WhyPanel";
import { QuotePanel, ScopePanel, ShareRow } from "./Extras";

import { SAMPLES, SAMPLE_REPLY } from "@/lib/samples";
import { MediaImport } from "./MediaImport";
import { WorkingOverlay } from "./WorkingOverlay";
import { useCloud } from "@/lib/useCloud";
export { SAMPLES, SAMPLE_REPLY };

const PIPE: [string, "AI" | "You" | "Code", string][] = [
  ["Paste", "You", "You paste the request as written."],
  ["Segment", "Code", "Split into sentences and phrases."],
  ["Extract", "AI", "Proposes items, each with a quote."],
  ["Verify", "Code", "Receipt Check: is the quote really there?"],
  ["Label", "Code", "Confirmed, Unclear or Missing."],
  ["Compose & rank", "Code", "Brief + questions by impact × uncertainty."],
  ["Edit & copy", "You", "Fix anything, then copy or download."],
];

function useCopy() {
  const [copied, setCopied] = useState<string | null>(null);
  const copy = useCallback(async (key: string, text: string) => {
    try {
      await navigator.clipboard.writeText(text);
    } catch {
      const ta = document.createElement("textarea");
      ta.value = text;
      document.body.appendChild(ta);
      ta.select();
      document.execCommand("copy");
      ta.remove();
    }
    setCopied(key);
    setTimeout(() => setCopied((c) => (c === key ? null : c)), 1600);
  }, []);
  return { copied, copy };
}

function download(name: string, text: string) {
  const url = URL.createObjectURL(new Blob([text], { type: "text/markdown;charset=utf-8" }));
  const a = document.createElement("a");
  a.href = url;
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 500);
}

function modeLabel(r: Review) {
  if (r.mode === "ai") return `AI: ${r.model}`;
  if (r.mode === "ai-fallback") return `AI fallback: ${r.model}`;
  return "Rules only";
}

export default function Workspace() {
  const params = useSearchParams();
  const router = useRouter();
  const stepParam = (params.get("step") as Step | null) ?? "paste";
  const idParam = params.get("id");
  const sample = params.get("sample") as keyof typeof SAMPLES | null;
  const isNew = params.get("new");
  const demo = params.get("demo");

  const [hydrated, setHydrated] = useState(false);
  const [review, setReview] = useState<Review | null>(null);
  const [text, setText] = useState("");
  const [settings, setSettings] = useState<Settings>({ mask: true, mode: "auto" });
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [selected, setSelected] = useState<Selected>(null);

  useEffect(() => {
    loadCustomTemplates();
    setSettings(getSettings());
    const r = idParam ? getReview(idParam) : stepParam !== "paste" ? getReviews()[0] ?? null : null;
    setReview(r);
    if (isNew) setText("");
    setHydrated(true);
  }, [idParam, stepParam, isNew]);

  const run = useCallback(
    async (input: string) => {
      setError(null);
      setLoading(true);
      try {
        const res = await fetch("/api/review", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ text: input, mask: settings.mask, mode: settings.mode }),
        });
        const data = await res.json();
        if (!res.ok) throw new Error(data.error ?? "Something went wrong.");
        saveReview(data as Review);
        setReview(data as Review);
        router.push(stepHref("review", (data as Review).id));
      } catch (e) {
        setError((e as Error).message || "Could not reach the server. Check your connection and try again.");
      } finally {
        setLoading(false);
      }
    },
    [router, settings],
  );

  // Browser extension: /app#text=… pre-fills the box. The text rides in the hash, so it never reaches a server log.
  // Nothing runs until the user presses the button.
  useEffect(() => {
    if (!hydrated) return;
    const h = window.location.hash;
    if (!h.startsWith("#text=")) return;
    try {
      setText(decodeURIComponent(h.slice(6)).slice(0, 6000));
    } catch {
      /* malformed link: leave the box empty */
    }
    window.history.replaceState(null, "", "/app");
  }, [hydrated]);

  // "See a sample review" runs the bakery sample straight away.
  useEffect(() => {
    if (hydrated && sample && SAMPLES[sample] && !loading) {
      setText(SAMPLES[sample]);
      router.replace("/app");
      void run(SAMPLES[sample]);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [hydrated, sample]);

  // "See it in 60 seconds": run the sample, apply the sample reply, land on version 2.
  const [demoStage, setDemoStage] = useState<string | null>(null);
  useEffect(() => {
    if (!hydrated || !demo || loading) return;
    router.replace("/app");
    void (async () => {
      setError(null);
      setLoading(true);
      try {
        setDemoStage("Reviewing the bakery request…");
        const r1 = await fetch("/api/review", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ text: SAMPLES.bakery, mask: settings.mask, mode: settings.mode }) });
        const v1 = await r1.json();
        if (!r1.ok) throw new Error(v1.error ?? "Something went wrong.");
        saveReview(v1 as Review);
        setDemoStage("Applying the client's reply…");
        const r2 = await fetch("/api/reply", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ version: { id: v1.id, text: v1.text, template: v1.template, version: 1 }, reply: SAMPLE_REPLY, mask: settings.mask, mode: settings.mode }),
        });
        const v2 = await r2.json();
        if (!r2.ok) throw new Error(v2.error ?? "Something went wrong.");
        saveReview(v2 as Review);
        setReview(v2 as Review);
        router.push(stepHref("review", (v2 as Review).id));
      } catch (e) {
        setError((e as Error).message || "Could not reach the server. Check your connection and try again.");
      } finally {
        setDemoStage(null);
        setLoading(false);
      }
    })();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [hydrated, demo]);

  const onSign = useCallback(
    (signed: boolean) => {
      if (!review) return;
      const next = { ...review, signedAt: signed ? new Date().toISOString() : undefined };
      saveReview(next);
      setReview(next);
    },
    [review],
  );

  const onEdit = useCallback(
    (item: Item, value: string | null) => {
      if (!review) return;
      if (value && value !== item.value && item.decision != null) addCorrection({ decision: item.decision, from: item.value ?? "", to: value, quote: item.receipts[0]?.quote, at: new Date().toISOString() });
      const allItems = (review.allItems ?? review.items).map((i) =>
        i.id === item.id ? { ...i, edited: value ? { value, at: new Date().toISOString() } : undefined } : i,
      );
      const next = applyTemplate({ ...review, allItems }, review.template);
      saveReview(next);
      setReview(next);
      if (selected?.kind === "item") {
        const it = next.items.find((i) => i.id === item.id);
        setSelected(it ? { kind: "item", item: it } : null);
      }
    },
    [review, selected],
  );

  // Switching project type re-scores the same checked items in the browser: no new request.
  const onTemplate = useCallback(
    (t: TemplateId) => {
      if (!review || t === review.template) return;
      const next = applyTemplate(review, t);
      saveReview(next);
      setReview(next);
      setSelected(null);
    },
    [review],
  );

  const onReply = useCallback(
    async (answer: string) => {
      if (!review) return;
      setError(null);
      setLoading(true);
      try {
        const res = await fetch("/api/reply", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            version: { id: review.id, text: review.text, replies: review.replies, template: baseOf(review.template), version: review.version ?? 1, replyFrom: review.replyFrom },
            reply: answer,
            mask: settings.mask,
            mode: settings.mode,
          }),
        });
        const data = await res.json();
        if (!res.ok) throw new Error(data.error ?? "Something went wrong.");
        // A custom project type lives in this browser: apply it again to the new version.
        const next = review.template !== baseOf(review.template) ? applyTemplate(data as Review, review.template) : (data as Review);
        saveReview(next);
        setReview(next);
        router.push(stepHref("review", next.id));
      } catch (e) {
        setError((e as Error).message || "Could not reach the server. Check your connection and try again.");
      } finally {
        setLoading(false);
      }
    },
    [review, router, settings],
  );

  const step: Step = review ? stepParam : "paste";
  const id = review?.id ?? null;

  if (!hydrated) return <div className="min-h-dvh bg-paper" />;

  const title = step === "paste" ? "New review" : review!.title;
  const sub =
    step === "paste"
      ? "Step 1 of 4 · paste the client's request"
      : `${new Date(review!.createdAt).toLocaleDateString("en-IN", { day: "numeric", month: "short" })} · ${review!.wordCount} words · ${modeLabel(review!)}`;

  return (
    <AppShell
      section="review"
      title={title}
      sub={sub}
      top={<StepsBar active={step} id={id} />}
      mobileTabs={<MobileTabs active={step} id={id} />}
      bottom={<MobileBottom step={step} review={review} loading={loading} text={text} onRun={() => run(text)} />}
    >
      {demoStage && (
        <div role="status" className="mx-4 mt-4 flex items-center gap-2.5 rounded-[14px] border border-violet bg-violet-soft px-4 py-3 text-sm font-semibold text-violet lg:mx-8">
          <Icon name="info" size={17} /> Demo: {demoStage}
        </div>
      )}
      <WorkingOverlay open={loading} kind={step === "questions" ? "reply" : "review"} version={review?.version ?? 1} />
      {step === "paste" && (
        <PasteStep text={text} setText={setText} settings={settings} loading={loading} error={error} onRun={() => run(text)} />
      )}
      {step === "review" && review && <ReviewStep review={review} onSelect={setSelected} onTemplate={onTemplate} />}
      {step === "brief" && review && <BriefStep review={review} selected={selected} onSelect={setSelected} onEdit={onEdit} onSign={onSign} settings={settings} />}
      {step === "questions" && review && <QuestionsStep review={review} onReply={onReply} loading={loading} error={error} />}
      {step !== "brief" && <WhyOverlay review={review!} selected={selected} onClose={() => setSelected(null)} onEdit={onEdit} />}
      {step === "brief" && (
        <div className="xl:hidden">
          <WhyOverlay review={review!} selected={selected} onClose={() => setSelected(null)} onEdit={onEdit} />
        </div>
      )}
    </AppShell>
  );
}

function MobileBottom({ step, review, loading, text, onRun }: { step: Step; review: Review | null; loading: boolean; text: string; onRun: () => void }) {
  const big = "flex h-[52px] w-full items-center justify-center gap-2 rounded-[14px] text-base font-bold no-underline";
  if (step === "paste")
    return (
      <div className="flex flex-col gap-2">
        <button type="button" disabled={loading || text.trim().length < 3} onClick={onRun} className={`${big} cursor-pointer border-0 bg-violet text-white disabled:opacity-50`}>
          {loading ? "Reviewing…" : "Run review"} {!loading && <Icon name="arrow" strokeWidth={2.2} />}
        </button>
        <span className="text-center text-xs text-muted">AI suggests items. Code checks each one against your text.</span>
      </div>
    );
  if (!review) return null;
  if (step === "review")
    return <Link href={stepHref("brief", review.id)} className={`${big} bg-violet text-white hover:text-white`}>Build brief <Icon name="arrow" strokeWidth={2.2} /></Link>;
  if (step === "brief")
    return (
      <div className="grid grid-cols-2 gap-2.5">
        <CopyBriefButton review={review} mobile />
        <Link href={stepHref("questions", review.id)} className={`${big} bg-violet text-[15px] text-white hover:text-white`}>Questions <Icon name="arrow" size={17} strokeWidth={2.2} /></Link>
      </div>
    );
  return <CopyMessageButton review={review} mobile />;
}

/* ---------------- 1 Paste ---------------- */

function PasteStep({ text, setText, settings, loading, error, onRun }: { text: string; setText: (s: string) => void; settings: Settings; loading: boolean; error: string | null; onRun: () => void }) {
  const words = wordCount(text);
  const [fromFile, setFromFile] = useState<string | null>(null);
  const [firstVisit, setFirstVisit] = useState(false);
  useEffect(() => setFirstVisit(getReviews().length === 0), []);
  const sampleBtn = (label: string, value: string) => {
    const on = text === value;
    return (
      <button type="button" onClick={() => setText(value)} className={`h-11 cursor-pointer rounded-full border px-3.5 text-[13px] font-semibold lg:h-9 ${on ? "border-violet bg-violet-soft text-violet" : "border-line-strong bg-white text-ink hover:bg-mist"}`}>
        {label}
      </button>
    );
  };
  return (
    <div className="grid gap-6 p-4 lg:grid-cols-[minmax(0,1fr)_360px] lg:px-8 lg:py-7">
      <div className="flex min-w-0 flex-col gap-5">
        {firstVisit && !text && (
          <aside aria-label="Getting started" className="flex flex-wrap items-center gap-x-3 gap-y-2 rounded-[14px] border border-violet/30 bg-violet-soft px-4 py-3 text-sm text-ink">
            <Icon name="info" size={17} className="shrink-0 text-violet" />
            <span className="min-w-0 flex-1"><strong>New here?</strong> Paste a client&apos;s message, or try a sample below. To see the whole journey (request → client reply → updated brief), watch the demo.</span>
            <Link href="/app?demo=1" className={btnClass("primary", "h-9")}>See it in 60 seconds</Link>
          </aside>
        )}
        <section className="flex flex-col gap-3.5 lg:rounded-2xl lg:border lg:border-line lg:bg-white lg:p-6">
          <div className="flex flex-col gap-3">
            <div className="flex flex-col gap-1">
              <label htmlFor="req" className="font-serif text-[22px] font-bold lg:text-xl">Client request</label>
              <span className="text-sm text-muted lg:text-[13px]">Paste it exactly as the client wrote it.</span>
            </div>
            <div className="hidden items-center gap-2 lg:flex">
              <span className="text-[13px] text-muted">Try a sample:</span>
              {sampleBtn("Bakery website", SAMPLES.bakery)}
              {sampleBtn("Hinglish", SAMPLES.hinglish)}
              {sampleBtn("Logo", SAMPLES.logo)}
              {sampleBtn("Online store", SAMPLES.store)}
              {sampleBtn("One line", SAMPLES.oneline)}
            </div>
          </div>
          <textarea
            id="req"
            value={text}
            onChange={(e) => setText(e.target.value)}
            onKeyDown={(e) => {
              if ((e.metaKey || e.ctrlKey) && e.key === "Enter" && words > 0) onRun();
            }}
            placeholder="e.g. Hi! We run a small bakery in Pune and need a website…"
            maxLength={6000}
            className="h-60 w-full resize-y rounded-[14px] border-[1.5px] border-violet bg-white px-4 py-3.5 text-base leading-relaxed text-ink outline-none placeholder:text-[#8d859a] lg:h-[210px] lg:rounded-xl lg:bg-paper lg:px-5 lg:py-[18px] lg:text-lg lg:leading-[1.7]"
          />
          <div className="flex items-center justify-between gap-4 text-[13px] text-muted">
            <span className="hidden lg:block">
              {settings.mask ? "Names, emails and phone numbers are hidden before the AI sees them." : "Personal details are sent as written."}{" "}
              <Link href="/history#settings" className="font-semibold">Change</Link>
            </span>
            <span>{words} words</span>
            <button type="button" onClick={() => setText("")} className="h-11 cursor-pointer border-0 bg-transparent px-1 text-sm font-semibold text-violet lg:hidden">Clear</button>
          </div>
          <MediaImport onText={(t, from) => { setText(text.trim() ? `${text.trim()}\n\n${t}` : t); setFromFile(from); }} />
          {fromFile && (
            <p className="m-0 flex items-start gap-2 rounded-[10px] bg-warn-bg px-3.5 py-2.5 text-[13px] text-warn">
              <Icon name="info" size={16} className="mt-px shrink-0" />
              <span>Text from <strong>{fromFile}</strong> was written out by AI. Check it against the original before you review: every quote will come from this text.</span>
            </p>
          )}
          <div className="flex flex-col gap-2 lg:hidden">
            <span className="text-[13px] font-semibold text-muted">Or try a sample</span>
            <div className="flex flex-wrap gap-2">{sampleBtn("Bakery website", SAMPLES.bakery)}{sampleBtn("Hinglish", SAMPLES.hinglish)}{sampleBtn("Logo", SAMPLES.logo)}{sampleBtn("Online store", SAMPLES.store)}{sampleBtn("One line", SAMPLES.oneline)}</div>
          </div>
          <Link href="/history#settings" className="flex items-start gap-3 rounded-[14px] border border-line bg-white p-3.5 text-sm leading-snug text-ink no-underline lg:hidden">
            <Icon name={settings.mask ? "lock" : "info"} className="mt-0.5 text-violet" />
            {settings.mask ? "Names, emails and phone numbers are hidden before the AI sees them." : "Personal details are sent as written. Tap to change."}
          </Link>
          {error && <p role="alert" className="m-0 rounded-[10px] bg-miss-bg px-3.5 py-2.5 text-sm font-medium text-miss">{error}</p>}
          <div className="hidden items-center gap-4 border-t border-line pt-4 lg:flex">
            <button type="button" aria-busy={loading} onClick={onRun} disabled={loading || words === 0} className={btnClass("primary", "h-12")}>
              {loading ? "Reviewing…" : "Run review"} {!loading && <Icon name="arrow" size={17} strokeWidth={2} />}
            </button>
            <span className="text-[13px] text-muted">{loading ? "Extracting, then checking every quote against your text." : "AI suggests items. Code checks each one against your text. Ctrl + Enter also runs it."}</span>
          </div>
        </section>
        <section className="hidden flex-col gap-3.5 rounded-2xl border border-line bg-white px-6 py-[22px] lg:flex">
          <div className="flex items-baseline justify-between gap-4">
            <h2 className="m-0 font-serif text-lg font-bold">Every request is checked against the decisions for its project type</h2>
            <span className="text-[13px] text-muted">Detected automatically; you can switch after the review. English, Hinglish and Hindi.</span>
          </div>
          <ol className="m-0 grid list-none grid-cols-4 gap-2 p-0">
            {TEMPLATE_LIST.map((t) => (
              <li key={t.id} className="flex flex-col gap-1 rounded-[10px] border border-line bg-paper px-3 py-2.5">
                <span className="text-[11px] font-bold text-violet">{t.decisions.length} DECISIONS</span>
                <span className="text-[14px] font-semibold">{t.name}</span>
                <span className="text-[12px] leading-snug text-muted">{t.decisions.slice(0, 5).map((d) => d.short).join(" · ")}…</span>
              </li>
            ))}
          </ol>
        </section>
      </div>
      <aside className="hidden flex-col gap-4 self-start rounded-2xl border border-line bg-white p-6 lg:flex">
        <h2 className="m-0 font-serif text-lg font-bold">What happens next</h2>
        <ol className="m-0 flex list-none flex-col gap-3.5 p-0">
          {PIPE.map(([n, who, d], i) => (
            <li key={n} className="grid grid-cols-[26px_minmax(0,1fr)_auto] items-start gap-2.5">
              <span className={`flex h-[26px] w-[26px] items-center justify-center rounded-full border border-ink text-xs font-bold ${i === 0 || i === 6 ? "bg-ink text-white" : "bg-white text-ink"}`}>{i + 1}</span>
              <span className="flex flex-col gap-0.5"><span className="text-sm font-semibold">{n}</span><span className="text-xs leading-snug text-muted">{d}</span></span>
              <span className={`rounded-full px-2 py-0.5 text-[11px] font-bold ${who === "AI" ? "bg-violet-soft text-violet" : who === "You" ? "bg-peach-soft text-peach-ink" : "bg-[#ece8f1] text-muted"}`}>{who.toUpperCase()}</span>
            </li>
          ))}
        </ol>
        <div className="flex gap-2.5 rounded-xl bg-violet-soft px-3.5 py-3 text-[13px] leading-normal">
          <Icon name="shield" className="text-violet" />
          <span>If the AI&apos;s quote isn&apos;t in your text, the item is dropped and logged. Nothing is shown as fact without proof.</span>
        </div>
      </aside>
    </div>
  );
}

/* ---------------- 2 Review ---------------- */

function ReceiptLog({ review }: { review: Review }) {
  const [open, setOpen] = useState(false);
  const kept = review.items.length;
  const proposed = review.proposedByAi;
  return (
    <div className="flex gap-3 rounded-xl border border-line bg-paper px-3.5 py-3">
      <Icon name="shield" size={20} className="text-violet" />
      <div className="flex min-w-0 flex-col gap-0.5 text-[13px] leading-snug">
        <span className="font-semibold">
          {review.mode === "rules" ? `Receipt Check: ${kept} of ${kept} kept` : `Receipt Check: ${review.dropped.length} AI item${review.dropped.length === 1 ? "" : "s"} dropped`}
        </span>
        <span className="text-muted">
          {review.mode === "rules"
            ? "Every item quotes the request exactly."
            : review.dropped.length
              ? <>Quote not in the request. <button type="button" onClick={() => setOpen(!open)} className="cursor-pointer border-0 bg-transparent p-0 text-[13px] font-semibold text-violet underline">{open ? "Hide log" : "View log"}</button></>
              : `All ${proposed} AI proposals had a real quote.`}
        </span>
        {open && (
          <ul className="m-0 mt-1 flex list-none flex-col gap-1 p-0 text-xs">
            {review.dropped.map((d, i) => (
              <li key={i} className="text-muted"><span className="font-semibold text-ink">{d.label}:</span> “{d.quote}” — {d.reason}</li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}

function ItemCard({ item, onClick, pos }: { item: Item; onClick: () => void; pos?: number }) {
  const t = TONE[item.status];
  return (
    <li>
      <button type="button" onClick={onClick} className="flex w-full cursor-pointer flex-col gap-1 rounded-xl border border-line bg-white px-3.5 py-[11px] text-left text-ink hover:border-violet">
        <Eyebrow>{item.label}{pos ? ` · ${String(pos).padStart(2, "0")}` : ""}</Eyebrow>
        <span className="text-base font-semibold">
          {capitalise(itemValue(item))}
          {item.edited && <span className="ml-2 rounded-full bg-violet-soft px-2 py-0.5 align-middle text-[11px] font-bold text-violet">confirmed by you</span>}
          {item.excluded && <span className="ml-2 rounded-full bg-ok-bg px-2 py-0.5 align-middle text-[11px] font-bold text-ok">not in this version</span>}
          {item.receipts.some((r) => r.from === "reply") && <span className="ml-2 rounded-full bg-peach-soft px-2 py-0.5 align-middle text-[11px] font-bold text-peach-ink">from reply</span>}
        </span>
        <span className="flex flex-wrap gap-x-2">{item.receipts.map((r, i) => <Quote key={i} text={r.quote} />)}</span>
        {item.status === "unclear" && (
          <span className={`flex items-center gap-1.5 text-xs font-semibold ${t.fg}`}>
            <Icon name="info" size={14} strokeWidth={2} />
            {shortReason(item)}
          </span>
        )}
      </button>
    </li>
  );
}

function shortReason(i: Item): string {
  const r = i.reasons.find((x) => !x.startsWith("Vague word")) ?? i.reasons[0] ?? "";
  if (r.startsWith("Hedged")) return "Hedged: neither in nor out";
  if (r.startsWith("Near match")) return "Approximate match";
  return r.replace(/\.$/, "").replace(/\s*\(G2\)/, "");
}

function GapCard({ gap, onClick, rules, review }: { gap: Review["gaps"][number]; onClick: () => void; rules: boolean; review: Review }) {
  return (
    <li>
      <button type="button" onClick={onClick} className="flex w-full cursor-pointer flex-col gap-1 rounded-xl border border-line bg-white px-3.5 py-[11px] text-left text-ink hover:border-violet">
        <Eyebrow>{getTemplate(review.template ?? "website").decisions.find((d) => d.id === gap.decision)?.short ?? "Decision"}</Eyebrow>
        <span className="text-base font-semibold">{gap.label}</span>
        <span className="text-[13px] text-muted">{gap.note}</span>
        <span className="flex items-center gap-1.5 text-xs font-semibold text-miss">
          <Icon name="msg" size={14} strokeWidth={2} />
          {rules ? "Not checked by AI · question added" : "Question added"}
        </span>
      </button>
    </li>
  );
}

function Column({ tone, n, sub, children }: { tone: Tone; n: number; sub: string; children: React.ReactNode }) {
  const t = TONE[tone];
  return (
    <section className={`flex min-w-0 flex-col gap-2.5 rounded-2xl p-3.5 ${t.bg}`}>
      <header className="flex items-center justify-between gap-2 px-1 pt-0.5 pb-1">
        <h2 className={`m-0 flex items-center gap-2 text-base font-bold ${t.fg}`}>
          <Icon name={t.icon} strokeWidth={2.2} />
          {tone === "missing" ? "Missing" : t.word} <span className="font-semibold">{n}</span>
        </h2>
        <span className={`text-xs font-medium ${t.fg}`}>{sub}</span>
      </header>
      <ul className="m-0 flex list-none flex-col gap-2 p-0">{children}</ul>
    </section>
  );
}


function RequestText({ review, onSelect }: { review: Review; onSelect: (s: Selected) => void }) {
  const marks = review.items
    .flatMap((i) => i.receipts.map((r) => ({ r, i })))
    .sort((a, b) => a.r.start - b.r.start);
  const parts: React.ReactNode[] = [];
  let pos = 0;
  const rf = review.replyFrom;
  let divided = false;
  const plain = (a: number, b: number) => {
    if (rf !== undefined && !divided && a <= rf && rf <= b) {
      divided = true;
      parts.push(review.text.slice(a, rf).replace(/\s+$/, ""));
      parts.push(<span key="reply-divider" className="my-2 block border-t border-dashed border-line-strong pt-2 text-[11px] font-bold tracking-[0.08em] text-peach-ink">CLIENT&apos;S REPLY</span>);
      parts.push(review.text.slice(rf, b));
    } else if (b > a) parts.push(review.text.slice(a, b));
  };
  marks.forEach(({ r, i }, n) => {
    if (r.start < pos) return; // skip overlaps
    plain(pos, r.start);
    parts.push(
      <button
        key={n}
        type="button"
        onClick={() => onSelect({ kind: "item", item: i })}
        title={`${i.label}: ${i.status}`}
        className={`cursor-pointer rounded border-0 px-0.5 py-px font-[inherit] text-[length:inherit] font-semibold ${i.status === "confirmed" ? "bg-ok-bg text-ok" : "bg-warn-bg text-warn"}`}
      >
        {review.text.slice(r.start, r.end)}
      </button>,
    );
    pos = r.end;
  });
  if (pos < review.text.length) plain(pos, review.text.length);
  return (
    <details className="group rounded-[14px] border border-line bg-white px-4 py-3 lg:rounded-2xl lg:px-[22px]" open>
      <summary className="flex min-h-8 cursor-pointer list-none items-center justify-between gap-3 text-[13px] font-semibold text-muted">
        <span className="flex items-center gap-2"><Eyebrow>{review.replyFrom !== undefined ? "Client request + reply" : "Client request"}</Eyebrow>{review.masked && review.maskedCount > 0 && <span className="text-xs font-medium">· {review.maskedCount} personal detail{review.maskedCount > 1 ? "s" : ""} hidden</span>}</span>
        <span className="flex items-center gap-1 text-xs">Click a highlight to see why<Icon name="chev" size={16} className="transition-transform group-open:rotate-180" /></span>
      </summary>
      <p className="m-0 mt-2 text-[15px] leading-[1.8] whitespace-pre-line text-ink">{parts}</p>
    </details>
  );
}

function TemplateBar({ review, onTemplate }: { review: Review; onTemplate: (t: TemplateId) => void }) {
  return (
    <div role="radiogroup" aria-label="Project type" className="flex flex-wrap items-center gap-1.5">
      <span className="mr-1 text-[13px] font-semibold text-muted">Project type</span>
      {allTemplates().map((t) => {
        const on = review.template === t.id;
        return (
          <button key={t.id} type="button" role="radio" aria-checked={on} onClick={() => onTemplate(t.id)} className={`h-9 cursor-pointer rounded-full border px-3 text-[13px] font-semibold ${on ? "border-violet bg-violet text-white" : "border-line-strong bg-white text-ink hover:bg-mist"}`}>
            {t.name}
            {review.templateAuto === t.id && <span className={`ml-1.5 text-[10px] font-bold ${on ? "text-white/80" : "text-violet"}`}>AUTO</span>}
          </button>
        );
      })}
      <Link href="/history#templates" className="h-9 rounded-full border border-dashed border-line-strong px-3 text-[13px] leading-9 font-semibold text-muted no-underline hover:text-violet">+ Your own</Link>
      {review.lang && review.lang !== "en" && <span className="ml-1 rounded-full bg-peach-soft px-2.5 py-1 text-[12px] font-bold text-peach-ink">{review.lang === "hindi" ? "Hindi" : "Hinglish"} request</span>}
    </div>
  );
}

function VersionBanner({ review }: { review: Review }) {
  const saved = review.parentId ? getReview(review.parentId) : null;
  // Compare under the same project type, so the numbers line up.
  const parent = saved ? applyTemplate(saved, review.template ?? "website") : null;
  if (!review.version || review.version < 2) {
    if (!review.conflicts?.length) return null;
    return (
      <section aria-label="Conflicting answers" className="flex flex-col gap-1 rounded-[14px] border border-warn/30 bg-warn-bg px-4 py-3 lg:rounded-2xl lg:px-[22px]">
        {review.conflicts.map((c, n) => (
          <span key={n} className="text-[13px] font-semibold text-warn">Two different {c.label.toLowerCase()}s: “{c.beforeQuote}” and “{c.afterQuote}”. The later one is used — ask the client which is right.</span>
        ))}
      </section>
    );
  }
  const tpl = getTemplate(review.template ?? "website");
  const closed = parent ? tpl.decisions.filter((d) => parent.coverage.byDecision[d.id] !== "confirmed" && review.coverage.byDecision[d.id] === "confirmed") : [];
  return (
    <section aria-label="What changed" className="flex flex-col gap-2 rounded-[14px] border border-peach-ink/30 bg-peach-soft px-4 py-3 lg:rounded-2xl lg:px-[22px]">
      <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
        <span className="text-[13px] font-bold tracking-[0.06em] text-peach-ink">VERSION {review.version} · AFTER THE CLIENT&apos;S REPLY</span>
        {parent && <span className="text-[13px] text-ink">Coverage {parent.coverage.answered} → <strong>{review.coverage.answered}</strong> of {tpl.decisions.length} · questions {parent.questions.length} → <strong>{review.questions.length}</strong></span>}
        {parent && <Link href={stepHref("review", parent.id)} className="text-[13px] font-semibold">See version {review.version - 1}</Link>}
      </div>
      {closed.length > 0 && <span className="text-[13px] text-ink">Now answered: {closed.map((d) => d.short).join(" · ")}</span>}
      {(review.conflicts ?? []).map((c, n) => (
        <span key={n} className="flex items-start gap-1.5 text-[13px] font-semibold text-warn">
          <Icon name="alert" size={15} strokeWidth={2} className="mt-0.5 shrink-0" />
          {c.label} changed: “{c.beforeQuote}” → “{c.afterQuote}”. The latest answer is used — confirm with the client if unsure.
        </span>
      ))}
    </section>
  );
}

function ReviewStep({ review, onSelect, onTemplate }: { review: Review; onSelect: (s: Selected) => void; onTemplate: (t: TemplateId) => void }) {
  const [filter, setFilter] = useState<Tone>("unclear");
  const conf = review.items.filter((i) => i.status === "confirmed" || i.edited);
  const unc = review.items.filter((i) => i.status === "unclear" && !i.edited);
  const tpl = getTemplate(review.template ?? "website");
  const rules = review.mode === "rules";
  const { answered: a, unclear: u, missing: m } = review.coverage;
  const counts = { confirmed: conf.length, unclear: unc.length, missing: review.gaps.length };
  const list = (tone: Tone) =>
    tone === "missing"
      ? review.gaps.map((g) => <GapCard key={g.id} gap={g} rules={rules} review={review} onClick={() => onSelect({ kind: "gap", gap: g })} />)
      : (tone === "confirmed" ? conf : unc).map((i) => <ItemCard key={i.id} item={i} pos={i.decision ? tpl.decisions.findIndex((d) => d.id === i.decision) + 1 : 0} onClick={() => onSelect({ kind: "item", item: i })} />);

  return (
    <div className="flex flex-col gap-3 p-4 lg:gap-[18px] lg:px-8 lg:pt-6 lg:pb-7">
      {review.notes.length > 0 && review.mode === "rules" && (
        <p className="m-0 flex items-center gap-2 rounded-[10px] border border-line bg-white px-3.5 py-2 text-[13px] text-muted">
          <Icon name="info" size={16} className="shrink-0 text-violet" /> <span>{review.notes[0]}{/not checked by AI/.test(review.notes[0]) ? "" : " Missing items are shown as “not checked by AI”."}</span>
        </p>
      )}
      <VersionBanner review={review} />
      <TemplateBar review={review} onTemplate={onTemplate} />
      <section aria-label="Coverage" className="grid items-center gap-4 rounded-[14px] border border-line bg-white p-4 lg:grid-cols-[minmax(0,1fr)_330px_auto] lg:gap-6 lg:rounded-2xl lg:px-[22px] lg:py-[18px]">
        <div className="flex min-w-0 flex-col gap-2.5">
          <div className="flex flex-wrap items-baseline justify-between gap-x-3 lg:justify-start">
            <h2 className="m-0 font-serif text-lg font-bold"><span className="lg:hidden">{review.title}</span><span className="hidden lg:inline">Coverage across {tpl.decisions.length} decisions</span></h2>
            <span className="text-[13px] text-muted">{a} answered · {u} unclear · {m} missing</span>
          </div>
          <div className="flex items-center gap-4">
            <CoverageBar a={a} u={u} m={m} className="w-full lg:w-[150px] lg:shrink-0" />
            <ol className="m-0 hidden list-none gap-1 p-0 lg:flex">
              {tpl.decisions.map((d, k) => {
                const st = review.coverage.byDecision[d.id] ?? "missing";
                const t = TONE[st];
                return (
                  <li key={d.id} title={`${k + 1}. ${d.name}: ${t.word}`} className={`flex h-[30px] w-[30px] items-center justify-center rounded-lg text-xs font-bold ${t.bg} ${t.fg}`}>
                    {String(k + 1).padStart(2, "0")}
                  </li>
                );
              })}
            </ol>
          </div>
        </div>
        <div className="hidden lg:block"><ReceiptLog review={review} /></div>
        <div className="hidden lg:block"><Link href={stepHref("brief", review.id)} className={btnClass("primary", "h-[46px]")}>Build brief <Icon name="arrow" size={17} strokeWidth={2} /></Link></div>
      </section>

      <RequestText review={review} onSelect={onSelect} />

      {/* mobile filter */}
      <div role="group" aria-label="Filter items" className="flex gap-1.5 lg:hidden">
        {(["confirmed", "unclear", "missing"] as Tone[]).map((t) => {
          const on = filter === t;
          return (
            <button key={t} type="button" aria-pressed={on} onClick={() => setFilter(t)} className={`h-11 flex-1 cursor-pointer rounded-[10px] border-0 text-[13px] font-bold ${on ? `${TONE[t].bar} text-white` : `${TONE[t].bg} ${TONE[t].fg}`} ${on && t === "unclear" ? "!bg-warn" : ""} ${on && t === "confirmed" ? "!bg-ok" : ""} ${on && t === "missing" ? "!bg-miss" : ""}`}>
              {TONE[t].word} {counts[t]}
            </button>
          );
        })}
      </div>
      <ul className="m-0 flex list-none flex-col gap-2 p-0 lg:hidden">{list(filter)}</ul>
      <div className="lg:hidden"><ReceiptLog review={review} /></div>

      <div className="hidden items-start gap-4 lg:grid lg:grid-cols-3">
        <Column tone="confirmed" n={conf.length} sub="Client's own words">{list("confirmed")}</Column>
        <Column tone="unclear" n={unc.length} sub="Said, but vague">{list("unclear")}</Column>
        <Column tone="missing" n={review.gaps.length} sub={rules ? "Not found · not checked by AI" : "Not in the request"}>{list("missing")}</Column>
      </div>
    </div>
  );
}

/* ---------------- 3 Brief ---------------- */

function CopyBriefButton({ review, mobile }: { review: Review; mobile?: boolean }) {
  const { copied, copy } = useCopy();
  const on = copied === "brief";
  return mobile ? (
    <button type="button" onClick={() => copy("brief", briefMarkdown(review))} className="flex h-[52px] cursor-pointer items-center justify-center gap-2 rounded-[14px] border border-line-strong bg-white text-[15px] font-bold text-ink">
      <Icon name={on ? "check" : "copy"} size={17} strokeWidth={2} />{on ? "Copied" : "Copy brief"}
    </button>
  ) : (
    <button type="button" onClick={() => copy("brief", briefMarkdown(review))} className={btnClass("dark", "h-10")} aria-live="polite">
      <Icon name={on ? "check" : "copy"} size={17} strokeWidth={2} />{on ? "Copied" : "Copy brief"}
    </button>
  );
}

function BriefRow({ item, selected, onClick }: { item: Item; selected: boolean; onClick: () => void }) {
  const t = TONE[item.status];
  return (
    <li>
      <button
        type="button"
        onClick={onClick}
        aria-pressed={selected}
        className={`grid min-h-11 w-full cursor-pointer grid-cols-[minmax(0,1fr)_auto] items-center gap-3 rounded-[10px] border-2 px-3 py-1.5 text-left text-ink lg:grid-cols-[150px_170px_minmax(0,1fr)_18px] ${selected ? "border-violet bg-violet-tint" : "border-transparent bg-transparent hover:bg-paper"}`}
      >
        <span className="text-[13px] text-muted">{item.label}</span>
        <span className="flex items-center gap-2 text-right text-sm font-semibold lg:text-left">
          <span className={`hidden h-2 w-2 shrink-0 rounded-full lg:block ${t.bar}`} />
          {capitalise(itemValue(item))}
          {item.edited && <span className="rounded-full bg-violet-soft px-1.5 py-px text-[10px] font-bold text-violet">confirmed by you</span>}
          {item.excluded && <span className="rounded-full bg-ok-bg px-1.5 py-px text-[10px] font-bold text-ok">not now</span>}
          <Icon name="check" size={15} strokeWidth={2.4} className={`lg:hidden ${item.status === "confirmed" ? "text-ok" : "hidden"}`} />
        </span>
        <span className="hidden truncate text-[13px] text-muted italic lg:block">{item.receipts.map((r) => `“${r.quote}”`).join(" · ")}</span>
        <Icon name="chevr" size={16} className="hidden text-muted lg:block" />
      </button>
    </li>
  );
}

function Collapsible({ tone, n, preview, children, defaultOpen }: { tone: Tone; n: number; preview: string; children: React.ReactNode; defaultOpen?: boolean }) {
  const [open, setOpen] = useState(Boolean(defaultOpen));
  return (
    <section className="flex flex-col rounded-[14px] border border-line bg-white px-4 py-2 lg:contents">
      <button type="button" aria-expanded={open} onClick={() => setOpen(!open)} className="flex min-h-11 cursor-pointer items-center justify-between gap-3 border-0 bg-transparent p-0 text-left lg:hidden">
        <span className="flex flex-col items-start gap-1"><Chip tone={tone} n={n} small />{!open && <span className="text-[13px] text-muted">{preview}</span>}</span>
        <Icon name="chev" className={`text-muted transition-transform ${open ? "rotate-180" : ""}`} />
      </button>
      <div className={`${open ? "block" : "hidden"} lg:block`}>{children}</div>
    </section>
  );
}

function BriefStep({ review, selected, onSelect, onEdit, onSign, settings }: { review: Review; selected: Selected; onSelect: (s: Selected) => void; onEdit: (i: Item, v: string | null) => void; onSign: (signed: boolean) => void; settings: Settings }) {
  const conf = review.items.filter((i) => i.status === "confirmed" || i.edited);
  const unc = review.items.filter((i) => i.status === "unclear" && !i.edited);
  const tpl = getTemplate(review.template ?? "website");
  // On wide screens the panel is always open: default to the first unclear item.
  const [wide, setWide] = useState(false);
  useEffect(() => {
    const mq = window.matchMedia("(min-width: 1280px)");
    const f = () => setWide(mq.matches);
    f();
    mq.addEventListener("change", f);
    return () => mq.removeEventListener("change", f);
  }, []);
  const deadline = unc.find((i) => i.decision === 6) ?? unc[0] ?? conf[0];
  const current: Selected = selected ?? (wide && deadline ? { kind: "item", item: deadline } : null);
  const selId = current?.kind === "item" ? current.item.id : current?.kind === "gap" ? current.gap.id : null;
  const block = (tone: Tone, items: Item[]) => (
    <div className="flex flex-col gap-1">
      <h3 className={`m-0 mb-1 hidden text-[13px] font-bold tracking-[0.06em] lg:block ${TONE[tone].fg}`}>{TONE[tone].word.toUpperCase()} · {items.length}</h3>
      <ul className="m-0 flex list-none flex-col p-0">{items.map((i) => <BriefRow key={i.id} item={i} selected={selId === i.id} onClick={() => onSelect({ kind: "item", item: i })} />)}</ul>
    </div>
  );
  const client = review.items.find((i) => i.label === "Client");
  return (
    <div className="grid gap-6 p-4 xl:grid-cols-[minmax(0,1fr)_400px] lg:px-8 lg:pt-6 lg:pb-7">
      <div className="flex min-w-0 flex-col gap-6">
      <article className="flex min-w-0 flex-col gap-2.5 lg:gap-3.5 lg:rounded-2xl lg:border lg:border-line lg:bg-white lg:p-6">
        <header className="flex flex-wrap items-start justify-between gap-4 px-1 lg:px-0">
          <div className="flex min-w-0 flex-col gap-1">
            <h2 className="m-0 font-serif text-[21px] font-bold lg:text-2xl">Project brief — {review.title}</h2>
            <span className="text-[13px] leading-normal text-muted">
              {client ? `${capitalise(client.value)}. ` : ""}{tpl.name} · {review.coverage.answered} of {tpl.decisions.length} decisions answered{review.version > 1 ? ` · version ${review.version}` : ""}. Click a row to see why, or to edit it; edits are tagged.
            </span>
          </div>
          <div className="hidden shrink-0 gap-2 lg:flex">
            <button type="button" onClick={() => window.print()} className={btnClass("ghost", "h-10")}><Icon name="file" size={17} strokeWidth={2} />Print / PDF</button>
            <button type="button" onClick={() => download(`plainsight-brief-${review.id}.md`, briefMarkdown(review))} className={btnClass("ghost", "h-10")}><Icon name="download" size={17} strokeWidth={2} />Download .md</button>
            <CopyBriefButton review={review} />
          </div>
        </header>
        <Collapsible tone="confirmed" n={conf.length} preview={conf.map((i) => capitalise(itemValue(i))).join(" · ")} defaultOpen>{block("confirmed", conf)}</Collapsible>
        <Collapsible tone="unclear" n={unc.length} preview={unc.map((i) => i.label).join(" · ")}>{block("unclear", unc)}</Collapsible>
        <Collapsible tone="missing" n={review.gaps.length} preview={review.gaps.map((g) => g.label).join(" · ")}>
          <div className="flex flex-col gap-2 pb-2 lg:pb-0">
            <h3 className="m-0 hidden text-[13px] font-bold tracking-[0.06em] text-miss lg:block">MISSING · {review.gaps.length}{review.mode === "rules" ? " · NOT CHECKED BY AI" : ""}</h3>
            <ul className="m-0 flex list-none flex-wrap gap-2 p-0">
              {review.gaps.map((g) => (
                <li key={g.id}>
                  <button type="button" onClick={() => onSelect({ kind: "gap", gap: g })} className={`flex h-9 cursor-pointer items-center gap-1.5 rounded-full border-2 px-3 text-[13px] font-semibold text-miss ${selId === g.id ? "border-violet bg-miss-bg" : "border-transparent bg-miss-bg"}`}>
                    <Icon name="alert" size={14} strokeWidth={2} />{g.label}
                  </button>
                </li>
              ))}
            </ul>
          </div>
        </Collapsible>
        <button type="button" onClick={() => download(`plainsight-brief-${review.id}.md`, briefMarkdown(review))} className="flex h-11 cursor-pointer items-center justify-center gap-2 border-0 bg-transparent text-sm font-semibold text-violet lg:hidden">
          <Icon name="download" size={16} strokeWidth={2} />Download brief (.md)
        </button>
      </article>
      <div className="no-print flex flex-col gap-6"><QuotePanel review={review} /><ScopePanel review={review} onSign={onSign} settings={settings} /></div>
      </div>
      <aside aria-label="Why this label?" className="hidden self-start rounded-2xl border border-line bg-white p-[22px] shadow-[0_18px_40px_rgba(36,28,56,0.10)] xl:block">
        <WhyContent review={review} selected={current} onEdit={onEdit} />
      </aside>
    </div>
  );
}

/* ---------------- 4 Questions ---------------- */

function useSelection(review: Review) {
  const [sel, setSel] = useState<string[]>([]);
  useEffect(() => {
    const load = () => setSel(getSelection(review.id) ?? review.questions.slice(0, 5).map((q) => q.id));
    load();
    window.addEventListener("plainsight:store", load);
    return () => window.removeEventListener("plainsight:store", load);
  }, [review]);
  const toggle = (id: string) => {
    const next = sel.includes(id) ? sel.filter((x) => x !== id) : [...sel, id];
    setSel(next);
    saveSelection(review.id, next);
  };
  const chosen = useMemo(() => review.questions.filter((q) => sel.includes(q.id)), [review, sel]);
  return { sel, toggle, chosen };
}

function CopyMessageButton({ review, mobile }: { review: Review; mobile?: boolean }) {
  const { chosen } = useSelection(review);
  const { copied, copy } = useCopy();
  const on = copied === "msg";
  void mobile;
  return (
    <button type="button" disabled={!chosen.length} onClick={() => copy("msg", clientMessage(review, chosen))} className="flex h-[52px] w-full cursor-pointer items-center justify-center gap-2 rounded-[14px] border-0 bg-violet text-base font-bold text-white disabled:opacity-50">
      <Icon name={on ? "check" : "copy"} strokeWidth={2} />{on ? "Copied" : `Copy message · ${chosen.length} question${chosen.length === 1 ? "" : "s"}`}
    </button>
  );
}

function QRow({ q, n, on, toggle }: { q: Question; n: number; on: boolean; toggle: () => void }) {
  return (
    <li>
      <label className={`grid cursor-pointer grid-cols-[20px_minmax(0,1fr)] items-start gap-3 rounded-[14px] border border-line px-3.5 py-3 lg:grid-cols-[22px_26px_minmax(0,1fr)_auto] lg:items-center lg:rounded-xl lg:py-2 ${on ? "bg-white" : "bg-paper"}`}>
        <input type="checkbox" checked={on} onChange={toggle} className="mt-0.5 h-5 w-5 accent-violet lg:mt-0 lg:h-[18px] lg:w-[18px]" />
        <span className={`hidden font-serif text-lg font-bold lg:block ${on ? "text-violet" : "text-muted"}`}>{n}</span>
        <span className="flex min-w-0 flex-col gap-1.5 lg:gap-1">
          <span className="text-sm leading-snug font-semibold text-ink lg:text-[15px]"><span className="lg:hidden">{n}. </span>{q.text}</span>
          <span className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-xs text-muted">
            <Chip tone={q.status} small />
            <span className="hidden lg:inline">{q.basis}</span>
            <span aria-hidden="true" className="hidden lg:inline">·</span>
            <span className="hidden lg:inline">{q.category} {q.impact} × {q.status === "missing" ? "Missing" : "Unclear"} {q.uncertainty}</span>
            <span className={`rounded-full px-2 py-0.5 text-xs font-bold lg:hidden ${q.score >= 3 ? "bg-ink text-white" : "bg-[#ece8f1] text-ink"}`}>Priority {q.score}</span>
          </span>
        </span>
        <span title="Priority" className={`hidden h-9 min-w-9 items-center justify-center rounded-[10px] text-[15px] font-bold lg:flex ${q.score >= 3 ? "bg-ink text-white" : "bg-[#ece8f1] text-ink"}`}>{q.score}</span>
      </label>
    </li>
  );
}

function ReplyPanel({ review, onReply, loading, error }: { review: Review; onReply: (t: string) => void; loading: boolean; error: string | null }) {
  const [answer, setAnswer] = useState("");
  const isBakery = review.text.startsWith(SAMPLES.bakery.slice(0, 30));
  const sync = useCloud();
  const [key, setKey] = useState<string | null>(null);
  useEffect(() => {
    const load = () => setKey(answerKeyFor(review.id) ?? (review.parentId ? answerKeyFor(review.parentId) : null));
    load();
    window.addEventListener("plainsight:store", load);
    return () => window.removeEventListener("plainsight:store", load);
  }, [review.id, review.parentId]);
  const [pull, setPull] = useState<string | null>(null);
  const getAnswers = async () => {
    setPull("Checking…");
    try {
      const r = await fetch(`/api/answers?id=${encodeURIComponent(key!)}`);
      const j = await r.json();
      if (r.ok) { setAnswer(j.text); setPull(null); } else setPull(j.error ?? "No answers yet.");
    } catch { setPull("Couldn't check right now."); }
  };
  return (
    <section aria-label="Client replied" className="flex flex-col gap-2.5 rounded-2xl border border-line bg-white p-4 lg:p-[22px]">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <h2 className="m-0 font-serif text-lg font-bold lg:text-xl">Client replied?</h2>
        <span className="text-xs text-muted">Version {review.version ?? 1} → {(review.version ?? 1) + 1}</span>
      </div>
      <span className="text-[13px] leading-snug text-muted">Paste their answer. Plainsight checks the request and the reply together, quotes the reply too, and shows what is now answered.</span>
      <textarea
        aria-label="Client's reply"
        value={answer}
        onChange={(e) => setAnswer(e.target.value)}
        onKeyDown={(e) => {
          if ((e.metaKey || e.ctrlKey) && e.key === "Enter" && !loading && answer.trim().length >= 2) onReply(answer);
        }}
        maxLength={6000}
        placeholder="e.g. Thanks! We need it live by 20 December. Budget is ₹25,000…"
        className="h-32 w-full resize-y rounded-xl border-[1.5px] border-line-strong bg-paper px-3.5 py-3 text-[15px] leading-relaxed text-ink outline-none focus:border-violet"
      />
      {error && <p role="alert" className="m-0 rounded-[10px] bg-miss-bg px-3.5 py-2.5 text-sm font-medium text-miss">{error}</p>}
      <div className="flex flex-wrap items-center gap-2">
        <button type="button" aria-busy={loading} disabled={loading || answer.trim().length < 2} onClick={() => onReply(answer)} className={btnClass("primary", "h-11")}>
          {loading ? "Updating…" : "Update brief"} {!loading && <Icon name="arrow" size={17} strokeWidth={2} />}
        </button>
        {sync && key && (
          <button type="button" onClick={getAnswers} className={btnClass("ghost", "h-11")}><Icon name="download" size={16} />Get answers from the link</button>
        )}
        {pull && <span role="status" className="text-sm text-muted">{pull}</span>}
        {isBakery && (review.version ?? 1) === 1 && (
          <button type="button" onClick={() => setAnswer(SAMPLE_REPLY)} className={btnClass("ghost", "h-11")}>Use sample reply</button>
        )}
      </div>
    </section>
  );
}

function QuestionsStep({ review, onReply, loading, error }: { review: Review; onReply: (t: string) => void; loading: boolean; error: string | null }) {
  const { sel, toggle, chosen } = useSelection(review);
  const { copied, copy } = useCopy();
  const [showLater, setShowLater] = useState(false);
  const now = review.questions.filter((q) => sel.includes(q.id));
  const later = review.questions.filter((q) => !sel.includes(q.id));
  const num = (q: Question) => review.questions.indexOf(q) + 1;
  const msg = clientMessage(review, chosen);
  if (!review.questions.length)
    return (
      <div className="flex flex-col gap-4 p-4 lg:px-8 lg:py-7">
        <p className="m-0 rounded-2xl border border-line bg-white p-6 text-base">Nothing to ask — every decision is answered{review.version > 1 ? " after the client's reply" : ""}. Copy the brief and quote with confidence.</p>
        <Link href={stepHref("brief", review.id)} className={btnClass("primary", "h-11 self-start")}>Open the brief <Icon name="arrow" size={17} strokeWidth={2} /></Link>
      </div>
    );
  return (
    <div className="grid gap-6 p-4 lg:grid-cols-[minmax(0,1fr)_420px] lg:px-8 lg:pt-6 lg:pb-7">
      <section className="flex min-w-0 flex-col gap-2.5 lg:gap-3">
        <header className="flex flex-col gap-1 px-1 lg:px-0">
          <h2 className="m-0 font-serif text-[21px] font-bold lg:text-2xl">{review.questions.length} questions, most important first</h2>
          <span className="text-xs text-muted lg:text-[13px]">Priority = impact × uncertainty. Ties go Scope › Time › Money › Content › Platform › Style.</span>
        </header>
        <h3 className="m-0 mt-1.5 text-xs font-bold tracking-[0.06em]">ASK NOW · {now.length} SELECTED</h3>
        <ol className="m-0 flex list-none flex-col gap-2 p-0 lg:gap-1.5">{now.map((q) => <QRow key={q.id} q={q} n={num(q)} on toggle={() => toggle(q.id)} />)}</ol>
        {later.length > 0 && (
          <>
            <button type="button" aria-expanded={showLater} onClick={() => setShowLater(!showLater)} className="flex min-h-12 cursor-pointer items-center justify-between rounded-[14px] border border-dashed border-[#cfc7dc] bg-transparent px-4 text-sm font-semibold text-ink lg:hidden">
              Can wait · {later.length} more<Icon name="chev" className={`text-muted ${showLater ? "rotate-180" : ""}`} />
            </button>
            <h3 className="m-0 mt-1.5 hidden text-xs font-bold tracking-[0.06em] text-muted lg:block">CAN WAIT</h3>
            <ol className={`m-0 list-none flex-col gap-2 p-0 lg:flex lg:gap-1.5 ${showLater ? "flex" : "hidden"}`}>{later.map((q) => <QRow key={q.id} q={q} n={num(q)} on={false} toggle={() => toggle(q.id)} />)}</ol>
          </>
        )}
      </section>
      <aside className="hidden flex-col gap-3.5 self-start rounded-2xl border border-line bg-white p-[22px] lg:flex">
        <div className="flex items-center justify-between gap-3">
          <h2 className="m-0 font-serif text-xl font-bold">Message to client</h2>
          <span className="text-xs text-muted">{chosen.length} questions</span>
        </div>
        <div className="rounded-xl border border-line bg-paper px-[18px] py-4 text-sm leading-relaxed whitespace-pre-line">{msg}</div>
        <div className="grid grid-cols-2 gap-2">
          <button type="button" disabled={!chosen.length} onClick={() => copy("msg", msg)} className={btnClass("primary")}><Icon name={copied === "msg" ? "check" : "copy"} size={17} strokeWidth={2} />{copied === "msg" ? "Copied" : "Copy message"}</button>
          <button type="button" onClick={() => copy("md", questionsMarkdown(chosen))} className={btnClass("ghost")}><Icon name={copied === "md" ? "check" : "file"} size={17} strokeWidth={2} />{copied === "md" ? "Copied" : "Copy Markdown"}</button>
        </div>
        <ShareRow review={review} message={msg} questions={chosen} />
        <span className="text-xs leading-snug text-muted">The answer link opens a page where the client types answers and sends them back to you. Nothing is stored on a server.</span>
        <Link href={stepHref("brief", review.id)} className="flex h-11 items-center justify-center gap-2 text-sm font-semibold no-underline"><Icon name="back" size={16} strokeWidth={2} />Back to brief</Link>
      </aside>
      <div className="flex flex-col gap-2 lg:hidden"><ShareRow review={review} message={msg} questions={chosen} /></div>
      <div className="lg:col-span-2"><ReplyPanel review={review} onReply={onReply} loading={loading} error={error} /></div>
    </div>
  );
}
