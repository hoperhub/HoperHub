'use client';

import { createContext, useContext, useEffect, useRef, useState, type ReactNode } from 'react';

type ListState = { query: string; scroll: number };
const ListContext = createContext<Map<string, ListState> | null>(null);

export function ListStateProvider({ children }: { children: ReactNode }) {
  const lists = useRef(new Map<string, ListState>());
  return <ListContext.Provider value={lists.current}>{children}</ListContext.Provider>;
}

export function useListState(key: string, enabled: boolean, loading: boolean, initial = '') {
  const lists = useContext(ListContext);
  const [prior] = useState(() => enabled && !initial ? lists?.get(key) : undefined);
  const [query, setQuery] = useState(prior?.query ?? initial);
  const restored = useRef(false);
  useEffect(() => {
    if (!enabled || !lists) return;
    function rememberScroll() {
      lists?.set(key, { query, scroll: window.scrollY });
    }
    window.addEventListener('scroll', rememberScroll, { passive: true });
    lists.set(key, { query, scroll: restored.current ? window.scrollY : prior?.scroll ?? 0 });
    return () => window.removeEventListener('scroll', rememberScroll);
  }, [enabled, key, lists, prior?.scroll, query]);

  useEffect(() => {
    if (!loading && !restored.current) {
      restored.current = true;
      if (prior?.scroll) window.scrollTo(0, prior.scroll);
    }
  }, [loading, prior?.scroll]);

  function clear() {
    lists?.delete(key);
    setQuery(initial);
  }
  return { query, setQuery, clear };
}
