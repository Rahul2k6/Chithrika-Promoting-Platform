import { useEffect, useState } from 'react';

export type AppRoute =
  | { name: 'home' }
  | { name: 'explore' }
  | { name: 'publish' }
  | { name: 'book-detail'; bookId: string }
  | { name: 'read'; bookId: string }
  | { name: 'authors' }
  | { name: 'author-detail'; slug: string }
  | { name: 'manage' }
  | { name: 'about' };

export function parseRoute(pathname: string): AppRoute {
  const clean = pathname.replace(/\/+$/, '') || '/';

  if (clean === '/') return { name: 'home' };
  if (clean === '/explore') return { name: 'explore' };
  if (clean === '/publish') return { name: 'publish' };
  if (clean === '/authors') return { name: 'authors' };
  if (clean === '/manage') return { name: 'manage' };
  if (clean === '/about') return { name: 'about' };

  const bookMatch = clean.match(/^\/books\/([^/]+)$/);
  if (bookMatch) {
    return { name: 'book-detail', bookId: decodeURIComponent(bookMatch[1]) };
  }

  const readMatch = clean.match(/^\/read\/([^/]+)$/);
  if (readMatch) {
    return { name: 'read', bookId: decodeURIComponent(readMatch[1]) };
  }

  const authorMatch = clean.match(/^\/authors\/([^/]+)$/);
  if (authorMatch) {
    return { name: 'author-detail', slug: decodeURIComponent(authorMatch[1]) };
  }

  return { name: 'home' };
}

export function navigate(to: string, options?: { replace?: boolean }): void {
  if (typeof window === 'undefined') return;

  // Support in-page anchor navigation cleanly on home
  if (to.startsWith('#')) {
    const target = document.getElementById(to.slice(1));
    if (window.location.pathname !== '/') {
      window.history.pushState({}, '', '/' + to);
      window.dispatchEvent(new PopStateEvent('popstate'));
      window.setTimeout(() => {
        document.getElementById(to.slice(1))?.scrollIntoView({ behavior: 'smooth' });
      }, 120);
      return;
    }
    target?.scrollIntoView({ behavior: 'smooth' });
    return;
  }

  if (options?.replace) {
    window.history.replaceState({}, '', to);
  } else {
    window.history.pushState({}, '', to);
  }
  window.dispatchEvent(new PopStateEvent('popstate'));

  const hashPart = to.includes('#') ? to.slice(to.indexOf('#') + 1) : '';
  if (hashPart && !hashPart.startsWith('k=')) {
    window.setTimeout(() => {
      document.getElementById(hashPart)?.scrollIntoView({ behavior: 'smooth' });
    }, 100);
  } else {
    window.scrollTo({ top: 0, behavior: 'auto' });
  }
}

export function useAppRoute(): { route: AppRoute; pathname: string; hash: string } {
  const [loc, setLoc] = useState(() => ({
    pathname: typeof window !== 'undefined' ? window.location.pathname : '/',
    hash: typeof window !== 'undefined' ? window.location.hash : '',
  }));

  useEffect(() => {
    const sync = () => {
      setLoc({
        pathname: window.location.pathname,
        hash: window.location.hash,
      });
    };
    window.addEventListener('popstate', sync);
    window.addEventListener('hashchange', sync);
    return () => {
      window.removeEventListener('popstate', sync);
      window.removeEventListener('hashchange', sync);
    };
  }, []);

  return {
    route: parseRoute(loc.pathname),
    pathname: loc.pathname,
    hash: loc.hash,
  };
}
