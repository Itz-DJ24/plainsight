import { Suspense } from "react";
import type { Metadata } from "next";
import Workspace from "@/components/Workspace";

export const metadata: Metadata = { title: "Review · Plainsight" };

export default function AppPage() {
  return (
    <Suspense fallback={<div className="min-h-dvh bg-paper" />}>
      <Workspace />
    </Suspense>
  );
}
