# Clean After Backup — Product Spec

## One-line pitch
Free up iPhone storage **without fear**: choose photos on the phone, send them to your computer, verify they really arrived, *only then* delete them from the phone.

## Why this exists
Existing "phone cleaner" apps optimise for aggressive deletion. People hesitate to delete photos because the only safety net they trust is "did it really back up?". This product flips the order: the desktop is the system of record, the iPhone is the source. Nothing the user can delete is offered for deletion until the desktop says, in writing, that a verified copy exists locally.

## Non-goals (MVP)
- Generic phone cleaning, RAM optimisation, junk scanning.
- Cloud sync of any kind.
- AI features (auto-classify "best photos", face dedupe, etc.).
- Accounts, login, subscriptions, marketing pages.
- Real iOS deletion in this first pass.
- Source detection accuracy claims beyond reliable categories.

## Core idea
**The iPhone chooses, the desktop receives and organises.**

The desktop:
- runs a local HTTP receiver on the user's machine;
- shows a QR code containing the local server URL, an active session id, and a token;
- accepts file uploads from any client that knows the URL + token;
- writes files into a date/category folder structure;
- verifies each file end-to-end (size + SHA-256 on upload, then again on disk);
- writes a per-session backup report;
- never claims a file is "safe to delete" until the verification chain is complete.

The iPhone (later pass):
- enumerates the user's library via PhotoKit;
- shows what could be reclaimed by category;
- uploads what the user selected;
- only after the desktop confirms verification, asks the user to confirm deletion via PhotoKit.

## UX principles
- **Trustworthy, calm, not scary.** No "Clean Now". Use "Back up first", "Verify backup", "Review before deleting".
- **Honesty about state.** "Receiving", "Verifying", "Verified" are distinct visible states. "Safe to delete" only appears after verification.
- **Transparency about location.** The destination folder is always visible.
- **Honesty about category accuracy.** Source labels like "Likely WhatsApp" or "Saved from other apps" are explicitly approximate. The MVP only uses reliable categories: `photos`, `videos`, `screenshots`, `screen recordings`, `large files`, `unknown`.

## Default folder structure (Option A)
```
iPhone Backup/
  2026/
    05 May/
      Photos/
      Videos/
      Screenshots/
      Screen Recordings/
      Unknown/
```

Option B (flat-by-category) is supported as an alternative strategy in code but not the default.

## Backup report (per session)
- Device name
- Backup date
- Destination path
- Folder structure used
- Total files, total size
- Per-file status:
  - `received` (upload completed)
  - `verified` (full 5-step chain passed)
  - `duplicate` (name collision resolved → saved as `name (n).ext`)
  - `failed` (with reason)

## What a user sees in the MVP
1. **Pairing** — calm screen, QR code, destination folder text, status "Waiting for your phone".
2. **Receiving** — current file name, completed count, verified count, failed count. No fake byte-level progress bar.
3. **Backup complete** — totals, destination path, "Open backup folder", "View backup report". Only shown when every expected file is `verified`.
4. **Backup report** — per-file table with category, original name, saved name, size, status.
