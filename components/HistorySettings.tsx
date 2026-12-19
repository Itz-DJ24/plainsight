"use client";
import Link from "next/link";
import { useEffect, useState } from "react";
import type { Review } from "@/lib/types";
import { TEMPLATES, getTemplate } from "@/lib/templates";
import { clearAll, clearReviews, deleteReview, getReviews, getSettings, saveSettings, type Settings } from "@/lib/store";
import { AppShell } from "./AppShell";
import { TemplateEditor } from "./TemplateEditor";
import { LearnedPanel } from "./LearnedPanel";
import { BackupPanel } from "./BackupPanel";
import { Icon, btnClass } from "./ui";

function download(name: string, text: string, type = "application/json") {
  const url = URL.createObjectURL(new Blob([text], { type }));
  const a = document.createElement("a");
  a.href = url;
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 500);
}

function Counts({ r }: { r: Review }) {
  // Decisions, not items: the same numbers as the coverage bar.
  const c = r.coverage.answered;
  const u = r.coverage.unclear;
  const m = r.coverage.missing;
  const b = (cls: string, n: number, t: string) => (
    <span title={t} className={`flex h-[30px] min-w-[30px] items-center justify-center rounded-lg text-[13px] font-bold ${cls}`}>{n}</span>
  );
  return (
    <span role="img" aria-label={`${c} answered, ${u} unclear, ${m} missing decisions`} className="flex gap-1">
      {b("bg-ok-bg text-ok", c, "Decisions answered")}{b("bg-warn-bg text-warn", u, "Decisions unclear")}{b("bg-miss-bg text-miss", m, "Decisions missing")}
    </span>
  );
}

