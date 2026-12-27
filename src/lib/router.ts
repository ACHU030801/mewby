import { useSyncExternalStore } from 'react';

export type Route =
  | { name: 'home' }
  /**
   * `heading`: a heading's anchor (see editor/extensions/HeadingLinks.ts), or a reminder's id, to scroll to once the
   * page opens.
   */
  | { name: 'page'; id: string; heading?: string }
  | { name: 'canvas'; id: string }
  | { name: 'workbook'; id: string }
  | { name: 'folder'; id: string }
  | { name: 'reminders' }
  | { name: 'habits' }
  | { name: 'context' }
  | { name: 'trash' };

export function parseRoute(hash: string): Route {
  const [, kind, id, heading] = hash.replace(/^#/, '').split('/');
  if (kind === 'p' && id) return heading ? { name: 'page', id, heading: decodeURIComponent(heading) } : { name: 'page', id };
  if (kind === 'c' && id) return { name: 'canvas', id };
  if (kind === 'w' && id) return { name: 'workbook', id };
  if (kind === 'f' && id) return { name: 'folder', id };
  if (kind === 'trash') return { name: 'trash' };
  if (kind === 'reminders') return { name: 'reminders' };
  if (kind === 'habits') return { name: 'habits' };
  if (kind === 'context') return { name: 'context' };
  return { name: 'home' };
}

export function hrefFor(route: Route): string {
  switch (route.name) {
    case 'page':
      return route.heading ? `#/p/${route.id}/${encodeURIComponent(route.heading)}` : `#/p/${route.id}`;
    case 'canvas':
      return `#/c/${route.id}`;
    case 'workbook':
      return `#/w/${route.id}`;
    case 'folder':
      return `#/f/${route.id}`;
    case 'trash':
      return '#/trash';
    case 'reminders':
      return '#/reminders';
    case 'habits':
      return '#/habits';
    case 'context':
      return '#/context';
    default:
      return '#/';
  }
}

export function navigate(route: Route, replace = false) {
  const href = hrefFor(route);
  if (replace) history.replaceState(null, '', href);
  else if (location.hash !== href) location.hash = href;
  window.dispatchEvent(new HashChangeEvent('hashchange'));
}

type Openable = { id: string; kind: 'folder' | 'page' | 'canvas' | 'workbook' };

/** Where a folder, page, canvas or workbook opens. */
export const routeFor = (node: Openable): Route =>
  node.kind === 'folder' || node.kind === 'canvas' || node.kind === 'workbook' ? { name: node.kind, id: node.id } : { name: 'page', id: node.id };

/** The link to a folder, page, canvas or workbook. */
export const hrefOf = (node: Openable) => hrefFor(routeFor(node));

export const openNode = (node: Openable) => navigate(routeFor(node));

const subscribe = (cb: () => void) => {
  window.addEventListener('hashchange', cb);
  return () => window.removeEventListener('hashchange', cb);
};

let lastHash = '';
let lastRoute: Route = { name: 'home' };
const snapshot = () => {
  if (location.hash !== lastHash) {
    lastHash = location.hash;
    lastRoute = parseRoute(lastHash);
  }
  return lastRoute;
};

export function useRoute(): Route {
  return useSyncExternalStore(subscribe, snapshot);
}
