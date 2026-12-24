"use client";
// The demo sites' ordinary written form. In the demo it sends nothing and says so.
import { useState } from "react";

const LOOKS = {
  shop: {
    field: "rounded-xl border-oat-rule bg-white/70 text-wool focus:border-wool",
    button: "rounded-full bg-wool text-oat-sheet hover:bg-wool-lit",
    note: "text-wool-soft",
  },
  pharmacy: {
    field: "rounded-md border-ward-rule bg-white text-navy focus:border-navy",
    button: "rounded-md bg-navy text-ward-sheet hover:bg-navy-lit",
    note: "text-navy-soft",
  },
} as const;

export function ContactForm({ look = "shop" }: { look?: keyof typeof LOOKS }) {
  const { field: fieldLook, button, note } = LOOKS[look];
  const field = `mt-1.5 w-full border-2 px-4 py-3 text-[1.0625rem] focus:outline-none ${fieldLook}`;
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
        className={`min-h-13 px-6 text-[1.0625rem] font-bold transition-colors ${button}`}
      >
        Send message
      </button>
      {tried && (
        <p role="status" className={`text-[1rem] ${note}`}>
          This demo form does not send. Try Ask in ASL instead.
        </p>
      )}
    </form>
  );
}
