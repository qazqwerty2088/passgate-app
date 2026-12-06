import { Component, type ErrorInfo, type ReactNode } from "react";
import { AlertTriangle, RotateCcw } from "lucide-react";

type Props = {
  children: ReactNode;
};

type State = {
  hasError: boolean;
  message: string;
};

export default class ErrorBoundary extends Component<Props, State> {
  override state: State = {
    hasError: false,
    message: "",
  };

  static getDerivedStateFromError(error: Error): State {
    return {
      hasError: true,
      message: error.message || "예기치 않은 오류가 발생했습니다.",
    };
  }

  override componentDidCatch(error: Error, info: ErrorInfo) {
    console.error("Application ErrorBoundary caught:", error, info);
  }

  private handleReset = () => {
    this.setState({ hasError: false, message: "" });
  };

  override render() {
    if (!this.state.hasError) {
      return this.props.children;
    }

    let friendlyDetail = this.state.message;
    try {
      const parsed = JSON.parse(this.state.message) as {
        error?: string;
        operationType?: string;
      };
      if (parsed && typeof parsed.error === "string") {
        friendlyDetail = parsed.error.includes(
          "Missing or insufficient permissions",
        )
          ? "계정 권한 확인 중 문제가 발생했습니다. 다시 로그인한 뒤 시도해 주세요."
          : parsed.error;
      }
    } catch {
      /* non-JSON error string */
    }

    return (
      <div className="min-h-screen flex items-center justify-center bg-canvas px-6 py-10">
        <div className="pg-card max-w-md w-full p-6 space-y-4 text-center">
          <div className="w-11 h-11 rounded-xl bg-danger-soft border border-danger-border flex items-center justify-center mx-auto">
            <AlertTriangle className="w-5 h-5 text-danger-ink" />
          </div>
          <div className="space-y-1.5">
            <h1 className="font-display text-lg font-bold text-ink">
              화면을 표시하는 중 문제가 발생했습니다
            </h1>
            <p className="font-kr text-xs text-ink-muted leading-relaxed">
              {friendlyDetail}
            </p>
          </div>
          <button
            type="button"
            onClick={this.handleReset}
            className="pg-btn-primary px-4 py-2.5 text-xs font-kr mx-auto"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            다시 시도하기
          </button>
        </div>
      </div>
    );
  }
}
