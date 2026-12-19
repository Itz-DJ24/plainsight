"use client";
// Voice note or screenshot → text in the request box. The user checks the text before reviewing;
// every quote in the review comes from that text.
import { useRef, useState } from "react";
import { Icon, btnClass } from "./ui";
import { WorkingOverlay } from "./WorkingOverlay";

const EXT: Record<string, string> = { ogg: "audio/ogg", opus: "audio/ogg", oga: "audio/ogg", mp3: "audio/mpeg", m4a: "audio/mp4", mp4: "audio/mp4", aac: "audio/aac", wav: "audio/wav", webm: "audio/webm", png: "image/png", jpg: "image/jpeg", jpeg: "image/jpeg", webp: "image/webp" };

async function shrinkImage(f: File): Promise<Blob> {
  const bmp = await createImageBitmap(f);
  const k = Math.min(1, 1800 / Math.max(bmp.width, bmp.height));
  const c = document.createElement("canvas");
  c.width = Math.round(bmp.width * k);
  c.height = Math.round(bmp.height * k);
  c.getContext("2d")!.drawImage(bmp, 0, 0, c.width, c.height);
  return new Promise((res, rej) => c.toBlob((b) => (b ? res(b) : rej(new Error("image"))), "image/jpeg", 0.88));
}

const toBase64 = (b: Blob) =>
  new Promise<string>((res, rej) => {
    const r = new FileReader();
    r.onload = () => res(String(r.result).split(",")[1] ?? "");
    r.onerror = () => rej(r.error);
    r.readAsDataURL(b);
  });

export function MediaImport({ onText }: { onText: (text: string, from: string) => void }) {
  const input = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const pick = async (f: File | undefined) => {
    if (!f) return;
    setErr(null);
    let mime = f.type || EXT[f.name.split(".").pop()?.toLowerCase() ?? ""] || "";
    if (mime === "audio/opus" || mime === "audio/x-opus+ogg") mime = "audio/ogg";
    if (mime === "audio/x-m4a") mime = "audio/mp4";
    if (!mime.startsWith("audio/") && !mime.startsWith("image/")) return setErr("Use a voice note (ogg, opus, mp3, m4a, wav) or a screenshot (png, jpg, webp).");
    setBusy(true);
    try {
      let blob: Blob = f;
      if (mime.startsWith("image/")) {
        blob = await shrinkImage(f);
        mime = "image/jpeg";
      }
      if (blob.size > 3_000_000) throw new Error("Keep files under 3 MB (about 3 minutes of voice note).");
      const res = await fetch("/api/transcribe", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ data: await toBase64(blob), mime }) });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error ?? "Couldn't read the file.");
      onText(data.text as string, f.name);
    } catch (e) {
      setErr((e as Error).message || "Couldn't read the file. Type or paste the message instead.");
    } finally {
      setBusy(false);
      if (input.current) input.current.value = "";
    }
  };
  return (
    <div className="flex flex-col gap-1.5">
      <WorkingOverlay open={busy} kind="transcribe" />
      <input ref={input} type="file" accept="audio/*,image/*,.opus,.ogg,.m4a" className="sr-only" id="media" onChange={(e) => void pick(e.target.files?.[0])} />
      <label htmlFor="media" aria-disabled={busy} className={`${btnClass("ghost", "h-10 w-fit cursor-pointer")} ${busy ? "pointer-events-none opacity-60" : ""}`}>
        <Icon name="file" size={16} />{busy ? "Reading the file…" : "Add a voice note or screenshot"}
      </label>
      {err && <p role="alert" className="m-0 rounded-[10px] bg-miss-bg px-3.5 py-2 text-sm text-miss">{err}</p>}
    </div>
  );
}
