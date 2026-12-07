import dynamic from "next/dynamic";
import { Suspense } from "react";

const EditorWorkspace = dynamic(
  () =>
    import("@/components/editor/EditorWorkspace").then((m) => m.EditorWorkspace),
  {
    loading: () => (
      <div className="flex h-full min-h-0 items-center justify-center bg-bb-bg text-bb-muted">
        Loading editor…
      </div>
    ),
  },
);

/** Heavy client editor — not a link-prefetched instant nav target (Cache Components). */
export const instant = false;

export default function Home() {
  return (
    <main className="h-full min-h-0 overflow-hidden">
      <Suspense
        fallback={
          <div className="flex h-full items-center justify-center bg-bb-bg text-bb-muted">
            Loading editor…
          </div>
        }
      >
        <EditorWorkspace />
      </Suspense>
    </main>
  );
}