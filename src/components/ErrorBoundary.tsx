import { Component, type ErrorInfo, type ReactNode } from 'react';

export interface ErrorBoundaryProps {
  readonly children: ReactNode;
  readonly onReset?: () => void;
}

interface ErrorBoundaryState {
  readonly hasError: boolean;
  readonly errorMessage: string | null;
}

export class ErrorBoundary extends Component<ErrorBoundaryProps, ErrorBoundaryState> {
  public override state: ErrorBoundaryState = {
    hasError: false,
    errorMessage: null,
  };

  public static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return {
      hasError: true,
      errorMessage: error.message || 'An unexpected error occurred.',
    };
  }

  public override componentDidCatch(error: Error, errorInfo: ErrorInfo): void {
    console.error('Uncaught render error in Bookmarks Cards:', error, errorInfo);
  }

  private handleReload = (): void => {
    this.setState({ hasError: false, errorMessage: null });
    if (this.props.onReset) {
      this.props.onReset();
    } else {
      window.location.reload();
    }
  };

  public override render(): ReactNode {
    if (!this.state.hasError) {
      return this.props.children;
    }

    return (
      <div
        role="alert"
        className="flex min-h-[60vh] flex-col items-center justify-center bg-page-bg p-[24px] text-center text-card-text"
      >
        <div className="max-w-[420px] rounded-[8px] border border-card-border bg-card-bg px-[22px] py-[20px] shadow-lg">
          <h1 className="m-0 font-heading text-[16px] leading-[22px] font-semibold text-header-text">
            Something went wrong
          </h1>
          <p className="mt-[8px] mb-0 font-body text-[12px] leading-[18px] text-text-muted">
            {this.state.errorMessage ?? 'Bookmarks Cards encountered an unexpected error.'}
          </p>
          <button
            type="button"
            onClick={this.handleReload}
            className="mt-[14px] cursor-pointer rounded-[5px] border border-card-border bg-highlight px-[14px] py-[6px] font-heading text-[12px] font-semibold text-key-text hover:bg-key-hover-bg hover:text-key-hover-text"
          >
            Reload
          </button>
        </div>
      </div>
    );
  }
}
