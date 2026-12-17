/**
 * Recover once from a stale/missing Vite lazy chunk.
 * GitHub Pages replaces the previous release directory, so an older open tab
 * can request a hashed chunk that is no longer published. Refresh the service
 * worker and app shell once; a second failure is reported normally.
 */
export async function recoverableLazyImport<T>(
  load: () => Promise<T>,
  moduleKey: string,
): Promise<T> {
  const recoveryKey = `studyspace:lazy-import-recovery:${moduleKey}`;

  try {
    const loaded = await load();
    try { window.sessionStorage.removeItem(recoveryKey); } catch { /* Storage may be blocked. */ }
    return loaded;
  } catch (error) {
    let alreadyRetried = false;
    try {
      alreadyRetried = window.sessionStorage.getItem(recoveryKey) === "1";
    } catch {
      alreadyRetried = true;
    }
    if (alreadyRetried) throw error;

    try {
      window.sessionStorage.setItem(recoveryKey, "1");
    } catch {
      throw error;
    }

    try {
      const registration = await navigator.serviceWorker?.getRegistration();
      await registration?.update();
    } catch {
      // Continue to the one recovery reload if the update check is unavailable.
    }

    const recoveryUrl = new URL(window.location.href);
    recoveryUrl.searchParams.set("__ss_chunk_recovery", moduleKey);
    window.location.replace(recoveryUrl.toString());

    // Navigation replaces this document; avoid briefly rendering the fatal boundary.
    return new Promise<T>(() => {});
  }
}
