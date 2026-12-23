export const MEDIA_CATEGORIES = [
  'photos',
  'videos',
  'screenshots',
  'screen-recordings',
  'large-files',
  'unknown',
] as const;

export type MediaCategory = (typeof MEDIA_CATEGORIES)[number];

export function isMediaCategory(value: unknown): value is MediaCategory {
  return (
    typeof value === 'string' &&
    (MEDIA_CATEGORIES as readonly string[]).includes(value)
  );
}

export const CATEGORY_FOLDER_NAMES: Record<MediaCategory, string> = {
  photos: 'Photos',
  videos: 'Videos',
  screenshots: 'Screenshots',
  'screen-recordings': 'Screen Recordings',
  'large-files': 'Large Files',
  unknown: 'Unknown',
};

export const CATEGORY_LABELS: Record<MediaCategory, string> = {
  photos: 'Photos',
  videos: 'Videos',
  screenshots: 'Screenshots',
  'screen-recordings': 'Screen Recordings',
  'large-files': 'Large files',
  unknown: 'Unknown source',
};

const LARGE_FILE_BYTES = 200 * 1024 * 1024; // 200 MB

/**
 * Best-effort category inference shared by clients and server.
 * Reliable categories only - no source detection guessing.
 */
export function inferCategory(input: {
  filename: string;
  mimeType?: string | undefined;
  size?: number | undefined;
}): MediaCategory {
  const name = input.filename.toLowerCase();
  const mime = (input.mimeType ?? '').toLowerCase();

  // Screenshots: iOS names them "IMG_xxxx.PNG" but Screenshot pattern is more reliable.
  if (/screen[\s_-]?shot/.test(name) || /screenshot/.test(name)) {
    return 'screenshots';
  }
  if (/screen[\s_-]?recording/.test(name) || /screenrec/.test(name)) {
    return 'screen-recordings';
  }

  if (mime.startsWith('image/')) return 'photos';
  if (mime.startsWith('video/')) {
    if (input.size && input.size >= LARGE_FILE_BYTES) return 'large-files';
    return 'videos';
  }

  if (/\.(jpe?g|png|heic|heif|gif|bmp|webp|tiff?)$/.test(name)) return 'photos';
  if (/\.(mp4|mov|m4v|3gp|avi|mkv|webm)$/.test(name)) {
    if (input.size && input.size >= LARGE_FILE_BYTES) return 'large-files';
    return 'videos';
  }

  return 'unknown';
}
