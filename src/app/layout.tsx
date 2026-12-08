import type { Metadata } from "next";
import "./globals.css";
import { ToastProvider } from "@/components/ui/toast";

export const metadata: Metadata = {
  title: "BizOS AI — Manage Smarter. Grow Faster. Powered by AI.",
  description:
    "AI-Powered Business Operating System for Small Businesses in India — Retail, Hotel, Café/Restaurant & Suppliers.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" className="h-full antialiased">
      <body className="min-h-full bg-[#F4F6FB] text-[#0B1220] flex flex-col">
        <ToastProvider>{children}</ToastProvider>
      </body>
    </html>
  );
}
