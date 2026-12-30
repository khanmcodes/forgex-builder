"use client";

import { Component, createRef, Fragment, type ReactNode } from "react";
import { RotateCcw } from "lucide-react";

type State = { failed: boolean; attempt: number };

/** Limit renderer and scene failures to the preview, including lost GPU contexts. */
export class PreviewErrorBoundary extends Component<{ children: ReactNode }, State> {
  state: State = { failed: false, attempt: 0 };
  private container = createRef<HTMLDivElement>();

  static getDerivedStateFromError() {
    return { failed: true };
  }

  private onContextLost = (event: Event) => {
    event.preventDefault();
    this.setState({ failed: true });
  };

  componentDidMount() {
    this.container.current?.addEventListener("webglcontextlost", this.onContextLost, true);
  }

  componentWillUnmount() {
    this.container.current?.removeEventListener("webglcontextlost", this.onContextLost, true);
  }

  render() {
    return (
      <div ref={this.container} className="h-full w-full">
        {this.state.failed ? (
          <div role="alert" className="flex h-full w-full items-center justify-center p-5 text-bb-text">
            <div className="max-w-56 space-y-3 text-center">
              <p className="text-sm font-semibold">3D preview unavailable</p>
              <p className="text-xs leading-relaxed text-bb-muted">
                The graphics renderer stopped. You can continue editing your sewing pattern.
              </p>
              <button type="button"
                onClick={() => this.setState(state => ({ failed: false, attempt: state.attempt + 1 }))}
                className="bb-button bb-surface-button inline-flex items-center justify-center gap-2 px-3 py-2 text-xs">
                <RotateCcw size={14} /> Retry 3D preview
              </button>
            </div>
          </div>
        ) : (
          <Fragment key={this.state.attempt}>{this.props.children}</Fragment>
        )}
      </div>
    );
  }
}
