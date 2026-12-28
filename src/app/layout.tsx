import type { Metadata, Viewport } from "next";
import { Onest } from "next/font/google";
import { Providers } from "@/components/providers";
import "./globals.css";

// One family for everything, as in the redesign: Onest from heavy headlines down to table text.
const onest = Onest({ variable: "--font-onest", subsets: ["latin"], weight: "variable" });

export const metadata: Metadata = {
  title: { default: "IntelQA CBT", template: "%s · IntelQA" },
  description: "Sit the exam before the exam. Past questions, a real CBT timer, and every answer explained.",
  applicationName: "IntelQA CBT",
  appleWebApp: { capable: true, title: "IntelQA", statusBarStyle: "default" },
  icons: { apple: "/icons/apple-touch-icon.png" },
  formatDetection: { telephone: false },
};

export const viewport: Viewport = {
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#FFFFFF" },
    { media: "(prefers-color-scheme: dark)", color: "#0A2946" },
  ],
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
};

/** Applies the saved theme before first paint so there's no flash. */
const themeScript = `try{var t=localStorage.getItem("iq-theme");if(t==="light"||t==="dark")document.documentElement.dataset.theme=t}catch(e){}`;

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en" className={`${onest.variable} h-full`} suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: themeScript }} />
      </head>
      <body className="min-h-full">
        <Providers>{children}</Providers>
      </body>
    </html>
  );
}
