interface SpotinBotIconProps {
  className?: string;
  thinking?: boolean;
}

/**
 * Unique compact SpotinBot mascot mark matching Spotin's Dark Violet identity.
 * Pairs a rounded pin-visor silhouette with blinking twin eyes and a pulsing antenna glint.
 */
export function SpotinBotIcon({ className = "h-7 w-7", thinking = false }: SpotinBotIconProps) {
  return (
    <svg
      viewBox="0 0 40 40"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      aria-hidden="true"
      className={className}
    >
      <defs>
        <linearGradient id="spotinBotShell" x1="6" y1="8" x2="34" y2="36" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#C4B5FD" />
          <stop offset="50%" stopColor="#8B5CF6" />
          <stop offset="100%" stopColor="#6D28D9" />
        </linearGradient>
        <linearGradient id="spotinBotVisor" x1="10" y1="14" x2="30" y2="28" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#0E091B" />
          <stop offset="100%" stopColor="#1C1433" />
        </linearGradient>
      </defs>

      {/* Antenna stem & pulsing beacon */}
      <line x1="20" y1="6.8" x2="20" y2="11" stroke="#DDD6FE" strokeWidth="1.9" strokeLinecap="round" />
      <circle
        cx="20"
        cy="5.2"
        r="2.4"
        fill={thinking ? "#FBBF24" : "#34D399"}
        className="spotin-bot-antenna"
      />
      <circle cx="19.3" cy="4.5" r="0.8" fill="#FFFFFF" opacity="0.85" />

      {/* Side ear-pods */}
      <rect x="4.6" y="18.2" width="3.4" height="7.6" rx="1.7" fill="#A78BFA" />
      <rect x="32" y="18.2" width="3.4" height="7.6" rx="1.7" fill="#A78BFA" />

      {/* Outer head shell with subtle Spotin pin taper */}
      <path
        d="M14.5 10.6H25.5C29.4 10.6 32.5 13.7 32.5 17.6V24.6C32.5 28.5 29.4 31.6 25.5 31.6H22.7L20 35.1L17.3 31.6H14.5C10.6 31.6 7.5 28.5 7.5 24.6V17.6C7.5 13.7 10.6 10.6 14.5 10.6Z"
        fill="url(#spotinBotShell)"
      />

      {/* Gloss rim highlight */}
      <path
        d="M14.6 12.1H25.4C28.4 12.1 30.8 14.5 30.8 17.5"
        stroke="white"
        strokeOpacity="0.45"
        strokeWidth="1.2"
        strokeLinecap="round"
      />

      {/* Dark Violet glossy visor */}
      <rect
        x="10.4"
        y="15.1"
        width="19.2"
        height="12.2"
        rx="5.4"
        fill="url(#spotinBotVisor)"
        stroke="#DDD6FE"
        strokeOpacity="0.3"
        strokeWidth="0.9"
      />

      {/* Blinking expressive twin eyes */}
      <g className="spotin-bot-eye">
        <ellipse
          cx="15.8"
          cy="20.6"
          rx="2.1"
          ry="2.6"
          fill={thinking ? "#FBBF24" : "#E9D5FF"}
        />
        <circle cx="15.2" cy="19.6" r="0.8" fill="#FFFFFF" />
      </g>
      <g className="spotin-bot-eye">
        <ellipse
          cx="24.2"
          cy="20.6"
          rx="2.1"
          ry="2.6"
          fill={thinking ? "#FBBF24" : "#E9D5FF"}
        />
        <circle cx="23.6" cy="19.6" r="0.8" fill="#FFFFFF" />
      </g>

      {/* Friendly micro smile */}
      <path
        d={thinking ? "M17.8 24.6H22.2" : "M17.4 24.2C18.2 25.3 21.8 25.3 22.6 24.2"}
        stroke="#A78BFA"
        strokeWidth="1.4"
        strokeLinecap="round"
      />
    </svg>
  );
}
