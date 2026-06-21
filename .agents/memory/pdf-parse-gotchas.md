---
name: pdf-parse Node.js gotchas
description: Two crashes when using pdf-parse in a Node.js/esbuild server; how to avoid both
---

## Problem 1 — pdf-parse v2 (pdfjs-dist v4) requires DOMMatrix at module load

`pdf-parse@2.x` bundles `pdfjs-dist@4.x` which runs `const SCALE_MATRIX = new DOMMatrix()` at the top level of `pdf.mjs`. This throws `ReferenceError: DOMMatrix is not defined` when the module is first evaluated in Node.js (DOMMatrix is a browser-only API).

**Fix:** Use `pdf-parse@1.1.1` (the last stable v1 release, uses pdfjs-dist v1 which has no browser dependencies).

## Problem 2 — pdf-parse v1 index.js reads a test PDF at module load

`pdf-parse@1.1.1/index.js` calls `fs.readFileSync('./test/data/05-versions-space.pdf')` unconditionally at line 15. When loaded from a bundled output (esbuild CJS), the cwd is not the pdf-parse package root, so the file can't be found — throws ENOENT.

**Fix:** Import the implementation directly, skipping index.js:
```typescript
const pdfParse = require("pdf-parse/lib/pdf-parse") as (buf: Buffer) => Promise<{ text: string }>;
```

## Notes
- `@types/mammoth` does not exist on npm — skip it; mammoth ships its own types.
- `@types/pdf-parse` does not exist — use a manual cast as shown above.
- mammoth import works normally: `import mammoth from "mammoth"`.

**Why:** Both issues happen because pdf-parse runs side effects at import time, which breaks in bundled server environments. The `lib/pdf-parse.js` path is the pure function with no side effects.

**How to apply:** Whenever adding PDF text extraction to any api-server route, always require `pdf-parse/lib/pdf-parse`, never the package root.
