/**
 * Browser-side SHA-256 of a File or Blob, returned as lowercase hex.
 *
 * Note: this loads the file into an ArrayBuffer in one go via `arrayBuffer()`,
 * which is fine for the mock uploader's purposes (testing the receiver) but
 * not acceptable on iOS for large videos. The iOS app will stream the asset
 * through `CryptoKit.SHA256` instead.
 */
export async function sha256Hex(blob: Blob): Promise<string> {
  const buf = await blob.arrayBuffer();
  const digest = await crypto.subtle.digest('SHA-256', buf);
  return Array.from(new Uint8Array(digest))
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}
