import React, { Component, ErrorInfo, ReactNode } from 'react';
import { AlertTriangle, RefreshCw, ChevronDown, ChevronUp } from 'lucide-react';

interface Props {
  children: ReactNode;
  fallbackTitle?: string;
  onReset?: () => void;
}

interface State {
  hasError: boolean;
  error: Error | null;
  errorInfo: ErrorInfo | null;
  showDetails: boolean;
}

export class ErrorBoundary extends Component<Props, State> {
  public state: State = {
    hasError: false,
    error: null,
    errorInfo: null,
    showDetails: false,
  };

  public static getDerivedStateFromError(error: Error): Partial<State> {
    return { hasError: true, error };
  }

  public componentDidCatch(error: Error, errorInfo: ErrorInfo) {
    console.error('[Admin Dashboard Error Boundary Caught Error]:', error, errorInfo);
    this.setState({ errorInfo });
  }

  private handleReset = () => {
    this.setState({ hasError: false, error: null, errorInfo: null });
    if (this.props.onReset) {
      this.props.onReset();
    }
  };

  private handleReload = () => {
    window.location.reload();
  };

  private toggleDetails = () => {
    this.setState((prev) => ({ showDetails: !prev.showDetails }));
  };

  public render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-[400px] flex items-center justify-center p-6">
          <div className="card max-w-xl w-full bg-sawah-card border border-sawah-border text-sawah-cream p-8 rounded-lg shadow-xl space-y-6">
            <div className="flex items-center gap-3 border-b border-sawah-border pb-4">
              <div className="p-2.5 bg-sawah-danger/20 rounded-full text-sawah-danger border border-sawah-danger/30">
                <AlertTriangle className="w-6 h-6" />
              </div>
              <div>
                <h2 className="text-2xl font-serif tracking-wide">
                  {this.props.fallbackTitle || 'Section Encountered an Error'}
                </h2>
                <p className="text-xs text-sawah-muted">
                  The dashboard caught an issue and prevented the screen from crashing.
                </p>
              </div>
            </div>

            <div className="p-3.5 bg-sawah-bg border border-sawah-border rounded text-xs text-sawah-cream/90 font-mono leading-relaxed break-words">
              <strong>Error:</strong> {this.state.error?.message || 'Unknown runtime error'}
            </div>

            <div className="flex flex-wrap items-center gap-3">
              <button
                type="button"
                onClick={this.handleReset}
                className="btn-primary flex items-center gap-2 text-xs"
              >
                <RefreshCw className="w-3.5 h-3.5" />
                <span>Try Again</span>
              </button>

              <button
                type="button"
                onClick={this.handleReload}
                className="btn-secondary text-xs"
              >
                Reload Dashboard
              </button>

              <button
                type="button"
                onClick={this.toggleDetails}
                className="ml-auto text-xs text-sawah-muted hover:text-sawah-cream flex items-center gap-1 transition-colors"
              >
                <span>{this.state.showDetails ? 'Hide Diagnostics' : 'Show Diagnostics'}</span>
                {this.state.showDetails ? (
                  <ChevronUp className="w-3.5 h-3.5" />
                ) : (
                  <ChevronDown className="w-3.5 h-3.5" />
                )}
              </button>
            </div>

            {this.state.showDetails && (
              <div className="mt-4 p-3 bg-sawah-sidebar border border-sawah-border rounded text-[11px] font-mono text-sawah-muted overflow-x-auto max-h-48 space-y-2">
                <div>
                  <strong className="text-sawah-cream">Stack Trace:</strong>
                  <pre className="mt-1 whitespace-pre-wrap">{this.state.error?.stack}</pre>
                </div>
                {this.state.errorInfo?.componentStack && (
                  <div>
                    <strong className="text-sawah-cream">Component Stack:</strong>
                    <pre className="mt-1 whitespace-pre-wrap">{this.state.errorInfo.componentStack}</pre>
                  </div>
                )}
              </div>
            )}
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
