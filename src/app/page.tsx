import { EditorWorkspace } from "@/components/editor/EditorWorkspace";

/** Heavy client editor — not a link-prefetched instant nav target (Cache Components). */
export const instant = false;

export default function Home() {
  return (
    <main className="h-full min-h-0 overflow-hidden">
      <EditorWorkspace />
    </main>
  );
}