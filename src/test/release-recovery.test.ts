import {afterEach, beforeEach, expect, it, vi} from 'vitest';
import {installReleaseRecovery} from '../utils/releaseRecovery';

let removeListener: (() => void) | undefined;
const reload = vi.fn();
const head = vi.fn();
const failPreload = async () => {
  window.dispatchEvent(new Event('vite:preloadError'));
  await Promise.resolve();
};
beforeEach(() => {
  history.replaceState({},'', '/word/2');
  document.head.insertAdjacentHTML('beforeend','<script type="module" src="/js/index.old.js"></script>');
  sessionStorage.clear();
  reload.mockClear();
  head.mockReset();
  vi.stubGlobal('fetch',head);
  removeListener = installReleaseRecovery(reload);
});
afterEach(() => {
  removeListener?.();
  document.querySelector('script[type="module"]')?.remove();
  document.querySelector('#draft')?.remove();
  sessionStorage.clear();
  vi.unstubAllGlobals();
});

it('reloads a reading page once only when its original entry has been retired', async () => {
  head.mockResolvedValueOnce({status:200}).mockResolvedValue({status:404});
  await failPreload();
  expect(reload).not.toHaveBeenCalled();
  await failPreload();
  await failPreload();
  expect(head).toHaveBeenCalledWith(new URL('/js/index.old.js',location.origin).href,expect.objectContaining({method:'HEAD',cache:'no-store'}));
  expect(reload).toHaveBeenCalledTimes(1);
  removeListener?.();
  removeListener = installReleaseRecovery(reload);
  await failPreload();
  expect(reload).toHaveBeenCalledTimes(1);
});

it('preserves editing and contribution pages when files change', async () => {
  head.mockResolvedValue({status:410});
  document.body.insertAdjacentHTML('beforeend','<input id="draft" />');
  const draft = document.querySelector<HTMLInputElement>('#draft')!;
  draft.value = draft.defaultValue = 'unfinished';
  await failPreload();
  document.querySelector('#draft')!.remove();
  history.replaceState({},'', '/add-definition');
  await failPreload();
  expect(head).toHaveBeenCalledTimes(1);
  expect(reload).not.toHaveBeenCalled();
});
