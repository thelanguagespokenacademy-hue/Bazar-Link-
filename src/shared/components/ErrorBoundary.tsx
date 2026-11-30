import { Component, ErrorInfo, ReactNode } from 'react';

interface Props {
  children: ReactNode;
  dark?: boolean;
}

interface State {
  hasError: boolean;
  message: string;
}

export class ErrorBoundary extends Component<Props, State> {
  public state: State = {
    hasError: false,
    message: '',
  };

  public static getDerivedStateFromError(error: Error): State {
    return {
      hasError: true,
      message: error.message || 'An unexpected error occurred.',
    };
  }

  public componentDidCatch(error: Error, errorInfo: ErrorInfo) {
    console.error('Uncaught application error:', error, errorInfo);
  }

  public render() {
    if (this.state.hasError) {
      let parsedError = this.state.message;
      try {
        const json = JSON.parse(this.state.message);
        if (json?.error) {
          parsedError = `${json.error} (${json.operationType || 'operation'} on ${json.path || 'database'})`;
        }
      } catch {
        // Keep plain string message
      }

      const dark = this.props.dark;

      return (
        <div
          className={`min-h-screen flex items-center justify-center p-6 ${
            dark ? 'bg-zinc-950 text-zinc-100' : 'bg-[#FAFAFA] text-zinc-900'
          }`}
        >
          <div
            className={`max-w-lg w-full rounded-2xl border p-8 ${
              dark
                ? 'bg-zinc-900 border-zinc-800'
                : 'bg-white border-zinc-200 shadow-sm'
            }`}
          >
            <p
              className={`text-xs font-medium uppercase tracking-wider mb-2 ${
                dark ? 'text-indigo-400' : 'text-zinc-500'
              }`}
            >
              System Notice
            </p>
            <h1 className="text-2xl font-semibold mb-3">
              Unable to complete this action
            </h1>
            <p
              className={`text-sm leading-relaxed mb-6 break-words ${
                dark ? 'text-zinc-400' : 'text-zinc-600'
              }`}
            >
              {parsedError}
            </p>
            <div className="flex flex-wrap items-center gap-3">
              <button
                type="button"
                onClick={() => this.setState({ hasError: false, message: '' })}
                className={`px-5 py-2.5 text-sm font-medium rounded-xl transition-colors cursor-pointer ${
                  dark
                    ? 'bg-indigo-600 text-white hover:bg-indigo-500'
                    : 'bg-zinc-900 text-white hover:bg-zinc-800'
                }`}
              >
                Try Again
              </button>
              <button
                type="button"
                onClick={() => window.location.reload()}
                className={`px-4 py-2.5 text-sm font-medium rounded-xl border transition-colors cursor-pointer ${
                  dark
                    ? 'border-zinc-700 text-zinc-300 hover:bg-zinc-800'
                    : 'border-zinc-300 text-zinc-700 hover:bg-zinc-100'
                }`}
              >
                Reload Page
              </button>
            </div>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
