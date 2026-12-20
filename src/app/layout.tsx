import type { Metadata } from "next";
import "./globals.css";
import { SimulationProvider } from "@/components/SimulationProvider";

export const metadata: Metadata = {
  title: "Tarang '26 · Festival Crisis Manager",
  description:
    "A clear, deterministic festival operations planner for keeping a 5,000-attendee college fest running through venue closures, speaker cancellations, and budget cuts.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en">
      <head>
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link
          rel="preconnect"
          href="https://fonts.gstatic.com"
          crossOrigin="anonymous"
        />
        <link
          href="https://fonts.googleapis.com/css2?family=JetBrains+Mono:wght@400;500;600&family=Plus+Jakarta+Sans:wght@400;500;600;700;800&display=swap"
          rel="stylesheet"
        />
      </head>
      <body className="font-sans antialiased bg-canvas text-ink selection:bg-brand-tint selection:text-brand">
        <SimulationProvider>{children}</SimulationProvider>
      </body>
    </html>
  );
}
