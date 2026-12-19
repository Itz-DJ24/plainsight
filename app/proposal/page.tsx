import type { Metadata } from "next";
import { Suspense } from "react";
import Proposal from "@/components/Proposal";

export const metadata: Metadata = { title: "Proposal · Plainsight", robots: { index: false } };

export default function ProposalPage() {
  return (
    <Suspense fallback={<div className="min-h-dvh bg-paper" />}>
      <Proposal />
    </Suspense>
  );
}
