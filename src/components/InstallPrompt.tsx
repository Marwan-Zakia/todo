'use client';

import { useEffect, useState } from 'react';
import { Download, Share, X } from 'lucide-react';

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>;
}

const DISMISS_KEY = 'install-dismissed-at';
const DISMISS_DAYS = 3;

type Mode = 'native' | 'ios' | 'android-manual';

/**
 * "Install this app" banner for mobile browsers.
 * - Chrome/Android: uses the native `beforeinstallprompt` so the Install button opens Chrome's install dialog.
 * - iOS Safari: has no install API, so we explain Share → Add to Home Screen.
 * Hidden when already running as an installed app, on desktop, or for a few days after being dismissed.
 */
export default function InstallPrompt() {
  const [mode, setMode] = useState<Mode | null>(null);
  const [deferred, setDeferred] = useState<BeforeInstallPromptEvent | null>(null);

  useEffect(() => {
    if ('serviceWorker' in navigator) {
      navigator.serviceWorker.register('/sw.js', { scope: '/', updateViaCache: 'none' }).catch(() => {});
    }

    const standalone =
      window.matchMedia('(display-mode: standalone)').matches ||
      (navigator as Navigator & { standalone?: boolean }).standalone === true;
    const ua = navigator.userAgent;
    const isIOS = /iPad|iPhone|iPod/.test(ua) || (ua.includes('Macintosh') && navigator.maxTouchPoints > 1);
    const isMobile = isIOS || /Android|Mobi/i.test(ua);
    const dismissedAt = Number(localStorage.getItem(DISMISS_KEY) ?? 0);
    const recentlyDismissed = Date.now() - dismissedAt < DISMISS_DAYS * 86_400_000;
    if (standalone || !isMobile || recentlyDismissed) return;

    const onPrompt = (e: Event) => {
      e.preventDefault();
      setDeferred(e as BeforeInstallPromptEvent);
      setMode('native');
    };
    const onInstalled = () => setMode(null);
    window.addEventListener('beforeinstallprompt', onPrompt);
    window.addEventListener('appinstalled', onInstalled);

    // iOS never fires beforeinstallprompt. On Android, if Chrome hasn't fired it after a moment
    // (e.g. not served over HTTPS), still show the banner with the manual menu instructions.
    const timer = window.setTimeout(() => setMode((m) => m ?? (isIOS ? 'ios' : 'android-manual')), isIOS ? 1200 : 3500);

    return () => {
      window.removeEventListener('beforeinstallprompt', onPrompt);
      window.removeEventListener('appinstalled', onInstalled);
      window.clearTimeout(timer);
    };
  }, []);

  if (!mode) return null;

  const dismiss = () => {
    localStorage.setItem(DISMISS_KEY, String(Date.now()));
    setMode(null);
  };

  const install = async () => {
    if (!deferred) return;
    await deferred.prompt();
    const { outcome } = await deferred.userChoice;
    setDeferred(null);
    if (outcome === 'accepted') setMode(null);
  };

  return (
    <aside className="install" role="dialog" aria-label="Install this app">
      <img src="/icon-192.png" alt="" />
      <div className="txt">
        <strong>Install this app on your phone</strong>
        {mode === 'native' && <span>Add Tasks to your home screen for quick, full-screen access.</span>}
        {mode === 'ios' && (
          <span>
            Tap <Share size={13} style={{ verticalAlign: '-2px' }} /> Share, then <b>Add to Home Screen</b>.
          </span>
        )}
        {mode === 'android-manual' && (
          <span>
            Open Chrome&apos;s <b>⋮</b> menu and tap <b>Add to Home screen</b>.
          </span>
        )}
      </div>
      {mode === 'native' && (
        <button id="install-app" className="btn btn-primary" onClick={install}>
          <Download size={16} /> Install
        </button>
      )}
      <button id="install-dismiss" className="close" onClick={dismiss} aria-label="Dismiss">
        <X size={14} />
      </button>
    </aside>
  );
}
