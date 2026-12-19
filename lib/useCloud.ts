"use client";
// Asks the server once whether optional cloud features are switched on.
import { useEffect, useState } from "react";

let cached: Promise<boolean> | null = null;
export function useCloud(): boolean {
  const [on, setOn] = useState(false);
  useEffect(() => {
    cached ??= fetch("/api/cloud").then((r) => r.json()).then((j) => Boolean(j.sync)).catch(() => false);
    void cached.then(setOn);
  }, []);
  return on;
}
