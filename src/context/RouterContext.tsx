import React, { createContext, useContext, useEffect, useState, useCallback, useRef } from 'react';

export interface NavigateOptions {
  replace?: boolean;
  preserveScroll?: boolean;
}

interface RouterContextType {
  path: string;
  queryString: string;
  navigate: (to: string, options?: NavigateOptions) => void;
}

const RouterContext = createContext<RouterContextType | undefined>(undefined);

export function normalizePathname(raw: string): string {
  const withoutHash = raw.split('#')[0] || '';
  const withoutQuery = withoutHash.split('?')[0] || '';
  if (!withoutQuery || withoutQuery === '/') return '/';
  // Strip trailing slashes, but keep leading slash
  const cleaned = withoutQuery.replace(/\/+$/, '');
  return cleaned.startsWith('/') ? cleaned : `/${cleaned}`;
}

export function parseNavigationTarget(to: string): {
  path: string;
  queryString: string;
  hash: string;
  fullUrl: string;
} {
  const hashIndex = to.indexOf('#');
  const beforeHash = hashIndex >= 0 ? to.slice(0, hashIndex) : to;
  const hash = hashIndex >= 0 ? to.slice(hashIndex) : '';

  const queryIndex = beforeHash.indexOf('?');
  const rawPath = queryIndex >= 0 ? beforeHash.slice(0, queryIndex) : beforeHash;
  const queryString = queryIndex >= 0 ? beforeHash.slice(queryIndex) : '';

  const path = normalizePathname(rawPath || '/');
  return {
    path,
    queryString,
    hash,
    fullUrl: `${path}${queryString}${hash}`,
  };
}

function getLocationFromWindow(): { path: string; queryString: string } {
  if (typeof window === 'undefined') {
    return { path: '/', queryString: '' };
  }

  // 1. Check query parameter fallback (e.g. ?route=/collections or ?p=/collections)
  const searchParams = new URLSearchParams(window.location.search);
  const routeParam = searchParams.get('route') || searchParams.get('p') || searchParams.get('path');
  if (routeParam) {
    const [p, q] = routeParam.split('?');
    return {
      path: normalizePathname(p),
      queryString: q ? `?${q.split('#')[0]}` : '',
    };
  }

  // 2. Check hash route fallback (e.g. #/collections or #/collections/black-collection)
  if (window.location.hash && window.location.hash.startsWith('#/')) {
    const hashPath = window.location.hash.slice(1);
    const [p, q] = hashPath.split('?');
    return {
      path: normalizePathname(p),
      queryString: q ? `?${q}` : '',
    };
  }

  // 3. Standard pathname
  return {
    path: normalizePathname(window.location.pathname || '/'),
    queryString: window.location.search || '',
  };
}

function scrollToHashElement(hash: string): boolean {
  if (!hash || !hash.startsWith('#') || hash.startsWith('#/')) return false;
  let id = hash.slice(1);
  try {
    id = decodeURIComponent(id);
  } catch {
    // Malformed escape such as #100%: use the raw text
  }
  if (!id) return false;
  const el = document.getElementById(id);
  if (el) {
    el.scrollIntoView({ behavior: 'smooth' });
    return true;
  }
  return false;
}

// Scroll position of each history entry, so Back returns to the same place in a list
const scrollPositions = new Map<string, number>();
const currentEntryKey = (): string => window.history.state?.sawahKey ?? 'initial';
let entryCounter = 0;
const nextEntryState = () => ({ sawahKey: `${Date.now()}-${++entryCounter}` });

/** Jump without animation: `scroll-smooth` on <html> would otherwise glide through the whole new page. */
function jumpTo(top: number) {
  window.scrollTo({ top, behavior: 'instant' });
}

/** Restores a position once the page is tall enough. Stops as soon as the visitor scrolls. */
function restoreScroll(top: number): () => void {
  const deadline = Date.now() + 2500;
  let frame = 0;
  const events = ['wheel', 'touchstart', 'keydown', 'mousedown'] as const;
  const stop = () => {
    window.cancelAnimationFrame(frame);
    events.forEach((name) => window.removeEventListener(name, stop));
  };
  const attempt = () => {
    const reachable = document.documentElement.scrollHeight - window.innerHeight;
    if (reachable >= top || Date.now() > deadline) {
      jumpTo(Math.min(top, Math.max(0, reachable)));
      stop();
      return;
    }
    frame = window.requestAnimationFrame(attempt);
  };
  events.forEach((name) => window.addEventListener(name, stop, { passive: true }));
  frame = window.requestAnimationFrame(attempt);
  return stop;
}

