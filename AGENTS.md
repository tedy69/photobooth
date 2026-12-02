# Photobooth frontend

- Use the semantic tokens in `app/tokens.css` with Tailwind CSS v4 and the Radix-based shadcn components under `components/ui`.
- Use Lucide icons with accessible names and respect reduced-motion preferences in Motion.
- Keep canonical documents, local persistence, capture, and export behavior in the existing domain modules. Use targeted CSS for Fabric dimensions and photographic geometry.
- Verify the public site and workspace routes independently. Follow `DESIGN.md` and `docs/UI_REDESIGN.md` for current interaction conventions.

<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->
