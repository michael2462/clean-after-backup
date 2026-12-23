import type { BackupReport, Session } from '@cab/shared';

export function buildBackupReport(session: Session): BackupReport {
  return {
    sessionId: session.sessionId,
    deviceName: session.deviceName,
    backupDate: session.updatedAt,
    destinationPath: session.destinationPath,
    folderStructure: session.folderStructure,
    totals: session.totals,
    files: session.files,
  };
}
