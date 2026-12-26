import type { Metadata } from "next";
import { PageHead } from "@/components/ui";
import { ExampleList } from "./list";
export const metadata: Metadata = { title: "Try an example", description: "Open a made-up plumbing business or Steam game and look around the whole app.", alternates: { canonical: "/examples" } };
export default function Page() {
  return (
    <>
      <PageHead title={<>Look around with someone else&apos;s numbers</>} field="wait">Both are made up. They open in the real app, in this browser only, and you can change or delete anything.</PageHead>
      <ExampleList />
    </>
  );
}
