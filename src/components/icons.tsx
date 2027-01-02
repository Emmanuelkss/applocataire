const PATHS = {
  home: "M4 11l8-7 8 7v9h-5v-6H9v6H4z",
  message: "M4 5h16v11H10l-5 4v-4H4z",
  building: "M5 21V4h9v17M14 10h5v11M3 21h18M8 8h3M8 12h3M8 16h3",
  receipt: "M6 3h12v18l-3-2-3 2-3-2-3 2zM9 8h6M9 12h6",
  user: "M12 12a4 4 0 100-8 4 4 0 000 8zM4 21c0-4 4-6 8-6s8 2 8 6",
  users: "M9 12a4 4 0 100-8 4 4 0 000 8zM2 21c0-4 3-6 7-6s7 2 7 6M16 4.5a4 4 0 010 7M18 15.5c2.5.7 4 2.5 4 5.5",
  back: "M15 5l-7 7 7 7",
  next: "M9 5l7 7-7 7",
  warning: "M12 4l9 16H3zM12 10v4M12 17v.5",
  dot: "M12 7a5 5 0 100 10 5 5 0 000-10zM12 11v2M11 12h2",
  clock: "M12 4a8 8 0 100 16 8 8 0 000-16zM12 7v5l3 2",
  check: "M5 12l5 5 9-10",
  blocked: "M12 4a8 8 0 100 16 8 8 0 000-16zM6.5 6.5l11 11",
  plus: "M12 5v14M5 12h14",
  download: "M12 4v11M7 11l5 5 5-5M5 20h14",
  phone: "M7 3h10v18H7zM11 18h2",
} as const;
export type IconName = keyof typeof PATHS;

export function Icon({ name, className = "size-5" }: { name: IconName; className?: string }) {
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 24 24"
      fill={name === "dot" ? "currentColor" : "none"}
      stroke="currentColor"
      strokeWidth={2.2}
      strokeLinecap="round"
      strokeLinejoin="round"
      className={`shrink-0 ${className}`}
    >
      <path d={PATHS[name]} />
    </svg>
  );
}
