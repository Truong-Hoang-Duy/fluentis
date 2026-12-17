import { useId } from "react";

interface BrandLogoProps {
  size?: "sm" | "md" | "lg";
  showTagline?: boolean;
  iconOnly?: boolean;
  className?: string;
}

export function BrandLogo({
  size = "md",
  showTagline = false,
  iconOnly = false,
  className = "",
}: BrandLogoProps) {
  const uid = useId().replace(/:/g, "");

  const dim = size === "sm" ? 28 : size === "lg" ? 42 : 32;
  const wordCls =
    size === "sm"
      ? "text-[15.5px]"
      : size === "lg"
        ? "text-[21px]"
        : "text-[17px]";

  return (
    <span className={`inline-flex items-center gap-2 select-none ${className}`}>
      <svg
        width={dim}
        height={dim}
        viewBox="0 0 64 64"
        fill="none"
        aria-hidden="true"
        className="shrink-0 drop-shadow-[0_2px_6px_rgba(79,70,229,0.26)] transition-transform duration-200 group-hover:scale-105"
      >
        <defs>
          <linearGradient
            id={`flBg-${uid}`}
            x1="6"
            y1="4"
            x2="58"
            y2="60"
            gradientUnits="userSpaceOnUse"
          >
            <stop offset="0%" stopColor="#312E81" />
            <stop offset="52%" stopColor="#4F46E5" />
            <stop offset="100%" stopColor="#6366F1" />
          </linearGradient>
          <radialGradient id={`flGlow-${uid}`} cx="80%" cy="18%" r="58%">
            <stop offset="0%" stopColor="#FBBF24" stopOpacity="0.35" />
            <stop offset="60%" stopColor="#818CF8" stopOpacity="0.1" />
            <stop offset="100%" stopColor="#312E81" stopOpacity="0" />
          </radialGradient>
          <linearGradient
            id={`flWing-${uid}`}
            x1="25"
            y1="30"
            x2="45"
            y2="35"
            gradientUnits="userSpaceOnUse"
          >
            <stop offset="0%" stopColor="#FFFFFF" />
            <stop offset="100%" stopColor="#A5F3FC" />
          </linearGradient>
          <linearGradient
            id={`flStar-${uid}`}
            x1="44"
            y1="10"
            x2="54"
            y2="22"
            gradientUnits="userSpaceOnUse"
          >
            <stop offset="0%" stopColor="#FEF08A" />
            <stop offset="100%" stopColor="#F59E0B" />
          </linearGradient>
        </defs>

        <rect x="2" y="2" width="60" height="60" rx="16" fill={`url(#flBg-${uid})`} />
        <rect x="2" y="2" width="60" height="60" rx="16" fill={`url(#flGlow-${uid})`} />
        <rect
          x="2.75"
          y="2.75"
          width="58.5"
          height="58.5"
          rx="15.25"
          stroke="#FFFFFF"
          strokeOpacity="0.24"
          strokeWidth="1.5"
        />

        {/* Stylized Ascending Wing 'F' Monogram */}
        <path
          d="M17 21C17 17.6863 19.6863 15 23 15H39.5C41.2 15 42.1 17.02 40.94 18.26L38.1 21.3C37.54 21.9 36.75 22.24 35.93 22.24H24.6V46.2C24.6 48.3 22.9 50 20.8 50C18.7 50 17 48.3 17 46.2V21Z"
          fill="#FFFFFF"
        />
        <path
          d="M27.8 29.5H39.6C41.5882 29.5 43.2 31.1118 43.2 33.1C43.2 35.0882 41.5882 36.7 39.6 36.7H27.8C26.585 36.7 25.6 35.715 25.6 34.5V31.7C25.6 30.485 26.585 29.5 27.8 29.5Z"
          fill={`url(#flWing-${uid})`}
        />
        <circle cx="32.2" cy="44.8" r="3.1" fill="#34D399" />

        {/* Polaris North Star Spark */}
        <path
          d="M48.5 10.5L50.15 15.35L55 17L50.15 18.65L48.5 23.5L46.85 18.65L42 17L46.85 15.35L48.5 10.5Z"
          fill={`url(#flStar-${uid})`}
        />
      </svg>

      {!iconOnly && (
        <span className="flex flex-col leading-none">
          <span
            className={`${wordCls} font-extrabold tracking-[-0.03em] text-[var(--ink-primary)]`}
          >
            Fluent<span className="text-[var(--accent)]">is</span>
          </span>
          {showTagline && (
            <span className="mt-0.5 text-[9.5px] font-bold tracking-[0.12em] text-[var(--ink-muted)] uppercase">
              Exam &amp; Fluency Studio
            </span>
          )}
        </span>
      )}
    </span>
  );
}
