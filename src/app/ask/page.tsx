import type { Metadata } from "next";
import { connection } from "next/server";
import { Suspense } from "react";
import { notFound } from "next/navigation";
import { mailConfigured } from "@/lib/mail";
import { shop } from "@/lib/server";
import { Recorder } from "./recorder";

export const metadata: Metadata = { title: "Ask a question" };

async function Flow({ searchParams }: { searchParams: PageProps<"/ask">["searchParams"] }) {
  const sp = await searchParams;
  const shopId = typeof sp.shop === "string" ? sp.shop : "pharmacy";
  await connection();
  const s = await shop(shopId);
  if (!s) notFound();
  return <Recorder shopId={s.id} shopName={s.name} kind={s.kind} useBlob={!!process.env.BLOB_READ_WRITE_TOKEN} emailOn={mailConfigured()} />;
}

export default function AskPage(props: PageProps<"/ask">) {
  return (
    <Suspense fallback={<div className="min-h-dvh bg-room" />}>
      <Flow searchParams={props.searchParams} />
    </Suspense>
  );
}
