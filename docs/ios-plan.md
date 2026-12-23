# iOS App — Future Implementation Plan

The iOS app is **not implemented** in this pass. The desktop receiver and the web-based mock uploader together exercise the entire transfer + verify pipeline. The iOS app is the eventual real client.

## Why deferred
- The developer is on Windows. iOS apps must be built with Xcode on macOS.
- The protocol and verification chain need to be locked down by the desktop side first — otherwise the iOS app would chase a moving target.
- A fully wired mock uploader gives us the same end-to-end flow without depending on a Mac.

## Screens (planned)
1. **Welcome** — one-sentence value explanation. CTA: "Start backup".
2. **Permission explanation** — why full PhotoKit access is needed. CTA: "Continue".
3. **Scan summary** — counts/sizes per category (real PHAsset enumeration once permission is granted).
4. **Category selection** — Large videos, Screenshots, Screen recordings, Photos from this month, Unknown.
5. **Connect to desktop** — QR scanner + manual local URL/token input.
6. **Transfer progress** — current file, completed count, "Keep the app open until transfer is complete".
7. **Verified backup** — only shown after every selected file has `verified` status from the desktop. CTA: "Review files before deleting".
8. **Delete confirmation** — final user confirmation; only then PhotoKit deletion is invoked.

## Tech notes
- SwiftUI for the entire UI.
- `PhotoKit` (`PHPhotoLibrary`, `PHAsset`, `PHAssetResource`) to enumerate, read, and (after verification) delete.
- `URLSession` with background upload sessions for resilience to backgrounding/locking.
- AVFoundation only for thumbnails / preview, not for processing.
- Hashing on iOS will be done streaming via `CryptoKit.SHA256` directly off the `PHAssetResource` bytes — *not* by loading the whole asset into memory. This is the key thing the web mock can't replicate cleanly.

## Pairing flow on iOS
- Scan the QR shown by the desktop Pairing page (or paste the JSON manually).
- Decode JSON → `{ serverUrl, sessionId, token }`.
- Verify reachability with `GET /api/health`.
- For each selected asset:
  1. Stream the asset bytes through `SHA256` to compute the checksum.
  2. POST to `/api/upload?sessionId=…&token=…` with metadata + binary.
  3. Reflect server response in the per-file UI status (`uploading → uploaded → verified` or `failed`).
- After the last file, `POST /api/session/:id/complete`.
- Poll `GET /api/session/:id` until every selected file is `verified` (or report a failure).
- Only **then** unlock the "Review files before deleting" step.

## Deletion flow (later, with extreme care)
- Show user the exact list of `verified` files.
- User taps "Delete from iPhone" → present iOS system confirmation (`performChanges` block on `PHPhotoLibrary`).
- After successful deletion, surface freed-storage estimate.
- **The app must never delete without the user's per-session confirmation.**

## Known iOS constraints
- ATS (App Transport Security) will block plain HTTP to LAN by default; we'll need scoped NSAllowsArbitraryLoads exceptions or a self-signed cert flow.
- PHAsset enumeration of a multi-GB library can take a few seconds on first run — needs a clear loading state.
- Background uploads stop when the app is suspended without an upload session; we'll use `URLSession` background config.
- `PHAssetResource` can decompose Live Photos into still + video components; we should upload both and treat them as paired.

## What this doc is *not*
A schedule. It's a contract between the desktop receiver and the eventual iOS client so that, when work starts on the Mac, the iOS engineer can hit a stable target.
