"use client";
// Client-facing sign-off page: the brief arrives in the link; "I agree" goes back as one message with a code.
import { useEffect, useState } from "react";
import Link from "next/link";
import { agreeText, readSignPack, signCode, type SignPack } from "@/lib/signoff";
import { capitalise } from "@/lib/text";
import { Icon, Logo, btnClass } from "./ui";

export default function AgreeForm() {
  const [pack, setPack] = useState<SignPack | null | undefined>(undefined);
  const [name, setName] = useState("");
  const [copied, setCopied] = useState(false);
  useEffect(() => {
    const load = () => setPack(readSignPack(window.location.hash));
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
        <p className="m-0 text-base text-muted">The brief is stored inside the link itself, and this one looks cut off. Ask the sender to share it again.</p>
        <Link href="/" className={btnClass("primary")}>What is Plainsight?</Link>
      </main>
    );
  const text = agreeText(pack, name);
  const copy = async () => {
    try { await navigator.clipboard.writeText(text); } catch { /* clipboard blocked: the WhatsApp button still works */ }
    setCopied(true);
    setTimeout(() => setCopied(false), 1600);
  };
  return (
    <main className="mx-auto flex min-h-dvh max-w-[680px] flex-col gap-5 px-5 py-10">
      <Logo />
      <header className="flex flex-col gap-1.5">
        <span className="text-xs font-bold tracking-[0.08em] text-violet">BRIEF FOR YOUR APPROVAL</span>
        <h1 className="m-0 font-serif text-[28px] font-bold">{pack.t}</h1>
        <p className="m-0 text-base text-muted">Please read what we&rsquo;ve agreed. If it&rsquo;s right, tap &ldquo;I agree&rdquo; to send a short confirmation.</p>
      </header>
      <section className="rounded-2xl border border-line bg-white p-4">
        <h2 className="m-0 mb-2 text-sm font-bold tracking-[0.06em] text-muted uppercase">Agreed</h2>
        {pack.r.length ? (
          <dl className="m-0 grid grid-cols-[minmax(0,140px)_1fr] gap-x-4 gap-y-2 text-[15px]">
            {pack.r.map((x, n) => (<div key={n} className="contents"><dt className="font-semibold">{x.n}</dt><dd className="m-0">{capitalise(x.v)}</dd></div>))}
          </dl>
        ) : <p className="m-0 text-muted">Nothing confirmed yet.</p>}
      </section>
      {pack.o.length > 0 && (
        <section className="rounded-2xl border border-warn/40 bg-warn-bg p-4">
          <h2 className="m-0 mb-2 text-sm font-bold tracking-[0.06em] text-warn uppercase">Still to confirm</h2>
          <ul className="m-0 pl-5 text-[15px]">{pack.o.map((x, n) => <li key={n}>{x}</li>)}</ul>
        </section>
      )}
      {pack.x.length > 0 && (
        <section className="rounded-2xl border border-line bg-white p-4">
          <h2 className="m-0 mb-2 text-sm font-bold tracking-[0.06em] text-muted uppercase">Not in this version</h2>
          <ul className="m-0 pl-5 text-[15px]">{pack.x.map((x, n) => <li key={n}>{capitalise(x)}</li>)}</ul>
        </section>
      )}
      <label className="flex flex-col gap-1.5 text-sm font-semibold">Your name (optional)
        <input value={name} maxLength={60} onChange={(e) => setName(e.target.value)} className="h-11 rounded-xl border-[1.5px] border-line-strong bg-white px-3.5 text-[15px] font-normal outline-none focus:border-violet" />
      </label>
      <div className="sticky bottom-0 flex flex-col gap-2 border-t border-line bg-paper/95 py-4 backdrop-blur">
        <div className="grid grid-cols-2 gap-2">
          <a href={`https://wa.me/?text=${encodeURIComponent(text)}`} target="_blank" rel="noopener noreferrer" className={btnClass("primary", "h-12")}><Icon name="check" size={18} strokeWidth={2} />I agree — send on WhatsApp</a>
          <button type="button" onClick={copy} className={btnClass("ghost", "h-12")}><Icon name={copied ? "check" : "copy"} size={18} strokeWidth={2} />{copied ? "Copied" : "Copy confirmation"}</button>
        </div>
        <span className="text-xs text-muted">Agreement code <strong className="font-mono">{signCode(pack)}</strong>. Nothing is saved anywhere; the confirmation is a normal message from your phone. It is a record of what you agreed, not a legal contract.</span>
      </div>
    </main>
  );
}
