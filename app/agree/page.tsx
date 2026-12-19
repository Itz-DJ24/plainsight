import type { Metadata } from "next";
import AgreeForm from "@/components/AgreeForm";

export const metadata: Metadata = { title: "Agree the brief · Plainsight", robots: { index: false } };

export default function AgreePage() {
  return <AgreeForm />;
}
