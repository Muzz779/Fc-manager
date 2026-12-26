export function Prose({ title, date, children }: { title: string; date: string; children: React.ReactNode }) {
  return (
    <article className="wrap pt-8 sm:pt-14">
      <h1 className="type-title">{title}</h1>
      <p className="mt-2 text-soft">Last changed {date}</p>
      <div className="measure mt-8 space-y-4 [&_h2]:type-head [&_h2]:pt-5 [&_li]:mt-1.5 [&_ul]:list-disc [&_ul]:pl-5">{children}</div>
    </article>
  );
}
