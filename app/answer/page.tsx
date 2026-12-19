import type { Metadata } from "next";
import AnswerForm from "@/components/AnswerForm";

export const metadata: Metadata = { title: "Answer a few questions · Plainsight", robots: { index: false } };

export default function AnswerPage() {
  return <AnswerForm />;
}
