import React, { createContext, useContext, useEffect, useState, useCallback } from 'react';

interface RouterContextType {
  path: string;
  queryString: string;
  navigate: (to: string) => void;
}

const RouterContext = createContext<RouterContextType | undefined>(undefined);

function normalizePathname(raw: string): string {
  if (!raw || raw === '/') return '/';
  // Strip trailing slashes, but keep leading slash
  const cleaned = raw.replace(/\/+$/, '');
  return cleaned.startsWith('/') ? cleaned : `/${cleaned}`;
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
      queryString: q ? `?${q}` : '',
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

export const RouterProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [currentUrl, setCurrentUrl] = useState(getLocationFromWindow);

  useEffect(() => {
    const handleUrlChange = () => {
      setCurrentUrl(getLocationFromWindow());
      window.scrollTo(0, 0);
    };

    window.addEventListener('popstate', handleUrlChange);
    window.addEventListener('hashchange', handleUrlChange);
    return () => {
      window.removeEventListener('popstate', handleUrlChange);
      window.removeEventListener('hashchange', handleUrlChange);
    };
  }, []);

  const navigate = useCallback((to: string) => {
    // If it's an external link
    if (to.startsWith('http') || to.startsWith('mailto:') || to.startsWith('tel:')) {
      window.location.href = to;
      return;
    }

    // In-page anchor link (e.g. #gallery)
    if (to.startsWith('#') && !to.startsWith('#/')) {
      const el = document.querySelector(to);
      if (el) {
        el.scrollIntoView({ behavior: 'smooth' });
      }
      return;
    }

    // Hash-based route (e.g. #/collections)
    if (to.startsWith('#/')) {
      const hashPath = to.slice(1);
      const [newPath, newQuery] = hashPath.split('?');
      window.history.pushState({}, '', to);
      setCurrentUrl({
        path: normalizePathname(newPath),
        queryString: newQuery ? `?${newQuery}` : '',
      });
      window.scrollTo({ top: 0, behavior: 'smooth' });
      return;
    }

    const [newPath, newQuery] = to.split('?');
    const normalized = normalizePathname(newPath || '/');
    const fullTarget = newQuery ? `${normalized}?${newQuery}` : normalized;

    window.history.pushState({}, '', fullTarget);
    setCurrentUrl({
      path: normalized,
      queryString: newQuery ? `?${newQuery}` : '',
    });
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, []);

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
