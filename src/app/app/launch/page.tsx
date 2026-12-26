import type { Metadata } from "next";
import { LaunchPlan } from "./launch";
// Rendered in the browser from saved data, so there is no server content to stream in.
export const instant = false;
export const metadata: Metadata = { title: "Launch plan" };
export default function Page() { return <LaunchPlan />; }
