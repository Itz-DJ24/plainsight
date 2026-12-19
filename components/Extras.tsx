"use client";
// Quote helper, scope-change tracker and sharing buttons.
import { useEffect, useMemo, useState } from "react";
import type { Review } from "@/lib/types";
import { DEFAULT_RATES, buildQuote, inr, quoteText, type Rates } from "@/lib/quote";
import { answerLink, changeRequestText, compareScope, type ScopeRow } from "@/lib/scope";
import { packFrom, signCode, signLink, verifyReply } from "@/lib/signoff";
import { useCloud } from "@/lib/useCloud";
import { WorkingOverlay } from "./WorkingOverlay";
import { newId } from "@/lib/cloud";
import { answerKeyFor } from "@/lib/store";
import { TEMPLATES, getTemplate } from "@/lib/templates";
import { getRates, saveRates } from "@/lib/store";
import { Icon, btnClass } from "./ui";

async function copyText(text: string) {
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
}

function useFlash() {
  const [on, setOn] = useState<string | null>(null);
  return { on, flash: (k: string) => { setOn(k); setTimeout(() => setOn((x) => (x === k ? null : x)), 1600); } };
}

export const whatsappHref = (text: string) => `https://wa.me/?text=${encodeURIComponent(text)}`;

/** WhatsApp + answer-link buttons for the client message. */
export function ShareRow({ review, message, questions }: { review: Review; message: string; questions: { decision: number; text: string }[] }) {
  const { on, flash } = useFlash();
  const tpl = getTemplate(review.template ?? "website");
  const sync = useCloud();
  const link = () =>
    answerLink(window.location.origin, {
      t: review.title,
      l: review.lang ?? "en",
      q: questions.map((q) => ({ s: tpl.decisions.find((d) => d.id === q.decision)?.short ?? "Answer", x: q.text })),
      ...(sync ? { k: answerKeyFor(review.id, newId)! } : {}),
    });
  return (
    <div className="grid grid-cols-2 gap-2">
      <a href={whatsappHref(message)} target="_blank" rel="noopener noreferrer" aria-disabled={!questions.length} className={`${btnClass("ghost")} ${questions.length ? "" : "pointer-events-none opacity-50"}`}>
        <Icon name="msg" size={17} strokeWidth={2} />WhatsApp
      </a>
      <button type="button" disabled={!questions.length} onClick={async () => { await copyText(link()); flash("link"); }} className={btnClass("ghost")} title="A page where the client types answers; nothing is stored on a server">
        <Icon name={on === "link" ? "check" : "copy"} size={17} strokeWidth={2} />{on === "link" ? "Link copied" : "Answer link"}
      </button>
    </div>
  );
}

/* ---------------- Quote helper ---------------- */