export default function HistorySettings() {
  const [reviews, setReviews] = useState<Review[]>([]);
  const [settings, setSettings] = useState<Settings>({ mask: true, mode: "auto" });
  const [status, setStatus] = useState<{ ai: boolean; primary: string | null; fallback: string | null } | null>(null);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    const load = () => {
      setReviews(getReviews());
      setSettings(getSettings());
    };
    load();
    setReady(true);
    window.addEventListener("plainsight:store", load);
    fetch("/api/review").then((r) => r.json()).then(setStatus).catch(() => setStatus(null));
    return () => window.removeEventListener("plainsight:store", load);
  }, []);

  const update = (s: Settings) => {
    setSettings(s);
    saveSettings(s);
  };

  const kv = (k: string, v: string) => (
    <div className="flex justify-between gap-3 text-[13px]"><span className="text-muted">{k}</span><span className="text-right font-semibold">{v}</span></div>
  );

  return (
    <AppShell
      section="history"
      title="History & settings"
      sub="Everything here lives in this browser"
      top={<Link href="/app?new=1" className={btnClass("primary")}><Icon name="plus" size={17} strokeWidth={2} />New review</Link>}
    >
      <div className="grid items-start gap-6 p-4 lg:grid-cols-[minmax(0,1fr)_460px] lg:px-8 lg:pt-6 lg:pb-7">
        <section className="flex flex-col gap-3.5 rounded-2xl border border-line bg-white p-5 lg:p-6">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h2 className="m-0 font-serif text-xl font-bold">Past reviews</h2>
            <div className="flex gap-2">
              <button type="button" disabled={!reviews.length} onClick={() => download("plainsight-history.json", JSON.stringify(reviews, null, 2))} className={btnClass("ghost", "h-10")}><Icon name="download" size={17} strokeWidth={2} />Export .json</button>
              <button type="button" disabled={!reviews.length} onClick={() => confirmThen("Delete all past reviews from this browser?", clearReviews)} className={btnClass("ghost", "h-10")}><Icon name="trash" size={17} strokeWidth={2} />Clear history</button>
            </div>
          </div>
          {ready && reviews.length === 0 && (
            <div className="flex flex-col items-start gap-3 rounded-xl border border-dashed border-line-strong bg-paper p-5 text-sm text-muted">
              No reviews yet. Paste a client request to make your first one.
              <Link href="/app?sample=bakery" className={btnClass("ghost", "h-10")}>Try the bakery sample</Link>
            </div>
          )}
          <ul className="m-0 flex list-none flex-col gap-2.5 p-0">
            {reviews.map((r) => (
              <li key={r.id} className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-[18px] gap-y-2 rounded-xl border border-line bg-white px-[18px] py-4 sm:grid-cols-[minmax(0,1fr)_auto_auto]">
                <div className="flex min-w-0 flex-col gap-1">
                  <span className="flex min-w-0 items-center gap-2">
                    <Link href={`/app?step=review&id=${r.id}`} className="truncate text-base font-semibold text-ink no-underline hover:text-violet">{r.title}</Link>
                    {(r.version ?? 1) > 1 && <span className="shrink-0 rounded-full bg-peach-soft px-2 py-0.5 text-[11px] font-bold text-peach-ink">v{r.version} · after reply</span>}
                  </span>
                  <span className="text-[13px] text-muted">
                    {new Date(r.createdAt).toLocaleDateString("en-IN", { day: "numeric", month: "short" })} · {getTemplate(r.template ?? "website").name ?? "Website"} · {r.wordCount} words · {r.questions.length} questions · {r.mode === "rules" ? "rules only" : "AI + rules"}
                  </span>
                </div>
                <Counts r={r} />
                <div className="col-span-2 flex gap-1.5 sm:col-span-1">
                  <Link href={`/app?step=review&id=${r.id}`} className="flex h-11 items-center rounded-[10px] bg-violet-soft px-3.5 text-sm font-semibold text-violet no-underline">Open</Link>
                  <button type="button" aria-label={`Delete ${r.title}`} onClick={() => confirmThen(`Delete “${r.title}”?`, () => deleteReview(r.id))} className="flex h-11 w-11 cursor-pointer items-center justify-center rounded-[10px] border border-line bg-white text-muted hover:text-miss">
                    <Icon name="trash" size={17} />
                  </button>
                </div>
              </li>
            ))}
          </ul>
          <p className="m-0 flex items-center gap-2 text-[13px] text-muted"><Icon name="lock" size={15} />Clearing your browser data removes these reviews for good.</p>
        </section>

        <section id="settings" className="flex scroll-mt-6 flex-col rounded-2xl border border-line bg-white px-5 pt-[22px] pb-2 lg:px-6">
          <h2 className="m-0 mb-3 font-serif text-xl font-bold">Settings</h2>
          <div className="flex items-start justify-between gap-4 border-t border-line py-4">
            <div className="flex flex-col gap-1">
              <span className="text-[15px] font-semibold">Hide personal details</span>
              <span className="text-[13px] leading-normal text-muted">Names, emails and phone numbers are masked before the request goes to the AI.</span>
            </div>
            <label className="flex shrink-0 cursor-pointer items-center gap-2 text-[13px] font-semibold">
              <input type="checkbox" checked={settings.mask} onChange={(e) => update({ ...settings, mask: e.target.checked })} className="h-5 w-5 accent-violet" />
              {settings.mask ? "On" : "Off"}
            </label>
          </div>
          <div className="flex items-start justify-between gap-4 border-t border-line py-4">
            <div className="flex flex-col gap-1">
              <span className="text-[15px] font-semibold">Rules-only mode</span>
              <span className="text-[13px] leading-normal text-muted">Skip the AI and use only the keyword rules. Missing items then show as “not checked by AI”.</span>
            </div>
            <label className="flex shrink-0 cursor-pointer items-center gap-2 text-[13px] font-semibold">
              <input type="checkbox" checked={settings.mode === "rules"} onChange={(e) => update({ ...settings, mode: e.target.checked ? "rules" : "auto" })} className="h-5 w-5 accent-violet" />
              {settings.mode === "rules" ? "On" : "Off"}
            </label>
          </div>
          <div className="flex flex-col gap-2 border-t border-line py-4">
            <span className="text-[15px] font-semibold">AI model</span>
            {kv("Primary", status?.primary ?? "Not configured")}
            {kv("Fallback", status?.fallback ? `${status.fallback} on Groq` : "Not configured")}
            <span className="text-[13px] leading-normal text-muted">
              {status?.ai ? "If both are down, Plainsight runs rules-only: checks it can't make show as “not checked”, never as Missing." : "No AI key is set on this server, so every review runs rules-only."}
            </span>
          </div>
          <div className="flex items-start justify-between gap-4 border-t border-line py-4">
            <div className="flex flex-col gap-1">
              <span className="text-[15px] font-semibold">Your data</span>
              <span className="text-[13px] leading-normal text-muted">Saved in this browser only. No account and no server database.</span>
            </div>
            <button type="button" onClick={() => confirmThen("Delete all reviews and settings from this browser?", clearAll)} className={btnClass("ghost", "h-10")}><Icon name="trash" size={17} strokeWidth={2} />Clear all</button>
          </div>
          <div className="flex gap-2.5 border-t border-line py-4 text-[13px] leading-normal">
            <Icon name="info" className="text-violet" />
            <span><strong>AI disclosure.</strong> An AI model suggests items; code checks each one against your text before it appears. Read the brief before you send it.</span>
          </div>
        </section>
        <div className="lg:col-span-2"><TemplateEditor /></div>
        <div className="lg:col-span-2"><LearnedPanel /></div>
        <div className="lg:col-span-2"><BackupPanel onChange={() => setReviews(getReviews())} /></div>
        <section id="extension" className="flex scroll-mt-6 flex-col gap-2.5 rounded-2xl border border-line bg-white p-5 lg:col-span-2 lg:p-6">
          <h2 className="m-0 font-serif text-xl font-bold">Browser extension</h2>
          <span className="text-[13px] text-muted">Select a client&rsquo;s message on any page (Gmail, WhatsApp Web, Upwork), right-click and choose <strong>Check with Plainsight</strong>. The text opens here, ready to review. It only gets text you select; it cannot read pages.</span>
          <ol className="m-0 pl-5 text-sm leading-relaxed">
            <li>Download the zip and unzip it.</li>
            <li>Open <code>chrome://extensions</code> and turn on <strong>Developer mode</strong>.</li>
            <li>Click <strong>Load unpacked</strong> and choose the unzipped folder. Works in Chrome, Edge and Brave.</li>
          </ol>
          <a href="/plainsight-extension.zip" download className={btnClass("ghost", "h-10 w-fit")}>Download extension (.zip, 10 KB)</a>
        </section>
      </div>
    </AppShell>
  );
}

function confirmThen(msg: string, fn: () => void) {
  if (window.confirm(msg)) fn();
}
