import type { Metadata, Viewport } from "next";
import { Inter, Geist } from "next/font/google";
import "./globals.css";
import { AppTooltip } from "@/components/ui/AppTooltip";
import { cn } from "@/lib/utils";
import { ThemeProvider } from "@/components/theme/ThemeProvider";

const geist = Geist({ subsets: ["latin"], variable: "--font-sans" });

const inter = Inter({
  variable: "--font-inter",
  subsets: ["latin"],
  weight: ["400", "500", "600", "700"],
});

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
  interactiveWidget: "resizes-content",
};

export const metadata: Metadata = {
  title: "Forgex Builder",
  description: "Forgex Builder — visual product editor",
};

const themeBootScript = `(function(){try{var t=localStorage.getItem("forgex-theme");if(t==="light"){document.documentElement.classList.remove("dark");document.documentElement.dataset.theme="light";}else{document.documentElement.classList.add("dark");document.documentElement.dataset.theme="dark";}}catch(e){document.documentElement.classList.add("dark");document.documentElement.dataset.theme="dark";}})();`;

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html
      lang="en"
      className={cn("dark h-full", inter.variable, geist.variable, "font-sans")}
      suppressHydrationWarning
    >
      <head>
        <script dangerouslySetInnerHTML={{ __html: themeBootScript }} />
      </head>
      <body className="h-full" suppressHydrationWarning>
        <ThemeProvider>
          {children}
          <AppTooltip />
        </ThemeProvider>
      </body>
    </html>
  );
}