export function QuotePanel({ review }: { review: Review }) {
  const [rates, setRates] = useState<Rates>(DEFAULT_RATES);
  const [open, setOpen] = useState(false);
  const { on, flash } = useFlash();
  useEffect(() => setRates(getRates(DEFAULT_RATES)), []);
  const qt = useMemo(() => buildQuote(review, rates), [review, rates]);
  const set = (k: keyof Rates, v: string) => {
    const n = Math.max(0, Math.min(10_000_000, Math.round(Number(v) || 0)));
    const next = { ...rates, [k]: n };
    setRates(next);
    saveRates(next);
  };
  const field = (k: keyof Rates, label: string) => (
    <label className="flex flex-col gap-1 text-xs font-semibold text-muted">
      {label}
      <input type="number" inputMode="numeric" min={0} step={500} value={rates[k]} onChange={(e) => set(k, e.target.value)} className="h-10 rounded-lg border border-line-strong bg-white px-2.5 text-sm font-semibold text-ink outline-none focus:border-violet" />
    </label>
  );
  return (
    <section aria-label="Quote helper" className="flex flex-col gap-3 rounded-2xl border border-line bg-white p-4 lg:p-6">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <h2 className="m-0 font-serif text-lg font-bold lg:text-xl">Quote helper</h2>
        <span className="text-xs text-muted">Only Confirmed items are priced. Rates are yours — the defaults are examples.</span>
      </div>
      <button type="button" aria-expanded={open} onClick={() => setOpen(!open)} className="flex w-fit cursor-pointer items-center gap-1.5 border-0 bg-transparent p-0 text-[13px] font-semibold text-violet">
        <Icon name="chev" size={16} className={open ? "rotate-180" : ""} />{open ? "Hide my rates" : "Set my rates"}
      </button>
      {open && (
        <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-5">
          {field("base", "Base build (₹)")}{field("page", "Per page (₹)")}{field("feature", "Per feature (₹)")}{field("setup", "Hosting setup (₹)")}{field("supportMonth", "Support / month (₹)")}
        </div>
      )}
      <table className="w-full table-fixed border-collapse text-sm">
        <colgroup><col /><col className="w-[88px] sm:w-[120px]" /><col className="w-[80px] sm:w-[100px]" /></colgroup>
        <tbody>
          {qt.lines.map((l, n) => (
            <tr key={n} className="border-b border-line align-top">
              <td className="min-w-0 py-2 pr-3"><span className="block font-semibold break-words">{l.label}</span><span className="block truncate text-xs text-muted italic">{l.basis}</span></td>
              <td className="py-2 pr-2 text-right text-xs whitespace-nowrap text-muted sm:text-sm">{l.qty > 1 ? `${l.qty} × ${inr(l.rate)}` : ""}</td>
              <td className="py-2 text-right font-semibold whitespace-nowrap">{inr(l.amount)}</td>
            </tr>
          ))}
          <tr>
            <td className="pt-3 font-serif text-base font-bold">Total</td>
            <td />
            <td className="pt-3 text-right font-serif text-base font-bold">{inr(qt.total)}</td>
          </tr>
        </tbody>
      </table>
      {qt.budget !== null && (
        <p className={`m-0 rounded-[10px] px-3.5 py-2.5 text-[13px] font-semibold ${qt.diff! >= 0 ? "bg-ok-bg text-ok" : "bg-miss-bg text-miss"}`}>
          Client budget {inr(qt.budget)} · {qt.diff! >= 0 ? `${inr(qt.diff!)} under budget` : `${inr(-qt.diff!)} over budget — discuss scope before quoting`}
        </p>
      )}
      {(qt.terms.length > 0 || qt.notIncluded.length > 0 || qt.toConfirm.length > 0 || qt.assumptions.length > 0) && (
        <div className="grid gap-3 text-[13px] leading-snug sm:grid-cols-2">
          {qt.terms.length > 0 && <div><div className="mb-1 text-xs font-bold tracking-[0.06em] text-ok">TERMS</div>{qt.terms.map((t) => <div key={t}>{t}</div>)}</div>}
          {qt.notIncluded.length > 0 && <div><div className="mb-1 text-xs font-bold tracking-[0.06em] text-muted">NOT INCLUDED</div>{qt.notIncluded.map((t) => <div key={t}>{t}</div>)}</div>}
          {qt.toConfirm.length > 0 && <div><div className="mb-1 text-xs font-bold tracking-[0.06em] text-miss">TO CONFIRM FIRST</div>{qt.toConfirm.join(" · ")}</div>}
          {qt.assumptions.length > 0 && <div><div className="mb-1 text-xs font-bold tracking-[0.06em] text-warn">ASSUMPTIONS</div>{qt.assumptions.map((t) => <div key={t}>{t}</div>)}</div>}
        </div>
      )}
      <div className="flex flex-wrap gap-2">
        <button type="button" onClick={async () => { await copyText(quoteText(review, qt)); flash("q"); }} className={btnClass("dark", "h-10")}>
          <Icon name={on === "q" ? "check" : "copy"} size={17} strokeWidth={2} />{on === "q" ? "Copied" : "Copy quote"}
        </button>
        <a href={whatsappHref(quoteText(review, qt))} target="_blank" rel="noopener noreferrer" className={btnClass("ghost", "h-10")}><Icon name="msg" size={17} strokeWidth={2} />WhatsApp</a>
        <a href={`/proposal?id=${review.id}`} className={btnClass("ghost", "h-10")}><Icon name="file" size={17} strokeWidth={2} />Make proposal</a>
      </div>
    </section>
  );
}

