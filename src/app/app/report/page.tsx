import type { Metadata } from "next";
import { Report } from "./report";
// Rendered in the browser from saved data, so there is no server content to stream in.
export const instant = false;
export const metadata: Metadata = { title: "Report" };
export default function Page() { return <Report />; }
