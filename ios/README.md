# iOS app

**Not implemented in this pass.**

The iOS SwiftUI app is intentionally absent from the first MVP iteration. The developer is on Windows and Xcode is required to build iOS, so the priority was to lock down the desktop receiver + transfer protocol first using a web-based mock uploader.

When iOS work begins on a Mac, the design and protocol contract live in:

- [`/docs/ios-plan.md`](../docs/ios-plan.md) — full screen list, PhotoKit notes, pairing/upload/verification/deletion flow, known constraints.
- [`/docs/transfer-protocol.md`](../docs/transfer-protocol.md) — the HTTP endpoints the iOS client will call.
- [`/docs/product-spec.md`](../docs/product-spec.md) — UX principles ("Back up first" wording, never claim verified until the chain completes, etc.).

The shared types in [`/packages/shared`](../packages/shared) are TypeScript, but they are the source of truth for protocol field names and per-file statuses; the iOS data model should mirror them.
