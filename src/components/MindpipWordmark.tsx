interface WordmarkProps {
  className?: string;
  size?: 'sm' | 'md' | 'lg' | 'hero';
}

// Bespoke geometric UPPERCASE typographic wordmark keeping the exact continuous-stroke
// monoline style: "TRADE" in currentColor | emerald divider | "MIND" in brand green
// with the signature softly rounded pip dot perched above the "I".
export function TradeMindWordmark({ className = '', size = 'md' }: WordmarkProps) {
  const isHero = size === 'hero';
  const height = size === 'sm' ? 18 : size === 'lg' ? 30 : 20;
  const width = Math.round(height * 7.6);

  return (
    <span
      className={`inline-flex items-center justify-center select-none whitespace-nowrap shrink-0 ${isHero ? 'w-full' : ''} ${className}`}
      aria-label="TRADEMIND"
    >
      <svg
        width={isHero ? undefined : width}
        height={isHero ? undefined : height}
        viewBox="0 0 274 36"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        role="img"
        aria-hidden="true"
        className={isHero ? 'block w-[min(92vw,980px)] h-auto' : 'block'}
      >
        {/* T */}
        <path
          d="M5 8H24M14.5 8V28"
          stroke="currentColor"
          strokeWidth="2.9"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        {/* R */}
        <path
          d="M33 28V8H43.2C47.6 8 50.6 10.7 50.6 14.3C50.6 17.9 47.6 20.4 43.2 20.4H33M42.8 20.4L51 28"
          stroke="currentColor"
          strokeWidth="2.9"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        {/* A */}
        <path
          d="M59 28L68.8 8L78.6 28M62.6 21.3H75"
          stroke="currentColor"
          strokeWidth="2.9"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        {/* D */}
        <path
          d="M87.5 28V8H95.4C102.3 8 106.5 12.1 106.5 18C106.5 23.9 102.3 28 95.4 28H87.5Z"
          stroke="currentColor"
          strokeWidth="2.9"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        {/* E */}
        <path
          d="M132.5 8H116V28H132.5M116 17.8H129.8"
          stroke="currentColor"
          strokeWidth="2.9"
          strokeLinecap="round"
          strokeLinejoin="round"
        />

        {/* subtle vertical rhythm divider */}
        <path d="M144.8 7V29" stroke="var(--mp-green)" strokeWidth="1.4" strokeOpacity="0.48" strokeLinecap="round" />

        {/* M — emerald brand accent */}
        <path
          d="M157 28V8L167.2 21.8L177.4 8V28"
          stroke="var(--mp-green)"
          strokeWidth="2.9"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        {/* I — crisp vertical stroke + signature softly rounded emerald pip */}
        <path
          d="M189.2 12.6V28"
          stroke="var(--mp-green)"
          strokeWidth="2.9"
          strokeLinecap="round"
        />
        <rect x="187.1" y="5.6" width="4.2" height="4.2" rx="1.3" fill="var(--mp-green)" />
        {/* N */}
        <path
          d="M201 28V8L218.2 28V8"
          stroke="var(--mp-green)"
          strokeWidth="2.9"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        {/* D */}
        <path
          d="M229.2 28V8H237.1C244 8 248.2 12.1 248.2 18C248.2 23.9 244 28 237.1 28H229.2Z"
          stroke="var(--mp-green)"
          strokeWidth="2.9"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        {/* subtle rounded green baseline tick */}
        <path d="M256.8 28H268.2" stroke="var(--mp-green)" strokeWidth="2.1" strokeOpacity="0.68" strokeLinecap="round" />
      </svg>
    </span>
  );
}

// Keep alias so existing imports stay intact
export const MindpipWordmark = TradeMindWordmark;
