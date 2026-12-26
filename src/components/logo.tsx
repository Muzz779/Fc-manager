/** Three grains falling clear of the chaff. */
export function Logo({ className }: { className?: string }) {
  return (
    <span className={className}>
      <span className="inline-flex items-center gap-2">
        <svg viewBox="0 0 28 28" className="size-7" aria-hidden>
          <rect width="28" height="28" rx="6" fill="#14233b" />
          <g transform="translate(14 7.6) rotate(-14) scale(.62)"><path d="M-8 0C-5.2-5 3.6-5.2 8 0C3.6 5.2-5.2 5-8 0Z" fill="none" stroke="#9fb2ca" strokeWidth="1.9" /></g>
          <g fill="#f2b632"><path d="M-8 0C-5.2-5 3.6-5.2 8 0C3.6 5.2-5.2 5-8 0Z" transform="translate(9 14.6) rotate(9) scale(.66)" /><path d="M-8 0C-5.2-5 3.6-5.2 8 0C3.6 5.2-5.2 5-8 0Z" transform="translate(19 14.2) rotate(-8) scale(.66)" /><path d="M-8 0C-5.2-5 3.6-5.2 8 0C3.6 5.2-5.2 5-8 0Z" transform="translate(14 21) rotate(4) scale(.72)" /></g>
        </svg>
        <span className="text-[1.3rem] font-[800] leading-none tracking-[-0.03em] [font-stretch:115%]">Thresh</span>
      </span>
    </span>
  );
}
