import { useEffect, useState } from 'react';
import type { GetReportResponse, SessionFile } from '@cab/shared';
import { CATEGORY_LABELS } from '@cab/shared';
import { getReport } from '../api.js';
import { formatBytes, formatDate } from '../format.js';

interface Props {
  sessionId: string;
  token: string;
  onBack: () => void;
}

export function Report({ sessionId, token, onBack }: Props) {
  const [report, setReport] = useState<GetReportResponse | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let alive = true;
    void (async () => {
      try {
        const r = await getReport(sessionId, token);
        if (alive) setReport(r);
      } catch (err) {
        if (alive) setError((err as Error).message);
      }
    })();
    return () => {
      alive = false;
    };
  }, [sessionId, token]);

  if (error) {
    return (
      <div className="page">
        <div className="card">
          <h1>Could not load report</h1>
          <p>{error}</p>
          <button className="btn" onClick={onBack}>
            Back
          </button>
        </div>
      </div>
    );
  }

  if (!report) {
    return (
      <div className="page">
        <div className="card">
          <h1>Loading report…</h1>
        </div>
      </div>
    );
  }

  return (
    <div className="page">
      <div className="card">
        <h1>Backup report</h1>
        <p className="muted">
          {report.deviceName ?? 'Unnamed device'} · {formatDate(report.backupDate)}
        </p>
      </div>

      <div className="card">
        <h2>Summary</h2>
        <div className="tile-grid">
          <div className="tile">
            <div className="tile__label">Destination</div>
            <div style={{ wordBreak: 'break-all', marginTop: 4 }}>
              {report.destinationPath}
            </div>
          </div>
          <div className="tile">
            <div className="tile__label">Folder layout</div>
            <div style={{ marginTop: 4 }}>
              {report.folderStructure === 'year-month-category'
                ? 'Year / Month / Category'
                : 'Category (flat)'}
            </div>
          </div>
          <div className="tile">
            <div className="tile__label">Files</div>
            <div className="tile__value">{report.totals.files}</div>
          </div>
          <div className="tile tile--positive">
            <div className="tile__label">Verified</div>
            <div className="tile__value">{report.totals.verified}</div>
          </div>
          <div className="tile tile--danger">
            <div className="tile__label">Failed</div>
            <div className="tile__value">{report.totals.failed}</div>
          </div>
          <div className="tile tile--warning">
            <div className="tile__label">Duplicates renamed</div>
            <div className="tile__value">{report.totals.duplicatesRenamed}</div>
          </div>
        </div>
      </div>

      <div className="card">
        <h2>Files</h2>
        <table className="report">
          <thead>
            <tr>
              <th>Category</th>
              <th>Original name</th>
              <th>Saved as</th>
              <th>Size</th>
              <th>Status</th>
            </tr>
          </thead>
          <tbody>
            {report.files.map((f) => (
              <FileRow key={f.fileId} file={f} />
            ))}
            {report.files.length === 0 && (
              <tr>
                <td colSpan={5} className="muted">
                  No files in this session.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>

      <div className="actions">
        <button className="btn" onClick={onBack}>
          Back
        </button>
      </div>
    </div>
  );
}

function FileRow({ file }: { file: SessionFile }) {
  return (
    <tr>
      <td>{CATEGORY_LABELS[file.mediaCategory]}</td>
      <td>
        <code>{file.originalFilename}</code>
      </td>
      <td>
        {file.savedFilename ? (
          <code>{file.savedFilename}</code>
        ) : (
          <span className="muted">—</span>
        )}
        {file.wasRenamed && (
          <span
            className="badge badge--received"
            style={{ marginLeft: 6, fontSize: 11 }}
          >
            renamed
          </span>
        )}
      </td>
      <td>{formatBytes(file.declaredSize)}</td>
      <td>
        <span className={`badge badge--${file.status}`}>{file.status}</span>
        {file.error && (
          <div className="muted" style={{ fontSize: 12, marginTop: 4 }}>
            {file.error.code}: {file.error.message}
          </div>
        )}
      </td>
    </tr>
  );
}
