import { useState } from 'react';
import { importEditKey, roomEditKey } from '../lib/editKey';

const btn =
  'h-9 border border-hairline text-[9px] font-semibold uppercase tracking-[0.15em] active:translate-y-[1px]';

type Props = { room: string; isHost: boolean };

export default function EditKeyPanel({ room, isHost }: Props) {
  const [status, setStatus] = useState('');

  if (!isHost) return null;

  const exportKey = async () => {
    const key = roomEditKey(room);
    try {
      await navigator.clipboard.writeText(key);
      setStatus('COPIED');
    } catch {
      setStatus('COPY FAILED');
    }
    window.setTimeout(() => setStatus(''), 2000);
  };

  const importKey = () => {
    const key = window.prompt('Paste edit key:');
    if (!key) return;
    if (importEditKey(room, key.trim())) {
      setStatus('IMPORTED');
    } else {
      setStatus('INVALID KEY');
    }
    window.setTimeout(() => setStatus(''), 2000);
  };

  return (
    <div className="flex items-center gap-2 border-t border-hairline px-4 py-2">
      <span className="text-[9px] font-semibold uppercase tracking-[0.15em] text-muted">EDIT KEY</span>
      <button type="button" onClick={exportKey} className={`${btn} flex-1 text-muted`}>
        EXPORT
      </button>
      <button type="button" onClick={importKey} className={`${btn} flex-1 text-muted`}>
        IMPORT
      </button>
      {status && <span className="text-[9px] font-semibold uppercase tracking-[0.15em] text-fire">{status}</span>}
    </div>
  );
}