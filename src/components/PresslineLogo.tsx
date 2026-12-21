export default function PresslineLogo({
  className = 'w-9 h-9',
}: {
  className?: string;
}) {
  return (
    <svg
      viewBox="0 0 40 40"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      aria-label="Pressline Logo"
    >
      <rect width="40" height="40" rx="8" fill="#141619" />
      {/* Precision registration / crop-mark corners */}
      <path
        d="M7 11V7H11M29 7H33V11M7 29V33H11M29 33H33V29"
        stroke="#D95D39"
        strokeWidth="1.5"
        strokeLinecap="square"
      />
      {/* Stylized Geometric P + Press Line */}
      <path
        d="M14 29V11H22.5C25.5376 11 28 13.4624 28 16.5C28 19.5376 25.5376 22 22.5 22H14"
        stroke="#F7F6F2"
        strokeWidth="2.8"
        strokeLinecap="square"
      />
      <line
        x1="14"
        y1="26.5"
        x2="28"
        y2="26.5"
        stroke="#D95D39"
        strokeWidth="2.5"
        strokeLinecap="square"
      />
    </svg>
  );
}

