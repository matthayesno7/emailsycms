'use client';
import { useRef, useState } from 'react';

type Row = { name: string; state: 'uploading' | 'done' | 'failed'; why?: string };

export default function DropZone({ token }: { token: string }) {
  const [rows, setRows] = useState<Row[]>([]);
  const [over, setOver] = useState(false);
  const input = useRef<HTMLInputElement>(null);

  async function send(files: File[]) {
    const start = rows.length;
    setRows((r) => [...r, ...files.map((f) => ({ name: f.name, state: 'uploading' as const }))]);
    // Two at a time keeps big photos moving without flooding the connection.
    let next = 0;
    const worker = async () => {
      while (next < files.length) {
        const i = next++;
        const f = files[i];
        let row: Row;
        try {
          const res = await fetch(`/api/upload/${encodeURIComponent(token)}?filename=${encodeURIComponent(f.name)}&via=drop`, { method: 'PUT', body: f, headers: { 'Content-Type': f.type || 'application/octet-stream' } });
          const j = await res.json().catch(() => ({}));
          row = res.ok ? { name: f.name, state: 'done' } : { name: f.name, state: 'failed', why: j.error || `error ${res.status}` };
        } catch {
          row = { name: f.name, state: 'failed', why: 'connection lost' };
        }
        setRows((r) => r.map((x, k) => (k === start + i ? row : x)));
      }
    };
    await Promise.all([worker(), worker()]);
  }

  const done = rows.filter((r) => r.state === 'done').length;
  return (
    <>
      <div
        className={`dropzone${over ? ' over' : ''}`}
        role="button" tabIndex={0}
        onClick={() => input.current?.click()}
        onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') input.current?.click(); }}
        onDragOver={(e) => { e.preventDefault(); setOver(true); }}
        onDragLeave={() => setOver(false)}
        onDrop={(e) => { e.preventDefault(); setOver(false); send([...e.dataTransfer.files]); }}
        style={{ border: '2px dashed var(--line, #ccc)', borderRadius: 12, padding: '40px 16px', textAlign: 'center', cursor: 'pointer', margin: '16px 0', background: over ? 'var(--hover, #f4f4f4)' : undefined }}
      >
        <b>Drop images or videos here</b>
        <div className="tip">or click to choose files</div>
        <input ref={input} type="file" multiple accept="image/png,image/jpeg,image/webp,image/gif,image/svg+xml,video/mp4,video/webm" hidden
          onChange={(e) => { send([...(e.target.files || [])]); e.target.value = ''; }} />
      </div>
      {rows.length ? (
        <ul className="tip" style={{ listStyle: 'none', padding: 0 }}>
          {rows.map((r, i) => (
            <li key={i}>{r.state === 'done' ? '✓' : r.state === 'failed' ? '✕' : '…'} {r.name}{r.why ? ` (${r.why})` : ''}</li>
          ))}
        </ul>
      ) : null}
      {done ? <p className="tip"><b>{done} added.</b> You can close this tab and tell Claude they’re in.</p> : null}
    </>
  );
}
