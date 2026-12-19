"use client";
// What you've taught Plainsight: corrections you made, kept in this browser.
import { useEffect, useState } from "react";
import type { Correction } from "@/lib/learn";
import { clearCorrections, getCorrections, removeCorrection } from "@/lib/store";
import { decisionPool } from "@/lib/templates";
import { Icon, btnClass } from "./ui";

const nameOf = (id: number) => decisionPool().find((d) => d.id === id)?.name ?? `Decision ${id}`;

export function LearnedPanel() {
  const [list, setList] = useState<Correction[]>([]);
  useEffect(() => setList(getCorrections()), []);
  const download = () => {
    const blob = new Blob([JSON.stringify(list, null, 2)], { type: "application/json" });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = "plainsight-corrections.json";
    a.click();
    URL.revokeObjectURL(a.href);
  };
  return (
    <section id="learned" className="flex scroll-mt-6 flex-col gap-3 rounded-2xl border border-line bg-white p-5 lg:p-6">
      <div className="flex flex-col gap-1">
        <h2 className="m-0 font-serif text-xl font-bold">What you&rsquo;ve taught Plainsight</h2>
        <span className="text-[13px] text-muted">When you correct a value, Plainsight remembers it. If the same value comes up again for the same decision, it offers your correction. It never applies one by itself.</span>
      </div>
      {list.length === 0 ? (
        <p className="m-0 text-sm text-muted">Nothing yet. Edit a value on the Review or Brief step and it will show here.</p>
      ) : (
        <>
          <ul className="m-0 flex max-h-[320px] list-none flex-col gap-1.5 overflow-y-auto p-0">
            {list.map((c, i) => (
              <li key={`${c.decision}-${c.from}-${i}`} className="flex items-center justify-between gap-3 rounded-xl border border-line px-3.5 py-2 text-sm">
                <span className="min-w-0"><span className="text-xs font-bold text-muted">{nameOf(c.decision)}</span><br /><span className="text-muted line-through">{c.from || "(empty)"}</span> → <strong>{c.to}</strong></span>
                <button type="button" aria-label={`Forget correction ${c.from} to ${c.to}`} onClick={() => { removeCorrection(i); setList(getCorrections()); }} className={btnClass("ghost", "h-9")}><Icon name="trash" size={16} /></button>
              </li>
            ))}
          </ul>
          <div className="flex flex-wrap gap-2">
            <button type="button" onClick={download} className={btnClass("ghost", "h-10")}>Download as JSON</button>
            <button type="button" onClick={() => { if (window.confirm("Forget every correction?")) { clearCorrections(); setList([]); } }} className={btnClass("ghost", "h-10")}>Forget all</button>
          </div>
        </>
      )}
    </section>
  );
}
