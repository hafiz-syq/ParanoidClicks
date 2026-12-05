import { QRCodeSVG } from 'qrcode.react';
import { joinUrl } from '../lib/roomTypes';

type Props = {
  room: string;
  isHost: boolean;
  transport: string;
  locked: boolean;
  offset: number;
  linkLost?: boolean;
  dbError?: boolean;
  staleProtocol?: boolean;
  localOnly: boolean;
};

const label = 'text-[9px] font-semibold uppercase tracking-[0.15em] text-muted';

export default function RoomHeader({ room, isHost, transport, locked, offset, linkLost = false, dbError = false, staleProtocol = false, localOnly }: Props) {
  const role = isHost ? 'HOST // MASTER CLOCK' : linkLost ? 'GUEST // LINK LOST' : dbError ? 'GUEST // DB ERROR' : locked ? 'GUEST // SYNCED UNIT' : 'GUEST // NO CLOCK';
  const dot = dbError || linkLost ? 'bg-fire' : localOnly ? 'bg-amber' : locked ? 'bg-lock' : 'bg-fire';

  return (
    <header className="shrink-0 border-b border-hairline bg-module">
      <div className="flex items-center gap-3 px-4 py-3">
        <div className="min-w-0 flex-1">
          <p className={label}>SESSION // ROOM CODE</p>
          <p className="text-3xl font-bold leading-none tracking-[0.15em] tabular-nums">{room}</p>
        </div>
        {isHost && (
          <div className="hidden shrink-0 border border-hairline bg-well p-1.5 sm:block">
            <QRCodeSVG
              value={joinUrl(room)}
              size={52}
              level="M"
              bgColor="#09090A"
              fgColor="#F4F4F5"
            />
          </div>
        )}
        <div className="shrink-0 text-right">
          <p className={label}>{role}</p>
          <p className="mt-1 flex items-center justify-end gap-1.5 text-[10px] font-semibold uppercase tracking-[0.1em] text-ink">
            <span className={`h-2 w-2 rounded-full ${dot}`} />
            <span className="tabular-nums">{transport}</span>
          </p>
          <p className={`mt-0.5 text-[9px] font-semibold uppercase tracking-[0.1em] tabular-nums ${linkLost ? 'text-fire' : 'text-muted'}`}>
            {linkLost ? 'LINK LOST · RETRYING' : locked ? `CLOCK LOCK ${Math.round(offset)}MS` : 'CLOCK NOT LOCKED'}
          </p>
        </div>
      </div>
      {staleProtocol && (
        <div className="flex items-center gap-3 border-t border-fire bg-well px-4 py-1.5">
          <p className="min-w-0 flex-1 text-[9px] font-semibold uppercase leading-tight tracking-[0.12em] text-fire">
            SYNC PROTOCOL MISMATCH // ANCHOR MAY BE WRONG · RELOAD THIS TAB
          </p>
          <button
            type="button"
            onClick={() => window.location.reload()}
            className="shrink-0 border border-fire px-2 py-1 text-[9px] font-semibold uppercase tracking-[0.12em] text-fire active:translate-y-[1px]"
          >
            RELOAD
          </button>
        </div>
      )}
      {dbError && (
        <div className="border-t border-fire bg-well px-4 py-1.5">
          <p className="text-[9px] font-semibold uppercase leading-tight tracking-[0.12em] text-fire">
            DB ERROR // NEON UNREACHABLE OR SCHEMA MISSING
          </p>
        </div>
      )}
      {localOnly && !dbError && (
        <div className="border-t border-fire bg-well px-4 py-1.5">
          <p className="text-[9px] font-semibold uppercase leading-tight tracking-[0.12em] text-fire">
            LOCAL BUS // TAB-ONLY · OTHER DEVICES NOT SYNCED
          </p>
        </div>
      )}
    </header>
  );
}
