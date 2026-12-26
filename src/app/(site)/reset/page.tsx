import type { Metadata } from "next";
import { Suspense } from "react";
import { Reset } from "./reset";
export const metadata: Metadata = { title: "Choose a new password", robots: { index: false }, referrer: "no-referrer" };
export default function Page() {
  return (
    <div className="max-w-xl py-14 sm:py-24">
      <h1 className="type-poster">Choose a new password</h1>
      <Suspense><Reset /></Suspense>
    </div>
  );
}
