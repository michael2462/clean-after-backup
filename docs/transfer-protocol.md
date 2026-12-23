# Transfer Protocol (MVP)

The desktop runs an HTTP server (default port `8787`) on the LAN. All endpoints live under `http://<host>:8787/api/`.

## Trust model (first pass)

- LAN-trust only. The server listens on `0.0.0.0` and expects clients on the same local network.
- Authentication is a per-session opaque `token` (32 bytes, base64url). The token is generated server-side when the session is created and is part of the pairing payload.
- The token is required as either a URL query param `?token=` or header `x-session-token`.
- **There is no encryption (no HTTPS).** Documented as a limitation; the iOS app will likely require either a self-signed cert flow or NSAllowsArbitraryLoads scoped to local addresses. Out of scope here.

## Session lifecycle

```
Desktop UI                              Mock uploader / iOS
-----------                              --------------------
POST /api/session                  (1)
  → { sessionId, token, serverUrl }
GET  /api/pairing/:sessionId       (2)
  shows QR (PNG) + raw fields
                                         (3) scan QR / paste payload
                                         (4) POST /api/upload (one per file)
                                         (5) POST /api/session/:id/complete
GET  /api/session/:id  (poll)      (6)
GET  /api/session/:id/report       (7)
```

Only the **desktop UI** ever calls `POST /api/session`. The mobile/mock client joins an existing session — it never creates one.

## Endpoints

### `GET /api/health`
Liveness + identity for the UI.

Response:
```json
{ "ok": true, "version": "0.1.0", "hostname": "MyPC" }
```

### `POST /api/session`
Create a session. Called by the Pairing page on mount.

Request body:
```json
{ "deviceName": "Michael's iPhone", "destinationOverride": "D:/Photos" }
```
Both fields are optional. If `destinationOverride` is omitted, the configured default (`~/CleanAfterBackup`) is used.

Response:
```json
{
  "sessionId": "ck1a2b3c...",
  "token": "0ofb...",
  "serverUrl": "http://192.168.1.42:8787"
}
```

### `GET /api/pairing/:sessionId`
Pairing payload as JSON. Requires `?token=`.

Response:
```json
{
  "serverUrl": "http://192.168.1.42:8787",
  "sessionId": "ck1a2b3c...",
  "token": "0ofb..."
}
```

### `GET /api/pairing/:sessionId.png`
The same payload rendered as a QR code PNG image. Requires `?token=`.

The QR payload is the JSON object above, encoded as a single JSON string. Clients should `JSON.parse` it.

### `POST /api/upload`
Upload one file. Streaming `multipart/form-data` body with two parts:

- `metadata` — a JSON string:
  ```json
  {
    "originalFilename": "IMG_0123.HEIC",
    "mediaCategory": "photos",
    "size": 4823104,
    "checksum": "e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855",
    "originalCreatedAt": "2026-04-18T11:32:00Z",
    "mimeType": "image/heic"
  }
  ```
- `file` — the file binary.

Required query params: `sessionId`, `token`.

`mediaCategory` is one of: `photos`, `videos`, `screenshots`, `screen-recordings`, `large-files`, `unknown`.

Server response:
```json
{
  "savedFilename": "IMG_0123 (1).HEIC",
  "destinationPath": ".../2026/05 May/Photos/IMG_0123 (1).HEIC",
  "verificationStatus": "verified",
  "fileId": "f_2b9a..."
}
```

`verificationStatus` is `verified` if all five verification steps succeeded, otherwise `failed`. The response is only sent after the file has been verified (or rejected).

### `POST /api/session/:id/complete`
Marks the session as finished. Required `?token=`.

Response:
```json
{
  "status": "completed",
  "totals": { "files": 12, "verified": 11, "failed": 1, "duplicates": 2, "bytes": 524288000 }
}
```

### `GET /api/session/:id`
Returns the live `Session` object. The desktop UI polls this every 1 second while the Receiving screen is open.

### `GET /api/session/:id/report`
Returns the final `BackupReport` for the Complete + Report pages.

## Per-file verification chain

A file becomes `verified` **only** after all five steps succeed, in order:

1. **Upload completed** — busboy emits `finish` for the file part; observed byte count equals the declared `size` in metadata.
2. **Server SHA-256 matches** — SHA-256 computed incrementally during the stream equals the `checksum` in metadata.
3. **Size matches** — declared `size` equals actually received bytes (redundant with step 1 but checked explicitly).
4. **Moved to final folder** — file relocated from `<dest>/.cab-tmp/<sessionId>/` to `<dest>/YYYY/MM Month/Category/<name>` after dedupe resolution.
5. **Final on-disk re-hash matches** — SHA-256 of the file at its final path equals the original `checksum`.

If any step fails, the file is recorded as `failed` with the specific reason, the temp/destination copy is deleted, and the session totals are updated.

## Duplicate filenames

If a file with the same name already exists at the destination, the new file is saved as `name (1).ext`, `name (2).ext`, etc. The original filename is preserved in the session record under `originalFilename`. This is recorded as `wasRenamed: true` in the session file, not as a duplicate of the original.

## Errors

All error responses follow:
```json
{ "error": { "code": "BAD_SESSION", "message": "Unknown session id." } }
```

Common codes: `BAD_SESSION`, `BAD_TOKEN`, `BAD_METADATA`, `CHECKSUM_MISMATCH`, `SIZE_MISMATCH`, `FINAL_REHASH_MISMATCH`, `IO_ERROR`.

## Dev-only CORS

The server allows the origin `http://localhost:5174` (Vite dev port for the mock uploader) and `http://localhost:5173` (Vite dev port for the desktop client). This is dev-only. The iOS app will hit the server directly and CORS does not apply to native clients.

## Out of scope (this pass)

- **Chunked / resumable uploads.** The protocol can grow to add `POST /api/upload/chunk` with `uploadId + chunkIndex + total` later, without breaking existing endpoints.
- **HTTPS / TLS.**
- **mDNS / Bonjour service discovery.**
- **Server-Sent Events / WebSocket.** The UI polls `GET /api/session/:id` instead.
