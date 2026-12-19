import Link from "next/link";
import { Chip, Icon, Logo } from "@/components/ui";

const M = ({ t, tone = "ok" }: { t: string; tone?: "ok" | "warn" }) => (
  <mark className={`rounded px-1 py-px font-semibold ${tone === "ok" ? "bg-ok-bg text-ok" : "bg-warn-bg text-warn"}`}>{t}</mark>
);

const PIPE: [string, string][] = [
  ["Paste", "You"], ["Segment", "Code"], ["Extract", "AI proposes"], ["Verify", "Receipt Check"],
  ["Label", "Code"], ["Compose & rank", "Code"], ["Edit & copy", "You"],
];

export default function Landing() {
  return (
    <div className="bg-paper text-ink">
      <section className="bg-night text-white">
        <div className="mx-auto max-w-[1240px] px-5 sm:px-10">
          <header className="flex flex-wrap items-center justify-between gap-4 py-5">
            <Logo size={34} dark />
            <nav aria-label="Site" className="flex flex-wrap items-center gap-1 sm:gap-2">
              <a href="#how" className="hidden sm:flex h-11 items-center px-3.5 text-[15px] font-medium text-soft no-underline hover:text-white">How it works</a>
              <a href="#trust" className="hidden sm:flex h-11 items-center px-3.5 text-[15px] font-medium text-soft no-underline hover:text-white">Why you can trust it</a>
              <Link href="/app" className="flex h-11 items-center rounded-[10px] bg-peach px-[18px] text-[15px] font-bold text-night no-underline hover:bg-[#ffc4a8] hover:text-night">Start a review</Link>
            </nav>
          </header>
          <div className="grid items-center gap-14 pb-24 pt-12 sm:pt-[72px] lg:grid-cols-2">
            <div className="flex flex-col gap-6">
              <span className="self-start rounded-full border border-[#3d3355] px-3 py-1.5 text-[13px] font-semibold tracking-wide text-lav">For freelancers and small studios</span>
              <h1 className="m-0 font-serif text-[40px] leading-[1.08] font-bold tracking-tight text-balance sm:text-[56px] xl:text-[64px]">
                Every requirement quoted. Every gap in <span className="text-peach">plain sight.</span>
              </h1>
              <p className="m-0 max-w-[540px] text-lg leading-relaxed text-soft text-pretty sm:text-[19px]">
                Paste a vague project request. Plainsight shows what the client actually confirmed, what is still unclear, what is missing — and the questions to ask before you quote.
              </p>
              <div className="flex flex-wrap gap-3">
                <Link href="/app" className="inline-flex h-[52px] items-center gap-2.5 rounded-xl bg-peach px-6 text-base font-bold text-night no-underline hover:bg-[#ffc4a8] hover:text-night">
                  Start a review <Icon name="arrow" strokeWidth={2.2} />
                </Link>
                <Link href="/app?demo=1" className="inline-flex h-[52px] items-center rounded-xl border border-[#4a3f63] px-[22px] text-base font-semibold text-white no-underline hover:bg-night-2 hover:text-white">
                  See it in 60 seconds
                </Link>
              </div>
              <span className="flex items-center gap-2 text-sm text-soft"><Icon name="lock" size={16} className="text-lav" />No account. Reviews are saved only in your browser. The demo runs a sample request and a sample client reply.</span>
            </div>
            <figure className="m-0 flex flex-col gap-3.5 rounded-[20px] bg-paper p-6 text-ink shadow-[0_30px_80px_rgba(0,0,0,0.45)]">
              <figcaption className="flex flex-wrap items-center justify-between gap-3 text-[13px] font-semibold text-muted">
                <span>Client request · 47 words</span>
                <span className="flex gap-1.5"><Chip tone="confirmed" n={6} small /><Chip tone="unclear" n={4} small /></span>
              </figcaption>
              <p className="m-0 text-[17px] leading-[1.9]">
                Hi! We run a <M t="small bakery in Pune" />. We need a <M t="modern" tone="warn" /> <M t="website" /> quickly — <M t="a home page" />, <M t="a menu page" /> and <M t="a contact form" />. <M t="Maybe online orders later" tone="warn" />. <M t="We'll send you our logo" />. Keep it <M t="simple" tone="warn" />, and can it be done <M t="by next week" tone="warn" />? Budget is <M t="flexible" tone="warn" />.
              </p>
              <div className="flex flex-col gap-2 border-t border-dashed border-line-strong pt-3.5">
                <span className="text-xs font-bold tracking-[0.06em] text-muted">NOT IN THE REQUEST AT ALL</span>
                <div className="flex flex-wrap gap-1.5">
                  {["Menu text & photos", "Hosting", "Definition of done", "Support"].map((l) => <Chip key={l} tone="missing" label={l} small />)}
                </div>
              </div>
            </figure>
          </div>
        </div>
      </section>

      <section aria-label="Why it matters" className="border-b border-line">
        <div className="mx-auto flex max-w-[1240px] flex-wrap items-center gap-x-10 gap-y-4 px-5 py-10 sm:px-10">
          <span className="font-serif text-[56px] leading-none font-bold text-coral">52%</span>
          <p className="m-0 flex-[1_1_420px] text-lg leading-relaxed">
            of projects experienced scope creep in PMI&apos;s 2018 <em>Pulse of the Profession</em> survey, up from 43%. Most of it starts with a brief nobody questioned.
          </p>
        </div>
      </section>

      <section id="how">
        <div className="mx-auto flex max-w-[1240px] flex-col gap-10 px-5 py-24 sm:px-10">
          <div className="flex max-w-[720px] flex-col gap-3">
            <span className="text-[13px] font-bold tracking-[0.08em] text-violet">HOW IT WORKS</span>
            <h2 className="m-0 font-serif text-[32px] leading-tight font-bold sm:text-[44px]">From a vague message to a brief you can quote on, in under a minute.</h2>
          </div>
          <div className="grid gap-5 md:grid-cols-3">
            {[
              ["01", "Paste the request", "Drop in the client's email, chat or call notes exactly as they wrote it — in English, Hinglish or Hindi. Nothing to fill in first."],
              ["02", "See every requirement with its proof", "Each item is Confirmed, Unclear or Missing, checked against the checklist for a website, app, logo or online store — and every Confirmed item shows the client's own words."],
              ["03", "Ask, then update", "Questions are ranked by impact × uncertainty and copied as a ready message. When the client replies, paste it in and the brief updates."],
            ].map(([n, t, d]) => (
              <article key={n} className="flex flex-col gap-3 rounded-[18px] border border-line bg-white p-7">
                <span className="font-serif text-[40px] leading-none font-semibold text-peach">{n}</span>
                <h3 className="m-0 font-serif text-2xl font-bold">{t}</h3>
                <p className="m-0 text-base leading-relaxed text-muted">{d}</p>
              </article>
            ))}
          </div>
        </div>
      </section>

      <section id="trust" className="bg-night text-white">
        <div className="mx-auto flex max-w-[1240px] flex-col gap-10 px-5 py-24 sm:px-10">
          <div className="flex max-w-[760px] flex-col gap-3">
            <span className="text-[13px] font-bold tracking-[0.08em] text-lav">WHY YOU CAN TRUST IT</span>
            <h2 className="m-0 font-serif text-[32px] leading-tight font-bold sm:text-[44px]">The AI proposes. Code decides.</h2>
            <p className="m-0 text-[17px] leading-relaxed text-soft">
              The model only suggests items. A Receipt Check then looks for each one in the client&apos;s text; anything it can&apos;t find is dropped and logged, never shown as fact.
            </p>
          </div>
          <div className="grid gap-[18px] md:grid-cols-3">
            {[
              ["G1", "Every item has a receipt", "Each Confirmed or Unclear item is tied to a phrase in the request, and its value is copied from that phrase."],
              ["G2", "Vague is never Confirmed", "Words like “modern”, “quickly” or “flexible” are always marked Unclear, with a question attached."],
              ["G3", "The brief is a template", "The final brief is assembled by code from checked items, not written freely by the model."],
            ].map(([c, t, d]) => (
              <article key={c} className="flex flex-col gap-2.5 rounded-2xl border border-night-line bg-night-2 p-6">
                <span className="self-start rounded-full bg-peach px-2.5 py-1 text-xs font-bold text-night">{c}</span>
                <h3 className="m-0 text-[19px] font-semibold">{t}</h3>
                <p className="m-0 text-[15px] leading-relaxed text-soft">{d}</p>
              </article>
            ))}
          </div>
          <ol aria-label="Pipeline" className="m-0 grid list-none grid-cols-2 gap-2.5 p-0 sm:grid-cols-4 lg:grid-cols-7">
            {PIPE.map(([n, w], i) => (
              <li key={n} className={`flex flex-col gap-1.5 rounded-[14px] border border-line p-4 ${w === "AI proposes" ? "bg-violet-soft" : "bg-white"}`}>
                <span className="text-xs font-bold text-violet">0{i + 1}</span>
                <span className="text-[15px] font-semibold text-ink">{n}</span>
                <span className="text-xs text-muted">{w}</span>
              </li>
            ))}
          </ol>
        </div>
      </section>

      <section>
        <div className="mx-auto flex max-w-[1240px] flex-col items-center gap-5 px-5 py-24 text-center sm:px-10">
          <h2 className="m-0 max-w-[760px] font-serif text-[30px] leading-tight font-bold text-balance sm:text-[42px]">Paste your next request before you send a quote.</h2>
          <p className="m-0 text-[17px] text-muted">No sign-up. Works on laptop and phone.</p>
          <Link href="/app" className="inline-flex h-[52px] items-center gap-2.5 rounded-xl bg-violet px-[26px] text-base font-bold text-white no-underline hover:bg-violet-dark hover:text-white">
            Start a review <Icon name="arrow" strokeWidth={2.2} />
          </Link>
        </div>
      </section>

      <footer className="bg-night text-soft">
        <div className="mx-auto flex max-w-[1240px] flex-wrap items-center justify-between gap-4 px-5 py-7 text-sm sm:px-10">
          <Logo size={28} dark />
          <span>Built by Team HighXSociety · TryHackingMe Hackathon 2026</span>
        </div>
      </footer>
    </div>
  );
}
