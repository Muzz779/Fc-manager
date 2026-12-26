"use client";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui";
import { cx } from "@/lib/cx";
import { examples } from "@/lib/examples";
import { useReady, useStore } from "@/lib/store";

const WHAT = [
  { id: "example-plumber", title: "Tidewater Plumbing", text: "A local business with £900 a month. One ad is winning, one is quietly losing, and the app has an opinion about both.", look: "Look at Today first, then the bathroom refit bet." },
  { id: "example-game", title: "Lantern Tide", text: "A small fishing game heading for Steam. Ads would lose money, creators are working, and there is a release date to hit.", look: "Look at the forecast, then the launch plan." },
];
export function ExampleList() {
  const ready = useReady();
  const router = useRouter();
  return (
    <ul className="full -mt-8 lg:grid-cols-2! sm:-mt-12">
      {WHAT.map((x) => (
        <li key={x.id} className={cx("flex min-h-[30rem] flex-col items-start px-5 py-10 max-lg:[grid-column:full]! sm:px-10 lg:col-auto!", x.id === "example-game" ? "field-dusk" : "field-go")}>
          <h2 className="type-poster">{x.title}</h2>
          <p className="mt-5 max-w-[34rem] text-[1.2rem]">{x.text}</p>
          <p className="mb-8 mt-3 max-w-[34rem]">{x.look}</p>
          <Button className="mt-auto" disabled={!ready} onClick={() => {
            const s = useStore.getState();
            if (s.workspaces[x.id]) s.open(x.id);
            else s.add(examples().find((w) => w.id === x.id)!);
            router.push("/app");
          }}>Open {x.title}</Button>
        </li>
      ))}
    </ul>
  );
}
