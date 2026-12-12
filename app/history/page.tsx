import type { Metadata } from "next";
import HistorySettings from "@/components/HistorySettings";

export const metadata: Metadata = { title: "History & settings · Plainsight" };

export default function HistoryPage() {
  return <HistorySettings />;
}
