import { Component, type ErrorInfo, type ReactNode } from 'react';
import { useBirdStore } from '../store/useBirdStore';

interface Props {
  fallback: ReactNode;
  children: ReactNode;
}

interface State {
  hasError: boolean;
}

export class ModelErrorBoundary extends Component<Props, State> {
  state: State = { hasError: false };

  static getDerivedStateFromError(): State {
    return { hasError: true };
  }

  componentDidCatch(error: Error, _info: ErrorInfo): void {
    console.warn(
      '[ModelErrorBoundary] GLB model unavailable, falling back to whitebox bird:',
      error.message
    );
    useBirdStore.getState().setModelMode('whitebox');
  }

  render(): ReactNode {
    if (this.state.hasError) {
      return this.props.fallback;
    }
    return this.props.children;
  }
}
