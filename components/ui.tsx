import type { ReactNode } from "react";
import Link from "next/link";

const PATHS: Record<string, ReactNode> = {
  plus: <path d="M12 5v14M5 12h14" />,
  clock: (<><circle cx="12" cy="12" r="9" /><path d="M12 7v5l3 2" /></>),
  sliders: (<><path d="M4 6h9M17 6h3M4 12h3M11 12h9M4 18h11M19 18h1" /><circle cx="15" cy="6" r="2" /><circle cx="9" cy="12" r="2" /><circle cx="17" cy="18" r="2" /></>),
  check: <path d="M5 12.5l4.5 4.5L19 7.5" />,
  help: (<><circle cx="12" cy="12" r="9" /><path d="M9.6 9.2a2.5 2.5 0 1 1 3.4 2.4c-.7.3-1 .9-1 1.6" /><path d="M12 16.8h.01" /></>),
  alert: (<><circle cx="12" cy="12" r="9" /><path d="M12 7.5v5.5M12 16.5h.01" /></>),
  copy: (<><rect x="9" y="9" width="11" height="11" rx="2" /><path d="M5 15V6a2 2 0 0 1 2-2h9" /></>),
  download: <path d="M12 4v11M7 10l5 5 5-5M5 20h14" />,
  lock: (<><rect x="5" y="11" width="14" height="9" rx="2" /><path d="M8 11V8a4 4 0 0 1 8 0v3" /></>),
  arrow: <path d="M5 12h14M13 6l6 6-6 6" />,
  back: <path d="M19 12H5M11 6l-6 6 6 6" />,
  x: <path d="M6 6l12 12M18 6L6 18" />,
  edit: <path d="M4 20h4L19 9l-4-4L4 16v4z" />,
  eye: (<><path d="M2 12c3-5 6.5-7.5 10-7.5S19 7 22 12c-3 5-6.5 7.5-10 7.5S5 17 2 12z" /><circle cx="12" cy="12" r="3" /></>),
  chev: <path d="M6 9l6 6 6-6" />,
  chevr: <path d="M9 6l6 6-6 6" />,
  msg: <path d="M4 5h16v11H9l-5 4z" />,
  file: (<><path d="M6 3h8l4 4v14H6z" /><path d="M14 3v4h4M9 12h6M9 16h6" /></>),
  shield: (<><path d="M12 3l8 3v6c0 4.5-3.4 8-8 9-4.6-1-8-4.5-8-9V6z" /><path d="M8.5 12l2.5 2.5 4.5-5" /></>),
  trash: <path d="M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13" />,
  info: (<><circle cx="12" cy="12" r="9" /><path d="M12 11v6M12 7.5h.01" /></>),
  spark: <path d="M12 3v4M12 17v4M3 12h4M17 12h4M6 6l2.5 2.5M15.5 15.5L18 18M6 18l2.5-2.5M15.5 8.5L18 6" />,
};

export function Icon({ name, size = 18, className = "", strokeWidth = 1.8 }: { name: keyof typeof PATHS | string; size?: number; className?: string; strokeWidth?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={strokeWidth} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" className={`shrink-0 ${className}`}>
      {PATHS[name]}
    </svg>
  );
}

/** The mark: an eye inside quote brackets over a highlighter mark — quoted, marked, in plain sight. */
export function LogoMark({ size = 30 }: { size?: number }) {
  return (
    <svg viewBox="0 0 64 64" width={size} height={size} aria-hidden="true" className="shrink-0">
      <rect x="1" y="1" width="62" height="62" rx="14" fill="#faf8f4" stroke="#241c38" strokeWidth="2" />
      <rect x="12" y="25" width="40" height="15" rx="2.5" fill="#f3c95a" transform="rotate(-6 32 32.5)" />
      <path d="M17 12.5H11v39h6 M47 12.5h6v39h-6" fill="none" stroke="#241c38" strokeWidth="4.5" strokeLinecap="square" />
      <path d="M15.5 32C20 24.5 25.8 21 32 21s12 3.5 16.5 11C44 39.5 38.2 43 32 43s-12-3.5-16.5-11z" fill="#241c38" />
      <circle cx="32" cy="32" r="7.2" fill="#b44a2f" />
      <circle cx="34.6" cy="29.6" r="2.2" fill="#faf8f4" />
    </svg>
  );
}

