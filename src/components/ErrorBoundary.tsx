import React from 'react';
import { AlertTriangle, RotateCcw } from 'lucide-react';

interface ErrorBoundaryState {
  hasError: boolean;
  message: string;
}

export class ErrorBoundary extends React.Component<
  { children: React.ReactNode },
  ErrorBoundaryState
> {
  constructor(props: { children: React.ReactNode }) {
    super(props);
    this.state = { hasError: false, message: '' };
  }

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return {
      hasError: true,
      message: error?.message || 'Beklenmeyen bir hata oluştu.',
    };
  }

  componentDidCatch(error: Error): void {
    console.error('App ErrorBoundary caught:', error);
  }

  render(): React.ReactNode {
    if (this.state.hasError) {
      let friendly = this.state.message;
      try {
        const parsed = JSON.parse(this.state.message);
        if (parsed && typeof parsed.error === 'string') {
          friendly = `Bulut eşitleme hatası: ${parsed.error}`;
        }
      } catch {
        // non-JSON error
      }
      return (
        <div className="fixed inset-0 flex items-center justify-center bg-[#0a0e14] text-white p-4">
          <div className="w-full max-w-md rounded-2xl bg-neutral-900 border border-red-500/40 p-6 space-y-4 shadow-2xl">
            <div className="flex items-center gap-3 text-red-400">
              <AlertTriangle className="w-6 h-6 shrink-0" />
              <h2 className="font-display text-xl font-bold tracking-wide">BİR HATA OLUŞTU</h2>
            </div>
            <p className="text-xs text-neutral-300 leading-relaxed break-words">{friendly}</p>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="w-full flex items-center justify-center gap-2 py-2.5 rounded-xl bg-red-600 hover:bg-red-500 text-sm font-bold text-white cursor-pointer"
            >
              <RotateCcw className="w-4 h-4" />
              <span>Oyunu Yeniden Yükle</span>
            </button>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}
