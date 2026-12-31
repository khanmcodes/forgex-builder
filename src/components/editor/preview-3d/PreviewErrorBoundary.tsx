"use client";

import { Component, createContext, createRef, Fragment, type ReactNode } from "react";
import { RotateCcw } from "lucide-react";

import { setPreviewUnavailable } from "@/lib/previewExportBridge";

export const PreviewRecovery = createContext<(() => void) | null>(null);

type State = { failed: boolean; attempt: number };

/** Limit renderer and scene failures to the preview, including lost GPU contexts. */
export class PreviewErrorBoundary extends Component<{ children: ReactNode }, State> {
  state: State = { failed: false, attempt: 0 };
  private container = createRef<HTMLDivElement>();

  static getDerivedStateFromError() {
    return { failed: true };
  }

  componentDidCatch() { setPreviewUnavailable(true); }

  private onContextLost = (event: Event) => {
    event.preventDefault();
    setPreviewUnavailable(true);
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
          <div role="alert" className="h-full w-full cursor-auto overflow-y-auto overscroll-contain bg-bb-panel p-3 text-bb-text">
            <div className="mx-auto flex min-h-full max-w-64 flex-col items-center justify-center gap-2 text-center">
              <p className="text-sm font-semibold">3D preview unavailable</p>
              <p className="text-xs leading-relaxed text-bb-muted">
                The graphics renderer stopped. You can continue editing your sewing pattern.
              </p>
              <button type="button"
                onClick={() => { setPreviewUnavailable(false); this.setState(state => ({ failed: false, attempt: state.attempt + 1 })); }}
                className="bb-button bb-surface-button inline-flex min-h-10 w-full items-center justify-center gap-2 px-3 py-2 text-xs">
                <RotateCcw size={14} /> Retry 3D preview
              </button>
              <PreviewRecovery.Consumer>{continueIn2d => continueIn2d && (
                <button type="button" onClick={continueIn2d} className="bb-button bb-quiet block w-full px-3 py-2 text-xs">Continue in 2D</button>
              )}</PreviewRecovery.Consumer>
            </div>
          </div>
        ) : (
          <Fragment key={this.state.attempt}>{this.props.children}</Fragment>
        )}
      </div>
    );
  }
}
