import type { Metadata } from "next";
import { Suspense } from "react";
import { BetScreen } from "./bet";
// Rendered in the browser from saved data, so there is no server content to stream in.
export const instant = false;
export const metadata: Metadata = { title: "Bet" };
export default function Page() { return <Suspense><BetScreen /></Suspense>; }
