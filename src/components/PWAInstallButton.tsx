import React, { useState } from 'react';
import { Download, Smartphone } from 'lucide-react';
import { usePWAInstall } from '../shared/usePWAInstall';

export const PWAInstallButton: React.FC = () => {
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const [showIOSGuide, setShowIOSGuide] = useState(false);

  if (isInstalled) {
    return null;
  }

  if (isInstallable) {
    return (
      <button
        onClick={install}
        className="flex items-center gap-2 rounded-xl bg-gradient-to-r from-red-600 to-amber-600 px-4 py-2 text-sm font-bold text-white shadow-lg hover:from-red-500 hover:to-amber-500 transition border border-red-400/30"
      >
        <Download className="w-4 h-4" />
        Oyunu Yükle (PWA)
      </button>
    );
  }

  if (isIOS) {
    return (
      <>
        <button
          onClick={() => setShowIOSGuide(true)}
          className="flex items-center gap-2 rounded-xl border border-white/20 bg-black/40 px-3 py-2 text-xs font-semibold text-white hover:bg-white/10 transition"
        >
          <Smartphone className="w-4 h-4 text-red-500" />
          iOS'e Yükle
        </button>

        {showIOSGuide && (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4 backdrop-blur-sm">
            <div className="w-full max-w-sm rounded-2xl bg-neutral-900 border border-neutral-700 p-6 shadow-2xl text-white">
              <h3 className="text-lg font-bold text-red-500 flex items-center gap-2">
                <Smartphone className="w-5 h-5" /> iPhone / iPad Kurulumu
              </h3>
              <p className="mt-3 text-sm text-neutral-300 leading-relaxed">
                1. Safari araç çubuğundaki <strong className="text-white">Paylaş</strong> düğmesine dokunun.<br />
                2. Aşağı kaydırıp <strong className="text-white">Ana Ekrana Ekle</strong> seçeneğini seçin.
              </p>
              <button
                onClick={() => setShowIOSGuide(false)}
                className="mt-5 w-full rounded-xl bg-red-600 py-2.5 text-sm font-bold text-white hover:bg-red-500 transition shadow-lg"
              >
                Anladım
              </button>
            </div>
          </div>
        )}
      </>
    );
  }

  return null;
};
