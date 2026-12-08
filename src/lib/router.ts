import { useCallback, useEffect, useState } from 'react';

export interface RouteLocation {
  pathname: string;
  search: string;
  params: URLSearchParams;
}

function readLocation(): RouteLocation {
  const pathname = window.location.pathname.replace(/\/+$/, '') || '/';
  const search = window.location.search || '';
  return {
    pathname,
    search,
    params: new URLSearchParams(search),
  };
}

export function useRouter() {
  const [location, setLocation] = useState<RouteLocation>(() => readLocation());

  useEffect(() => {
    const onPopState = () => {
      setLocation(readLocation());
    };
    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, []);

  const navigate = useCallback((to: string, options?: { replace?: boolean; preserveScroll?: boolean }) => {
    const current = window.location.pathname + window.location.search;
    if (current !== to) {
      if (options?.replace) {
        window.history.replaceState({}, '', to);
      } else {
        window.history.pushState({}, '', to);
      }
      setLocation(readLocation());
    }
    if (!options?.preserveScroll) {
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  }, []);

  return { location, navigate };
}
