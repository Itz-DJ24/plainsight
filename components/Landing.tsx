"use client";
// Landing page. Every section works: the playground runs the real rules engine in the browser,
// so a visitor can try Plainsight before opening the app.
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useRef, useState } from "react";
import type { Item, Review, TemplateId } from "@/lib/types";
import { applyTemplate } from "@/lib/engine";
import { reply, review as runReview } from "@/lib/pipeline";
import { TEMPLATES, getTemplate, TEMPLATE_LIST } from "@/lib/templates";
import { SAMPLES, SAMPLE_REPLY } from "@/lib/samples";
import { capitalise, wordCount } from "@/lib/text";
import { saveReview } from "@/lib/store";
import { Icon, Logo } from "./ui";

const APP_SAMPLE = "We need an Android app for our gym where members can book classes and pay online. Login with phone OTP. Launch by 15 March. Budget ₹1.5 lakh.";

const TEMPLATE_STYLE: Record<TemplateId, { grad: string; accent: string; dot: string; sample: string; icon: string }> = {
  website: { grad: "from-[#e9e4ff] via-[#f4f1fd] to-[#ffffff]", accent: "#5b47d6", dot: "bg-[#5b47d6]", sample: SAMPLES.bakery, icon: "file" },
  app: { grad: "from-[#dcebff] via-[#eef5ff] to-[#ffffff]", accent: "#1d5fb8", dot: "bg-[#1d5fb8]", sample: APP_SAMPLE, icon: "sliders" },
  logo: { grad: "from-[#ffe2d2] via-[#fff1e9] to-[#ffffff]", accent: "#b44a2f", dot: "bg-[#b44a2f]", sample: SAMPLES.logo, icon: "spark" },
  ecommerce: { grad: "from-[#dcf1e7] via-[#eef8f3] to-[#ffffff]", accent: "#1f7a5c", dot: "bg-[#1f7a5c]", sample: SAMPLES.store, icon: "check" },
};

const TICKER = [...new Set(TEMPLATE_LIST.flatMap((t) => t.decisions.map((d) => d.short)))];

const tone = {
  confirmed: { label: "Confirmed", text: "text-ok", bg: "bg-ok-bg", bar: "bg-ok-bar", border: "border-[#bcdccb]" },
  unclear: { label: "Unclear", text: "text-warn", bg: "bg-warn-bg", bar: "bg-warn-bar", border: "border-[#ead39f]" },
  missing: { label: "Missing", text: "text-miss", bg: "bg-miss-bg", bar: "bg-miss-bar", border: "border-[#e8bdb6]" },
} as const;

function useReview(text: string) {
  const [r, setR] = useState<Review | null>(null);
  useEffect(() => {
    let live = true;
    if (wordCount(text) < 2) {
      setR(null);
      return;
    }
    const t = setTimeout(async () => {
      const out = await runReview(text, { mask: true });
      if (live) setR(out);
    }, 220);
    return () => {
      live = false;
      clearTimeout(t);
    };
  }, [text]);
  return r;
}

function Bar({ a, u, m }: { a: number; u: number; m: number }) {
  const n = a + u + m || 1;
  return (
    <div className="flex h-2.5 w-full overflow-hidden rounded-full bg-night-line" role="img" aria-label={`${a} confirmed, ${u} unclear, ${m} missing`}>
      <span className={tone.confirmed.bar} style={{ width: `${(a / n) * 100}%` }} />
      <span className={tone.unclear.bar} style={{ width: `${(u / n) * 100}%` }} />
      <span className={tone.missing.bar} style={{ width: `${(m / n) * 100}%` }} />
    </div>
  );
}

function SectionHead({ kicker, title, sub, id }: { kicker: string; title: string; sub?: string; id?: string }) {
  return (
    <div className="flex max-w-[780px] flex-col gap-3">
      <span className="flex items-center gap-2 text-[13px] font-bold tracking-[0.12em] text-lav"><span className="h-1.5 w-1.5 rounded-full bg-peach" />{kicker}</span>
      <h2 id={id} className="m-0 font-serif text-[30px] leading-[1.12] font-bold text-white text-balance sm:text-[44px]">{title}</h2>
      {sub && <p className="m-0 text-[17px] leading-relaxed text-soft">{sub}</p>}
    </div>
  );
}

