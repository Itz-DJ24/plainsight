// Optional cloud features (synced answers, backup code). Off unless SUPABASE_URL and
// SUPABASE_SERVICE_KEY are set. Uses Supabase's REST API directly; no SDK, no user accounts.
// Tables: see docs/supabase.sql. Rows are found only by long random ids made in the browser.

export const ID = /^[A-Za-z0-9_-]{22,64}$/;
export type Table = "plainsight_answers" | "plainsight_backups";

export function cloudFromEnv(env: Record<string, string | undefined> = process.env) {
  const url = env.SUPABASE_URL?.replace(/\/+$/, "");
  const key = env.SUPABASE_SERVICE_KEY;
  if (!url || !key) return null;
  const headers = { apikey: key, Authorization: `Bearer ${key}`, "Content-Type": "application/json" };
  const timed = (input: string, init: RequestInit) => fetch(input, { ...init, signal: AbortSignal.timeout(8000) });
  return {
    async put(table: Table, id: string, payload: unknown): Promise<void> {
      const res = await timed(`${url}/rest/v1/${table}`, {
        method: "POST",
        headers: { ...headers, Prefer: "resolution=merge-duplicates,return=minimal" },
        body: JSON.stringify({ id, payload, updated_at: new Date().toISOString() }),
      });
      if (!res.ok) throw new Error(`store ${res.status}`);
    },
    async get(table: Table, id: string): Promise<unknown | null> {
      const res = await timed(`${url}/rest/v1/${table}?id=eq.${encodeURIComponent(id)}&select=payload`, { headers });
      if (!res.ok) throw new Error(`store ${res.status}`);
      const rows = (await res.json()) as { payload: unknown }[];
      return rows[0]?.payload ?? null;
    },
  };
}

/** A random id the browser makes; long enough that it can't be guessed. */
export function newId(): string {
  const b = new Uint8Array(18);
  crypto.getRandomValues(b);
  return btoa(String.fromCharCode(...b)).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}
