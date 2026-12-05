import React from 'react';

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

  static getDerivedStateFromError(error: unknown): ErrorBoundaryState {
    return {
      hasError: true,
      message: error instanceof Error ? error.message : 'Unexpected application error.',
    };
  }

  componentDidCatch(error: unknown, info: React.ErrorInfo): void {
    console.error('Studio ErrorBoundary caught error:', error, info);
  }

  render(): React.ReactNode {
    if (this.state.hasError) {
      return (
        <div className="flex h-[100dvh] w-screen flex-col items-center justify-center bg-[#161618] p-6 text-center text-zinc-100">
          <div className="max-w-md space-y-3 rounded-2xl border border-zinc-800 bg-[#1e1e22] p-5 shadow-2xl">
            <h1 className="text-sm font-semibold text-zinc-100">
              Something interrupted your 3D studio session
            </h1>
            <p className="text-xs text-zinc-400">
              Your local scene is preserved. Reload to resume editing and animating.
            </p>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="min-h-[40px] rounded-xl bg-[#e87d0d] px-4 text-xs font-semibold text-zinc-950 hover:bg-[#f58c1f]"
            >
              Reload Studio
            </button>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}
