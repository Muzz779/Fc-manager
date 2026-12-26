import { cx } from "@/lib/cx";

/** One kernel, crease up. */
export const KernelMark = ({ className }: { className?: string }) => (
  <svg viewBox="0 0 34 20" aria-hidden className={className}>
    <path d="M1 11.4C4.6 4 11.4.7 19 1.1c7.200.4 13 3.900 14 8.900.4 5.300-5.600 9.300-13.800 9.400C11 19.500 4.400 16.500 1 11.400Z" fill="#eca53a" />
    <path d="M1 11.400C9.500 10.800 21 8.200 32.600 8.900 22 11 11.500 13.400 1 11.400Z" fill="#4a1f0a" />
  </svg>
);
export function Logo({ className }: { className?: string }) {
  return (
    <span className={cx("inline-flex items-center gap-2 text-title", className)}>
      <KernelMark className="w-8 -rotate-[20deg]" />
      <span className="text-[1.75rem] font-[900] leading-none tracking-[-0.03em] [font-stretch:75%]">Thresh</span>
    </span>
  );
}
