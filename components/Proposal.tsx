"use client";
// Client-ready proposal: priced scope, payment schedule and sign-off lines. Print or save as PDF.
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useEffect, useMemo, useState } from "react";
import type { Review } from "@/lib/types";
import { DEFAULT_RATES, inr, type Rates } from "@/lib/quote";
import { DEFAULT_PROPOSAL, buildProposal, type ProposalSettings } from "@/lib/proposal";
import { getRates, getReview } from "@/lib/store";
import { Icon, Logo, btnClass } from "./ui";

const KEY = "plainsight.proposal.v1";

export default function Proposal() {
  const id = useSearchParams().get("id");
  const [r, setR] = useState<Review | null | undefined>(undefined);
  const [rates, setRates] = useState<Rates>(DEFAULT_RATES);
  const [s, setS] = useState<ProposalSettings>(DEFAULT_PROPOSAL);
  useEffect(() => {
    setR(id ? getReview(id) : null);
    setRates(getRates(DEFAULT_RATES));
    try {
      const saved = JSON.parse(localStorage.getItem(KEY) ?? "{}");
      setS({ ...DEFAULT_PROPOSAL, ...saved, client: "" });
    } catch {
      /* ignore */
    }
  }, [id]);
  const update = (p: Partial<ProposalSettings>) => {
    const next = { ...s, ...p };
    setS(next);
    try {
      localStorage.setItem(KEY, JSON.stringify({ studio: next.studio, gst: next.gst, gstRate: next.gstRate, milestones: next.milestones, validDays: next.validDays }));
    } catch {
      /* storage blocked */
    }
  };
  const doc = useMemo(() => (r ? buildProposal(r, rates, s) : null), [r, rates, s]);
  const today = new Date().toLocaleDateString("en-IN", { day: "numeric", month: "long", year: "numeric" });

  if (r === undefined) return <div className="min-h-dvh bg-paper" />;
  if (!r || !doc)
    return (
      <main className="mx-auto flex min-h-dvh max-w-[640px] flex-col items-start gap-4 px-5 py-16">
        <Logo />
        <h1 className="m-0 font-serif text-2xl font-bold">No review to make a proposal from</h1>
        <p className="m-0 text-muted">Open a review in this browser first, then use “Make proposal” on its Brief step.</p>
        <Link href="/app" className={btnClass("primary")}>Open the app</Link>
      </main>
    );

  const field = "h-10 rounded-lg border border-line-strong bg-white px-3 text-sm text-ink outline-none focus:border-violet";
  return (
    <div className="min-h-dvh bg-paper">
      <div className="no-print border-b border-line bg-white">
        <div className="mx-auto flex max-w-[860px] flex-wrap items-end gap-3 px-5 py-4">
          <Link href={`/app?step=brief&id=${r.id}`} className="flex h-10 items-center gap-1.5 text-sm font-semibold no-underline"><Icon name="back" size={16} />Back to brief</Link>
          <label className="flex flex-col gap-1 text-xs font-semibold text-muted">Your name / studio<input className={field} value={s.studio} onChange={(e) => update({ studio: e.target.value })} placeholder="e.g. DJ Studio" /></label>
          <label className="flex flex-col gap-1 text-xs font-semibold text-muted">Client<input className={field} value={s.client} onChange={(e) => update({ client: e.target.value })} placeholder="Client name" /></label>
          <label className="flex h-10 items-center gap-2 text-sm font-semibold"><input type="checkbox" checked={s.gst} onChange={(e) => update({ gst: e.target.checked })} className="h-4 w-4 accent-violet" />Add GST</label>
          {s.gst && <label className="flex flex-col gap-1 text-xs font-semibold text-muted">GST %<input type="number" min={0} max={28} className={`${field} w-20`} value={s.gstRate} onChange={(e) => update({ gstRate: Math.max(0, Math.min(28, Number(e.target.value) || 0)) })} /></label>}
          <label className="flex flex-col gap-1 text-xs font-semibold text-muted">Milestones %<input className={`${field} w-28`} value={s.milestones.join("/")} onChange={(e) => update({ milestones: e.target.value.split(/[^\d]+/).map(Number).filter((n) => n > 0).slice(0, 5) })} /></label>
          <button type="button" onClick={() => window.print()} className={btnClass("primary", "h-10 ml-auto")}><Icon name="file" size={17} />Print / Save PDF</button>
        </div>
        {!doc.milestonesOk && <p className="mx-auto m-0 max-w-[860px] px-5 pb-3 text-sm font-semibold text-miss">Milestones add up to {s.milestones.reduce((a, b) => a + b, 0)}%, not 100%. The last payment absorbs the difference.</p>}
      </div>

      <article className="mx-auto my-6 flex max-w-[860px] flex-col gap-6 bg-white px-8 py-10 shadow-[0_1px_3px_rgba(0,0,0,0.08)] print:my-0 print:shadow-none sm:px-12">
        <header className="flex flex-wrap items-start justify-between gap-4 border-b border-line pb-5">
          <div className="flex flex-col gap-1">
            <span className="text-xs font-bold tracking-[0.1em] text-muted">PROPOSAL</span>
            <h1 className="m-0 font-serif text-3xl font-bold">{doc.title}</h1>
            <span className="text-sm text-muted">{doc.type} · {today}</span>
          </div>
          <div className="text-right text-sm">
            <div className="font-semibold">{s.studio || "Your name / studio"}</div>
            <div className="text-muted">for {s.client || "Client"}</div>
          </div>
        </header>

        <section className="flex flex-col gap-2">
          <h2 className="m-0 font-serif text-xl font-bold">Scope</h2>
          <ul className="m-0 flex flex-col gap-1 pl-5 text-[15px]">{doc.scope.map((x) => <li key={x}>{x}</li>)}</ul>
          {doc.notIncluded.length > 0 && <p className="m-0 text-sm text-muted"><strong className="text-ink">Not included:</strong> {doc.notIncluded.join(" ")}</p>}
        </section>

        <section className="flex flex-col gap-2">
          <h2 className="m-0 font-serif text-xl font-bold">Price</h2>
          <table className="w-full border-collapse text-[15px]">
            <tbody>
              {doc.lines.map((l) => (
                <tr key={l.label} className="border-b border-line"><td className="py-2 pr-4">{l.label}</td><td className="py-2 text-right whitespace-nowrap">{inr(l.amount)}</td></tr>
              ))}
              <tr><td className="pt-2 pr-4 text-muted">Subtotal</td><td className="pt-2 text-right">{inr(doc.subtotal)}</td></tr>
              {s.gst && <tr><td className="pr-4 text-muted">GST ({s.gstRate}%)</td><td className="text-right">{inr(doc.gst)}</td></tr>}
              <tr><td className="pt-2 pr-4 font-serif text-lg font-bold">Total</td><td className="pt-2 text-right font-serif text-lg font-bold">{inr(doc.total)}</td></tr>
            </tbody>
          </table>
        </section>

        <section className="flex flex-col gap-2">
          <h2 className="m-0 font-serif text-xl font-bold">Payment schedule</h2>
          <table className="w-full border-collapse text-[15px]">
            <tbody>
              {doc.schedule.map((m) => (
                <tr key={m.label} className="border-b border-line"><td className="py-2 pr-4">{m.label}</td><td className="py-2 pr-4 text-muted">{m.percent}%</td><td className="py-2 text-right">{inr(m.amount)}</td></tr>
              ))}
            </tbody>
          </table>
        </section>

        {(doc.assumptions.length > 0 || doc.toConfirm.length > 0) && (
          <section className="flex flex-col gap-2">
            <h2 className="m-0 font-serif text-xl font-bold">Assumptions and open points</h2>
            {doc.toConfirm.length > 0 && <p className="m-0 text-[15px]"><strong>To confirm before work starts:</strong> {doc.toConfirm.join(" · ")}</p>}
            {doc.assumptions.length > 0 && <ul className="m-0 flex flex-col gap-1 pl-5 text-[15px]">{doc.assumptions.map((x) => <li key={x}>{x}</li>)}</ul>}
          </section>
        )}

        <section className="flex flex-col gap-2">
          <h2 className="m-0 font-serif text-xl font-bold">Terms</h2>
          <ul className="m-0 flex flex-col gap-1 pl-5 text-[15px]">{doc.terms.map((x) => <li key={x}>{x}</li>)}</ul>
        </section>

        <footer className="mt-6 grid grid-cols-2 gap-10 pt-6 text-sm">
          <div className="border-t border-ink pt-2">{s.studio || "Your name / studio"} · signature &amp; date</div>
          <div className="border-t border-ink pt-2">{s.client || "Client"} · signature &amp; date</div>
        </footer>
      </article>
    </div>
  );
}
