import type { Metadata } from "next";
import { ForecastScreen } from "./forecast";
// Rendered in the browser from saved data, so there is no server content to stream in.
export const instant = false;
export const metadata: Metadata = { title: "Forecast" };
export default function Page() { return <ForecastScreen />; }
