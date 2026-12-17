import { Component, type ErrorInfo, type ReactNode } from 'react';

export interface ErrorBoundaryProps {
  children: ReactNode;
  /** Shown instead of the children after they threw while rendering. */
  fallback: (error: Error, reset: () => void) => ReactNode;
  /** A change clears a caught error, e.g. when the user opens another page. */
  resetKey?: unknown;
  /**
   * Called once per caught error, with React's component stack. React logs the error itself too;
   * use this to add where it happened (which page or widget).
   */
  onError?: (error: Error, componentStack: string) => void;
}

interface State {
  error: Error | null;
  resetKey: unknown;
}

/**
 * Keeps a render error inside its part of the window: the children are swapped for `fallback`
 * and the rest keeps working. React itself already logs the error with `console.error`.
 */
export class ErrorBoundary extends Component<ErrorBoundaryProps, State> {
  override state: State = { error: null, resetKey: this.props.resetKey };

  static getDerivedStateFromError(error: unknown): Partial<State> {
    return { error: toError(error) };
  }

  static getDerivedStateFromProps(props: ErrorBoundaryProps, state: State): Partial<State> | null {
    return props.resetKey === state.resetKey ? null : { error: null, resetKey: props.resetKey };
  }

  override componentDidCatch(error: unknown, info: ErrorInfo): void {
    this.props.onError?.(toError(error), info.componentStack ?? '');
  }

  reset = (): void => {
    this.setState({ error: null });
  };

  override render(): ReactNode {
    return this.state.error
      ? this.props.fallback(this.state.error, this.reset)
      : this.props.children;
  }
}

function toError(value: unknown): Error {
  return value instanceof Error ? value : new Error(String(value));
}
