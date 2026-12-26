"use client";
import { useMemo } from "react";
import { MODELS } from "@/lib/engine/models";
import { money, shortMoney } from "@/lib/format";
import { planFor } from "@/lib/today";
import { useWorkspace } from "@/lib/store";

/** The open workspace with the bits nearly every screen needs. */
export function useBusiness() {
  const w = useWorkspace();
  return {
    w,
    model: MODELS[w.model],
    m: (v: number) => money(v, w.currency),
    short: (v: number) => shortMoney(v, w.currency),
    symbol: money(0, w.currency).replace(/[\d.,\s]/g, ""),
  };
}

export function usePlan() {
  const w = useWorkspace();
  // Only these fields move the forecast. Typing a headline should not rerun 20,000 simulations.
  const key = JSON.stringify([w.model, w.variant, w.fx, w.numbers, w.targetReturn, w.monthlyBudget, w.weeklyHours, w.hourlyValue, w.bets]);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  return useMemo(() => planFor(w), [key]);
}