/* ---------------- Scope-change tracker ---------------- */

const KIND: Record<ScopeRow["kind"], { word: string; cls: string }> = {
  new: { word: "New — not in agreed scope", cls: "bg-miss-bg text-miss" },
  changed: { word: "Changed", cls: "bg-warn-bg text-warn" },
  covered: { word: "Already in scope", cls: "bg-ok-bg text-ok" },
};

export function ScopePanel({ review, onSign, settings }: { review: Review; onSign: (signed: boolean) => void; settings: { mask: boolean; mode: "auto" | "rules" } }) {
  const [text, setText] = useState("");
  const [rows, setRows] = useState<ScopeRow[] | null>(null);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const { on, flash } = useFlash();
  useEffect(() => { setRows(null); setText(""); setErr(null); }, [review.id]);
  const check = async () => {
    setErr(null);
    setBusy(true);
    try {
      const res = await fetch("/api/review", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ text, mask: settings.mask, mode: settings.mode, template: review.template }) });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error ?? "Something went wrong.");
      setRows(compareScope(review, data as Review));
    } catch (e) {
      setErr((e as Error).message || "Could not reach the server. Check your connection and try again.");
    } finally {
      setBusy(false);
    }
  };
  const outside = rows?.filter((r) => r.kind !== "covered") ?? [];
  return (
    <section aria-label="Scope tracker" className="flex flex-col gap-3 rounded-2xl border border-line bg-white p-4 lg:p-6">
      <WorkingOverlay open={busy} kind="scope" />
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <h2 className="m-0 font-serif text-lg font-bold lg:text-xl">Scope tracker</h2>
        {review.signedAt && <span className="rounded-full bg-ok-bg px-2.5 py-1 text-xs font-bold text-ok">Agreed {new Date(review.signedAt).toLocaleDateString("en-IN", { day: "numeric", month: "short" })}</span>}
      </div>
      {!review.signedAt ? (
        <>
          <span className="text-[13px] leading-snug text-muted">Send the client a sign-off link. They read the brief and tap &ldquo;I agree&rdquo;, which sends you a message with a 6-character code. Paste it here to record which version they agreed to. New messages can then be checked against it, so extra requests don&apos;t slip in unpaid.</span>
          <SignOff review={review} onSign={onSign} />
        </>
      ) : (
        <>
          <span className="text-[13px] leading-snug text-muted">Paste a new message from the client. Plainsight checks it the same way and shows what is new or changed compared with the agreed brief.</span>
          <textarea aria-label="New client message" value={text} onChange={(e) => setText(e.target.value)} onKeyDown={(e) => { if ((e.metaKey || e.ctrlKey) && e.key === "Enter" && !busy && text.trim().length >= 3) void check(); }} maxLength={6000} placeholder="e.g. Can we also add online orders and a blog? And could it be live by 10 December?" className="h-28 w-full resize-y rounded-xl border-[1.5px] border-line-strong bg-paper px-3.5 py-3 text-[15px] leading-relaxed text-ink outline-none focus:border-violet" />
          {err && <p role="alert" className="m-0 rounded-[10px] bg-miss-bg px-3.5 py-2.5 text-sm font-medium text-miss">{err}</p>}
          <div className="flex flex-wrap gap-2">
            <button type="button" disabled={busy || text.trim().length < 3} onClick={check} className={btnClass("primary", "h-10")}>{busy ? "Checking…" : "Check against brief"}</button>
            <button type="button" onClick={() => onSign(false)} className={btnClass("ghost", "h-10")}>Undo agreed</button>
          </div>
          {rows && (
            rows.length === 0 ? (
              <p className="m-0 text-sm text-muted">No requirements found in that message.</p>
            ) : (
              <>
                <p className="m-0 text-sm font-semibold">{outside.length ? `${outside.length} item${outside.length > 1 ? "s are" : " is"} outside the agreed brief.` : "Everything in this message is already in scope."}</p>
                <ul className="m-0 flex list-none flex-col gap-2 p-0">
                  {rows.map((r, n) => (
                    <li key={n} className="flex flex-col gap-1 rounded-xl border border-line px-3.5 py-2.5">
                      <span className={`w-fit rounded-full px-2 py-0.5 text-[11px] font-bold ${KIND[r.kind].cls}`}>{KIND[r.kind].word}</span>
                      <span className="text-sm font-semibold">{r.label}: {r.value}{r.was ? <span className="font-normal text-muted"> (was {r.was})</span> : null}</span>
                      <span className="text-xs text-muted italic">“{r.quote}”</span>
                    </li>
                  ))}
                </ul>
                {outside.length > 0 && (
                  <div className="flex flex-wrap gap-2">
                    <button type="button" onClick={async () => { await copyText(changeRequestText(review.title, rows)); flash("cr"); }} className={btnClass("dark", "h-10")}><Icon name={on === "cr" ? "check" : "copy"} size={17} strokeWidth={2} />{on === "cr" ? "Copied" : "Copy change request"}</button>
                    <a href={whatsappHref(changeRequestText(review.title, rows))} target="_blank" rel="noopener noreferrer" className={btnClass("ghost", "h-10")}><Icon name="msg" size={17} strokeWidth={2} />WhatsApp</a>
                  </div>
                )}
              </>
            )
          )}
        </>
      )}
    </section>
  );
}

