import { PageHead } from "@/components/ui";

export function Prose({ title, date, children }: { title: string; date: string; children: React.ReactNode }) {
  return (
    <article className="full">
      <PageHead title={title} field="wait">Last changed {date}</PageHead>
      <div className="reading pb-24 text-[1.0625rem] [&_li]:mt-1.5 [&_ul]:list-disc [&_ul]:pl-5">{children}</div>
    </article>
  );
}
