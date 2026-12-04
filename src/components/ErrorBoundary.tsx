import React from 'react';

interface ErrorBoundaryState {
  hasError: boolean;
  errorMessage: string;
}

export class ErrorBoundary extends React.Component<
  { children: React.ReactNode },
  ErrorBoundaryState
> {
  constructor(props: { children: React.ReactNode }) {
    super(props);
    this.state = { hasError: false, errorMessage: '' };
  }

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return {
      hasError: true,
      errorMessage: error.message || 'Lỗi không xác định',
    };
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen bg-[#0d0b0e] text-[#f2e6cf] flex items-center justify-center p-6">
          <div className="max-w-md w-full border border-[#8f6c3d] bg-[#161117] p-6 text-center shadow-2xl">
            <h2 className="font-souls text-xl font-bold uppercase tracking-wider text-[#f5c76e]">
              Đã xảy ra lỗi hệ thống
            </h2>
            <p className="mt-2 text-xs text-[#cfc0a8] break-words">
              {this.state.errorMessage}
            </p>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="mt-4 px-5 py-2.5 border border-[#d49642] bg-[#2e1a15] text-[#ffe8c2] text-xs font-bold uppercase tracking-wider cursor-pointer"
            >
              Tải lại trò chơi
            </button>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}
