import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Mindvault — linked notes",
  description: "A calm, linked-note workspace. Independent reference implementation inspired by Obsidian.",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body className="h-dvh overflow-hidden">{children}</body>
    </html>
  );
}
