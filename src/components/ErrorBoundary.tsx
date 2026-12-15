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
    let readable = error.message || 'An unexpected error occurred.';
    try {
      const parsed = JSON.parse(error.message);
      if (parsed && typeof parsed.error === 'string') {
        readable = parsed.error;
      }
    } catch {
      // keep raw message
    }
    return { hasError: true, message: readable };
  }

  componentDidCatch(error: Error) {
    console.error('Application ErrorBoundary caught:', error);
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen bg-[#171717] text-[#F1EEE8] flex items-center justify-center p-6">
          <div className="max-w-lg w-full border border-[#373936] bg-[#222222] p-8 text-center space-y-5">
            <h1 className="font-display text-2xl font-bold uppercase tracking-[-0.02em] text-[#F1EEE8]">
              Something interrupted the archive
            </h1>
            <p className="text-sm text-[#A7A29E] leading-relaxed">{this.state.message}</p>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="px-5 py-2.5 bg-[#A6B49A] text-[#171717] font-mono text-xs font-semibold uppercase tracking-[0.14em] hover:bg-[#B9C5AE] transition-colors cursor-pointer"
            >
              Reload Journal
            </button>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
