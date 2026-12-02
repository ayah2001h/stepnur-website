import type { Metadata } from "next";
import "./globals.css";
import { getRequestContext } from "@/lib/request-context";
import { I18nProvider } from "@/lib/i18n-client";
import { dirOf } from "@/lib/i18n-core";
import { Header, Footer } from "./components/chrome";
import { Analytics } from "./components/analytics";

export async function generateMetadata(): Promise<Metadata> {
  const { dict } = await getRequestContext();
  return {
    title: { default: dict.meta.title, template: dict.meta.titleTemplate },
    description: dict.meta.description,
    icons: { icon: "/favicon.svg", shortcut: "/favicon.svg" },
  };
}

export default async function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  const { locale, dict, isAdmin } = await getRequestContext();
  return (
    <html lang={locale} dir={dirOf(locale)}>
      <body>
        <I18nProvider locale={locale} dictionary={dict}>
          {isAdmin ? (
            children
          ) : (
            <>
              <a className="skip-link" href="#main">{dict.common.skipToContent}</a>
              <Header />
              {children}
              <Footer />
              <Analytics />
            </>
          )}
        </I18nProvider>
      </body>
    </html>
  );
}
