type Props = {
  playing: boolean;
  disabled: boolean;
  onToggle: () => void;
};

export default function TransportBar({ playing, disabled, onToggle }: Props) {
  return (
    <button
      type="button"
      onClick={onToggle}
      disabled={disabled}
      className={`h-16 w-full shrink-0 border-t text-[11px] font-bold uppercase tracking-[0.2em] active:translate-y-[1px] disabled:opacity-40 ${
        playing
          ? 'border-2 border-fire border-t-fire bg-module text-fire'
          : 'border-fire bg-fire text-chassis'
      }`}
    >
      {playing ? 'STOP ENGINE' : 'START ENGINE'}
    </button>
  );
}
