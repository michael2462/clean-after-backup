import QRCode from 'qrcode';
import type { PairingPayload } from '@cab/shared';

export function encodePairingPayload(payload: PairingPayload): string {
  // The QR carries a single JSON string. Clients should JSON.parse it.
  return JSON.stringify(payload);
}

export async function renderPairingQrPng(
  payload: PairingPayload,
): Promise<Buffer> {
  const text = encodePairingPayload(payload);
  return QRCode.toBuffer(text, {
    errorCorrectionLevel: 'M',
    margin: 2,
    width: 480,
  });
}

export async function renderPairingQrDataUrl(
  payload: PairingPayload,
): Promise<string> {
  const text = encodePairingPayload(payload);
  return QRCode.toDataURL(text, {
    errorCorrectionLevel: 'M',
    margin: 2,
    width: 480,
  });
}
