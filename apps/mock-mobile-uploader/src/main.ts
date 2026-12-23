import {
  buildMetadata,
  checkHealth,
  completeSession,
  uploadFile,
  type FileUiStatus,
  type PairingInfo,
} from './uploader.js';

const $ = <T extends HTMLElement>(id: string): T => {
  const el = document.getElementById(id);
  if (!el) throw new Error(`#${id} not found`);
  return el as T;
};

const els = {
  pairingJson: $<HTMLTextAreaElement>('pairing-json'),
  applyJson: $<HTMLButtonElement>('apply-json'),
  serverUrl: $<HTMLInputElement>('server-url'),
  sessionId: $<HTMLInputElement>('session-id'),
  token: $<HTMLInputElement>('token'),
  healthCheck: $<HTMLButtonElement>('health-check'),
  healthStatus: $<HTMLSpanElement>('health-status'),
  files: $<HTMLInputElement>('files'),
  showPercent: $<HTMLInputElement>('show-percent'),
  startUpload: $<HTMLButtonElement>('start-upload'),
  finish: $<HTMLButtonElement>('finish'),
  fileList: $<HTMLUListElement>('file-list'),
  overall: $<HTMLParagraphElement>('overall'),
};

function readPairing(): PairingInfo | null {
  const serverUrl = els.serverUrl.value.trim().replace(/\/$/, '');
  const sessionId = els.sessionId.value.trim();
  const token = els.token.value.trim();
  if (!serverUrl || !sessionId || !token) return null;
  return { serverUrl, sessionId, token };
}

els.applyJson.addEventListener('click', () => {
  const raw = els.pairingJson.value.trim();
  if (!raw) return;
  try {
    const parsed = JSON.parse(raw) as Partial<PairingInfo>;
    if (parsed.serverUrl) els.serverUrl.value = parsed.serverUrl;
    if (parsed.sessionId) els.sessionId.value = parsed.sessionId;
    if (parsed.token) els.token.value = parsed.token;
    els.healthStatus.textContent = 'Pairing applied. Run "Check server" to verify.';
  } catch {
    els.healthStatus.textContent = 'Invalid JSON.';
  }
});

els.healthCheck.addEventListener('click', async () => {
  const p = readPairing();
  if (!p) {
    els.healthStatus.textContent = 'Fill server URL first.';
    return;
  }
  els.healthStatus.textContent = 'Checking…';
  try {
    els.healthStatus.textContent = await checkHealth(p.serverUrl);
  } catch (err) {
    els.healthStatus.textContent = `Unreachable: ${(err as Error).message}`;
  }
});

interface FileRow {
  file: File;
  li: HTMLLIElement;
  statusBadge: HTMLSpanElement;
  meta: HTMLDivElement;
  barInner: HTMLDivElement | null;
}

const rows: FileRow[] = [];

els.files.addEventListener('change', () => {
  els.fileList.innerHTML = '';
  rows.length = 0;
  const files = els.files.files ? Array.from(els.files.files) : [];
  for (const f of files) {
    const li = document.createElement('li');
    const top = document.createElement('div');
    const name = document.createElement('div');
    name.className = 'name';
    name.textContent = f.name;
    const meta = document.createElement('div');
    meta.className = 'meta';
    meta.textContent = `${(f.size / 1024).toFixed(1)} KB · ${f.type || 'unknown type'}`;
    const status = document.createElement('span');
    status.className = 'badge badge--pending';
    status.textContent = 'pending';

    top.appendChild(name);
    top.appendChild(status);
    top.style.display = 'flex';
    top.style.justifyContent = 'space-between';
    top.style.alignItems = 'center';
    top.style.gap = '12px';

    li.appendChild(top);
    li.appendChild(meta);

    let barInner: HTMLDivElement | null = null;
    if (els.showPercent.checked) {
      const bar = document.createElement('div');
      bar.className = 'bar';
      barInner = document.createElement('div');
      bar.appendChild(barInner);
      li.appendChild(bar);
    }

    els.fileList.appendChild(li);
    rows.push({ file: f, li, statusBadge: status, meta, barInner });
  }
  els.overall.textContent = `${rows.length} file(s) ready.`;
});

function setStatus(row: FileRow, status: FileUiStatus, error?: string) {
  row.statusBadge.className = `badge badge--${status}`;
  row.statusBadge.textContent = status;
  if (error) {
    row.meta.textContent = error;
  }
}

els.startUpload.addEventListener('click', async () => {
  const p = readPairing();
  if (!p) {
    els.healthStatus.textContent = 'Apply pairing first.';
    return;
  }
  if (rows.length === 0) return;
  els.startUpload.disabled = true;
  els.finish.disabled = true;

  let verified = 0;
  let failed = 0;
  for (const row of rows) {
    setStatus(row, 'hashing');
    let metadata;
    try {
      metadata = await buildMetadata(row.file);
    } catch (err) {
      setStatus(row, 'failed', `hash error: ${(err as Error).message}`);
      failed++;
      continue;
    }
    const res = await uploadFile(p, row.file, metadata, els.showPercent.checked, {
      onStatus: (s, e) => setStatus(row, s, e),
      onPercent: (pct) => {
        if (row.barInner) row.barInner.style.width = `${pct}%`;
      },
    });
    if (res.verificationStatus === 'verified') {
      setStatus(row, 'verified');
      verified++;
    } else {
      failed++;
    }
    els.overall.textContent = `${verified} verified · ${failed} failed · ${rows.length - verified - failed} pending`;
  }
  els.startUpload.disabled = false;
  els.finish.disabled = false;
});

els.finish.addEventListener('click', async () => {
  const p = readPairing();
  if (!p) return;
  els.finish.disabled = true;
  try {
    await completeSession(p);
    els.overall.textContent += ' · session marked complete';
  } finally {
    els.finish.disabled = false;
  }
});
