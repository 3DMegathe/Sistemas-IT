import type { Metadata } from "next";
import { Toaster } from "sonner";
import { SessionProvider } from "@/components/session-provider";
import { APP_NAME, APP_TAGLINE } from "@/lib/config";
import "./globals.css";

export const metadata: Metadata = {
  title: {
    default: `${APP_NAME} · ${APP_TAGLINE}`,
    template: `%s · ${APP_NAME}`,
  },
  description:
    "Sistema de gestión de medicina laboral: legajos, historia clínica, licencias, ART, citas y reportes.",
};

const themeScript = `(function(){try{var t=localStorage.getItem('medigestion-theme');if(t==='dark'||(!t&&window.matchMedia('(prefers-color-scheme: dark)').matches)){document.documentElement.classList.add('dark')}}catch(e){}})();`;

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="es" suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: themeScript }} />
      </head>
      <body>
        <SessionProvider>{children}</SessionProvider>
        <Toaster richColors position="top-right" closeButton />
      </body>
    </html>
  );
}
