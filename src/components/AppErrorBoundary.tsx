import React from 'react';
import { RefreshCw, ShieldAlert } from 'lucide-react';

interface AppErrorBoundaryProps {
  children: React.ReactNode;
}

interface AppErrorBoundaryState {
  hasError: boolean;
  recoveryAttempts: number;
  resetKey: number;
  lastErrorText: string | null;
}

/**
 * Global React ErrorBoundary with automatic silent self-recovery.
 * Attempts up to 2 automatic workspace resets before falling back to a manual reset screen.
 */
export class AppErrorBoundary extends React.Component<
  AppErrorBoundaryProps,
  AppErrorBoundaryState
> {
  private autoRetryTimer: number | null = null;
  private lastCrashTimestamp = 0;

  constructor(props: AppErrorBoundaryProps) {
    super(props);
    this.state = {
      hasError: false,
      recoveryAttempts: 0,
      resetKey: 0,
      lastErrorText: null,
    };
  }

  static getDerivedStateFromError(error: Error): Partial<AppErrorBoundaryState> {
    return {
      hasError: true,
      lastErrorText: error?.message || 'Terjadi gangguan runtime pada antarmuka studio.',
    };
  }

  componentDidCatch(error: Error): void {
    const now = Date.now();
    const withinBurstWindow = now - this.lastCrashTimestamp < 6000;
    this.lastCrashTimestamp = now;

    const nextAttempts = withinBurstWindow ? this.state.recoveryAttempts + 1 : 1;

    if (nextAttempts <= 2) {
      // Automatically repair & remount workspace seamlessly
      if (this.autoRetryTimer !== null) {
        window.clearTimeout(this.autoRetryTimer);
      }
      this.autoRetryTimer = window.setTimeout(() => {
        this.setState((prev) => ({
          hasError: false,
          recoveryAttempts: nextAttempts,
          resetKey: prev.resetKey + 1,
          lastErrorText: null,
        }));
      }, 120);
    } else {
      console.error('Persistent studio render error:', error);
      this.setState({ recoveryAttempts: nextAttempts });
    }
  }

  componentWillUnmount(): void {
    if (this.autoRetryTimer !== null) {
      window.clearTimeout(this.autoRetryTimer);
    }
  }

  private handleManualReset = () => {
    this.setState((prev) => ({
      hasError: false,
      recoveryAttempts: 0,
      resetKey: prev.resetKey + 1,
      lastErrorText: null,
    }));
  };

  render() {
    if (this.state.hasError && this.state.recoveryAttempts > 2) {
      return (
        <div className="min-h-screen flex items-center justify-center bg-[#080A0F] px-6 text-[#E6E9EF]">
          <div className="max-w-md w-full rounded-xl border border-[#242B38] bg-[#121620] p-7 text-center shadow-2xl">
            <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-lg border border-[#E59A2E]/40 bg-[#E59A2E]/10 text-[#E59A2E]">
              <ShieldAlert className="h-6 w-6" aria-hidden="true" />
            </div>
            <h1 className="mt-4 font-display text-lg font-bold text-[#F8FAFC]">
              Pemulihan Sesi BANGKEY AUDIT
            </h1>
            <p className="mt-2 text-xs leading-relaxed text-[#9CA3AF]">
              Terjadi gangguan berulang pada modul audio browser. Klik tombol di bawah untuk memulihkan studio ke kondisi bersih.
            </p>
            {this.state.lastErrorText && (
              <p className="mt-3 rounded border border-[#242B38] bg-[#080A0F] px-3 py-2 font-mono text-[11px] text-[#F87171]">
                {this.state.lastErrorText}
              </p>
            )}
            <button
              type="button"
              onClick={this.handleManualReset}
              className="mt-5 inline-flex items-center gap-2 rounded-md bg-gradient-to-b from-[#F59E0B] to-[#D97706] px-5 py-2.5 text-xs font-semibold text-[#080A0F] transition-transform hover:brightness-105 active:scale-[0.98]"
            >
              <RefreshCw className="h-4 w-4" aria-hidden="true" />
              <span>Pulihkan Studio Sekarang</span>
            </button>
          </div>
        </div>
      );
    }

    if (this.state.hasError) {
      return (
        <div className="min-h-screen flex items-center justify-center bg-[#080A0F] text-[#9CA3AF] text-xs font-mono">
          Memulihkan modul studio secara otomatis...
        </div>
      );
    }

    return <React.Fragment key={this.state.resetKey}>{this.props.children}</React.Fragment>;
  }
}
