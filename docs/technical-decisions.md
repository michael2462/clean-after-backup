# Technical Decisions (MVP, first pass)

## Why Node + Express, not Tauri + Rust
Tauri requires a Rust toolchain + MSVC build tools on Windows (~3 GB, longer first build). The primary value we need to validate in the first pass is the **transfer + organize + verify** pipeline, not a native window. Node + Express gives us:
- streaming multipart parsing via `busboy`;
- incremental SHA-256 via `crypto.createHash`;
- atomic JSON writes via `fs.rename`;
- no native build chain.

The receiver, organizer, dedupe, verifier, sessionStore, and reporting modules are pure functions / pure classes with no Express imports, so they will move into a Tauri (Rust or sidecar) shell without rewrites.

## Why JSON files for storage, not SQLite
Each session is small (a few KB) and read whole. Easier to debug, no native deps, the file *is* the report. The `sessionStore` abstraction gates all access — when we need queries across many sessions or large histories, we can implement the same interface over SQLite without touching routes or transfer logic.

> TODO: consider migrating to SQLite once we need search, filtering across many backup sessions, or large history views.

## Why polling, not SSE/WebSocket
A 1-second poll of `GET /api/session/:id` is sufficient at MVP scale (single user, single device, dozens to low hundreds of files per session). It also keeps the server simple. SSE is a low-friction upgrade later.

## Why per-file (not byte-level) progress in the UI
Byte-level progress on the receiver side is honest (we know how many bytes we've written) but on the UI side it would require either a streaming `GET /api/session/:id` or SSE. Per-file counters (current file, completed, verified, failed) tell the user enough and never lie. **We do not fabricate byte percentages.**

## Why a five-step verification chain
A naïve "checksum matched on upload" check leaves three failure modes hidden:
1. Bytes were correct on the wire but corrupted on disk write (rare but real with bad SSDs).
2. The dedupe rename clobbered an existing file by accident.
3. Subsequent writes (background app, antivirus) altered the file before we considered it safe.

Re-hashing on disk after the move catches all three. Until that fifth step succeeds, the UI must never say "safe to delete".

## Why a token, not auth
LAN-trust is the threat model we're solving for in the MVP. A per-session opaque token defeats casual same-LAN attackers (someone scanning `/api/*`) without forcing the user through anything. Real device pairing (mutual key exchange) is on the TODO list.

## Why CORS is dev-only
The iOS app makes native HTTP calls — CORS does not apply. The browser-based mock uploader runs at `http://localhost:5174` and needs CORS to talk to `http://localhost:8787`. The dev CORS allow-list is hard-coded to those origins.

## Why we don't claim source detection accuracy
"Likely from WhatsApp" can only be guessed from filename patterns, EXIF gaps, dimensions, and directory metadata — all heuristics. The MVP uses reliable categories only (`photos`, `videos`, `screenshots`, `screen-recordings`, `large-files`, `unknown`) and explicitly labels approximate categories with `Likely …` when we eventually add them.

## Folder structure: Option A as default
`Year / Month / Category` is the structure most users intuitively understand and the structure that matches "what was I doing in May?" recall. Option B (flat by category) is supported in code as an alternative `OrganizerStrategy`.

## Engineering guardrails
- `strict: true`, `noUncheckedIndexedAccess`, `exactOptionalPropertyTypes` everywhere.
- The `sessionStore` is the *only* writer of session JSON; routes and UI never touch it directly.
- All file writes are atomic via `tmp` + `rename`.
- No hardcoded absolute paths — everything resolves from `os.homedir()` and config.
- Errors return `{ error: { code, message } }`; nothing fails silently.
