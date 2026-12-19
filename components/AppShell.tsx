"use client";
import Link from "next/link";
import type { ReactNode } from "react";
import { Icon, Logo } from "./ui";

export type Step = "paste" | "review" | "brief" | "questions";
export const STEPS: { key: Step; label: string }[] = [
  { key: "paste", label: "Paste" },
  { key: "review", label: "Review" },
  { key: "brief", label: "Brief" },
  { key: "questions", label: "Questions" },
];

export function stepHref(step: Step, id?: string | null) {
  if (step === "paste") return "/app";
  return `/app?step=${step}${id ? `&id=${id}` : ""}`;
}

export function StepsBar({ active, id }: { active: Step; id?: string | null }) {
  const ai = STEPS.findIndex((s) => s.key === active);
  return (
    <nav aria-label="Review steps" className="flex gap-1 rounded-full bg-mist p-1">
      {STEPS.map((s, i) => {
        const on = s.key === active;
        const done = i < ai;
        const disabled = !id && s.key !== "paste";
        const cls = on ? "bg-ink text-white hover:text-white" : done ? "bg-violet-soft text-ink hover:text-ink" : "text-muted hover:text-ink";
        const num = on ? "bg-white text-ink" : done ? "bg-violet text-white" : "bg-[#ece8f1] text-muted";
        const inner = (
          <>
            <span className={`flex h-6 w-6 items-center justify-center rounded-full text-xs font-bold ${num}`}>{i + 1}</span>
            {s.label}
          </>
        );
        const base = `flex h-10 items-center gap-2 rounded-full pl-2 pr-3.5 text-sm font-semibold no-underline ${cls}`;
        return disabled ? (
          <span key={s.key} aria-disabled="true" className={`${base} opacity-50`}>{inner}</span>
        ) : (
          <Link key={s.key} href={stepHref(s.key, id)} aria-current={on ? "step" : undefined} className={base}>{inner}</Link>
        );
      })}
    </nav>
  );
}

export function MobileTabs({ active, id }: { active: Step; id?: string | null }) {
  return (
    <nav aria-label="Review steps" className="mx-3 mt-3.5 flex gap-0.5 rounded-full bg-[#f0ecf5] p-1 lg:hidden">
      {STEPS.map((s, i) => {
        const on = s.key === active;
        const disabled = !id && s.key !== "paste";
        const base = `flex h-11 flex-1 items-center justify-center whitespace-nowrap rounded-full px-1 text-[12.5px] font-semibold no-underline ${on ? "bg-ink text-white hover:text-white" : "text-muted hover:text-ink"}`;
        const label = `${i + 1} ${s.label}`;
        return disabled ? (
          <span key={s.key} aria-disabled="true" className={`${base} opacity-50`}>{label}</span>
        ) : (
          <Link key={s.key} href={stepHref(s.key, id)} aria-current={on ? "step" : undefined} className={base}>{label}</Link>
        );
      })}
    </nav>
  );
}

function SideLink({ icon, label, href, on }: { icon: string; label: string; href: string; on?: boolean }) {
  return (
    <Link href={href} className={`flex h-11 items-center gap-2.5 rounded-[10px] px-3 text-sm font-semibold no-underline ${on ? "bg-violet-soft text-ink hover:text-ink" : "text-muted hover:bg-mist hover:text-ink"}`}>
      <Icon name={icon} />
      {label}
    </Link>
  );
}

export function AppShell({
  section, title, sub, top, children, bottom, mobileTabs,
}: {
  section: "review" | "history";
  title: string;
  sub?: string;
  top?: ReactNode; // right side of the desktop top bar
  children: ReactNode;
  bottom?: ReactNode; // mobile sticky bottom bar
  mobileTabs?: ReactNode;
}) {
  return (
    <div className="flex min-h-dvh bg-paper text-ink lg:h-dvh lg:overflow-hidden">
      <aside className="hidden w-[232px] shrink-0 flex-col gap-[22px] border-r border-line bg-white px-4 py-[22px] lg:flex">
        <Logo size={30} />
        <Link href="/app?new=1" className="flex h-11 items-center justify-center gap-2 rounded-[10px] bg-violet text-sm font-semibold text-white no-underline hover:bg-violet-dark hover:text-white">
          <Icon name="plus" strokeWidth={2} />New review
        </Link>
        <nav aria-label="Main" className="flex flex-col gap-1">
          <SideLink icon="eye" label="Current review" href="/app?step=review" on={section === "review"} />
          <SideLink icon="clock" label="History" href="/history" on={section === "history"} />
          <SideLink icon="sliders" label="Settings" href="/history#settings" />
        </nav>
        <div className="mt-auto flex flex-col gap-2 rounded-xl border border-line bg-paper p-3.5">
          <div className="flex items-center gap-2 text-[13px] font-semibold"><Icon name="lock" size={16} className="text-violet" />Saved on this device</div>
          <p className="m-0 text-xs leading-normal text-muted">No account, no database. Reviews stay in this browser until you clear them.</p>
        </div>
      </aside>

      <div className="flex min-w-0 flex-1 flex-col">
        {/* mobile header */}
        <header className="sticky top-0 z-20 flex h-[60px] items-center justify-between border-b border-line bg-paper px-5 lg:hidden">
          <Logo size={28} />
          <div className="flex gap-2">
            <Link href="/history" aria-label="History and settings" className="flex h-11 w-11 items-center justify-center rounded-xl bg-mist text-ink"><Icon name="clock" size={20} /></Link>
            <Link href="/app?new=1" aria-label="New review" className="flex h-11 w-11 items-center justify-center rounded-xl bg-violet-soft text-violet"><Icon name="plus" size={20} strokeWidth={2} /></Link>
          </div>
        </header>
        {mobileTabs}
        {/* desktop top bar */}
        <header className="hidden h-[76px] shrink-0 items-center justify-between gap-6 border-b border-line bg-paper px-8 lg:flex">
          <div className="flex min-w-0 flex-col gap-0.5">
            <h1 className="m-0 truncate font-serif text-[22px] font-bold">{title}</h1>
            {sub && <span className="text-[13px] text-muted">{sub}</span>}
          </div>
          {top}
        </header>
        <main id="main" tabIndex={-1} className="flex min-h-0 flex-1 flex-col outline-none lg:overflow-y-auto">{children}</main>
        {bottom && <div className="sticky bottom-0 z-20 border-t border-line bg-paper px-5 pt-3 pb-6 lg:hidden">{bottom}</div>}
      </div>
    </div>
  );
}
