"use client";
// The shop's ordinary written form. In the demo it sends nothing and says so.
import { useState } from "react";

const field =
  "mt-1.5 w-full rounded-xl border-2 border-oat-rule bg-white/70 px-4 py-3 text-[1.0625rem] text-wool focus:border-wool focus:outline-none";

export function ContactForm() {
  const [tried, setTried] = useState(false);
  return (
    <form
      className="mt-5 grid gap-4"
      onSubmit={(e) => {
        e.preventDefault();
        setTried(true);
      }}
    >
      <label className="block text-[1rem] font-bold">
        Email
        <input type="email" autoComplete="email" className={field} />
      </label>
      <label className="block text-[1rem] font-bold">
        Message
        <textarea rows={5} className={field} />
      </label>
      <button
        type="submit"
        className="min-h-13 rounded-full bg-wool px-6 text-[1.0625rem] font-bold text-oat-sheet transition-colors hover:bg-wool-lit"
      >
        Send message
      </button>
      {tried && (
        <p role="status" className="text-[1rem] text-wool-soft">
          This demo form does not send. Try Ask in ASL instead.
        </p>
      )}
    </form>
  );
}
