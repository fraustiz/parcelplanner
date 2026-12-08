/**
 * A plan's figures set as the cells of a drawing's title block: a label above
 * a monospaced value, cells split by hairlines. Used under every layout on the
 * home page and in the gallery, so the figures read the same everywhere.
 */
export default function PlanFacts(
  { facts, className = '', columns }: { facts: { label: string; value: string }[]; className?: string; columns?: string },
) {
  return (
    <dl
      className={`grid border-t border-[var(--line-strong)] ${className}`}
      style={{ gridTemplateColumns: columns ?? `repeat(${facts.length}, minmax(0, 1fr))` }}
    >
      {facts.map(({ label, value }, i) => (
        <div key={label} className={`min-w-0 px-3 py-2 ${i > 0 ? 'border-l border-[var(--line-strong)]' : ''}`}>
          <dt className="text-xs text-[var(--text-faint)]">{label}</dt>
          <dd className="truncate font-mono text-sm tabular-nums text-[var(--text-strong)]">{value}</dd>
        </div>
      ))}
    </dl>
  );
}
