"use client";
// A calm "working on it" pop-up for anything that waits on the server (review, reply, file, scope check).
// Stages advance on a timer as a guide; the pop-up closes the moment the real answer arrives.
import { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import { LogoMark } from "./ui";

type Kind = "review" | "reply" | "transcribe" | "scope";
const STAGES: Record<Kind, { title: string; steps: string[]; at: number[]; hint: string }> = {
  review: {
    title: "Reviewing the request",
    steps: ["Hiding names, emails and phone numbers", "Splitting the request into sentences", "AI is proposing items", "Checking every quote against the client's words", "Labelling, scoring and ranking questions"],
    at: [0, 350, 800, 4000, 6500],
    hint: "Usually 3–8 seconds. If the AI is slow, the rules finish the review.",
  },
  reply: {
    title: "Updating the brief",
    steps: ["Joining the request and the client's reply", "AI is proposing items", "Checking every quote", "Building version " + "", "Re-ranking the questions"],
    at: [0, 500, 4000, 5500, 6500],
    hint: "Usually 3–8 seconds.",
  },
  transcribe: {
    title: "Reading your file",
    steps: ["Uploading the file", "AI is writing out the message", "Putting the text in the box for you to check"],
    at: [0, 900, 12000],
    hint: "Voice notes can take 10–20 seconds.",
  },
  scope: {
    title: "Checking against the agreed brief",
    steps: ["Reading the new message", "AI is proposing items", "Comparing with the agreed brief"],
    at: [0, 600, 4500],
    hint: "Usually 3–8 seconds.",
  },
};

export function WorkingOverlay({ open, kind, version }: { open: boolean; kind: Kind; version?: number }) {
  const [shown, setShown] = useState(false);
  const [t, setT] = useState(0);
  useEffect(() => {
    if (!open) { setShown(false); setT(0); return; }
    const t0 = Date.now();
    const show = setTimeout(() => setShown(true), 250); // no flash for instant answers
    const tick = setInterval(() => setT(Date.now() - t0), 200);
    return () => { clearTimeout(show); clearInterval(tick); };
  }, [open]);
  if (!open || !shown || typeof document === "undefined") return null;
  const s = STAGES[kind];
  const steps = kind === "reply" ? s.steps.map((x, i) => (i === 3 ? `Building version ${(version ?? 1) + 1}` : x)) : s.steps;
  const current = Math.max(0, s.at.filter((a) => t >= a).length - 1);
  const pct = Math.min(94, Math.round((1 - Math.exp(-t / 3500)) * 100));
  return createPortal(
    <div className="no-print fixed inset-0 z-[60] flex items-center justify-center bg-ink/35 p-4 backdrop-blur-[2px]" aria-hidden={false}>
      <div role="status" aria-live="polite" aria-label={s.title} className="ps-pop w-full max-w-[420px] rounded-2xl border border-line bg-white p-6 shadow-[0_24px_60px_-20px_rgba(36,28,56,0.45)]">
        <div className="flex items-center gap-3">
          <span className="ps-breathe"><LogoMark size={36} /></span>
          <div className="flex min-w-0 flex-col">
            <span className="font-serif text-lg font-bold">{s.title}…</span>
            <span className="text-xs text-muted tabular-nums">{(t / 1000).toFixed(1)} s</span>
          </div>
        </div>
        <div className="mt-4 h-1.5 overflow-hidden rounded-full bg-mist">
          <div className="h-full rounded-full bg-peach transition-[width] duration-200" style={{ width: `${pct}%` }} />
        </div>
        <ol className="m-0 mt-4 flex list-none flex-col gap-2 p-0 text-sm">
          {steps.map((x, i) => (
            <li key={x} className={`flex items-center gap-2.5 ${i > current ? "text-muted/60" : i === current ? "font-semibold text-ink" : "text-muted"}`}>
              <span className={`flex h-5 w-5 shrink-0 items-center justify-center rounded-full border text-[11px] ${i < current ? "border-ok bg-ok-bg text-ok" : i === current ? "ps-spin border-2 border-peach border-t-transparent" : "border-line-strong"}`}>{i < current ? "✓" : ""}</span>
              {x}
            </li>
          ))}
        </ol>
        <p className="m-0 mt-4 text-xs text-muted">{s.hint}</p>
      </div>
      <style>{`
        .ps-pop { animation: ps-pop .22s cubic-bezier(.2,.8,.2,1); }
        @keyframes ps-pop { from { opacity: 0; transform: translateY(8px) scale(.98); } }
        .ps-spin { animation: ps-spin .8s linear infinite; }
        @keyframes ps-spin { to { transform: rotate(360deg); } }
        .ps-breathe { animation: ps-breathe 1.6s ease-in-out infinite; display: inline-flex; }
        @keyframes ps-breathe { 50% { transform: scale(1.06); } }
        @media (prefers-reduced-motion: reduce) { .ps-pop, .ps-spin, .ps-breathe { animation: none; } }
      `}</style>
    </div>,
    document.body,
  );
}