export default function Landing() {
  const router = useRouter();
  const tryRef = useRef<HTMLElement>(null);
  const [text, setText] = useState(SAMPLES.bakery);
  const [tpl, setTpl] = useState<TemplateId | null>(null);
  const [v2, setV2] = useState<Review | null>(null);
  const [busy, setBusy] = useState(false);
  const base = useReview(text);
  const heroReview = useReview(SAMPLES.bakery);

  useEffect(() => setV2(null), [text]);
  const shown = useMemo(() => {
    const r = v2 ?? base;
    return r && tpl ? applyTemplate(r, tpl) : r;
  }, [base, v2, tpl]);
  const isBakery = text.trim() === SAMPLES.bakery;

  const goTry = () => tryRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
  const load = (t: string, template: TemplateId | null = null) => {
    setText(t);
    setTpl(template);
    goTry();
  };
  const applyReply = async () => {
    if (!base) return;
    setBusy(true);
    try {
      setV2(await reply(base, SAMPLE_REPLY, { mask: true }));
    } finally {
      setBusy(false);
    }
  };
  const runAnswerLoop = async () => {
    setText(SAMPLES.bakery);
    setTpl(null);
    goTry();
    setBusy(true);
    try {
      const v1 = await runReview(SAMPLES.bakery, { mask: true });
      setTimeout(async () => {
        setV2(await reply(v1, SAMPLE_REPLY, { mask: true }));
        setBusy(false);
      }, 260);
    } catch {
      setBusy(false);
    }
  };
  const openInApp = () => {
    if (!shown) return;
    if (v2 && base) saveReview(tpl ? applyTemplate(base, tpl) : base);
    saveReview(shown);
    router.push(`/app?step=review&id=${shown.id}`);
  };

  const conf = shown?.items.filter((i) => i.status === "confirmed" && i.decision !== null) ?? [];
  const unc = shown?.items.filter((i) => i.status === "unclear") ?? [];
  const tplNow = getTemplate(shown?.template ?? "website");

  return (
    <div className="ps-light bg-night text-white">
      <style>{`
        @keyframes ps-drift { 0%,100% { transform: translate(0,0) scale(1); } 50% { transform: translate(30px,-20px) scale(1.08); } }
        @keyframes ps-orbit { to { transform: rotate(360deg); } }
        @keyframes ps-marquee { to { transform: translateX(-50%); } }
        .ps-glow { animation: ps-drift 14s ease-in-out infinite; }
        /* Light theme: the landing's colour tokens, re-pointed at the app's paper palette. */
        .ps-light {
          --color-night: #faf8f4; --color-night-2: #ffffff; --color-night-line: #e7e2ec;
          --color-white: #241c38; --color-soft: #625b70; --color-lav: #5b47d6; --color-peach: #b44a2f;
        }
        .ps-light .bg-violet, .ps-light .bg-peach { --color-white: #ffffff; }
        .ps-paper {
          background-image:
            url("data:image/svg+xml;utf8,<svg xmlns='http://www.w3.org/2000/svg' width='160' height='160'><filter id='n'><feTurbulence type='fractalNoise' baseFrequency='.9' numOctaves='2' stitchTiles='stitch'/><feColorMatrix values='0 0 0 0 .14  0 0 0 0 .11  0 0 0 0 .22  0 0 0 .04 0'/></filter><rect width='100%' height='100%' filter='url(%23n)'/></svg>"),
            repeating-linear-gradient(to bottom, transparent 0 31px, rgba(36,28,56,.05) 31px 32px);
        }
        .ps-orbit { animation: ps-orbit 90s linear infinite; transform-origin: 50% 50%; }
        .ps-marquee { animation: ps-marquee 40s linear infinite; }
        @keyframes ps-tick { from { opacity: 0; transform: translateY(6px) scale(.96); } to { opacity: 1; transform: none; } }
        @keyframes ps-scan { from { transform: translateY(-100%); } to { transform: translateY(400%); } }
        .ps-card { transition: transform .35s cubic-bezier(.2,.8,.2,1), box-shadow .35s, border-color .35s, opacity .35s, filter .35s; }
        .ps-card:hover, .ps-card:focus-visible { transform: translateY(-8px) scale(1.02); }
        .ps-types:hover .ps-card:not(:hover) { opacity: .55; filter: saturate(.7); }
        .ps-card .ps-spot { opacity: 0; transition: opacity .3s; background: radial-gradient(420px circle at var(--x, 50%) var(--y, 30%), color-mix(in srgb, var(--accent) 16%, transparent), transparent 45%); }
        .ps-card:hover .ps-spot { opacity: 1; }
        .ps-card .ps-scan { opacity: 0; }
        .ps-card:hover .ps-scan { opacity: 1; animation: ps-scan 1.6s ease-in-out infinite; }
        .ps-card .ps-icon { transition: transform .45s cubic-bezier(.2,.8,.2,1); }
        .ps-card:hover .ps-icon { transform: rotate(-12deg) scale(1.25); }
        .ps-card .ps-list { max-height: 0; opacity: 0; transition: max-height .45s ease, opacity .3s; }
        .ps-card:hover .ps-list, .ps-card:focus-visible .ps-list { max-height: 260px; opacity: 1; }
        .ps-card:hover .ps-tick { animation: ps-tick .32s both; }
        .ps-card .ps-preview { transition: opacity .25s, max-height .3s; max-height: 60px; }
        .ps-card:hover .ps-preview, .ps-card:focus-visible .ps-preview { opacity: 0; max-height: 0; }
        @media (hover: none) { .ps-card .ps-list { max-height: none; opacity: 1; } .ps-card .ps-preview { display: none; } }
        @media (prefers-reduced-motion: reduce) {
          .ps-glow, .ps-orbit, .ps-marquee, .ps-scan, .ps-tick { animation: none !important; }
          .ps-card, .ps-card:hover { transform: none !important; }
        }
      `}</style>

      {/* ------------ Header ------------ */}
      <header className="sticky top-0 z-40 border-b border-white/5 bg-night/80 backdrop-blur-md">
        <div className="mx-auto flex max-w-[1240px] items-center justify-between gap-4 px-5 py-3.5 sm:px-10">
          <Logo size={32} dark />
          <nav aria-label="Site" className="flex items-center gap-1">
            {[["#try", "Try it"], ["#delivered", "What's new"], ["#types", "Project types"], ["#trust", "How it works"], ["#faq", "FAQ"]].map(([h, l]) => (
              <a key={h} href={h} className="hidden h-10 items-center rounded-lg px-3 text-[14px] font-medium text-soft no-underline hover:bg-white/5 hover:text-white lg:flex">{l}</a>
            ))}
            <Link href="/app" className="ml-1 flex h-10 items-center gap-2 rounded-[10px] bg-peach px-4 text-[14px] font-bold text-night no-underline hover:bg-[#9c3f27] hover:text-night">Start a review</Link>
          </nav>
        </div>
      </header>

      <main id="main" tabIndex={-1} className="outline-none">
        {/* ------------ Hero ------------ */}
        <section aria-labelledby="hero-title" className="relative overflow-hidden">
          <div aria-hidden="true" className="ps-paper pointer-events-none absolute inset-0" />
          <div className="relative mx-auto grid max-w-[1240px] items-center gap-12 px-5 pt-14 pb-20 sm:px-10 lg:grid-cols-[1.1fr_0.9fr] lg:pt-20 lg:pb-28">
            <div className="flex flex-col gap-6">
              <span className="self-start font-mono text-[12.5px] tracking-[0.06em] text-soft uppercase">For freelancers &amp; small studios — English, Hinglish, Hindi</span>
              <h1 id="hero-title" className="m-0 font-serif text-[42px] leading-[1.04] font-bold tracking-tight text-balance sm:text-[60px] xl:text-[72px]">
                Every requirement quoted. Every gap in{" "}
                <span className="relative inline-block whitespace-nowrap text-peach">
                  plain sight.
                  <svg aria-hidden="true" viewBox="0 0 300 18" preserveAspectRatio="none" className="absolute -bottom-2 left-0 h-[0.32em] w-full text-peach/80">
                    <path d="M2 12 C 60 4, 110 15, 160 9 S 250 5, 298 10" fill="none" stroke="currentColor" strokeWidth="3.2" strokeLinecap="round" />
                  </svg>
                </span>
              </h1>
              <p className="m-0 max-w-[560px] text-[18px] leading-relaxed text-soft">
                Paste a vague client request. Plainsight shows what the client actually confirmed, what is still unclear, what is missing — and the questions to ask before you quote. When they reply, the brief updates.
              </p>
              <div className="flex flex-wrap gap-3">
                <Link href="/app?demo=1" className="inline-flex h-[52px] items-center gap-2.5 rounded-lg bg-peach px-6 text-base font-bold text-night no-underline hover:bg-[#9c3f27] hover:text-night">
                  See it in 60 seconds <Icon name="arrow" strokeWidth={2.2} />
                </Link>
                <button type="button" onClick={goTry} className="inline-flex h-[52px] cursor-pointer items-center gap-2 rounded-lg border border-white/25 bg-transparent px-6 text-base font-semibold text-white hover:border-white/50">
                  Try it on this page <Icon name="chev" />
                </button>
              </div>
              <span className="flex items-center gap-2 text-sm text-soft"><Icon name="lock" size={16} className="text-lav" />No sign-up. Reviews stay in your browser.</span>
            </div>

            {/* The sample request, marked up the way a careful freelancer would — by the real engine, in the browser */}
            <figure className="m-0 lg:rotate-[0.6deg]">
              <div className="relative rounded-[4px] bg-[#f6f1e6] px-6 pt-5 pb-6 text-ink border border-[#e8dfcd] shadow-[0_1px_0_rgba(36,28,56,0.08),0_24px_50px_-22px_rgba(36,28,56,0.35)]">
                <span aria-hidden="true" className="absolute top-0 bottom-0 left-[34px] w-px bg-[#e7a7a0]" />
                <figcaption className="mb-3 flex items-baseline justify-between gap-3 pl-5 font-mono text-[11.5px] tracking-[0.06em] text-[#7a7184] uppercase">
                  <span>Client message</span>
                  <span>{heroReview ? `${heroReview.wordCount} words · checked just now` : "checking…"}</span>
                </figcaption>
                <p className="m-0 pl-5 font-serif text-[17px] leading-[1.75]">
                  {heroReview ? <Marked r={heroReview} /> : SAMPLES.bakery}
                </p>
                {heroReview && (
                  <>
                    <div className="mt-4 ml-5 flex flex-wrap items-center gap-x-4 gap-y-1 border-t border-dashed border-[#cfc6b6] pt-3 font-mono text-[12.5px] text-[#4a4357]">
                      <span><span className="mr-1.5 inline-block h-2.5 w-2.5 rounded-sm bg-[#9fdcb9] align-middle" />{heroReview.coverage.answered} confirmed</span>
                      <span><span className="mr-1.5 inline-block h-2.5 w-2.5 rounded-sm bg-[#ffd86b] align-middle" />{heroReview.coverage.unclear} unclear</span>
                      <span className="text-[#a3352d]">{heroReview.coverage.missing} missing: {heroReview.gaps.map((g) => g.label.toLowerCase()).join(", ")}</span>
                    </div>
                    <div className="mt-3 ml-5 flex flex-col gap-1">
                      <span className="font-mono text-[11.5px] tracking-[0.06em] text-[#7a7184] uppercase">Ask first</span>
                      {heroReview.questions.slice(0, 2).map((q, n) => (
                        <span key={q.id} className="font-serif text-[15px] leading-snug italic"><span className="mr-1.5 not-italic font-bold text-[#a3352d]">{n + 1}.</span>{q.text}</span>
                      ))}
                    </div>
                  </>
                )}
              </div>
            </figure>
          </div>
        </section>

        {/* ------------ Ticker ------------ */}
        <div aria-label="Decisions Plainsight checks" className="overflow-hidden border-y border-white/10 bg-night-2 py-3.5">
          <div className="ps-marquee flex w-max gap-6 whitespace-nowrap text-[13px] font-bold tracking-[0.14em] text-soft">
            {[...TICKER, ...TICKER].map((t, i) => (
              <span key={i} className="flex items-center gap-6" aria-hidden={i >= TICKER.length}>{t.toUpperCase()}<span className="text-peach">✦</span></span>
            ))}
          </div>
        </div>

        {/* ------------ Playground ------------ */}
        <section id="try" ref={tryRef} aria-labelledby="try-title" className="scroll-mt-20">
          <div className="mx-auto flex max-w-[1240px] flex-col gap-8 px-5 py-20 sm:px-10">
            <SectionHead id="try-title" kicker="TRY IT HERE" title="Paste a request. Watch it get checked as you type." sub="This runs Plainsight's rules engine right in your browser — nothing is sent anywhere. The full app adds AI proposals, the brief, the quote and more." />
            <div className="grid gap-5 lg:grid-cols-[0.95fr_1.05fr]">
              <div className="flex flex-col gap-3 rounded-[20px] border border-white/10 bg-night-2 p-5">
                <div className="flex flex-wrap gap-2">
                  {[["Bakery website", SAMPLES.bakery], ["Hinglish", SAMPLES.hinglish], ["Logo", SAMPLES.logo], ["Online store", SAMPLES.store], ["Gym app", APP_SAMPLE]].map(([l, v]) => (
                    <button key={l} type="button" onClick={() => { setText(v); setTpl(null); }} aria-pressed={text === v} className={`h-9 cursor-pointer rounded-full border px-3.5 text-[13px] font-semibold ${text === v ? "border-peach bg-peach/15 text-peach" : "border-white/15 bg-white/5 text-soft hover:text-white"}`}>{l}</button>
                  ))}
                </div>
                <label htmlFor="play" className="sr-only">Client request</label>
                <textarea id="play" value={text} onChange={(e) => setText(e.target.value)} maxLength={6000} rows={8} placeholder="Paste a client's message…" className="w-full resize-y rounded-xl border border-white/15 bg-night px-4 py-3.5 text-[16px] leading-relaxed text-white outline-none placeholder:text-soft/60 focus:border-lav" />
                {v2 && (
                  <div className="rounded-xl border border-peach/30 bg-peach/10 px-4 py-3 text-[14px] leading-relaxed text-peach-ink">
                    <span className="mb-1 block text-xs font-bold tracking-[0.1em] text-peach">CLIENT&apos;S REPLY</span>
                    {SAMPLE_REPLY}
                  </div>
                )}
                <div className="flex flex-wrap items-center gap-2">
                  <span className="mr-1 text-[13px] font-semibold text-soft">Project type</span>
                  {TEMPLATE_LIST.map((t) => {
                    const on = shown?.template === t.id;
                    return (
                      <button key={t.id} type="button" disabled={!shown} onClick={() => setTpl(t.id)} aria-pressed={on} className={`h-8 cursor-pointer rounded-full border px-3 text-[12.5px] font-semibold disabled:opacity-40 ${on ? "border-lav bg-lav text-night" : "border-white/15 text-soft hover:text-white"}`}>
                        {t.name}{shown?.templateAuto === t.id && <span className={`ml-1 text-[10px] font-bold ${on ? "text-night/70" : "text-lav"}`}>AUTO</span>}
                      </button>
                    );
                  })}
                </div>
                <div className="mt-auto flex flex-wrap gap-2 border-t border-white/10 pt-3">
                  {isBakery && !v2 && (
                    <button type="button" disabled={busy || !base} onClick={applyReply} className="inline-flex h-10 cursor-pointer items-center gap-2 rounded-[10px] border border-peach/40 bg-peach/10 px-4 text-sm font-bold text-peach hover:bg-peach/20 disabled:opacity-50">
                      <Icon name="msg" size={16} />{busy ? "Applying…" : "Apply the client's reply"}
                    </button>
                  )}
                  {v2 && <button type="button" onClick={() => setV2(null)} className="inline-flex h-10 cursor-pointer items-center gap-2 rounded-[10px] border border-white/15 px-4 text-sm font-semibold text-soft hover:text-white"><Icon name="back" size={16} />Back to version 1</button>}
                  <button type="button" disabled={!shown} onClick={openInApp} className="inline-flex h-10 cursor-pointer items-center gap-2 rounded-[10px] bg-violet px-4 text-sm font-bold text-white hover:bg-violet-dark disabled:opacity-50">Open full review <Icon name="arrow" size={16} /></button>
                </div>
              </div>

              <div aria-live="polite" className="flex flex-col gap-4 rounded-[20px] border border-white/10 bg-night-2 p-5">
                {!shown ? (
                  <p className="m-0 py-16 text-center text-soft">Type at least two words to see the check.</p>
                ) : (
                  <>
                    <div className="flex flex-wrap items-baseline justify-between gap-2">
                      <span className="font-serif text-xl font-bold">{tplNow.name} · {tplNow.decisions.length} decisions</span>
                      <span className="text-[13px] text-soft">{shown.coverage.answered} answered · {shown.coverage.unclear} unclear · {shown.coverage.missing} missing</span>
                    </div>
                    {v2 && base && (
                      <p className="m-0 rounded-xl border border-peach/30 bg-peach/10 px-3.5 py-2.5 text-[13px] font-semibold text-peach">
                        Version 2 after the client&apos;s reply: coverage {applyTemplate(base, shown.template).coverage.answered} → {shown.coverage.answered} of {tplNow.decisions.length}, questions {applyTemplate(base, shown.template).questions.length} → {shown.questions.length}.
                      </p>
                    )}
                    {shown.lang !== "en" && <span className="self-start rounded-full bg-peach/15 px-2.5 py-1 text-xs font-bold text-peach">{shown.lang === "hindi" ? "Hindi" : "Hinglish"} request detected</span>}
                    <Bar a={shown.coverage.answered} u={shown.coverage.unclear} m={shown.coverage.missing} />
                    <ol className="m-0 flex list-none flex-wrap gap-1.5 p-0" aria-label="Decisions">
                      {tplNow.decisions.map((d) => {
                        const st = shown.coverage.byDecision[d.id] ?? "missing";
                        return <li key={d.id} title={`${d.name}: ${tone[st].label}`} className={`rounded-lg border px-2 py-1 text-[12px] font-semibold ${tone[st].border} ${tone[st].bg} ${tone[st].text}`}>{d.short}</li>;
                      })}
                    </ol>
                    <div className="grid gap-3 sm:grid-cols-2">
                      <ItemList title="Confirmed" k="confirmed" items={conf} />
                      <ItemList title="Unclear" k="unclear" items={unc} />
                    </div>
                    <div className="flex flex-col gap-2">
                      <span className="text-xs font-bold tracking-[0.1em] text-lav">TOP QUESTIONS · PRIORITY = IMPACT × UNCERTAINTY</span>
                      {shown.questions.length === 0 ? (
                        <span className="text-[14px] text-ok">Nothing left to ask — every decision is answered.</span>
                      ) : (
                        shown.questions.slice(0, 3).map((q, n) => (
                          <span key={q.id} className="flex items-start gap-2.5 text-[14px] leading-snug">
                            <span className="mt-0.5 flex h-6 min-w-6 items-center justify-center rounded-md bg-white/10 text-xs font-bold">{q.score}</span>
                            <span><span className="font-serif font-bold text-peach">{n + 1}.</span> {q.text}</span>
                          </span>
                        ))
                      )}
                    </div>
                  </>
                )}
              </div>
            </div>
          </div>
        </section>

        {/* ------------ Delivered ------------ */}
        <section id="delivered" aria-labelledby="delivered-title" className="border-t border-white/10 bg-night-2">
          <div className="mx-auto flex max-w-[1240px] flex-col gap-10 px-5 py-20 sm:px-10">
            <SectionHead id="delivered-title" kicker="NEW IN THE FINAL BUILD" title="The brief keeps working after the first message." sub="Three improvements, each one you can run here in a click." />
            <div className="grid gap-4 md:grid-cols-3">
              {[
                { n: "01", t: "Client answer loop", d: "Paste the client's reply and get version 2. Quotes from the reply are tagged, a clearer answer settles an unclear one, and “can wait for phase 2” becomes Not in this version. The sample goes from 3 to 10 of 10.", cta: "Run the answer loop", go: runAnswerLoop, c: "#b44a2f" },
                { n: "02", t: "Project-type templates", d: "Website, mobile app, logo & branding and online store — each with its own decisions and questions. Detected automatically; switching re-scores instantly, with no new request.", cta: "Switch the sample to an app", go: () => load(SAMPLES.bakery, "app"), c: "#1d5fb8" },
                { n: "03", t: "Hindi and Hinglish", d: "“Shayad baad mein” stays Unclear, “agle hafte tak” has no date, Devanagari digits are read. The Hinglish sample gets exactly the same labels as the English one.", cta: "Load the Hinglish sample", go: () => load(SAMPLES.hinglish), c: "#1f7a5c" },
              ].map((x) => (
                <article key={x.n} className="flex flex-col gap-3 rounded-[10px] border border-white/10 border-t-2 bg-night-2 p-6" style={{ borderTopColor: x.c }}>
                  <span className="font-serif text-[40px] leading-none font-bold text-white/25">{x.n}</span>
                  <h3 className="m-0 text-[20px] font-bold">{x.t}</h3>
                  <p className="m-0 flex-1 text-[15px] leading-relaxed text-soft">{x.d}</p>
                  <button type="button" onClick={x.go} className="inline-flex h-10 w-fit cursor-pointer items-center gap-2 rounded-[10px] border border-white/20 bg-white/5 px-4 text-sm font-bold text-white hover:bg-white/10">{x.cta}<Icon name="arrow" size={16} /></button>
                </article>
              ))}
            </div>
          </div>
        </section>

        {/* ------------ Project types (arena cards) ------------ */}
        <section id="types" aria-labelledby="types-title">
          <div className="mx-auto flex max-w-[1240px] flex-col gap-10 px-5 py-20 sm:px-10">
            <SectionHead id="types-title" kicker="PROJECT TYPES" title="Pick a project. Get the right checklist." sub="Click a card to load a sample of that type into the playground." />
            <div className="ps-types grid grid-cols-2 gap-3 lg:grid-cols-4">
              {TEMPLATE_LIST.map((t, i) => (
                <TypeCard key={t.id} t={t} i={i} active={shown?.template === t.id} onPick={() => load(TEMPLATE_STYLE[t.id].sample)} />
              ))}
            </div>
          </div>
        </section>

        {/* ------------ Beyond the brief ------------ */}
        <section aria-labelledby="beyond-title" className="border-t border-white/10 bg-night-2">
          <div className="mx-auto flex max-w-[1240px] flex-col gap-10 px-5 py-20 sm:px-10">
            <SectionHead id="beyond-title" kicker="AFTER THE BRIEF" title="Price it, agree it, protect it." sub="Inside the app, on the Brief and Questions steps." />
            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
              {[
                ["Quote helper", "Prices only Confirmed items with your own rates, lists assumptions and what to confirm, and checks the client's budget.", "file"],
                ["Scope tracker", "Mark the brief as agreed. Paste any new message to see what is New, Changed or already in scope — with a ready change request.", "shield"],
                ["Client answer link", "Send your questions as a link. The client answers on their phone and sends it back. Nothing is stored on a server.", "copy"],
                ["WhatsApp ready", "The message, the quote and the change request open as ready WhatsApp messages — in Hinglish for Hinglish clients.", "msg"],
              ].map(([t, d, ic]) => (
                <article key={t} className="flex flex-col gap-2.5 rounded-[18px] border border-white/10 bg-night p-5">
                  <Icon name={ic} size={22} className="text-peach" />
                  <h3 className="m-0 text-[17px] font-bold">{t}</h3>
                  <p className="m-0 text-[14px] leading-relaxed text-soft">{d}</p>
                </article>
              ))}
            </div>
            <Link href="/app?demo=1" className="inline-flex h-11 w-fit items-center gap-2 rounded-[10px] border border-white/20 bg-white/5 px-5 text-sm font-bold text-white no-underline hover:bg-white/10 hover:text-white">See them in the 60-second demo <Icon name="arrow" size={16} /></Link>
          </div>
        </section>

        {/* ------------ Trust ------------ */}
        <section id="trust" aria-labelledby="trust-title">
          <div className="mx-auto flex max-w-[1240px] flex-col gap-10 px-5 py-20 sm:px-10">
            <SectionHead id="trust-title" kicker="WHY YOU CAN TRUST IT" title="The AI proposes. Code decides." sub="A model may suggest items, but nothing reaches you unless the code finds it in the client's own words." />
            <div className="grid gap-4 md:grid-cols-3">
              {[
                ["G1", "Every item has a receipt", "Each Confirmed or Unclear item is tied to a phrase in the request, and its value is copied from that phrase. No phrase, no item."],
                ["G2", "Vague is never Confirmed", "“Modern”, “quickly”, “flexible”, “shayad” — always Unclear, with a question attached."],
                ["G3", "The brief is a template", "The brief, questions and messages are filled in by code from checked items. The model never writes them."],
              ].map(([c, t, d]) => (
                <article key={c} className="flex flex-col gap-2.5 rounded-[18px] border border-white/10 bg-night-2 p-6">
                  <span className="self-start rounded-full bg-peach px-2.5 py-1 text-xs font-bold text-night">{c}</span>
                  <h3 className="m-0 text-[19px] font-bold">{t}</h3>
                  <p className="m-0 text-[15px] leading-relaxed text-soft">{d}</p>
                </article>
              ))}
            </div>
            <ol aria-label="Pipeline" className="m-0 grid list-none grid-cols-2 gap-2 p-0 sm:grid-cols-4 lg:grid-cols-7">
              {[["Paste", "You"], ["Segment", "Code"], ["Extract", "AI + rules"], ["Verify", "Receipt Check"], ["Label", "Code"], ["Rank", "Impact × uncertainty"], ["Edit, reply, send", "You"]].map(([n, w], i) => (
                <li key={n} className={`flex flex-col gap-1 rounded-[14px] border p-3.5 ${w === "AI + rules" ? "border-lav/40 bg-lav/10" : "border-white/10 bg-night-2"}`}>
                  <span className="text-xs font-bold text-lav">0{i + 1}</span>
                  <span className="text-[14px] font-bold">{n}</span>
                  <span className="text-xs text-soft">{w}</span>
                </li>
              ))}
            </ol>
          </div>
        </section>

        {/* ------------ Proof ------------ */}
        <section aria-label="In numbers" className="border-y border-white/10 bg-night-2">
          <div className="mx-auto grid max-w-[1240px] grid-cols-2 gap-6 px-5 py-12 sm:px-10 lg:grid-cols-4">
            {[["48", "automated tests, all passing"], ["4", "project types with their own checklists"], ["3", "languages: English, Hinglish, Hindi"], ["0", "items shown without a quote — by design"]].map(([n, l]) => (
              <div key={l} className="flex flex-col gap-1">
                <span className="font-serif text-[48px] leading-none font-bold text-peach">{n}</span>
                <span className="text-[14px] text-soft">{l}</span>
              </div>
            ))}
          </div>
        </section>

        {/* ------------ FAQ ------------ */}
        <section id="faq" aria-labelledby="faq-title">
          <div className="mx-auto flex max-w-[900px] flex-col gap-8 px-5 py-20 sm:px-10">
            <SectionHead id="faq-title" kicker="FAQ" title="Good questions." />
            <div className="flex flex-col gap-2">
              {[
                ["Do I need an account?", "No. Open the app and paste a request. Your reviews are saved in this browser only, and you can clear them any time in Settings."],
                ["Where does my client's message go?", "Names, emails and phone numbers are masked first (you can turn this off). The text is then checked on our server, and an AI model may propose items. The playground on this page runs entirely in your browser."],
                ["What if the AI is down or slow?", "The rules engine always runs. If the AI fails, the review still completes and says why; Missing items are marked “not checked by AI”."],
                ["Does it work for Hinglish or Hindi messages?", "Yes. Hinglish and basic Hindi (Devanagari) are understood, and the message back to the client is written in Hinglish."],
                ["Can the client answer without WhatsApp-ing back and forth?", "Yes — send the answer link. They type answers on a simple page and send them back; you paste them into “Client replied?” and the brief updates."],
                ["Who made this?", "Team HighXSociety (Divjot Singh, Sanskriti Arya) of IIM Sambalpur, for the TryHackingMe Hackathon 2026. It's a free hackathon product."],
              ].map(([q, a]) => (
                <details key={q} className="group rounded-[14px] border border-white/10 bg-night-2 px-5 py-4 open:border-lav/40">
                  <summary className="flex cursor-pointer list-none items-center justify-between gap-4 text-[16px] font-bold">{q}<Icon name="chev" className="text-soft transition-transform group-open:rotate-180" /></summary>
                  <p className="m-0 mt-3 text-[15px] leading-relaxed text-soft">{a}</p>
                </details>
              ))}
            </div>
          </div>
        </section>

        {/* ------------ Final CTA ------------ */}
        <section aria-labelledby="cta-title" className="relative overflow-hidden border-t border-white/10">
          <div aria-hidden="true" className="ps-paper pointer-events-none absolute inset-0" />
          <div className="relative mx-auto flex max-w-[1240px] flex-col items-center gap-5 px-5 py-24 text-center sm:px-10">
            <h2 id="cta-title" className="m-0 max-w-[780px] font-serif text-[32px] leading-tight font-bold text-balance sm:text-[48px]">Paste your next request before you send a quote.</h2>
            <p className="m-0 text-[17px] text-soft">No sign-up. Works on laptop and phone.</p>
            <div className="flex flex-wrap justify-center gap-3">
              <Link href="/app" className="inline-flex h-[52px] items-center gap-2.5 rounded-xl bg-peach px-6 text-base font-bold text-night no-underline hover:bg-[#9c3f27] hover:text-night">Start a review <Icon name="arrow" strokeWidth={2.2} /></Link>
              <Link href="/app?demo=1" className="inline-flex h-[52px] items-center rounded-xl border border-white/20 px-6 text-base font-semibold text-white no-underline hover:bg-white/5 hover:text-white">Watch the demo</Link>
            </div>
          </div>
        </section>
      </main>

      <footer className="border-t border-white/10 pb-24 lg:pb-0">
        <div className="mx-auto flex max-w-[1240px] flex-wrap items-center justify-between gap-4 px-5 py-7 text-sm text-soft sm:px-10">
          <Logo size={28} dark />
          <span>Built by Team HighXSociety, IIM Sambalpur · TryHackingMe Hackathon 2026</span>
          <a href="https://github.com/Itz-DJ24/plainsight" className="text-soft hover:text-white">Source on GitHub</a>
        </div>
      </footer>

      {/* Sticky mobile actions */}
      <div className="fixed inset-x-0 bottom-0 z-40 flex gap-2 border-t border-white/10 bg-night/90 p-3 backdrop-blur-md lg:hidden">
        <Link href="/app" className="flex h-12 flex-1 items-center justify-center rounded-xl bg-peach text-[15px] font-bold text-night no-underline hover:text-night">Start a review</Link>
        <Link href="/app?demo=1" className="flex h-12 flex-1 items-center justify-center rounded-xl border border-white/20 text-[15px] font-semibold text-white no-underline hover:text-white">60-second demo</Link>
      </div>
    </div>
  );
}

