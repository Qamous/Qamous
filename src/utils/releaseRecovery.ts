// A tab can still run an older bundle after Cloudflare switches its asset manifest.
// Check the old entry itself so offline failures and errors in current code keep their normal handling.
export function installReleaseRecovery(reload = () => window.location.reload()) {
  const entry = document.querySelector<HTMLScriptElement>('script[type="module"][src]')?.src;
  if (!entry || new URL(entry).origin !== location.origin) return;
  let checking = false;
  let attempted = false;
  const recover = async () => {
    const page = location.href;
    if (checking || attempted || !navigator.onLine ||
        !/^\/(?:$|(?:word|browse|search|advanced-search|feeling-lucky|about|contributors)(?:\/|$))/.test(location.pathname)) return;
    checking = true;
    try {
      if (sessionStorage.getItem('qamous-retired-entry') === entry) return;
      const response = await fetch(entry, {method:'HEAD', cache:'no-store', redirect:'error'});
      if ((response.status !== 404 && response.status !== 410) || location.href !== page) return;
      const fields = document.querySelectorAll<HTMLInputElement | HTMLTextAreaElement>(
        'textarea, input:not([type]), input[type="text"], input[type="search"], input[type="email"], input[type="password"]'
      );
      // React may update defaultValue together with value for a controlled input.
      if (Array.from(fields).some(field => field.value.length > 0)) return;
      sessionStorage.setItem('qamous-retired-entry',entry);
      attempted = true;
      reload();
    } catch {
      // A network failure or disabled storage cannot establish a safe retry.
    } finally {
      checking = false;
    }
  };
  window.addEventListener('vite:preloadError', recover);
  return () => window.removeEventListener('vite:preloadError', recover);
}
