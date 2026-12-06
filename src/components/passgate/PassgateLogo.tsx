export function PassgateMark({ size = 28 }: { size?: number }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 32 32"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      aria-hidden="true"
      className="shrink-0"
    >
      <rect width="32" height="32" rx="8" className="fill-accent" />
      <path
        d="M9 24.5V13.5C9 9.63401 12.134 6.5 16 6.5C19.866 6.5 23 9.63401 23 13.5V24.5"
        stroke="#FFFFFF"
        strokeWidth="2.4"
        strokeLinecap="round"
      />
      <path
        d="M12.75 24.5V15.5C12.75 13.7051 14.2051 12.25 16 12.25C17.7949 12.25 19.25 13.7051 19.25 15.5V24.5"
        stroke="#BFDBFE"
        strokeWidth="1.9"
        strokeLinecap="round"
      />
      <path
        d="M16 16.5V21M13.8 18.6L16 16.4L18.2 18.6"
        stroke="#FFFFFF"
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

export default function PassgateLogo({
  size = 26,
  showWordmark = true,
  className = "",
}: {
  size?: number;
  showWordmark?: boolean;
  className?: string;
}) {
  return (
    <span
      className={`inline-flex items-center gap-2.5 whitespace-nowrap shrink-0 ${className}`}
    >
      <PassgateMark size={size} />
      {showWordmark && (
        <span className="font-display text-lg font-bold tracking-tight text-ink">
          passgate
        </span>
      )}
    </span>
  );
}
