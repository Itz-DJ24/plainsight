"use client";
// Move reviews between devices without an account: import an export file, or (when the server
// has cloud features on) back up under a private code and restore with it elsewhere.
import { useEffect, useRef, useState } from "react";
import { getBackupCode, getReviews, importReviews, saveBackupCode } from "@/lib/store";
import { newId } from "@/lib/cloud";
import { useCloud } from "@/lib/useCloud";
import { Icon, btnClass } from "./ui";

export function BackupPanel({ onChange }: { onChange: () => void }) {
  const sync = useCloud();
  const file = useRef<HTMLInputElement>(null);
  const [msg, setMsg] = useState<string | null>(null);
  const [code, setCode] = useState<string | null>(null);
  const [restore, setRestore] = useState("");
  useEffect(() => setCode(getBackupCode()), []);
  const say = (m: string) => setMsg(m);

  const importFile = async (f?: File) => {
    if (!f) return;
    try {
      const n = importReviews(JSON.parse(await f.text()));
      say(n ? `Added ${n} review${n > 1 ? "s" : ""}.` : "Nothing new in that file.");
      onChange();
    } catch {
      say("That file isn't a Plainsight export.");
    } finally {
      if (file.current) file.current.value = "";
    }
  };
  const backup = async () => {
    const c = code ?? newId();
    say("Backing up…");
    try {
      const r = await fetch("/api/backup", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ id: c, reviews: getReviews() }) });
      const j = await r.json();
      if (!r.ok) return say(j.error ?? "Couldn't back up.");
      saveBackupCode(c);
      setCode(c);
      say(`Backed up ${j.count} review${j.count === 1 ? "" : "s"}. Keep the code below private: anyone with it can read these reviews.`);
    } catch {
      say("Couldn't reach the server.");
    }
  };
  const restoreNow = async () => {
    say("Restoring…");
    try {
      const r = await fetch(`/api/backup?id=${encodeURIComponent(restore.trim())}`);
      const j = await r.json();
      if (!r.ok) return say(j.error ?? "Couldn't restore.");
      const n = importReviews(j.reviews);
      saveBackupCode(restore.trim());
      setCode(restore.trim());
      say(n ? `Restored ${n} review${n > 1 ? "s" : ""}.` : "Already up to date.");
      onChange();
    } catch {
      say("Couldn't reach the server.");
    }
  };

  return (
    <section id="backup" className="flex scroll-mt-6 flex-col gap-3 rounded-2xl border border-line bg-white p-5 lg:p-6">
      <div className="flex flex-col gap-1">
        <h2 className="m-0 font-serif text-xl font-bold">Move to another device</h2>
        <span className="text-[13px] text-muted">No account needed. Import an export file{sync ? ", or back up under a private code and restore it on your other device" : ""}.</span>
      </div>
      <div className="flex flex-wrap gap-2">
        <input ref={file} id="import" type="file" accept="application/json,.json" className="sr-only" onChange={(e) => void importFile(e.target.files?.[0])} />
        <label htmlFor="import" className={btnClass("ghost", "h-10 cursor-pointer")}><Icon name="file" size={16} />Import .json</label>
        {sync && <button type="button" onClick={backup} className={btnClass("primary", "h-10")}><Icon name="check" size={16} />{code ? "Update backup" : "Back up"}</button>}
      </div>
      {sync && code && (
        <p className="m-0 text-sm">Your backup code: <code className="rounded bg-mist px-1.5 py-0.5 break-all select-all">{code}</code></p>
      )}
      {sync && (
        <div className="flex gap-2">
          <input value={restore} onChange={(e) => setRestore(e.target.value)} aria-label="Backup code to restore" placeholder="Paste a backup code to restore" className="h-10 min-w-0 flex-1 rounded-[10px] border border-line-strong bg-white px-3 text-sm outline-none focus:border-violet" />
          <button type="button" disabled={restore.trim().length < 22} onClick={restoreNow} className={btnClass("ghost", "h-10")}>Restore</button>
        </div>
      )}
      {msg && <p role="status" className="m-0 text-sm text-muted">{msg}</p>}
    </section>
  );
}
