# Forgex Builder

Main editing workspace UI built with **Next.js** and **Tailwind CSS**.

## Run locally

```bash
npm install
npm run dev
```

Open [http://localhost:3000](http://localhost:3000).

## Structure

- `src/components/editor/` — workspace shell, header, sewing pattern panel, 3D preview, design sidebar
- `src/app/page.tsx` — mounts `EditorWorkspace`

Interactive controls (layout mode, tools, units, layers visibility, fabric swatches, tabs) are wired for the next iteration of editor logic.