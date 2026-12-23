import path from 'node:path';
import { CATEGORY_FOLDER_NAMES, type MediaCategory, type FolderStructure } from '@cab/shared';

const MONTH_NAMES = [
  'January',
  'February',
  'March',
  'April',
  'May',
  'June',
  'July',
  'August',
  'September',
  'October',
  'November',
  'December',
] as const;

export interface OrganizerInput {
  destinationRoot: string;
  category: MediaCategory;
  /**
   * The capture date of the original media (creation date from EXIF or
   * PHAsset). Falls back to "now" only if absent.
   */
  capturedAt: Date;
  structure: FolderStructure;
}

/**
 * Pure path computation. Does not touch the filesystem.
 * Returns the absolute folder where the file should end up,
 * NOT including the filename.
 */
export function resolveDestinationFolder(input: OrganizerInput): string {
  const categoryFolder = CATEGORY_FOLDER_NAMES[input.category];

  if (input.structure === 'flat-category') {
    return path.join(input.destinationRoot, categoryFolder);
  }

  // Default: year-month-category, e.g. 2026 / 05 May / Photos
  const year = String(input.capturedAt.getFullYear());
  const monthIndex = input.capturedAt.getMonth();
  const monthNumber = String(monthIndex + 1).padStart(2, '0');
  const monthName = MONTH_NAMES[monthIndex];
  if (!monthName) {
    throw new Error(`Invalid month index: ${monthIndex}`);
  }
  const monthFolder = `${monthNumber} ${monthName}`;
  return path.join(input.destinationRoot, year, monthFolder, categoryFolder);
}

export function tempFolderFor(
  destinationRoot: string,
  sessionId: string,
): string {
  return path.join(destinationRoot, '.cab-tmp', sessionId);
}
