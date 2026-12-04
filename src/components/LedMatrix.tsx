type Props = { beats: number; active: number; downbeat: boolean };

export default function LedMatrix({ beats, active, downbeat }: Props) {
  const total = Math.max(1, beats);
  return (
    <div
      className="grid gap-2"
      data-beat={active}
      data-downbeat={downbeat ? '1' : '0'}
      style={{ gridTemplateColumns: `repeat(${total}, minmax(0, 1fr))` }}
    >
      {Array.from({ length: total }, (_, index) => {
        const lit = index === active;
        const color = lit
          ? downbeat
            ? 'var(--color-fire)'
            : 'var(--color-amber)'
          : 'var(--color-recess)';
        return (
          <div
            key={index}
            className="h-7 border border-hairline"
            style={{
              background: color,
              transition: lit ? 'none' : 'background-color 90ms linear',
            }}
          />
        );
      })}
    </div>
  );
}
