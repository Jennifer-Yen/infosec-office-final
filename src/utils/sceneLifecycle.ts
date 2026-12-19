type VisibilityTarget = Pick<Document, 'visibilityState' | 'addEventListener' | 'removeEventListener'>;
type PageTarget = Pick<Window, 'addEventListener' | 'removeEventListener'>;

export function bindSceneLifecycle(document: VisibilityTarget, page: PageTarget,
  actions: { pause: () => void; restore: () => void; leave: () => void }) {
  const visibility = () => {
    if (document.visibilityState === 'hidden') actions.pause();
    else actions.restore();
  };
  const leave = () => { actions.pause(); actions.leave(); };
  document.addEventListener('visibilitychange', visibility);
  page.addEventListener('pagehide', leave);
  page.addEventListener('pageshow', visibility);
  return () => {
    document.removeEventListener('visibilitychange', visibility);
    page.removeEventListener('pagehide', leave);
    page.removeEventListener('pageshow', visibility);
  };
}
