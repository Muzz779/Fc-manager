import type { Metadata } from "next";
import { Split } from "./split";
// Rendered in the browser from saved data, so there is no server content to stream in.
export const instant = false;
export const metadata: Metadata = { title: "Compare two versions" };
export default function Page() { return <Split />; }
