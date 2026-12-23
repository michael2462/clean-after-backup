import { useEffect, useMemo, useRef, useState } from 'react';
import type { GetSessionResponse, HealthResponse } from '@cab/shared';
import { createSession, getHealth, getSession } from './api.js';
import { Pairing } from './pages/Pairing.js';
import { Receiving } from './pages/Receiving.js';
import { Complete } from './pages/Complete.js';
import { Report } from './pages/Report.js';

interface ActiveSession {
  sessionId: string;
  token: string;
  serverUrl: string;
}

type Page = 'pairing' | 'receiving' | 'complete' | 'report';

export function App() {
  const [health, setHealth] = useState<HealthResponse | null>(null);
  const [healthError, setHealthError] = useState<string | null>(null);
  const [active, setActive] = useState<ActiveSession | null>(null);
  const [session, setSession] = useState<GetSessionResponse | null>(null);
  const [page, setPage] = useState<Page>('pairing');
  const createdRef = useRef(false);

  // Liveness check.
  useEffect(() => {
    let alive = true;
    void (async () => {
      try {
        const h = await getHealth();
        if (alive) setHealth(h);
      } catch (err) {
        if (alive) setHealthError((err as Error).message);
      }
    })();
    return () => {
      alive = false;
    };
  }, []);

  // Create the active session as soon as the app opens.
  useEffect(() => {
    if (createdRef.current) return;
    if (!health) return;
    createdRef.current = true;
    void (async () => {
      try {
        const s = await createSession({});
        setActive(s);
      } catch (err) {
        setHealthError((err as Error).message);
      }
    })();
  }, [health]);

  // Poll session status while a session exists.
  useEffect(() => {
    if (!active) return;
    let alive = true;
    let timer: number | null = null;
    const tick = async () => {
      try {
        const s = await getSession(active.sessionId, active.token);
        if (!alive) return;
        setSession(s);
        if (s.status === 'completed' || s.status === 'failed') {
          setPage((prev) => (prev === 'report' ? 'report' : 'complete'));
        } else if (s.totals.received > 0 || s.totals.failed > 0) {
          setPage((prev) => (prev === 'pairing' ? 'receiving' : prev));
        }
      } catch {
        /* keep retrying */
      } finally {
        if (alive) timer = window.setTimeout(tick, 1000);
      }
    };
    void tick();
    return () => {
      alive = false;
      if (timer !== null) window.clearTimeout(timer);
    };
  }, [active]);

  const statusLabel = useMemo(() => {
    if (healthError) return { text: `Server unreachable: ${healthError}`, ok: false };
    if (!health) return { text: 'Connecting to local server…', ok: false };
    return {
      text: `Local server v${health.version} on ${health.hostname}`,
      ok: true,
    };
  }, [health, healthError]);

  return (
    <div className="app">
      <header className="app__header">
        <div className="app__brand">Clean After Backup</div>
        <div className="app__status">
          <span
            className={`dot ${statusLabel.ok ? 'dot--ok' : 'dot--bad'}`}
            aria-hidden="true"
          />
          <span>{statusLabel.text}</span>
        </div>
      </header>
      <main className="app__main">
        {!active && (
          <div className="page">
            <div className="card">
              <h1>Preparing your local server…</h1>
              <p>
                Setting up a backup session on this computer. This screen
                normally appears for less than a second.
              </p>
            </div>
          </div>
        )}
        {active && page === 'pairing' && session && (
          <Pairing
            sessionId={active.sessionId}
            token={active.token}
            serverUrl={active.serverUrl}
            destinationPath={session.destinationPath}
          />
        )}
        {active && page === 'pairing' && !session && (
          <Pairing
            sessionId={active.sessionId}
            token={active.token}
            serverUrl={active.serverUrl}
            destinationPath="…"
          />
        )}
        {active && session && page === 'receiving' && (
          <Receiving session={session} />
        )}
        {active && session && page === 'complete' && (
          <Complete
            session={session}
            onOpenReport={() => setPage('report')}
          />
        )}
        {active && session && page === 'report' && (
          <Report
            sessionId={active.sessionId}
            token={active.token}
            onBack={() => setPage('complete')}
          />
        )}
      </main>
    </div>
  );
}