/** The request with marker-style highlights from the engine's receipts. */
function Marked({ r }: { r: Review }) {
  const marks = r.items
    .filter((i) => i.decision !== null)
    .flatMap((i) => i.receipts.map((x) => ({ x, ok: i.status === "confirmed" })))
    .sort((a, b) => a.x.start - b.x.start);
  const out: React.ReactNode[] = [];
  let pos = 0;
  marks.forEach(({ x, ok }, n) => {
    if (x.start < pos) return;
    if (x.start > pos) out.push(r.text.slice(pos, x.start));
    out.push(
      <mark key={n} className={`rounded-[2px] px-[2px] text-ink ${ok ? "bg-[#9fdcb9]/80" : "bg-[#ffd86b]/85 underline decoration-[#b7791f] decoration-wavy decoration-1 underline-offset-[5px]"}`}>
        {r.text.slice(x.start, x.end)}
      </mark>,
    );
    pos = x.end;
  });
  if (pos < r.text.length) out.push(r.text.slice(pos));
  return <>{out}</>;
}

function TypeCard({ t, i, active, onPick }: { t: (typeof TEMPLATE_LIST)[number]; i: number; active: boolean; onPick: () => void }) {
  const st = TEMPLATE_STYLE[t.id];
  return (
    <button
      type="button"
      onClick={onPick}
      onMouseMove={(e) => {
        const r = e.currentTarget.getBoundingClientRect();
        e.currentTarget.style.setProperty("--x", `${e.clientX - r.left}px`);
        e.currentTarget.style.setProperty("--y", `${e.clientY - r.top}px`);
      }}
      aria-pressed={active}
      aria-label={`${t.name}: ${t.decisions.length} decisions. Load a sample into the playground.`}
      style={{ ["--accent" as string]: st.accent }}
      className={`ps-card group relative flex min-h-[320px] cursor-pointer flex-col justify-between overflow-hidden rounded-[20px] border bg-gradient-to-b ${st.grad} p-5 text-left text-white hover:border-[var(--accent)] hover:shadow-[0_24px_50px_-20px_var(--accent)] sm:min-h-[380px] ${active ? "border-[var(--accent)] shadow-[0_0_0_1px_var(--accent),0_18px_50px_-14px_var(--accent)]" : "border-white/10"}`}
    >
      <span aria-hidden="true" className="ps-spot pointer-events-none absolute inset-0" />
      <span aria-hidden="true" className="ps-scan pointer-events-none absolute inset-x-0 top-0 h-1/4" style={{ background: "linear-gradient(to bottom, transparent, color-mix(in srgb, var(--accent) 12%, transparent), transparent)" }} />
      <span className="relative flex items-center justify-between text-xs font-bold text-white/60">
        <span className="flex items-center gap-2">
          0{i + 1}
          {active && <span className="rounded-full bg-white/90 px-2 py-0.5 text-[10px] font-bold tracking-[0.08em] text-night">IN PLAYGROUND</span>}
        </span>
        <Icon name={st.icon} size={26} className="ps-icon text-white/80" />
      </span>
      <span className="relative flex flex-col gap-2">
        <span className="flex items-center gap-2 text-xs font-bold tracking-[0.1em] text-white/70"><span className={`h-2 w-2 rounded-full ${st.dot} ${active ? "animate-pulse" : ""}`} />{t.decisions.length} DECISIONS</span>
        <span className="font-serif text-[26px] leading-tight font-bold sm:text-[30px]">{t.name}</span>
        <span className="ps-preview text-[13px] leading-snug text-white/70">{t.decisions.slice(1, 6).map((d) => d.short).join(" · ")}…</span>
        <span className="ps-list flex flex-wrap gap-1.5 overflow-hidden">
          {t.decisions.map((d, k) => (
            <span key={d.id} className="ps-tick inline-flex items-center gap-1 rounded-md border border-white/20 bg-paper/80 px-1.5 py-0.5 text-[11px] font-semibold text-white/90" style={{ animationDelay: `${k * 45}ms` }}>
              <Icon name="check" size={11} strokeWidth={2.6} className="text-[var(--accent)]" />{d.short}
            </span>
          ))}
        </span>
        <span className="mt-1 inline-flex items-center gap-1.5 text-[13px] font-bold text-white/90">{active ? "Loaded — scroll up to edit" : "Try a sample"} <Icon name="arrow" size={14} className="transition-transform group-hover:translate-x-1" /></span>
      </span>
    </button>
  );
}

function ItemList({ title, k, items }: { title: string; k: "confirmed" | "unclear"; items: Item[] }) {
  return (
    <div className={`flex flex-col gap-1.5 rounded-xl border ${tone[k].border} ${tone[k].bg} p-3`}>
      <span className={`text-xs font-bold tracking-[0.08em] ${tone[k].text}`}>{title.toUpperCase()} · {items.length}</span>
      {items.length === 0 ? (
        <span className="text-[13px] text-soft">None</span>
      ) : (
        <ul className="m-0 flex max-h-[180px] list-none flex-col gap-1 overflow-y-auto p-0">
          {items.slice(0, 8).map((i) => (
            <li key={i.id} className="text-[13px] leading-snug">
              <span className="font-semibold text-white">{capitalise(i.edited?.value ?? i.value)}</span>{" "}
              <span className="text-soft italic">“{i.receipts[0]?.quote}”{i.excluded ? " · not now" : ""}{i.receipts.some((r) => r.from === "reply") ? " · reply" : ""}</span>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
