"use client";
import { suggestFor, type Correction } from "@/lib/learn";
import { getCorrections } from "@/lib/store";
import { useEffect, useState, type ReactNode } from "react";
import type { Gap, Item, Question, Review } from "@/lib/types";
import { IMPACT, UNCERTAINTY } from "@/lib/checklist";
import { TEMPLATES, getTemplate, templateDecision } from "@/lib/templates";
import { segment } from "@/lib/text";
import { capitalise } from "@/lib/text";
import { itemValue } from "@/lib/compose";
import { Chip, Eyebrow, Icon, btnClass } from "./ui";

export type Selected = { kind: "item"; item: Item } | { kind: "gap"; gap: Gap } | null;

function Context({ review, item }: { review: Review; item: Item }) {
  const sents = segment(review.text);
  const r = item.receipts[0];
  const s = sents.find((x) => r.start >= x.start && r.start < x.end) ?? sents[0];
  if (!s) return null;
  const marks = item.receipts.filter((x) => x.start >= s.start && x.end <= s.end).sort((a, b) => a.start - b.start);
  const parts: ReactNode[] = [];
  let pos = s.start;
  marks.forEach((m, i) => {
    if (m.start > pos) parts.push(review.text.slice(pos, m.start));
    parts.push(
      <mark key={i} className={`rounded px-0.5 py-px font-semibold ${item.status === "confirmed" ? "bg-ok-bg text-ok" : "bg-warn-bg text-warn"}`}>
        {review.text.slice(m.start, m.end)}
      </mark>,
    );
    pos = m.end;
  });
  if (pos < s.end) parts.push(review.text.slice(pos, s.end));
  return (
    <section className="flex flex-col gap-1.5">
      <Eyebrow>Client&apos;s words · sentence {r.sentence}</Eyebrow>
      <p className="m-0 rounded-[10px] bg-paper px-3.5 py-3 text-sm leading-[1.7]">{parts}</p>
    </section>
  );
}

export function WhyContent({
  review, selected, onClose, onEdit,
}: {
  review: Review;
  selected: Selected;
  onClose?: () => void;
  onEdit?: (item: Item, value: string | null) => void;
}) {
  const [draft, setDraft] = useState("");
  const item = selected?.kind === "item" ? selected.item : null;
  useEffect(() => setDraft(""), [item?.id]);
  if (!selected) {
    return <p className="m-0 text-sm text-muted">Select any item to see why it got its label.</p>;
  }
  const did = item ? item.decision : (selected as { gap: Gap }).gap.decision;
  const d = did ? templateDecision(review.template ?? "website", did) ?? null : null;
  const question: Question | undefined = item
    ? review.questions.find((q) => q.itemId === item.id)
    : review.questions.find((q) => q.status === "missing" && q.decision === (selected as { gap: Gap }).gap.decision);
  const qIndex = question ? review.questions.indexOf(question) + 1 : 0;
  const status = item ? item.status : "missing";
  const ties = question ? review.questions.filter((q) => q.score === question.score && q !== question) : [];

  return (
    <div className="flex flex-col gap-4">
      <header className="flex items-center justify-between gap-3">
        <h2 className="m-0 font-serif text-xl font-bold">Why this label?</h2>
        {onClose && (
          <button type="button" aria-label="Close" onClick={onClose} className="flex h-11 w-11 cursor-pointer items-center justify-center rounded-[10px] border-0 bg-mist text-ink hover:bg-line">
            <Icon name="x" strokeWidth={2} />
          </button>
        )}
      </header>
      <div className="flex items-center justify-between gap-3">
        <div className="flex min-w-0 flex-col gap-0.5">
          <Eyebrow>{item ? item.label : d!.short}{d ? ` · decision ${String(getTemplate(review.template ?? "website").decisions.findIndex((x) => x.id === d.id) + 1).padStart(2, "0")}` : " · context"}</Eyebrow>
          <span className="text-lg font-bold">
            {item ? capitalise(itemValue(item)) : (selected as { gap: Gap }).gap.label}
            {item?.edited && <span className="ml-2 rounded-full bg-violet-soft px-2 py-0.5 align-middle text-[11px] font-bold text-violet">edited by you</span>}
          </span>
        </div>
        <Chip tone={status} />
      </div>

      {item ? (
        <Context review={review} item={item} />
      ) : (
        <section className="flex flex-col gap-1.5">
          <Eyebrow>Client&apos;s words</Eyebrow>
          <p className="m-0 rounded-[10px] bg-paper px-3.5 py-3 text-sm leading-relaxed text-muted">
            Nothing in the request covers this decision. {(selected as { gap: Gap }).gap.note}
            {review.mode === "rules" && " (Rules-only mode: not checked by AI.)"}
          </p>
        </section>
      )}

      <section className="flex flex-col gap-2">
        <Eyebrow>How it was labelled</Eyebrow>
        <ol className="m-0 flex list-none flex-col gap-2 p-0 text-[13px] leading-normal">
          {item ? (
            <>
              <li className="flex gap-2.5">
                <Icon name={item.receipts[0].match === "exact" ? "check" : "help"} size={16} strokeWidth={2.3} className={item.receipts[0].match === "exact" ? "text-ok" : "text-warn"} />
                <span><strong>Receipt Check:</strong> {item.receipts[0].match === "exact" ? "exact match found, so the item is kept." : "near match (within 10%), kept as approximate."}{" "}
                  <span className="text-muted">Proposed by {item.source === "ai" ? "the AI" : "the rules"}.</span></span>
              </li>
              {item.receipts.some((x) => x.from === "reply") && (
                <li className="flex gap-2.5">
                  <Icon name="msg" size={16} strokeWidth={2.3} className="text-violet" />
                  <span><strong>From the client&apos;s reply</strong> (version {review.version}).</span>
                </li>
              )}
              {item.edited && (
                <li className="flex gap-2.5">
                  <Icon name="check" size={16} strokeWidth={2.3} className="text-ok" />
                  <span><strong>Confirmed by you:</strong> your edit counts as answered and closes its question.</span>
                </li>
              )}
              {item.reasons.map((r) => (
                <li key={r} className="flex gap-2.5">
                  <Icon name={item.status === "confirmed" ? "check" : "help"} size={16} strokeWidth={2.3} className={item.status === "confirmed" ? "text-ok" : "text-warn"} />
                  <span>{r}</span>
                </li>
              ))}
            </>
          ) : (
            <li className="flex gap-2.5">
              <Icon name="alert" size={16} strokeWidth={2.3} className="text-miss" />
              <span><strong>No receipt:</strong> no phrase in the request answers “{d!.name}”, so it is Missing.</span>
            </li>
          )}
        </ol>
      </section>

      {question && (
        <section className="flex flex-col gap-2 rounded-xl bg-violet-tint p-3.5">
          <Eyebrow className="!text-violet">Priority</Eyebrow>
          <div className="flex flex-wrap items-center gap-2 text-sm">
            <span>Impact <strong>{question.category} {IMPACT[question.category]}</strong></span>
            <span className="text-muted">×</span>
            <span>Uncertainty <strong>{question.status === "missing" ? "Missing" : "Unclear"} {UNCERTAINTY[question.status]}</strong></span>
            <span className="text-muted">=</span>
            <span className="rounded-full bg-violet px-2.5 py-0.5 font-bold text-white">{question.score}</span>
          </div>
          <span className="text-xs leading-normal text-muted">
            Question #{qIndex}: “{question.text}”
            {ties.length > 0 && ` Tied with ${ties.length} other${ties.length > 1 ? "s" : ""} at ${question.score}; ties go Scope › Time › Money › Content › Platform › Style.`}
          </span>
        </section>
      )}

      {item && onEdit && <Learned item={item} onEdit={onEdit} />}
      {item && onEdit && (
        <form
          className="flex flex-col gap-1.5"
          onSubmit={(e) => {
            e.preventDefault();
            if (draft.trim()) onEdit(item, draft.trim());
          }}
        >
          <label htmlFor="edit-value" className="text-[11px] font-bold tracking-[0.06em] text-muted uppercase">
            {item.status === "unclear" ? "Know the answer? Edit it" : "Edit the value"}
          </label>
          <div className="flex gap-2">
            <input
              id="edit-value"
              value={draft}
              onChange={(e) => setDraft(e.target.value)}
              placeholder={item.decision === 6 ? "e.g. 16 Dec" : capitalise(itemValue(item))}
              className="h-11 min-w-0 flex-1 rounded-[10px] border border-line-strong bg-white px-3 text-sm text-ink outline-none focus:border-violet"
            />
            <button type="submit" className={btnClass("primary")}><Icon name="edit" size={16} strokeWidth={2} />Save</button>
          </div>
          <span className="text-xs text-muted">
            Saved values are tagged “edited by you” in the brief.
            {item.edited && (
              <> <button type="button" onClick={() => onEdit(item, null)} className="cursor-pointer border-0 bg-transparent p-0 text-xs font-semibold text-violet underline">Undo edit</button></>
            )}
          </span>
        </form>
      )}
    </div>
  );
}

