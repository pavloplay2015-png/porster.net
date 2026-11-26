export function BrandLogo({ className = '' }: { className?: string }) {
  return (
    <span className={`inline-flex items-center gap-2.5 whitespace-nowrap shrink-0 ${className}`}>
      <svg
        width="28"
        height="28"
        viewBox="0 0 64 64"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        aria-hidden="true"
        className="shrink-0"
      >
        <rect width="64" height="64" rx="14" fill="#181C28" />
        <rect x="2" y="2" width="60" height="60" rx="12" stroke="#FF5A36" strokeOpacity="0.65" strokeWidth="2.5" />
        <path
          d="M18 17H36C43.1797 17 49 22.8203 49 30C49 37.1797 43.1797 43 36 43H26V50H18V17Z"
          fill="#F2F4F8"
        />
        <path
          d="M26 24V36H35.5C39.0899 36 42 33.3137 42 30C42 26.6863 39.0899 24 35.5 24H26Z"
          fill="#181C28"
        />
        <path d="M31 27.2L37.5 30L31 32.8V27.2Z" fill="#FF5A36" />
      </svg>
      <span className="font-display text-xl font-bold tracking-tight text-[var(--p-text)]">
        Porster
      </span>
    </span>
  );
}
