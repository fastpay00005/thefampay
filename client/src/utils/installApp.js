export async function triggerAppInstallOrDownload(apkDownloadUrl, showToast) {
  const cleanUrl = String(apkDownloadUrl || '').trim();
  if (cleanUrl) {
    window.open(cleanUrl, '_blank', 'noopener,noreferrer');
    return true;
  }

  const deferred = typeof window !== 'undefined' ? window.__fampayInstallPrompt : null;
  if (deferred) {
    try {
      await deferred.prompt();
      const choice = await deferred.userChoice;
      window.__fampayInstallPrompt = null;
      if (choice?.outcome === 'accepted') {
        localStorage.setItem('fampay_app_installed', '1');
        showToast?.('Installing official app...', 'success');
        return true;
      }
      return false;
    } catch {
      // fall through to manual guide
    }
  }

  const isStandalone =
    typeof window !== 'undefined' &&
    (window.matchMedia?.('(display-mode: standalone)')?.matches || window.navigator?.standalone === true);
  if (isStandalone) {
    showToast?.('The FamPay App is already installed on your device!', 'success');
    return true;
  }

  showToast?.('Tap browser menu (⋮ or Share) → "Add to Home Screen" to install!', 'info');
  return false;
}

