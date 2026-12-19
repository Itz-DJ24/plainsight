"use client";
// Template editor: make your own project type from a built-in one. Saved in this browser.
import { useEffect, useState } from "react";
import type { BuiltInTemplateId } from "@/lib/types";
import { TEMPLATE_LIST, decisionPool, type Template, type TDecision } from "@/lib/templates";
import { getCustomTemplates, saveCustomTemplates } from "@/lib/store";
import { Icon, btnClass } from "./ui";

const newId = () => `custom-${Math.random().toString(36).slice(2, 8)}` as const;

export function TemplateEditor() {
  const [list, setList] = useState<Template[]>([]);
  const [edit, setEdit] = useState<Template | null>(null);
  useEffect(() => setList(getCustomTemplates()), []);
  const pool = decisionPool();

  const start = (base: BuiltInTemplateId) => {
    const b = TEMPLATE_LIST.find((t) => t.id === base)!;
    setEdit({ id: newId(), base, name: `My ${b.name.toLowerCase()}`, noun: b.noun, decisions: b.decisions.map((d) => ({ ...d })) });
  };
  const save = () => {
    if (!edit || !edit.name.trim() || !edit.decisions.length) return;
    const next = [...list.filter((t) => t.id !== edit.id), { ...edit, name: edit.name.trim().slice(0, 40) }];
    saveCustomTemplates(next);
    setList(next);
    setEdit(null);
  };
  const remove = (id: string) => {
    const next = list.filter((t) => t.id !== id);
    saveCustomTemplates(next);
    setList(next);
  };
  const toggle = (d: TDecision) => {
    if (!edit) return;
    const has = edit.decisions.some((x) => x.id === d.id);
    const base = TEMPLATE_LIST.find((t) => t.id === edit.base)!;
    const template = base.decisions.find((x) => x.id === d.id) ?? d;
    const decisions = has ? edit.decisions.filter((x) => x.id !== d.id) : [...edit.decisions, { ...template }];
    setEdit({ ...edit, decisions: decisions.sort((a, b) => pool.findIndex((p) => p.id === a.id) - pool.findIndex((p) => p.id === b.id)) });
  };
  const patch = (id: number, p: Partial<TDecision>) => edit && setEdit({ ...edit, decisions: edit.decisions.map((d) => (d.id === id ? { ...d, ...p } : d)) });

  return (
    <section id="templates" className="flex scroll-mt-6 flex-col gap-3 rounded-2xl border border-line bg-white p-5 lg:p-6">
      <div className="flex flex-col gap-1">
        <h2 className="m-0 font-serif text-xl font-bold">Your project types</h2>
        <span className="text-[13px] text-muted">Start from a built-in type, choose which decisions matter and reword the questions. Saved in this browser; they appear in the Project type bar.</span>
      </div>
      {list.length > 0 && (
        <ul className="m-0 flex list-none flex-col gap-2 p-0">
          {list.map((t) => (
            <li key={t.id} className="flex items-center justify-between gap-3 rounded-xl border border-line px-3.5 py-2.5">
              <span className="flex flex-col"><span className="font-semibold">{t.name}</span><span className="text-xs text-muted">{t.decisions.length} decisions · based on {TEMPLATE_LIST.find((b) => b.id === t.base)?.name}</span></span>
              <span className="flex gap-1.5">
                <button type="button" onClick={() => setEdit({ ...t, decisions: t.decisions.map((d) => ({ ...d })) })} className={btnClass("ghost", "h-9")}>Edit</button>
                <button type="button" onClick={() => remove(t.id)} aria-label={`Delete ${t.name}`} className={btnClass("ghost", "h-9")}><Icon name="trash" size={16} /></button>
              </span>
            </li>
          ))}
        </ul>
      )}
      {!edit ? (
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-[13px] font-semibold text-muted">New, based on:</span>
          {TEMPLATE_LIST.map((t) => (
            <button key={t.id} type="button" onClick={() => start(t.id as BuiltInTemplateId)} className={btnClass("ghost", "h-9")}><Icon name="plus" size={15} />{t.name}</button>
          ))}
        </div>
      ) : (
        <div className="flex flex-col gap-3 rounded-xl border border-violet/40 bg-violet-tint p-3.5">
          <label className="flex flex-col gap-1 text-xs font-semibold text-muted">Name
            <input value={edit.name} maxLength={40} onChange={(e) => setEdit({ ...edit, name: e.target.value })} className="h-10 rounded-lg border border-line-strong bg-white px-3 text-sm text-ink outline-none focus:border-violet" />
          </label>
          <span className="text-xs font-semibold text-muted">Decisions ({edit.decisions.length}) — tick to include; reword the question if you like</span>
          <ul className="m-0 flex max-h-[420px] list-none flex-col gap-1.5 overflow-y-auto p-0">
            {pool.map((d) => {
              const cur = edit.decisions.find((x) => x.id === d.id);
              return (
                <li key={d.id} className={`flex flex-col gap-1.5 rounded-lg border px-3 py-2 ${cur ? "border-line-strong bg-white" : "border-transparent"}`}>
                  <label className="flex items-center gap-2 text-sm font-semibold">
                    <input type="checkbox" checked={Boolean(cur)} onChange={() => toggle(d)} className="h-4 w-4 accent-violet" />
                    {cur ? (
                      <input value={cur.name} maxLength={40} onChange={(e) => patch(d.id, { name: e.target.value, short: e.target.value.slice(0, 22) })} aria-label={`Name for ${d.name}`} className="h-8 flex-1 rounded-md border border-line bg-white px-2 text-sm outline-none focus:border-violet" />
                    ) : (
                      <span className="text-muted">{d.name}</span>
                    )}
                    <span className="ml-auto text-[11px] font-bold text-muted">{d.category}</span>
                  </label>
                  {cur && (
                    <input value={cur.ask ?? ""} maxLength={200} placeholder="Question when it's missing (leave empty for the default)" onChange={(e) => patch(d.id, { ask: e.target.value || undefined })} aria-label={`Question for ${cur.name}`} className="h-8 rounded-md border border-line bg-white px-2 text-[13px] outline-none focus:border-violet" />
                  )}
                </li>
              );
            })}
          </ul>
          <div className="flex gap-2">
            <button type="button" disabled={!edit.name.trim() || !edit.decisions.length} onClick={save} className={btnClass("primary", "h-10")}><Icon name="check" size={16} />Save project type</button>
            <button type="button" onClick={() => setEdit(null)} className={btnClass("ghost", "h-10")}>Cancel</button>
          </div>
        </div>
      )}
    </section>
  );
}
