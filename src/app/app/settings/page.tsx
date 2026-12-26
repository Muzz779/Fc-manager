import type { Metadata } from "next";
import { Settings } from "./settings";
// Rendered in the browser from saved data, so there is no server content to stream in.
export const instant = false;
export const metadata: Metadata = { title: "Settings" };
export default function Page() { return <Settings />; }
