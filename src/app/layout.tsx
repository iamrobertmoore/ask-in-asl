import type { Metadata, Viewport } from "next";
import { Atkinson_Hyperlegible_Next, Young_Serif } from "next/font/google";
import "./globals.css";

const atkinson = Atkinson_Hyperlegible_Next({
  variable: "--font-atkinson",
  subsets: ["latin"],
  weight: ["400", "500", "700", "800"],
});

// Only the made-up demo shop's own name uses this face, so its page reads as someone else's website.
const youngSerif = Young_Serif({ variable: "--font-young-serif", subsets: ["latin"], weight: "400" });

export const metadata: Metadata = {
  title: { default: "Ask in ASL", template: "%s · Ask in ASL" },
  description: "Sign your question to a shop in ASL, and get an answer in writing or in ASL.",
};

export const viewport: Viewport = {
  themeColor: "#16404a",
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en" className={`${atkinson.variable} ${youngSerif.variable} h-full antialiased`}>
      <body className="min-h-full bg-room text-paper">{children}</body>
    </html>
  );
}
