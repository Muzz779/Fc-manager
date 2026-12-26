import type { Metadata } from "next";
import { Today } from "./today";
// Rendered in the browser from saved data, so there is no server content to stream in.
export const instant = false;
export const metadata: Metadata = { title: "Today" };
export default function Page() { return <Today />; }
