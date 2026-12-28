import { Component, type ErrorInfo, type ReactNode } from 'react';
import { PageState } from './page-state';

interface Props {
  /** The app's icon, above the message. */
  mark?: ReactNode;
  title: string;
  description: string;
  retryLabel: string;
  children: ReactNode;
}

/**
 * The last net under an app: a screen that throws while drawing shows this instead of a white
 * screen. "Try again" draws it again, which helps when what failed was passing.
 */
export class AppErrorBoundary extends Component<Props, { failed: boolean; message: string }> {
  state = { failed: false, message: '' };

  // The error's own message is shown under the text: what went wrong, for a report of it.
  static getDerivedStateFromError(error: Error) {
    return { failed: true, message: error.message };
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    console.error('Screen failed', error, info.componentStack);
  }

  render() {
    if (!this.state.failed) return this.props.children;
    const { mark, title, description, retryLabel } = this.props;
    const { message } = this.state;
    return (
      <PageState
        mark={mark}
        title={title}
        text={message ? `${description}\n\n${message}` : description}
        action={{
          label: retryLabel,
          onPress: () => this.setState({ failed: false, message: '' }),
        }}
      />
    );
  }
}
