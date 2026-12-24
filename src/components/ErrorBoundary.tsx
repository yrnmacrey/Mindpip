import React from 'react';
import { MindpipWordmark } from './MindpipWordmark';

interface State {
  hasError: boolean;
  message: string;
}

export class ErrorBoundary extends React.Component<{ children: React.ReactNode }, State> {
  state: State = { hasError: false, message: '' };

  static getDerivedStateFromError(error: Error): State {
    return {
      hasError: true,
      message: error?.message || 'An unexpected rendering error occurred.',
    };
  }

  componentDidCatch(error: Error) {
    console.error('TradeMind ErrorBoundary:', error);
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen mp-doodle-bg mp-text flex items-center justify-center p-6">
          <div className="max-w-lg w-full mp-surface border mp-border rounded-2xl p-9 space-y-5 mp-shadow">
            <MindpipWordmark size="md" />
            <div className="space-y-2">
              <h1 className="text-xl font-semibold">Something interrupted the workspace</h1>
              <p className="text-sm mp-muted leading-relaxed">
                Your saved journal records in the database are unaffected. You can reload the application to continue.
              </p>
              {this.state.message && (
                <pre className="mt-3 p-3.5 text-xs font-mono mp-surface-2 rounded-xl overflow-x-auto max-h-40 whitespace-pre-wrap break-words">
                  {this.state.message.slice(0, 600)}
                </pre>
              )}
            </div>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="px-4 py-2.5 text-sm font-medium rounded-xl mp-surface-2 hover:opacity-90 transition-opacity cursor-pointer"
            >
              Reload workspace
            </button>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}
