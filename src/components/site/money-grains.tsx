"use client";
import { Grains, type GrainsProps } from "@/components/grains";
import { money } from "@/lib/format";

/** Grains in a currency. Server pages cannot pass a formatting function across, so this takes a code. */
export const MoneyGrains = ({ currency = "USD", ...rest }: Omit<GrainsProps, "format"> & { currency?: string }) => (
  <Grains {...rest} format={(v) => money(v, currency)} />
);
