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

/**
 * Arriving from the website's Sign in or Start practising: the page opens with the website's circle
 * wipe, from the button that was tapped (the website saves where). Any other full-page arrival skips it.
 */
const wipeScript = `addEventListener("pagereveal",function(e){var v=e.viewTransition;if(!v)return;var s=null;try{s=JSON.parse(sessionStorage.getItem("iq-wipe")||"null");sessionStorage.removeItem("iq-wipe")}catch(x){}if(!s||Date.now()-s.t>8000||matchMedia("(prefers-reduced-motion: reduce)").matches){v.skipTransition();return}var d=document.documentElement;d.style.setProperty("--vx",s.x+"px");d.style.setProperty("--vy",s.y+"px");d.classList.add("iq-wipe");v.finished.finally(function(){d.classList.remove("iq-wipe")})})`;

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en" className={`${onest.variable} h-full`} suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: themeScript }} />
        <script dangerouslySetInnerHTML={{ __html: wipeScript }} />
      </head>
      <body className="min-h-full">
        <Providers>{children}</Providers>
      </body>
    </html>
  );
}
