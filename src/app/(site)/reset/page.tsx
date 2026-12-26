import type { Metadata } from "next";
import { Suspense } from "react";
import { Reset } from "./reset";
export const metadata: Metadata = { title: "Choose a new password", robots: { index: false }, referrer: "no-referrer" };
export default function Page() {
  return (
    <div className="wrap max-w-lg pt-10 sm:pt-16">
      <h1 className="type-title">Choose a new password</h1>
      <Suspense><Reset /></Suspense>
    </div>
  );
}
