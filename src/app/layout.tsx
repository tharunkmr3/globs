import type { Metadata, Viewport } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import { Toaster } from "sonner";
import "./globals.css";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  title: {
    default: "Creative Playground",
    template: "%s | Creative Playground",
  },
  description:
    "A growing collection of creative tooling experiments. Launch Glob Creator and future mini-apps from one place.",
};

export const viewport: Viewport = {
  themeColor: "#1a1a1c",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" style={{ backgroundColor: "#1a1a1c" }}>
      <body
        className={`${geistSans.variable} ${geistMono.variable} bg-background text-foreground antialiased`}
      >
        <Toaster
          position="bottom-center"
          duration={5000}
          theme="dark"
          toastOptions={{
            className: "!w-auto !rounded-md !border !border-white/10 !bg-[#0f0f13]/95 !backdrop-blur-md !py-2 !px-3.5 !text-sm !text-white !shadow-[0px_14px_40px_-18px_rgba(0,0,0,0.65)]",
            descriptionClassName: "!text-xs !text-white/70",
          }}
        />
        {children}
      </body>
    </html>
  );
}