/** Desktop: right-hand drawer. Mobile: bottom sheet. */
export function WhyOverlay(props: { review: Review; selected: Selected; onClose: () => void; onEdit?: (item: Item, value: string | null) => void }) {
  useEffect(() => {
    if (!props.selected) return;
    const k = (e: KeyboardEvent) => e.key === "Escape" && props.onClose();
    window.addEventListener("keydown", k);
    return () => window.removeEventListener("keydown", k);
  }, [props.selected, props]);
  if (!props.selected) return null;
  return (
    <div className="fixed inset-0 z-50">
      <div aria-hidden="true" className="fade-in absolute inset-0 bg-[rgba(20,16,31,0.55)]" onClick={props.onClose} />
      <section
        role="dialog"
        aria-modal="true"
        aria-label="Why this label?"
        className="sheet-in absolute inset-x-0 bottom-0 max-h-[88dvh] overflow-y-auto rounded-t-3xl bg-white px-4 pt-2.5 pb-7 shadow-[0_-12px_40px_rgba(0,0,0,0.25)] lg:inset-y-0 lg:right-0 lg:left-auto lg:max-h-none lg:w-[420px] lg:rounded-none lg:p-6"
      >
        <span aria-hidden="true" className="mx-auto mb-3 block h-[5px] w-10 rounded-full bg-line-strong lg:hidden" />
        <WhyContent {...props} />
      </section>
    </div>
  );
}

// Learning from edits: offer a correction you made before for the same value. Never applied by itself.
function Learned({ item, onEdit }: { item: Item; onEdit: (item: Item, value: string | null) => void }) {
  const [hit, setHit] = useState<Correction | undefined>(undefined);
  useEffect(() => setHit(suggestFor(item, getCorrections())), [item]);
  if (!hit) return null;
  return (
    <div className="flex flex-wrap items-center gap-2 rounded-[10px] border border-violet/30 bg-violet-tint px-3 py-2.5 text-[13px]">
      <span>Last time you changed <strong>“{hit.from || "this"}”</strong> to <strong>“{hit.to}”</strong>.</span>
      <button type="button" onClick={() => onEdit(item, hit.to)} className="cursor-pointer rounded-full border border-violet bg-white px-2.5 py-0.5 text-xs font-bold text-violet">Use “{hit.to}”</button>
    </div>
  );
}
