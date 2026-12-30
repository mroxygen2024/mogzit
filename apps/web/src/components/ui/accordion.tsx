/** Native disclosure widgets: keyboard and screen-reader support without script. */
export function Accordion({ items }: { items: { title: string; content: string }[] }) {
  return (
    <div className="divide-line border-line bg-surface rounded-card divide-y border">
      {items.map(({ title, content }) => (
        <details key={title} className="group">
          <summary className="flex min-h-14 list-none items-center justify-between gap-4 px-4 py-3 font-semibold break-words -outline-offset-2 [&::-webkit-details-marker]:hidden">
            {title}
            <span
              aria-hidden="true"
              className="text-primary text-2xl font-normal transition-transform group-open:rotate-45"
            >
              +
            </span>
          </summary>
          <p className="text-muted px-4 pb-4">{content}</p>
        </details>
      ))}
    </div>
  );
}
