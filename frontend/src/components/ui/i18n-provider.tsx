'use client';

import React, { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';
import { usePathname } from 'next/navigation';
import { I18nextProvider } from 'react-i18next';
import i18n from '@/lib/i18n';
import { translatePhraseToEn, translatePhraseToEs } from '@/lib/i18n/es-en-dictionary';

export type AppLanguage = 'es' | 'en';

const LANG_STORAGE_KEY = 'erp_language';

interface LanguageContextValue {
  language: AppLanguage;
  setLanguage: (lang: AppLanguage) => void;
}

const LanguageContext = createContext<LanguageContextValue>({
  language: 'es',
  setLanguage: () => {},
});

export function useAppLanguage() {
  return useContext(LanguageContext);
}

const SKIP_TAGS = new Set([
  'SCRIPT',
  'STYLE',
  'NOSCRIPT',
  'CODE',
  'PRE',
  'SVG',
  'TEXTAREA',
]);

const TRANSLATABLE_ATTRS = ['placeholder', 'title', 'aria-label'] as const;

function shouldSkipElement(el: Element | null): boolean {
  let curr: Element | null = el;
  while (curr) {
    if (SKIP_TAGS.has(curr.tagName)) return true;
    if (curr.getAttribute('data-no-translate') === 'true') return true;
    if (curr.getAttribute('contenteditable') === 'true') return true;
    if (curr.classList?.contains('font-mono')) return true;
    curr = curr.parentElement;
  }
  return false;
}

export const I18nProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [language, setLanguageState] = useState<AppLanguage>('es');
  const pathname = usePathname();

  // Referencias persistentes para el motor de traducción del DOM
  const originalTextMapRef = useRef(new WeakMap<Text, string>());
  const lastAppliedTextMapRef = useRef(new WeakMap<Text, string>());
  const translatedTextSetRef = useRef(new Set<Text>());
  const originalAttrMapRef = useRef(new WeakMap<Element, Record<string, string>>());
  const translatedAttrElsRef = useRef(new Set<Element>());
  const observerRef = useRef<MutationObserver | null>(null);
  const isApplyingRef = useRef(false);

  // Cargar idioma guardado en localStorage al montar
  useEffect(() => {
    try {
      const saved = window.localStorage.getItem(LANG_STORAGE_KEY);
      if (saved === 'en' || saved === 'es') {
        setLanguageState(saved);
        if (i18n.language !== saved) {
          void i18n.changeLanguage(saved);
        }
        document.documentElement.lang = saved;
      }
    } catch {
      // Ignorar errores de almacenamiento
    }
  }, []);

  const setLanguage = useCallback((nextLang: AppLanguage) => {
    setLanguageState(nextLang);
    try {
      window.localStorage.setItem(LANG_STORAGE_KEY, nextLang);
      document.documentElement.lang = nextLang;
    } catch {
      // Ignorar errores de almacenamiento
    }
    if (i18n.language !== nextLang) {
      void i18n.changeLanguage(nextLang);
    }
  }, []);

  // Motor reactivo global ES <-> EN
  useEffect(() => {
    if (typeof window === 'undefined' || !document.body) return;

    const originalTextMap = originalTextMapRef.current;
    const lastAppliedTextMap = lastAppliedTextMapRef.current;
    const translatedTextSet = translatedTextSetRef.current;
    const originalAttrMap = originalAttrMapRef.current;
    const translatedAttrEls = translatedAttrElsRef.current;

    let rafId: number | null = null;
    let timerId: number | null = null;
    let timerId2: number | null = null;

    const stopObserver = () => {
      if (observerRef.current) {
        observerRef.current.takeRecords();
        observerRef.current.disconnect();
        observerRef.current = null;
      }
      if (rafId !== null) {
        cancelAnimationFrame(rafId);
        rafId = null;
      }
      if (timerId !== null) {
        window.clearTimeout(timerId);
        timerId = null;
      }
      if (timerId2 !== null) {
        window.clearTimeout(timerId2);
        timerId2 = null;
      }
    };

    const translateTextNodeToEn = (node: Text) => {
      const parent = node.parentElement;
      if (!parent || shouldSkipElement(parent)) return;
      const current = node.nodeValue || '';
      if (!current.trim()) return;

      const source = originalTextMap.get(node) ?? current;
      let translated = translatePhraseToEn(source);

      // Conectores cortos entre números en paginación dividida por React ("1" + " a " + " " + "10" + " de " + "31")
      if (translated === source) {
        const trimmed = source.trim().toLowerCase();
        if (trimmed === 'a' || trimmed === 'de') {
          let prev: ChildNode | null = node.previousSibling;
          while (prev && !(prev.textContent || '').trim()) prev = prev.previousSibling;
          let next: ChildNode | null = node.nextSibling;
          while (next && !(next.textContent || '').trim()) next = next.nextSibling;
          if (/\d/.test(prev?.textContent || '') && /\d/.test(next?.textContent || '')) {
            translated = source.replace(trimmed === 'a' ? /a/i : /de/i, trimmed === 'a' ? 'to' : 'of');
          }
        }
      }

      if (translated !== source) {
        if (!originalTextMap.has(node)) {
          originalTextMap.set(node, source);
        }
        translatedTextSet.add(node);
        lastAppliedTextMap.set(node, translated);
        if (node.nodeValue !== translated) {
          node.nodeValue = translated;
        }
      }
    };

    const translateAttrsToEn = (el: Element) => {
      if (shouldSkipElement(el)) return;
      for (const attr of TRANSLATABLE_ATTRS) {
        const val = el.getAttribute(attr);
        if (!val || !val.trim()) continue;
        const saved = originalAttrMap.get(el);
        const source = saved?.[attr] ?? val;
        const translated = translatePhraseToEn(source);
        if (translated !== source) {
          const nextRecord = saved || {};
          if (!(attr in nextRecord)) nextRecord[attr] = source;
          originalAttrMap.set(el, nextRecord);
          translatedAttrEls.add(el);
          if (val !== translated) {
            el.setAttribute(attr, translated);
          }
        }
      }
    };

    const applyEnglishToSubtree = (root: Node) => {
      isApplyingRef.current = true;
      try {
        if (root.nodeType === Node.TEXT_NODE) {
          translateTextNodeToEn(root as Text);
          return;
        }
        if (root.nodeType === Node.ELEMENT_NODE) {
          translateAttrsToEn(root as Element);
        }
        const walker = document.createTreeWalker(
          root,
          NodeFilter.SHOW_TEXT | NodeFilter.SHOW_ELEMENT
        );
        let current = walker.nextNode();
        while (current) {
          if (current.nodeType === Node.TEXT_NODE) {
            translateTextNodeToEn(current as Text);
          } else if (current.nodeType === Node.ELEMENT_NODE) {
            translateAttrsToEn(current as Element);
          }
          current = walker.nextNode();
        }
      } finally {
        observerRef.current?.takeRecords();
        isApplyingRef.current = false;
      }
    };

    const restoreSpanishEverywhere = () => {
      isApplyingRef.current = true;
      try {
        // 1. Restaurar todos los nodos de texto guardados originalmente
        translatedTextSet.forEach((node) => {
          const orig = originalTextMap.get(node);
          if (orig !== undefined && node.isConnected && node.nodeValue !== orig) {
            node.nodeValue = orig;
          }
          lastAppliedTextMap.delete(node);
        });
        translatedTextSet.clear();

        // 2. Restaurar todos los atributos guardados
        translatedAttrEls.forEach((el) => {
          const attrs = originalAttrMap.get(el);
          if (attrs && el.isConnected) {
            for (const [k, v] of Object.entries(attrs)) {
              if (el.getAttribute(k) !== v) {
                el.setAttribute(k, v);
              }
            }
          }
        });
        translatedAttrEls.clear();

        // 3. Barrido de respaldo por si algún nodo fue remontado por React mientras estaba en inglés
        const walker = document.createTreeWalker(
          document.body,
          NodeFilter.SHOW_TEXT | NodeFilter.SHOW_ELEMENT
        );
        let current = walker.nextNode();
        while (current) {
          if (current.nodeType === Node.TEXT_NODE) {
            const txt = current as Text;
            if (txt.parentElement && !shouldSkipElement(txt.parentElement)) {
              const val = txt.nodeValue || '';
              const backToEs = translatePhraseToEs(val);
              if (backToEs !== val) {
                txt.nodeValue = backToEs;
              }
            }
          } else if (current.nodeType === Node.ELEMENT_NODE) {
            const el = current as Element;
            if (!shouldSkipElement(el)) {
              for (const attr of TRANSLATABLE_ATTRS) {
                const val = el.getAttribute(attr);
                if (!val) continue;
                const backToEs = translatePhraseToEs(val);
                if (backToEs !== val) {
                  el.setAttribute(attr, backToEs);
                }
              }
            }
          }
          current = walker.nextNode();
        }
      } finally {
        observerRef.current?.takeRecords();
        isApplyingRef.current = false;
      }
    };

    if (language === 'en') {
      stopObserver();
      applyEnglishToSubtree(document.body);

      const pendingRoots = new Set<Node>();
      const obs = new MutationObserver((mutations) => {
        if (isApplyingRef.current) return;
        for (const m of mutations) {
          if (m.type === 'characterData' && m.target.nodeType === Node.TEXT_NODE) {
            const txt = m.target as Text;
            if (txt.nodeValue === lastAppliedTextMap.get(txt)) continue;
            originalTextMap.delete(txt);
            lastAppliedTextMap.delete(txt);
            pendingRoots.add(txt);
          } else if (m.type === 'childList') {
            m.addedNodes.forEach((n) => pendingRoots.add(n));
          }
        }
        if (pendingRoots.size > 0 && rafId === null) {
          rafId = requestAnimationFrame(() => {
            rafId = null;
            const roots = Array.from(pendingRoots);
            pendingRoots.clear();
            for (const r of roots) {
              if (r.isConnected) applyEnglishToSubtree(r);
            }
          });
        }
      });

      obs.observe(document.body, {
        childList: true,
        subtree: true,
        characterData: true,
      });
      observerRef.current = obs;

      // Pasadas breves tras re-render de i18next y carga asíncrona de datos/rutas
      timerId = window.setTimeout(() => {
        if (document.body) applyEnglishToSubtree(document.body);
      }, 150);
      timerId2 = window.setTimeout(() => {
        if (document.body) applyEnglishToSubtree(document.body);
      }, 550);
    } else {
      stopObserver();
      restoreSpanishEverywhere();
      timerId = window.setTimeout(() => {
        if (document.body) restoreSpanishEverywhere();
      }, 150);
      timerId2 = window.setTimeout(() => {
        if (document.body) restoreSpanishEverywhere();
      }, 550);
    }

    return () => {
      stopObserver();
    };
  }, [language, pathname]);

  return (
    <LanguageContext.Provider value={{ language, setLanguage }}>
      <I18nextProvider i18n={i18n}>
        {children}
      </I18nextProvider>
    </LanguageContext.Provider>
  );
};

export default I18nProvider;
