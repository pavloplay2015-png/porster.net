import React from 'react';

interface State {
  hasError: boolean;
  message: string;
}

export class ErrorBoundary extends React.Component<{ children: React.ReactNode }, State> {
  constructor(props: { children: React.ReactNode }) {
    super(props);
    this.state = { hasError: false, message: '' };
  }

  static getDerivedStateFromError(error: Error): State {
    return { hasError: true, message: error.message || 'An unexpected error occurred.' };
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen bg-[var(--p-canvas)] text-[var(--p-text)] flex items-center justify-center p-6">
          <div className="max-w-md w-full bg-[var(--p-surface)] border border-[var(--p-border)] rounded-xl p-6 space-y-4">
            <h2 className="text-xl font-semibold">Something interrupted this view</h2>
            <p className="text-sm text-[var(--p-muted)] break-words">{this.state.message}</p>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="px-4 py-2 rounded-lg bg-[var(--p-accent)] hover:bg-[var(--p-accent-hover)] text-[var(--p-accent-fg)] text-sm font-medium transition-colors"
            >
              Reload Porster
            </button>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}
