# Clean After Backup

Local-first app for safely freeing iPhone storage.
The desktop becomes the system of record; nothing on the phone is treated as "deletable" until the desktop confirms it has a verified copy on disk.

This first pass implements the **desktop receiver** and a **web-based mock uploader** that stands in for the iOS app. The full end-to-end transfer + organize + verify pipeline runs locally on Windows, macOS, or Linux. The iOS app itself is documented in [`docs/ios-plan.md`](docs/ios-plan.md) and intentionally not built yet.

## Why I built it

Phone cleaning apps push you to delete quickly, but people hesitate because they aren't sure the backup worked. I wanted to reverse the order: first prove the copy is safe, and only then offer to delete.

**Stack:** React, TypeScript, Node.js, Express, Vite, npm workspaces

**Status:** a working prototype of the desktop side. The iPhone app is planned, not built.

## What's in this repo

```
apps/
  desktop/                 # Node + Express receiver + React UI (Vite)
  mock-mobile-uploader/    # Browser-based stand-in for the iOS uploader
packages/
  shared/                  # TypeScript types shared by all apps
ios/                       # Placeholder + pointer to docs/ios-plan.md
docs/                      # Spec, protocol, technical decisions, iOS plan
```

## Prerequisites

- **Node.js 20** or newer (check with `node -v`).
- npm 10 (bundled with Node 20).

No Rust, no Xcode, no native build tools.

## Install

From the repo root:

```bash
npm install
```

This bootstraps all three workspaces.

## Run (two terminals)

Terminal 1 — **desktop receiver + UI**:

```bash
npm run dev:desktop
```

This starts:
- The Express receiver on `http://localhost:8787` (and your LAN IP).
- The React UI dev server on `http://localhost:5173` (Vite proxies `/api` to 8787).

Open **http://localhost:5173** in your browser. The pairing page appears as soon as the session has been created.

Terminal 2 — **mock mobile uploader**:

```bash
npm run dev:mock
```

Open **http://localhost:5174**.

## End-to-end test

1. In the desktop UI, on the Pairing page, click **"Copy JSON for mock uploader"**.
2. In the mock uploader, paste it into the "Pairing JSON" box and click **Apply**.
3. Click **Check server** — you should see `OK — <hostname>`.
4. Pick a few files: a `.jpg`, a `.mp4`, a `.png`, and (optionally) two files with the same name to exercise dedupe.
5. Click **Upload & verify**. Each file goes through *pending → hashing → uploading → verified* (or `failed`).
6. Click **Mark session complete**. The desktop UI flips to the Backup Complete screen with totals and a verified count.
7. Click **View backup report** for the per-file table.
8. Inspect the files in your destination folder (default `~/CleanAfterBackup/<YYYY>/<MM Month>/<Category>/`).
9. Inspect the session JSON in `~/.clean-after-backup/sessions/<sessionId>.json` — it matches what the report page shows.

To test a failure path, edit `apps/mock-mobile-uploader/src/uploader.ts` to scramble the checksum before upload. The desktop should reject the file with `CHECKSUM_MISMATCH`, surface it as `failed`, and never move it into the destination folder.

## Build for production

```bash
npm run build
npm --workspace apps/desktop start
```

`start` runs the compiled server, which also serves the built React UI from `apps/desktop/dist/client`. Open `http://localhost:8787`.

## Where things go

- **Sessions:** `~/.clean-after-backup/sessions/<sessionId>.json` (one file per backup, atomic writes).
- **Backups:** `~/CleanAfterBackup/<YYYY>/<MM Month>/<Category>/`.
- **Temporary files during transfer:** `<destination>/.cab-tmp/<sessionId>/` (cleaned up after each upload).

## Known limitations (first pass)

- No native desktop shell yet (Tauri/Electron deferred — see `docs/technical-decisions.md`).
- No real iOS app yet (see `docs/ios-plan.md`).
- No HTTPS — LAN trust only. Documented in `docs/transfer-protocol.md`.
- No chunked / resumable uploads. The protocol leaves room for them.
- No native folder picker; destination is the default home subfolder or set programmatically.
- Browser-side SHA-256 in the mock uploader is memory-heavy for multi-GB videos — fine for testing, will not be how the real iOS client hashes.

## Docs

- [`docs/product-spec.md`](docs/product-spec.md)
- [`docs/transfer-protocol.md`](docs/transfer-protocol.md)
- [`docs/technical-decisions.md`](docs/technical-decisions.md)
- [`docs/ios-plan.md`](docs/ios-plan.md)