function SignOff({ review, onSign }: { review: Review; onSign: (signed: boolean) => void }) {
  const [reply, setReply] = useState("");
  const [res, setRes] = useState<"match" | "other" | "none" | null>(null);
  const { on, flash } = useFlash();
  const pack = packFrom(review);
  const link = typeof window === "undefined" ? "" : signLink(window.location.origin, pack);
  const msg = `Please check the brief for "${review.title}" and tap "I agree" if it's right: ${link}`;
  return (
    <div className="flex flex-col gap-2.5">
      <div className="flex flex-wrap gap-2">
        <button type="button" onClick={async () => { await copyText(link); flash("sl"); }} className={btnClass("dark", "h-10")}><Icon name={on === "sl" ? "check" : "copy"} size={17} strokeWidth={2} />{on === "sl" ? "Copied" : "Copy sign-off link"}</button>
        <a href={whatsappHref(msg)} target="_blank" rel="noopener noreferrer" className={btnClass("ghost", "h-10")}><Icon name="msg" size={17} strokeWidth={2} />WhatsApp</a>
        <span className="self-center text-xs text-muted">Code for this version: <strong className="font-mono text-ink">{signCode(pack)}</strong></span>
      </div>
      <label className="flex flex-col gap-1 text-xs font-semibold text-muted">Client&rsquo;s confirmation
        <div className="flex gap-2">
          <input value={reply} onChange={(e) => { setReply(e.target.value); setRes(null); }} placeholder='Paste their "I agree…" message' className="h-10 min-w-0 flex-1 rounded-[10px] border border-line-strong bg-white px-3 text-sm font-normal text-ink outline-none focus:border-violet" />
          <button type="button" disabled={!reply.trim()} onClick={() => { const v = verifyReply(review, reply); setRes(v); if (v === "match") onSign(true); }} className={btnClass("primary", "h-10")}>Check</button>
        </div>
      </label>
      {res === "other" && <p role="alert" className="m-0 rounded-[10px] bg-warn-bg px-3.5 py-2 text-sm text-warn">That code is for a different version of this brief. Something changed after you sent the link; send the new one.</p>}
      {res === "none" && <p role="alert" className="m-0 rounded-[10px] bg-miss-bg px-3.5 py-2 text-sm text-miss">No agreement code found in that message.</p>}
      <button type="button" onClick={() => onSign(true)} className="w-fit cursor-pointer border-0 bg-transparent p-0 text-xs font-semibold text-violet underline">They agreed another way (call, email) — mark as agreed</button>
    </div>
  );
}
