import { useMemo, useState } from 'react';
import { pairingPngUrl } from '../api.js';

interface Props {
  sessionId: string;
  token: string;
  serverUrl: string;
  destinationPath: string;
}

export function Pairing(props: Props) {
  const qrSrc = useMemo(
    () => pairingPngUrl(props.sessionId, props.token),
    [props.sessionId, props.token],
  );
  const [copied, setCopied] = useState<'json' | 'url' | 'token' | null>(null);

  const pairingJson = JSON.stringify(
    {
      serverUrl: props.serverUrl,
      sessionId: props.sessionId,
      token: props.token,
    },
    null,
    2,
  );

  async function copy(kind: 'json' | 'url' | 'token', text: string) {
    try {
      await navigator.clipboard.writeText(text);
      setCopied(kind);
      window.setTimeout(() => setCopied(null), 1200);
    } catch {
      /* ignore */
    }
  }

  return (
    <div className="page">
      <div className="card">
        <h1>Connect your iPhone</h1>
        <p>
          Scan this code with the Clean After Backup app on your phone, or paste
          the pairing details into the mock uploader for testing.
        </p>
      </div>

      <div className="row">
        <div className="col">
          <div className="qr">
            <img src={qrSrc} alt="Pairing QR code" />
          </div>
          <p className="muted" style={{ marginTop: 12, textAlign: 'center' }}>
            Waiting for your phone — keep this window open.
          </p>
        </div>
        <div className="col">
          <div className="card" style={{ marginBottom: 16 }}>
            <h2>Where files will be saved</h2>
            <code style={{ display: 'block', wordBreak: 'break-all' }}>
              {props.destinationPath}
            </code>
            <p style={{ marginTop: 8 }}>
              Folder layout: <strong>Year / Month / Category</strong>
            </p>
            <p className="muted" style={{ marginTop: 4, fontSize: 13 }}>
              You can change this in a future build. For now, files land in your
              user folder.
            </p>
          </div>

          <div className="card">
            <h2>Pairing details (for testing)</h2>
            <div className="field" style={{ marginBottom: 10 }}>
              <label>Server URL</label>
              <code>{props.serverUrl}</code>
              <button
                className="btn"
                style={{ marginTop: 4 }}
                onClick={() => copy('url', props.serverUrl)}
              >
                {copied === 'url' ? 'Copied' : 'Copy URL'}
              </button>
            </div>
            <div className="field" style={{ marginBottom: 10 }}>
              <label>Session token</label>
              <code>{props.token}</code>
              <button
                className="btn"
                style={{ marginTop: 4 }}
                onClick={() => copy('token', props.token)}
              >
                {copied === 'token' ? 'Copied' : 'Copy token'}
              </button>
            </div>
            <div className="field">
              <label>Full pairing JSON</label>
              <code style={{ whiteSpace: 'pre-wrap' }}>{pairingJson}</code>
              <button
                className="btn btn--primary"
                style={{ marginTop: 4 }}
                onClick={() => copy('json', pairingJson)}
              >
                {copied === 'json' ? 'Copied' : 'Copy JSON for mock uploader'}
              </button>
            </div>
          </div>
        </div>
      </div>

      <div className="card">
        <h2>How verification works</h2>
        <ol className="steps">
          <li><span className="ind" /> Receive each file with a SHA-256 hash on the wire.</li>
          <li><span className="ind" /> Check the file size against what the phone declared.</li>
          <li><span className="ind" /> Move into the right Year / Month / Category folder.</li>
          <li><span className="ind" /> Re-hash on disk to catch corruption after the write.</li>
          <li><span className="ind" /> Only then mark the file as <strong>verified</strong>.</li>
        </ol>
        <p className="muted" style={{ marginTop: 12 }}>
          Files are only safe to delete from the phone after step 5 succeeds for
          every selected item.
        </p>
      </div>
    </div>
  );
}
