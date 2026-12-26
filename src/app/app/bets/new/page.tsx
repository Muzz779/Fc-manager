import type { Metadata } from "next";
import { Suspense } from "react";
import { NewBet } from "./new-bet";
// Rendered in the browser from saved data, so there is no server content to stream in.
export const instant = false;
export const metadata: Metadata = { title: "Start a bet" };
export default function Page() { return <Suspense><NewBet /></Suspense>; }
