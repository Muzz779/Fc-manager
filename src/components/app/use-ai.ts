"use client";
import { useEffect } from "react";
import { refreshMe, useMe, type Me } from "@/lib/account";

/** Whether the built-in writer can be used here. Everything still works without it. */
export function useAi(): Me["ai"] | "checking" {
  const { me, failed } = useMe();
  useEffect(() => { if (!useMe.getState().me) void refreshMe(); }, []);
  return me?.ai ?? (failed ? "off" : "checking");
}
