import { useSyncExternalStore } from 'react';

export const mascot = new URL('./mascot.jpg', import.meta.url).href;

export function go(route: string) {
  window.location.hash = `/${route}`;
}

export function initials(name: string) {
  return name.trim().split(/\s+/u).slice(0, 2).map((part) => Array.from(part)[0] ?? '').join('').toUpperCase();
}

export function Back({ to = 'home', children = 'Your requests' }: { to?: string; children?: string }) {
  return <a className="back small muted" href={`#/${to}`}>‹ {children}</a>;
}

const desktop = window.matchMedia('(min-width:900px)');
function subscribe(listener: () => void) {
  desktop.addEventListener('change', listener);
  return () => desktop.removeEventListener('change', listener);
}

export function useDesktop() {
  return useSyncExternalStore(subscribe, () => desktop.matches);
}

const icons = {
  home: <path d="M3 11l9-7 9 7v9a1 1 0 0 1-1 1h-5v-6H9v6H4a1 1 0 0 1-1-1z" />,
  foryou: <><path d="M4 13h4l2 3h4l2-3h4" /><path d="M5 5h14l1 8v6H4v-6z" /></>,
  me: <><circle cx="12" cy="8" r="4" /><path d="M4 21c1.5-4 4.5-6 8-6s6.5 2 8 6" /></>,
};

const destinations = [['home', 'Home'], ['foryou', 'For you'], ['me', 'Me']] as const;

export function Navigation({ active, unread, mobile }: { active: string; unread?: number; mobile?: boolean }) {
  return <nav className={mobile ? 'bottomnav' : 'topnav'} aria-label="UMate">
    {destinations.map(([route, label]) => <a key={route} href={`#/${route}`} aria-label={label}
      className={active === route ? 'on' : undefined} aria-current={active === route ? 'page' : undefined}
      aria-describedby={route === 'foryou' && unread ? (mobile ? 'unread-mobile' : 'unread-desktop') : undefined}>
      {mobile && <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor"
        strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">{icons[route]}</svg>}
      {label}
      {route === 'foryou' && !!unread && <span className="badge" id={mobile ? 'unread-mobile' : 'unread-desktop'}
        aria-label={`${unread} unread invitations`}>{unread}</span>}
    </a>)}
  </nav>;
}
