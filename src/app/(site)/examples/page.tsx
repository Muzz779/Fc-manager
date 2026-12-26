import type { Metadata } from "next";
import { ExampleList } from "./list";
export const metadata: Metadata = { title: "Try an example", description: "Open a made-up plumbing business or Steam game and look around the whole app.", alternates: { canonical: "/examples" } };
export default function Page() {
  return (
    <div className="wrap pt-8 sm:pt-14">
      <h1 className="type-title max-w-[22ch]">Look around with someone else&apos;s numbers</h1>
      <p className="measure mt-3 text-[1.0625rem] text-soft">Both are made up. They open in the real app, in this browser only, and you can change or delete anything.</p>
      <ExampleList />
    </div>
  );
}
