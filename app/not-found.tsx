import Link from "next/link";
export default function NotFound() {
  return (
    <main className="flex min-h-dvh flex-col items-center justify-center gap-4 bg-paper p-8 text-center">
      <h1 className="m-0 font-serif text-3xl font-bold">Nothing here</h1>
      <Link href="/app" className="font-semibold">Start a review</Link>
    </main>
  );
}
