import type { Metadata } from "next";
import { Suspense } from "react";
import { Studio } from "./studio";
// Rendered in the browser from saved data, so there is no server content to stream in.
export const instant = false;
export const metadata: Metadata = { title: "Studio" };
export default function Page() { return <Suspense><Studio /></Suspense>; }
