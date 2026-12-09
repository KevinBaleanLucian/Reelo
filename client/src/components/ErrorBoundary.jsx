import { Component } from 'react';
import Button from './Button.jsx';
import './ErrorBoundary.css';

class ErrorBoundary extends Component {
  state = { failed: false, error: null, componentStack: '' };

  static getDerivedStateFromError(error) {
    return { failed: true, error };
  }

  componentDidCatch(error, info) {
    console.error('Unexpected error:', error, info.componentStack);
    if (import.meta.env.DEV) {
      this.setState({ componentStack: info.componentStack ?? '' });
    }
  }

  render() {
    if (!this.state.failed) {
      return this.props.children;
    }

    const { error, componentStack } = this.state;

    return (
      <div className="error-boundary">
        <p className="eyebrow">Something went wrong</p>
        <h1 className="error-boundary__title">The page hit an unexpected error</h1>
        <p className="error-boundary__text">
          Reloading usually fixes it. If it keeps happening, come back a bit later.
        </p>
        <Button onClick={() => window.location.reload()}>Reload the page</Button>

        {import.meta.env.DEV && error && (
          <pre className="error-boundary__details">
            {String(error?.message ?? error)}
            {'\n\n'}
            {componentStack.trim().split('\n').slice(0, 8).join('\n')}
          </pre>
        )}
      </div>
    );
  }
}

export default ErrorBoundary;