"use client";
import { useEffect, useState } from "react";

export type AiState = "checking" | "on" | "off" | "sign-in";
let known: AiState | null = null;
/** Whether the built-in writer can be used here. Everything still works without it. */
export function useAi(): AiState {
  const [state, setState] = useState<AiState>(known ?? "checking");
  useEffect(() => {
    if (known) return;
    let live = true;
    fetch("/api/ai").then((r) => r.json()).then((d: { state?: AiState }) => d.state ?? "off").catch(() => "off" as const).then((s) => {
      if (s !== "sign-in") known = s;
      if (live) setState(s);
    });
    return () => { live = false; };
  }, []);
  return state;
}
