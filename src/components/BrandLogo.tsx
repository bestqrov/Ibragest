export function BrandLogo({ size = 64 }: { size?: number }) {
  return (
    <div className="flex flex-col items-center gap-4" dir="ltr">
      <svg width={size} height={size} viewBox="0 0 64 64" aria-hidden="true">
        <defs>
          <linearGradient id="bs-g" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0" stopColor="#38bdf8" />
            <stop offset="1" stopColor="#2563eb" />
          </linearGradient>
        </defs>
        <rect width="64" height="64" rx="16" fill="url(#bs-g)" />
        <path d="M20 14h14a10 10 0 0 1 4 19.2A11 11 0 0 1 35 50H20z" fill="none" stroke="#fff" strokeWidth="5" strokeLinejoin="round" />
        <path d="M20 32h15" stroke="#fff" strokeWidth="5" />
      </svg>
      <span className="text-4xl font-extrabold tracking-tight text-white">
        BENALLA<span className="text-sky-400">-Soft</span>
      </span>
    </div>
  );
}