export const RouterProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [currentUrl, setCurrentUrl] = useState(getLocationFromWindow);
  const pendingHashRef = useRef<string | null>(
    typeof window !== 'undefined' &&
      window.location.hash &&
      !window.location.hash.startsWith('#/')
      ? window.location.hash
      : null
  );

  useEffect(() => {
    let stopRestoring: (() => void) | undefined;

    const handlePopState = () => {
      const next = getLocationFromWindow();
      setCurrentUrl(next);
      stopRestoring?.();
      const savedTop = scrollPositions.get(currentEntryKey());
      if (savedTop !== undefined) {
        stopRestoring = restoreScroll(savedTop);
      } else if (window.location.hash && !window.location.hash.startsWith('#/')) {
        pendingHashRef.current = window.location.hash;
      } else {
        jumpTo(0);
      }
    };

    const handleHashChange = () => {
      if (window.location.hash.startsWith('#/')) {
        setCurrentUrl(getLocationFromWindow());
        jumpTo(0);
      } else if (window.location.hash) {
        scrollToHashElement(window.location.hash);
      }
    };

    window.addEventListener('popstate', handlePopState);
    window.addEventListener('hashchange', handleHashChange);
    return () => {
      stopRestoring?.();
      window.removeEventListener('popstate', handlePopState);
      window.removeEventListener('hashchange', handleHashChange);
    };
  }, []);

  useEffect(() => {
    const targetHash = pendingHashRef.current;
    if (!targetHash) return;
    pendingHashRef.current = null;

    let timerId: number | undefined;
    const rafId = window.requestAnimationFrame(() => {
      if (!scrollToHashElement(targetHash)) {
        timerId = window.setTimeout(() => {
          scrollToHashElement(targetHash);
        }, 80);
      }
    });

    return () => {
      window.cancelAnimationFrame(rafId);
      if (timerId !== undefined) window.clearTimeout(timerId);
    };
  }, [currentUrl.path, currentUrl.queryString]);

  const navigate = useCallback((to: string, options?: NavigateOptions) => {
    const historyMethod = options?.replace ? 'replaceState' : 'pushState';
    const entryState = options?.replace ? window.history.state : nextEntryState();

    // If it's an external link
    if (to.startsWith('http') || to.startsWith('mailto:') || to.startsWith('tel:')) {
      window.location.href = to;
      return;
    }

    // In-page anchor link (e.g. #resolution)
    if (to.startsWith('#') && !to.startsWith('#/')) {
      window.history.replaceState(window.history.state, '', `${window.location.pathname}${window.location.search}${to}`);
      scrollToHashElement(to);
      return;
    }

    scrollPositions.set(currentEntryKey(), window.scrollY);

    // Hash-based route (e.g. #/collections)
    if (to.startsWith('#/')) {
      const hashPath = to.slice(1);
      const [newPath, newQuery] = hashPath.split('?');
      window.history[historyMethod](entryState, '', to);
      setCurrentUrl({
        path: normalizePathname(newPath),
        queryString: newQuery ? `?${newQuery}` : '',
      });
      if (!options?.preserveScroll) {
        jumpTo(0);
      }
      return;
    }

    const parsed = parseNavigationTarget(to);
    window.history[historyMethod](entryState, '', parsed.fullUrl);

    if (parsed.hash) {
      if (parsed.path === currentUrl.path && parsed.queryString === currentUrl.queryString) {
        scrollToHashElement(parsed.hash);
        return;
      }
      pendingHashRef.current = parsed.hash;
    } else {
      pendingHashRef.current = null;
      if (!options?.preserveScroll) {
        jumpTo(0);
      }
    }

    setCurrentUrl({
      path: parsed.path,
      queryString: parsed.queryString,
    });
  }, [currentUrl.path, currentUrl.queryString]);

  return (
    <RouterContext.Provider
      value={{
        path: currentUrl.path,
        queryString: currentUrl.queryString,
        navigate,
      }}
    >
      {children}
    </RouterContext.Provider>
  );
};

export function useRouter(): RouterContextType {
  const context = useContext(RouterContext);
  if (!context) {
    throw new Error('useRouter must be used within a RouterProvider');
  }
  return context;
}

export const Link: React.FC<
  React.AnchorHTMLAttributes<HTMLAnchorElement> & { href: string }
> = ({ href, onClick, children, ...props }) => {
  const { navigate } = useRouter();

  const handleClick = (e: React.MouseEvent<HTMLAnchorElement>) => {
    if (
      !e.defaultPrevented &&
      e.button === 0 &&
      !e.metaKey &&
      !e.ctrlKey &&
      !e.altKey &&
      !e.shiftKey &&
      !href.startsWith('http') &&
      !href.startsWith('mailto:') &&
      !href.startsWith('tel:')
    ) {
      e.preventDefault();
      if (onClick) onClick(e);
      navigate(href);
    } else if (onClick) {
      onClick(e);
    }
  };

  return (
    <a href={href} onClick={handleClick} {...props}>
      {children}
    </a>
  );
};
