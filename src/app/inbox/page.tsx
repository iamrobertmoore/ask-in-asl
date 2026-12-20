import type { Metadata } from "next";
import { Inbox } from "./inbox";

export const metadata: Metadata = { title: "Shop inbox (demo)", robots: { index: false, follow: false } };

export default function InboxPage() {
  return <Inbox />;
}
