import type { GetSessionResponse } from '@cab/shared';
import { formatBytes } from '../format.js';

interface Props {
  session: GetSessionResponse;
}

export function Receiving({ session }: Props) {
  const last = session.files[session.files.length - 1];
  const currentName = last && last.status !== 'verified' && last.status !== 'failed'
    ? last.originalFilename
    : last?.originalFilename ?? '—';

  return (
    <div className="page">
      <div className="card">
        <h1>Receiving files…</h1>
        <p>
          Keep this window open until verification completes. Your phone should
          remain on the upload screen.
        </p>
      </div>

      <div className="row">
        <div className="col">
          <div className="tile-grid">
            <div className="tile">
              <div className="tile__label">Files received</div>
              <div className="tile__value">{session.totals.received}</div>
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
              <div className="tile__label">Total bytes</div>
              <div className="tile__value">
                {formatBytes(session.totals.bytes)}
              </div>
            </div>
          </div>
        </div>
        <div className="col">
          <div className="card">
            <h2>Current file</h2>
            <code style={{ display: 'block', wordBreak: 'break-all' }}>
              {currentName}
            </code>
            <p className="muted" style={{ marginTop: 8, fontSize: 13 }}>
              We don't show a percent bar for individual files because the only
              honest measure of progress is "the next file is being verified".
            </p>
          </div>
        </div>
      </div>

      <div className="card">
        <h2>Pipeline status</h2>
        <ul className="steps">
          <Step
            done={session.totals.received > 0}
            current={session.status === 'receiving'}
            label="Receiving files"
          />
          <Step
            done={session.files.some((f) => f.destinationPath)}
            current={false}
            label="Sorting into folders"
          />
          <Step
            done={session.totals.duplicatesRenamed > 0 || session.totals.verified > 0}
            current={false}
            label="Resolving duplicate names"
          />
          <Step
            done={session.totals.verified > 0}
            current={session.status === 'receiving'}
            label="Verifying backup (re-hashing on disk)"
          />
        </ul>
      </div>
    </div>
  );
}

function Step(props: { done: boolean; current: boolean; label: string }) {
  const cls = props.done ? 'is-done' : props.current ? 'is-current' : '';
  return (
    <li className={cls}>
      <span className="ind" /> {props.label}
    </li>
  );
}
