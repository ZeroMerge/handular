import { useState, useEffect } from 'react';

export type AdminTab =
  | 'dashboard'
  | 'reviews'
  | 'requests'
  | 'sellers'
  | 'deals'
  | 'team'
  | 'audit';

const PATH_TO_TAB: Record<string, AdminTab> = {
  '/': 'dashboard',
  '/reviews': 'reviews',
  '/requests': 'requests',
  '/vendors': 'sellers',
  '/deals': 'deals',
  '/team': 'team',
  '/audit': 'audit',
};

const TAB_TO_PATH: Record<AdminTab, string> = {
  dashboard: '/',
  reviews: '/reviews',
  requests: '/requests',
  sellers: '/vendors',
  deals: '/deals',
  team: '/team',
  audit: '/audit',
};

export function tabToPath(tab: AdminTab): string {
  return TAB_TO_PATH[tab] || '/';
}

export function pathToTab(pathname: string): AdminTab {
  const clean = pathname.replace(/\/+$/, '') || '/';
  return PATH_TO_TAB[clean] || 'dashboard';
}

export function navigate(to: string) {
  if (window.location.pathname !== to) {
    window.history.pushState({}, '', to);
    window.dispatchEvent(new PopStateEvent('popstate'));
  }
}

export function usePathname(): string {
  const [pathname, setPathname] = useState(() => window.location.pathname || '/');

  useEffect(() => {
    const onPopState = () => setPathname(window.location.pathname || '/');
    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, []);

  return pathname;
}
