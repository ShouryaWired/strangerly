import type { Metadata, Viewport } from "next";
import { Inter, Instrument_Serif } from "next/font/google";
import "./globals.css";

const inter = Inter({
  variable: "--font-inter",
  subsets: ["latin"],
  display: "swap",
});

const display = Instrument_Serif({
  variable: "--font-display",
  weight: "400",
  style: ["normal", "italic"],
  subsets: ["latin"],
  display: "swap",
});

const SITE_URL = process.env.NEXT_PUBLIC_SITE_URL ?? "https://strangerlychat.vercel.app";

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  title: {
    default: "Strangerly — Talk to someone new",
    template: "%s · Strangerly",
  },
  description:
    "Anonymous conversations with strangers, in text or video. No account, no names, no history. Skip anytime, stay as long as you like.",
  keywords: [
    "stranger chat",
    "talk to strangers",
    "anonymous chat",
    "random chat",
    "video chat with strangers",
    "text chat",
    "strangerly",
  ],
  authors: [{ name: "Strangerly" }],
  openGraph: {
    type: "website",
    url: SITE_URL,
    siteName: "Strangerly",
    title: "Strangerly — Talk to someone new",
    description:
      "Anonymous conversations with strangers, in text or video. No account, no names, no history.",
    images: [{ url: "/og.png", width: 1200, height: 630, alt: "Strangerly" }],
  },
  twitter: {
    card: "summary_large_image",
    title: "Strangerly — Talk to someone new",
    description:
      "Anonymous conversations with strangers, in text or video. No account, no names, no history.",
    images: ["/og.png"],
  },
  robots: { index: true, follow: true },
  icons: {
    icon: [{ url: "/icon.svg", type: "image/svg+xml" }],
    apple: "/icon.svg",
  },
};

export const viewport: Viewport = {
  themeColor: "#faf9f5",
  width: "device-width",
  initialScale: 1,
  maximumScale: 1,
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html
      lang="en"
      className={`${inter.variable} ${display.variable} h-full antialiased`}
      suppressHydrationWarning
    >
      <body className="grain min-h-full flex flex-col bg-paper text-ink">{children}</body>
    </html>
  );
}
