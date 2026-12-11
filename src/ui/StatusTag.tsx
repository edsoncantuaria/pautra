const LABELS = {
  published: ['st-live', 'No ar'],
  scheduled: ['st-sched', 'Agendada'],
  review: ['st-review', 'Em revisão'],
  draft: ['st-draft', 'Rascunho'],
} as const;

export type Status = keyof typeof LABELS;

export function StatusTag({ status }: { status: Status }) {
  const [cls, text] = LABELS[status];
  return <span className={`st ${cls}`}>{text}</span>;
}
