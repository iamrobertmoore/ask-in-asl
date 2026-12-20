import type { Metadata } from "next";
import { Suspense } from "react";
import { MessageView } from "./message-view";

export const metadata: Metadata = { title: "Your message", robots: { index: false, follow: false } };

export default function MessagePage() {
  return (
    <Suspense fallback={<div className="min-h-dvh bg-room" />}>
      <MessageView />
    </Suspense>
  );
}
