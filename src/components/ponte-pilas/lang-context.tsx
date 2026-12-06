"use client";

/**
 * Language of the app: read from the URL (/es or /en) and switched in place, without
 * reloading the app (the URL is updated so a reload or a shared link keeps it).
 */

import { useParams } from "next/navigation";
import { Fragment, createContext, useCallback, useContext, useMemo, useState, type ReactNode } from "react";
import { switchLocalePath } from "@/lib/i18n/config";
import { translate, type Lang, type Vars } from "./i18n";

type LangValue = {
  lang: Lang;
  setLang: (lang: Lang) => void;
  /** Text in the current language: the key is the Spanish text. */
  tr: (text: string, vars?: Vars) => string;
  /** Same, with React elements as values (e.g. bold names inside a sentence). */
  trn: (text: string, vars: Record<string, ReactNode>) => ReactNode;
};

function interpolateNodes(template: string, vars: Record<string, ReactNode>): ReactNode {
  return template.split(/(\{\w+\})/).map((part, i) => {
    const name = /^\{(\w+)\}$/.exec(part)?.[1];
    return <Fragment key={i}>{name && name in vars ? vars[name] : part}</Fragment>;
  });
}

const LangContext = createContext<LangValue | null>(null);

export function LangProvider({ children }: { children: ReactNode }) {
  const params = useParams<{ locale?: string }>();
  const fromUrl: Lang = params?.locale === "en" ? "en" : "es";
  const [chosen, setChosen] = useState<Lang | null>(null);
  const lang = chosen ?? fromUrl;

  const setLang = useCallback((next: Lang) => {
    setChosen(next);
    document.documentElement.lang = next;
    window.history.replaceState(window.history.state, "", switchLocalePath(window.location.pathname, next) + window.location.search);
  }, []);

  const value = useMemo<LangValue>(
    () => ({
      lang,
      setLang,
      tr: (text, vars) => translate(lang, text, vars),
      trn: (text, vars) => interpolateNodes(translate(lang, text), vars),
    }),
    [lang, setLang],
  );
  return <LangContext.Provider value={value}>{children}</LangContext.Provider>;
}

export function useLang(): LangValue {
  const value = useContext(LangContext);
  if (!value) throw new Error("useLang must be used inside <LangProvider>");
  return value;
}
