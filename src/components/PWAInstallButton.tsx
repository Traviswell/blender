import React, { useState } from 'react';
import { Download, Smartphone, X } from 'lucide-react';
import { usePWAInstall } from '../hooks/usePWAInstall';

export const PWAInstallButton: React.FC = () => {
  const { isInstallable, isInstalled, isAndroid, isIOS, install } = usePWAInstall();
  const [showGuide, setShowGuide] = useState(false);

  if (isInstalled) {
    return null;
  }

  if (isInstallable) {
    return (
      <button
        type="button"
        onClick={install}
        className="flex min-h-[40px] items-center gap-1.5 rounded-xl bg-[#e87d0d] px-3 py-1.5 text-xs font-semibold text-zinc-950 transition-transform active:scale-95 whitespace-nowrap shrink-0"
      >
        <Download className="h-3.5 w-3.5" />
        <span>Install Android App</span>
      </button>
    );
  }

  return (
    <>
      <button
        type="button"
        onClick={() => setShowGuide(true)}
        className="flex min-h-[40px] items-center gap-1.5 rounded-xl bg-zinc-800 px-3 py-1.5 text-xs font-medium text-zinc-100 hover:bg-zinc-700 transition-colors whitespace-nowrap shrink-0"
      >
        <Smartphone className="h-3.5 w-3.5 text-[#e87d0d]" />
        <span>Android App</span>
      </button>

      {showGuide && (
        <div
          className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/75 p-4"
          onClick={() => setShowGuide(false)}
        >
          <div
            className="w-full max-w-sm rounded-3xl border border-zinc-800 bg-[#1e1e22] p-5 text-zinc-100 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between">
              <h3 className="text-base font-semibold">Install on Android</h3>
              <button
                type="button"
                onClick={() => setShowGuide(false)}
                aria-label="Close install guide"
                className="flex h-11 w-11 items-center justify-center rounded-xl text-zinc-400 hover:bg-zinc-800 hover:text-zinc-100"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            {isIOS ? (
              <p className="mt-3 text-sm leading-relaxed text-zinc-300">
                This mobile 3D studio is optimized for Android Chrome. On Safari, tap Share and
                choose Add to Home Screen.
              </p>
            ) : (
              <div className="mt-3 space-y-2.5 text-sm leading-relaxed text-zinc-300">
                <p>
                  {isAndroid
                    ? 'Open this page in Chrome on Android and tap the browser menu (⋮) → Install app / Add to Home screen for fullscreen standalone 3D sculpting.'
                    : 'Open this studio URL in Chrome on your Android phone or tablet and tap Install app to launch it as a standalone Android app with offline support.'}
                </p>
                <p className="text-xs text-zinc-400">
                  Touch gestures: 1-finger drag orbits, 2-finger pinch zooms &amp; pans, tap any
                  mesh to select, and drag gizmo handles to move, rotate, or scale.
                </p>
              </div>
            )}
            <button
              type="button"
              onClick={() => setShowGuide(false)}
              className="mt-5 min-h-[44px] w-full rounded-xl bg-[#e87d0d] py-2.5 text-sm font-semibold text-zinc-950"
            >
              Got It
            </button>
          </div>
        </div>
      )}
    </>
  );
};