export function Logo({ size = 30, dark = false, href = "/" }: { size?: number; dark?: boolean; href?: string | null }) {
  const inner = (
    <span className="flex items-center gap-2.5">
      <LogoMark size={size} />
      <span className={`font-serif font-bold tracking-tight ${dark ? "text-white" : "text-ink"}`} style={{ fontSize: Math.round(size * 0.68) }}>
        Plainsight
      </span>
    </span>
  );
  return href ? <Link href={href} className="no-underline" aria-label="Plainsight home">{inner}</Link> : inner;
}

export type Tone = "confirmed" | "unclear" | "missing";
export const TONE = {
  confirmed: { bg: "bg-ok-bg", fg: "text-ok", bar: "bg-ok-bar", icon: "check", word: "Confirmed" },
  unclear: { bg: "bg-warn-bg", fg: "text-warn", bar: "bg-warn-bar", icon: "help", word: "Unclear" },
  missing: { bg: "bg-miss-bg", fg: "text-miss", bar: "bg-miss-bar", icon: "alert", word: "Missing" },
} as const;

export function Chip({ tone, n, label, small }: { tone: Tone; n?: number; label?: string; small?: boolean }) {
  const t = TONE[tone];
  return (
    <span className={`inline-flex items-center gap-1.5 whitespace-nowrap rounded-full font-semibold ${t.bg} ${t.fg} ${small ? "px-2 py-[3px] text-xs" : "px-2.5 py-1 text-[13px]"}`}>
      <Icon name={t.icon} size={small ? 13 : 14} strokeWidth={2.2} />
      {label ?? t.word}
      {n !== undefined && ` ${n}`}
    </span>
  );
}

export function Quote({ text }: { text: string }) {
  return (
    <span className="inline-flex items-baseline gap-1.5 text-[13px] text-muted">
      <span className="text-[11px] font-bold tracking-[0.06em]">QUOTE</span>
      <span className="italic text-ink">“{text}”</span>
    </span>
  );
}

export function Eyebrow({ children, className = "" }: { children: ReactNode; className?: string }) {
  return <span className={`text-[11px] font-bold tracking-[0.06em] uppercase text-muted ${className}`}>{children}</span>;
}

const BTN = {
  primary: "bg-violet text-white border-violet hover:bg-violet-dark hover:text-white",
  dark: "bg-ink text-white border-ink hover:bg-black hover:text-white",
  ghost: "bg-white text-ink border-line-strong hover:bg-mist hover:text-ink",
  peach: "bg-peach text-night border-peach hover:bg-[#ffc4a8] hover:text-night",
};
export function btnClass(kind: keyof typeof BTN = "primary", h = "h-11") {
  return `inline-flex items-center justify-center gap-2 ${h} px-[18px] rounded-[10px] border text-sm font-semibold no-underline cursor-pointer transition-colors disabled:opacity-50 disabled:cursor-not-allowed ${BTN[kind]}`;
}

export function CoverageBar({ a, u, m, className = "" }: { a: number; u: number; m: number; className?: string }) {
  return (
    <div role="img" aria-label={`${a} answered, ${u} unclear, ${m} missing`} className={`flex gap-[3px] h-3 ${className}`}>
      {a > 0 && <span className="rounded-l-md rounded-r-sm bg-ok-bar" style={{ flex: a }} />}
      {u > 0 && <span className="rounded-sm bg-warn-bar" style={{ flex: u }} />}
      {m > 0 && <span className="rounded-r-md rounded-l-sm bg-miss-bar" style={{ flex: m }} />}
    </div>
  );
}
