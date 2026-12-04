import { useId } from "react";

/**
 * SpinLuck brand mark — matches public/favicon.svg
 */
export default function SpinLuckMark({ size = 40, className = "", title = "SpinLuck" }) {
  const uid = useId().replace(/:/g, "");
  const gradId = `sl-bg-${uid}`;

  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 64 64"
      width={size}
      height={size}
      className={className}
      role="img"
      aria-label={title}
    >
      <defs>
        <linearGradient id={gradId} x1="6" y1="2" x2="58" y2="62" gradientUnits="userSpaceOnUse">
          <stop stopColor="#4F46E5" />
          <stop offset="1" stopColor="#7C3AED" />
        </linearGradient>
      </defs>
      <rect width="64" height="64" rx="14" fill={`url(#${gradId})`} />
      <circle cx="32" cy="34" r="18" fill="#312E81" />
      <path fill="#fff" d="M32 34 L32 16 A18 18 0 0 1 50 34 Z" />
      <path fill="#C7D2FE" d="M32 34 L50 34 A18 18 0 0 1 32 52 Z" />
      <path fill="#fff" d="M32 34 L32 52 A18 18 0 0 1 14 34 Z" />
      <path fill="#C7D2FE" d="M32 34 L14 34 A18 18 0 0 1 32 16 Z" />
      <circle cx="32" cy="34" r="18" fill="none" stroke="#fff" strokeWidth="2.5" />
      <circle cx="32" cy="34" r="5" fill="#FBBF24" />
      <circle cx="32" cy="34" r="2" fill="#fff" />
      <path
        d="M32 27 L28 16 L36 16 Z"
        fill="#FBBF24"
        stroke="#F59E0B"
        strokeWidth="0.75"
      />
    </svg>
  );
}
