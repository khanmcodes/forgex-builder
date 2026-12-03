import type { Metadata } from "next";
import { Inter, Geist } from "next/font/google";
import "./globals.css";
import { cn } from "@/lib/utils";

const geist = Geist({subsets:['latin'],variable:'--font-sans'});

const inter = Inter({
  variable: "--font-inter",
  subsets: ["latin"],
  weight: ["400", "500", "600", "700"],
});

export const metadata: Metadata = {
  title: "Forgex Builder",
  description: "Forgex Builder — visual product editor",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html
      lang="en"
      className={cn(
        "dark h-full",
        inter.variable,
        geist.variable,
        "font-sans",
      )}
      suppressHydrationWarning
    >
      <body className="h-full" suppressHydrationWarning>
        {children}
      </body>
    </html>
  );
}