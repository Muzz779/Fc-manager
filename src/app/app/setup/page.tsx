import type { Metadata } from "next";
import { Setup } from "./setup";
// Rendered in the browser from saved data, so there is no server content to stream in.
export const instant = false;
export const metadata: Metadata = { title: "Set up" };
export default function Page() { return <Setup />; }
