import { Component } from 'react';
import { AlertTriangle, RefreshCw } from 'lucide-react';

/**
 * Global React Error Boundary.
 * Catches render-time errors and shows a recovery UI instead of a blank page.
 */
export default class ErrorBoundary extends Component {
  constructor(props) {
    super(props);
    this.state = { hasError: false, error: null };
  }

  static getDerivedStateFromError(error) {
    return { hasError: true, error };
  }

  componentDidCatch(error, info) {
    // eslint-disable-next-line no-console
    console.error('[ErrorBoundary]', error, info?.componentStack);
  }

  handleReset = () => {
    this.setState({ hasError: false, error: null });
  };

  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen flex items-center justify-center bg-[var(--background)] px-6">
          <div className="max-w-md w-full text-center space-y-6">
            <div className="mx-auto w-16 h-16 rounded-2xl bg-red-500/10 flex items-center justify-center">
              <AlertTriangle size={32} className="text-red-400" />
            </div>

            <div>
              <h1 className="text-2xl font-bold text-[var(--text)] mb-2">Something went wrong</h1>
              <p className="text-sm text-[var(--text-muted)]">
                An unexpected error occurred. You can try refreshing the page or going back.
              </p>
            </div>

            {this.state.error?.message && (
              <pre className="text-xs text-left text-red-400 bg-red-500/5 border border-red-500/20 rounded-xl p-4 overflow-x-auto max-h-32">
                {this.state.error.message}
              </pre>
            )}

            <div className="flex items-center justify-center gap-3">
              <button
                onClick={this.handleReset}
                className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-semibold text-white bg-[var(--primary)] rounded-xl hover:opacity-90 transition-opacity"
              >
                <RefreshCw size={16} /> Try Again
              </button>
              <button
                onClick={() => (window.location.href = '/')}
                className="px-5 py-2.5 text-sm font-medium text-[var(--text-secondary)] bg-[var(--glass-bg)] border border-[var(--glass-border)] rounded-xl hover:border-[var(--primary)]/40 transition-all"
              >
                Go Home
              </button>
            </div>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
