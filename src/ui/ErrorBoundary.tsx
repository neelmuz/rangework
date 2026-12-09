import { Component, type ReactNode } from 'react';
import layout from './layout.module.css';

interface Props {
  children: ReactNode;
}

/** Catches a render error so the tab bar stays and the user can reload or back up. */
export class ErrorBoundary extends Component<Props, { failed: boolean }> {
  state = { failed: false };

  static getDerivedStateFromError() {
    return { failed: true };
  }

  componentDidCatch(error: unknown) {
    console.error(error);
  }

  render() {
    if (!this.state.failed) return this.props.children;
    return (
      <div className={layout.page} role="alert">
        <h1>Something went wrong</h1>
        <p>
          Your data is still on this device. Reload the app. If this keeps happening, save
          a backup first.
        </p>
        <div className={layout.actions}>
          <button type="button" onClick={() => window.location.reload()}>
            Reload
          </button>
          <a href="#/settings/data" className={layout.linkRow}>
            Back up in Settings
          </a>
        </div>
      </div>
    );
  }
}
