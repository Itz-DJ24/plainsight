"use client";
// Client-facing page: the questions arrive in the link; answers go back as one message. Nothing is stored.
import { useEffect, useState } from "react";
import Link from "next/link";
import { answersText, readAnswerPack, type AnswerPack } from "@/lib/scope";
import { Icon, Logo, btnClass } from "./ui";

const T = {
  en: { h: "A few quick questions", sub: "Your answers help me give you an accurate quote. Skip anything you're not sure about.", send: "Send on WhatsApp", copy: "Copy answers", copied: "Copied", ph: "Your answer", empty: "Answer at least one question to send.", how: "Your answers are not saved anywhere. They are sent as a normal message from your phone." },
  hinglish: { h: "Kuch chhote sawaal", sub: "Aapke jawab se main sahi quote de paunga. Jo pakka na ho, use chhod sakte hain.", send: "WhatsApp par bhejein", copy: "Jawab copy karein", copied: "Copy ho gaya", ph: "Aapka jawab", empty: "Bhejne ke liye kam se kam ek jawab likhein.", how: "Aapke jawab kahin save nahi hote. Yeh aapke phone se normal message ki tarah jaate hain." },
};

export default function AnswerForm() {
  const [pack, setPack] = useState<AnswerPack | null | undefined>(undefined);
  const [answers, setAnswers] = useState<string[]>([]);
  const [copied, setCopied] = useState(false);
  const [sent, setSent] = useState<"idle" | "busy" | "ok" | "fail">("idle");
  useEffect(() => {
    const load = () => {
      const p = readAnswerPack(window.location.hash);
      setPack(p);
      setAnswers(p ? p.q.map(() => "") : []);
    };
    load();
    window.addEventListener("hashchange", load);
    return () => window.removeEventListener("hashchange", load);
  }, []);

  if (pack === undefined) return <div className="min-h-dvh bg-paper" />;
  if (pack === null)
    return (
      <main className="mx-auto flex min-h-dvh max-w-[640px] flex-col items-start gap-4 px-5 py-16">
        <Logo />
        <h1 className="m-0 font-serif text-2xl font-bold">This link is incomplete</h1>
        <p className="m-0 text-base text-muted">The questions are stored inside the link itself, and this one looks cut off. Ask the sender to share it again.</p>
        <Link href="/" className={btnClass("primary")}>What is Plainsight?</Link>
      </main>
    );

  const t = pack.l === "en" ? T.en : T.hinglish;
  const text = answersText(pack, answers);
  const copy = async () => {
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
    setCopied(true);
    setTimeout(() => setCopied(false), 1600);
  };
  return (
    <main className="mx-auto flex min-h-dvh max-w-[680px] flex-col gap-5 px-5 py-10">
      <Logo />
      <header className="flex flex-col gap-1.5">
        <span className="text-xs font-bold tracking-[0.08em] text-violet">{pack.t.toUpperCase()}</span>
        <h1 className="m-0 font-serif text-[28px] font-bold">{t.h}</h1>
        <p className="m-0 text-base text-muted">{t.sub}</p>
      </header>
      <ol className="m-0 flex list-none flex-col gap-3.5 p-0">
        {pack.q.map((q, n) => (
          <li key={n} className="flex flex-col gap-2 rounded-2xl border border-line bg-white p-4">
            <label htmlFor={`a${n}`} className="text-[15px] leading-snug font-semibold"><span className="mr-1 font-serif text-violet">{n + 1}.</span> {q.x}</label>
            <textarea id={`a${n}`} value={answers[n] ?? ""} maxLength={500} onChange={(e) => setAnswers(answers.map((a, k) => (k === n ? e.target.value : a)))} placeholder={t.ph} className="min-h-[72px] w-full resize-y rounded-xl border-[1.5px] border-line-strong bg-paper px-3.5 py-2.5 text-[15px] text-ink outline-none focus:border-violet" />
          </li>
        ))}
      </ol>
      <div className="sticky bottom-0 flex flex-col gap-2 border-t border-line bg-paper/95 py-4 backdrop-blur">
        {pack.k && (
          <button type="button" disabled={!text || sent === "busy" || sent === "ok"} onClick={async () => {
            setSent("busy");
            try {
              const r = await fetch("/api/answers", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ id: pack.k, text }) });
              setSent(r.ok ? "ok" : "fail");
            } catch { setSent("fail"); }
          }} className={btnClass("dark", "h-12")}>
            <Icon name={sent === "ok" ? "check" : "arrow"} size={18} strokeWidth={2} />
            {sent === "ok" ? (pack.l === "en" ? "Sent — you can close this page" : "Bhej diya — page band kar sakte hain") : sent === "busy" ? "…" : pack.l === "en" ? "Send answers directly" : "Seedha bhejein"}
          </button>
        )}
        {sent === "fail" && <span role="alert" className="text-sm text-miss">{pack.l === "en" ? "Couldn't send directly. Use WhatsApp below." : "Seedha nahi gaya. Neeche WhatsApp use karein."}</span>}
        <div className="grid grid-cols-2 gap-2">
          <a href={text ? `https://wa.me/?text=${encodeURIComponent(text)}` : undefined} target="_blank" rel="noopener noreferrer" aria-disabled={!text} className={`${btnClass("primary", "h-12")} ${text ? "" : "pointer-events-none opacity-50"}`}><Icon name="msg" size={18} strokeWidth={2} />{t.send}</a>
          <button type="button" disabled={!text} onClick={copy} className={btnClass("ghost", "h-12")}><Icon name={copied ? "check" : "copy"} size={18} strokeWidth={2} />{copied ? t.copied : t.copy}</button>
        </div>
        <span className="text-xs text-muted">{text ? t.how : t.empty}</span>
      </div>
    </main>
  );
}
