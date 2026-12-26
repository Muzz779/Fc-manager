import type { Metadata } from "next";
import { Links } from "./links";
// Rendered in the browser from saved data, so there is no server content to stream in.
export const instant = false;
export const metadata: Metadata = { title: "Links" };
export default function Page() { return <Links />; }
