import type { Metadata, Viewport } from "next";
import { Geist, Geist_Mono, Plus_Jakarta_Sans } from "next/font/google";
import { ServiceWorker } from "@/components/layout/service-worker";
import { I18nProvider } from "@/lib/i18n/client";
import { locales } from "@/lib/i18n/config";
import { getDictionary, getLocale } from "@/lib/i18n/dictionaries";
import "../globals.css";

const geistSans = Geist({ variable: "--font-geist-sans", subsets: ["latin"] });
const geistMono = Geist_Mono({ variable: "--font-geist-mono", subsets: ["latin"] });
/** Plus Jakarta Sans: the rounded, legible typeface of the Ponte Pilas design. */
const jakarta = Plus_Jakarta_Sans({
  variable: "--font-jakarta",
  subsets: ["latin"],
  weight: ["400", "500", "600", "700", "800"],
});

export function generateStaticParams() {
  return locales.map((locale) => ({ locale }));
}

export async function generateMetadata(): Promise<Metadata> {
  const t = await getDictionary();
  return {
    title: { default: t.app.name, template: `%s · ${t.app.name}` },
    description: t.app.tagline,
    applicationName: t.app.name,
    appleWebApp: { capable: true, title: t.app.name, statusBarStyle: "default" },
    formatDetection: { telephone: false },
  };
}

/** Same viewport as the reference design (mobile app feel, no pinch zoom). */
export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  maximumScale: 1,
  userScalable: false,
  viewportFit: "cover",
  themeColor: "#fafbf7",
};

/** Applies saved night mode before first paint (the reference reads it from the same key). */
const THEME_BOOT = `try{var s=JSON.parse(localStorage.getItem("ponte_pilas_scz_v1")||"{}");if(s.darkMode)document.documentElement.classList.add("dark")}catch(e){}`;

export default async function LocaleLayout({ children }: LayoutProps<"/[locale]">) {
  const locale = await getLocale();
  const dictionary = await getDictionary();

  return (
    <html
      lang={locale}
      className={`${geistSans.variable} ${geistMono.variable} ${jakarta.variable} h-full antialiased`}
      suppressHydrationWarning
    >
      <head>
        <script dangerouslySetInnerHTML={{ __html: THEME_BOOT }} />
      </head>
      <body className="min-h-full font-sans">
        <I18nProvider locale={locale} dictionary={dictionary}>
          {children}
        </I18nProvider>
        <ServiceWorker />
      </body>
    </html>
  );
}
