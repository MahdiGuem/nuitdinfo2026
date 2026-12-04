import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Museum of Humanity's Successes · 2026–2046",
  description: "A walk through the inventions of 2026–2046, before the memories fade.",
  icons: { icon: { url: "/icon.svg", type: "image/svg+xml" }, shortcut: "/icon.svg", apple: "/icon.svg" },
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
