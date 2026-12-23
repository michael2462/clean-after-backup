import type { GetSessionResponse } from '@cab/shared';
import { formatBytes, formatDate } from '../format.js';

interface Props {
  session: GetSessionResponse;
  onOpenReport: () => void;
}

export function Complete({ session, onOpenReport }: Props) {
  const allVerified =
    session.totals.failed === 0 && session.totals.verified === session.totals.files;
  const expectedFolders = new Set(
    session.files
      .map((f) => f.destinationPath)
      .filter((p): p is string => !!p)
      .map((p) => p.replace(/[\\/][^\\/]+$/, '')),
  );

  return (
    <div className="page">
      <div className="card">
        <h1>
          {allVerified ? 'Backup verified' : 'Backup finished with issues'}
        </h1>
        <p>
          {allVerified
            ? 'Every file completed the five-step verification chain. You can safely review the list before deleting anything from your phone.'
            : 'Some files did not pass verification. Review the report and re-upload the failed items before deleting anything from your phone.'}
        </p>
      </div>

      <div className="row">
        <div className="col">
          <div className="tile-grid">
            <div className="tile">
              <div className="tile__label">Files transferred</div>
              <div className="tile__value">{session.totals.files}</div>
            </div>
            <div className="tile tile--positive">
              <div className="tile__label">Verified</div>
              <div className="tile__value">{session.totals.verified}</div>
            </div>
            <div className="tile tile--danger">
              <div className="tile__label">Failed</div>
              <div className="tile__value">{session.totals.failed}</div>
            </div>
            <div className="tile">
              <div className="tile__label">Total size</div>
              <div className="tile__value">
                {formatBytes(session.totals.bytes)}
              </div>
            </div>
            <div className="tile">
              <div className="tile__label">Folders created</div>
              <div className="tile__value">{expectedFolders.size}</div>
            </div>
            <div className="tile tile--warning">
              <div className="tile__label">Duplicate names</div>
              <div className="tile__value">
                {session.totals.duplicatesRenamed}
              </div>
            </div>
          </div>
        </div>
        <div className="col">
          <div className="card">
            <h2>Destination</h2>
            <code style={{ display: 'block', wordBreak: 'break-all' }}>
              {session.destinationPath}
            </code>
            <p className="muted" style={{ marginTop: 8, fontSize: 13 }}>
              Backup date: {formatDate(session.updatedAt)}
            </p>
          </div>
        </div>
      </div>

      {!allVerified && (
        <div className="notice notice--warning">
          Not safe to delete yet. {session.totals.failed} file(s) failed
          verification.
        </div>
      )}

      <div className="actions">
        <button className="btn btn--primary" onClick={onOpenReport}>
          View backup report
        </button>
        <a
          className="btn"
          href={`file:///${session.destinationPath.replace(/\\/g, '/')}`}
        >
          Open backup folder
        </a>
      </div>
    </div>
  );
}
