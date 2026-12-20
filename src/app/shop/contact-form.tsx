"use client";
// The shop's ordinary written form. In the demo it sends nothing and says so.
import { useState } from "react";

const field =
  "mt-1.5 w-full rounded-xl border-2 border-[#d9cbb6] bg-white/70 px-4 py-3 text-[1.0625rem] text-[#2c2620] focus:border-[#2c2620] focus:outline-none";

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
        className="min-h-13 rounded-full bg-[#2c2620] px-6 text-[1.0625rem] font-bold text-[#f8f3ea] transition-colors hover:bg-[#4a3f35]"
      >
        Send message
      </button>
      {tried && (
        <p role="status" className="text-[1rem] text-[#5d5247]">
          This demo form does not send. Try Ask in ASL instead.
        </p>
      )}
    </form>
  );
}
