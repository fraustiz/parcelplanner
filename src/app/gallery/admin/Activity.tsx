import type { GalleryAction, GalleryLogLine } from '@/server/gallery-log';

const LABELS: Record<GalleryAction, string> = {
  publish: 'Published',
  withdraw: 'Withdrawn by its author',
  report: 'Reported',
  approved: 'Approved with the admin key',
  hidden: 'Hidden with the admin key',
  pending: 'Sent back to review with the admin key',
  remove: 'Deleted with the admin key',
};

/** Enough to trace a dispute without a page of thousands of rows. */
const SHOWN = 200;

/** Who did what in the gallery, newest first. */
export default function Activity({ lines }: { lines: GalleryLogLine[] }) {
  const shown = lines.slice(0, SHOWN);
  return (
    <section className="mb-8">
      <h2 className="mb-2 font-semibold">
        Activity ({shown.length < lines.length ? `${shown.length} of ${lines.length}` : lines.length})
      </h2>
      {lines.length === 0 && <p className="text-[var(--text-faint)]">Nothing recorded yet.</p>}
      <ul className="divide-y divide-[var(--line-strong)]">
        {shown.map((line, i) => (
          <li key={i} className="py-2">
            <p className="break-words">{LABELS[line.action]}: <span className="font-medium">{line.title}</span></p>
            <p className="break-words font-mono text-xs text-[var(--text-faint)]">
              {line.at.replace('T', ' ').replace(/\..*/, '')} UTC · {line.address} · {line.id}
            </p>
          </li>
        ))}
      </ul>
    </section>
  );
}
