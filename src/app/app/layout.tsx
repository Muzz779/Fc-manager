import type { Metadata } from "next";
import { Suspense } from "react";
import { Shell } from "@/components/app/shell";

export const metadata: Metadata = { robots: { index: false } };

export default function AppLayout({ children }: LayoutProps<"/app">) {
  return <Suspense><Shell>{children}</Shell></Suspense>;
}
