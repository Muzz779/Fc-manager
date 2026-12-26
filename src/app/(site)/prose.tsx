import { PageHead } from "@/components/ui";

export function Prose({ title, date, children }: { title: string; date: string; children: React.ReactNode }) {
  return (
    <article className="full">
      <PageHead title={title} field="wait">Last changed {date}</PageHead>
      <div className="measure space-y-4 pb-24 text-[1.0625rem] [&_h2]:type-title [&_h2]:pt-8 [&_li]:mt-1.5 [&_ul]:list-disc [&_ul]:pl-5">{children}</div>
    </article>
  );
}
