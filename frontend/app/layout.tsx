import type { Metadata } from "next";
import { Inter } from "next/font/google";
import { Toaster } from "react-hot-toast";
import "./globals.css";

const inter = Inter({
  subsets: ["latin"],
  variable: "--font-inter",
  display: "swap",
});

export const metadata: Metadata = {
  title: "ClipAI — Turn streams into viral clips, automatically",
  description:
    "AI-powered highlight extraction for streamers, podcasters, and vloggers. Upload once, get clips ready for TikTok, Reels, and Shorts.",
  keywords: [
    "clip ai",
    "stream highlights",
    "auto clip",
    "tiktok clips",
    "podcast clips",
    "youtube shorts",
  ],
  openGraph: {
    title: "ClipAI",
    description: "Turn your stream into viral clips. Automatically.",
    type: "website",
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" className="dark">
      <body className={`${inter.variable} font-sans bg-[#0a0a0f] text-white min-h-screen`}>
        {children}
        <Toaster
          position="bottom-right"
          toastOptions={{
            duration: 4000,
            style: {
              background: "#13131a",
              color: "#f0f0f5",
              border: "1px solid rgba(139, 92, 246, 0.25)",
              borderRadius: "10px",
              fontSize: "14px",
              boxShadow: "0 4px 24px rgba(0,0,0,0.4), 0 0 12px rgba(139,92,246,0.15)",
            },
            success: {
              iconTheme: {
                primary: "#8b5cf6",
                secondary: "#f0f0f5",
              },
            },
            error: {
              iconTheme: {
                primary: "#ef4444",
                secondary: "#f0f0f5",
              },
            },
          }}
        />
      </body>
    </html>
  );
}
