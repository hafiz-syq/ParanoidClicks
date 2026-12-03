type Props = { room: string; onEngage: () => void };

export default function UnlockOverlay({ room, onEngage }: Props) {
  return (
    <div className="absolute inset-0 z-30 flex flex-col items-center justify-center gap-7 bg-chassis px-6">
      <div className="w-full max-w-xs border border-hairline bg-module">
        <p className="border-b border-hairline px-4 py-2 text-center text-[10px] font-semibold uppercase tracking-[0.15em] text-muted">
          JOINING ROOM
        </p>
        <p className="py-6 text-center text-5xl font-bold tracking-[0.2em] tabular-nums">{room}</p>
      </div>
      <button
        type="button"
        onClick={onEngage}
        className="h-16 w-full max-w-xs bg-fire text-[11px] font-bold uppercase tracking-[0.15em] text-chassis active:translate-y-[1px]"
      >
        TAP TO ENGAGE AUDIO ENGINE
      </button>
      <p className="max-w-xs text-center text-[9px] uppercase leading-relaxed tracking-[0.15em] text-muted">
        MOBILE BROWSERS SUSPEND AUDIO UNTIL ONE TOUCH
      </p>
    </div>
  );
}
