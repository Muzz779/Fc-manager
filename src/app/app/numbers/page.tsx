import type { Metadata } from "next";
import { Numbers } from "./numbers";
// Rendered in the browser from saved data, so there is no server content to stream in.
export const instant = false;
export const metadata: Metadata = { title: "Your numbers" };
export default function Page() { return <Numbers />; }
