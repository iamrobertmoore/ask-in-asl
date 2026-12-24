import type { Metadata } from "next";
import { Suspense } from "react";
import { MadeInbox } from "./made-inbox";

export const metadata: Metadata = { title: "Your inbox", robots: { index: false, follow: false }, referrer: "no-referrer" };

export default function MadeInboxPage() {
  return (
    <Suspense fallback={<div className="min-h-dvh bg-desk" />}>
      <MadeInbox />
    </Suspense>
  );
}
