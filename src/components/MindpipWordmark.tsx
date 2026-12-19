interface MindpipWordmarkProps {
  className?: string;
  size?: 'sm' | 'md' | 'lg' | 'hero';
}

// Bespoke geometric typographic wordmark where the refined strokes themselves
// form the mark and reveal "mindpip" — no generic paired icon.
export function MindpipWordmark({ className = '', size = 'md' }: MindpipWordmarkProps) {
  const isHero = size === 'hero';
  const height = size === 'sm' ? 18 : size === 'lg' ? 34 : 22;
  const width = Math.round(height * 5.1);

  return (
    <span
      className={`inline-flex items-center justify-center select-none whitespace-nowrap shrink-0 ${isHero ? 'w-full' : ''} ${className}`}
      aria-label="MINDPIP"
    >
      <svg
        width={isHero ? undefined : width}
        height={isHero ? undefined : height}
        viewBox="0 0 184 36"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        role="img"
        aria-hidden="true"
        className={isHero ? 'block w-[min(88vw,960px)] h-auto' : 'block'}
      >
        {/* m — continuous sleek arch */}
        <path
          d="M4 27.5V12.8C4 10.7 5.65 9 7.75 9C9.85 9 11.5 10.7 11.5 12.8V27.5M11.5 13.8C11.5 11.15 13.55 9 16.1 9C18.65 9 20.7 11.15 20.7 13.8V27.5"
          stroke="currentColor"
          strokeWidth="2.65"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        {/* i — vertical stem with softly rounded precision pip */}
        <path d="M31.5 12.5V27.5" stroke="currentColor" strokeWidth="2.65" strokeLinecap="round" />
        <rect x="29.6" y="4.2" width="3.8" height="3.8" rx="1.25" fill="currentColor" />
        {/* n */}
        <path
          d="M42.5 27.5V11.5M42.5 15C42.5 11.7 45.1 9 48.35 9C51.6 9 54.2 11.7 54.2 15V27.5"
          stroke="currentColor"
          strokeWidth="2.65"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        {/* d */}
        <path
          d="M78 5.2V27.5M78 18.25C78 23.36 74.05 27.5 69.15 27.5C64.25 27.5 60.3 23.36 60.3 18.25C60.3 13.14 64.25 9 69.15 9C74.05 9 78 13.14 78 18.25Z"
          stroke="currentColor"
          strokeWidth="2.65"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        {/* subtle vertical rhythm divider */}
        <path d="M89.2 7.5V28.5" stroke="var(--mp-green)" strokeWidth="1.25" strokeOpacity="0.4" strokeLinecap="round" />
        {/* p — green secondary brand accent */}
        <path
          d="M100.2 33.4V10.5M100.2 18.25C100.2 13.14 104.15 9 109.05 9C113.95 9 117.9 13.14 117.9 18.25C117.9 23.36 113.95 27.5 109.05 27.5C104.15 27.5 100.2 23.36 100.2 18.25Z"
          stroke="var(--mp-green)"
          strokeWidth="2.65"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        {/* i — mirrored green rounded pip */}
        <path d="M129 12.5V27.5" stroke="var(--mp-green)" strokeWidth="2.65" strokeLinecap="round" />
        <rect x="127.1" y="4.2" width="3.8" height="3.8" rx="1.25" fill="var(--mp-green)" />
        {/* p */}
        <path
          d="M140.2 33.4V10.5M140.2 18.25C140.2 13.14 144.15 9 149.05 9C153.95 9 157.9 13.14 157.9 18.25C157.9 23.36 153.95 27.5 149.05 27.5C144.15 27.5 140.2 23.36 140.2 18.25Z"
          stroke="var(--mp-green)"
          strokeWidth="2.65"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        {/* subtle rounded green baseline tick */}
        <path d="M167.5 27.5H177.5" stroke="var(--mp-green)" strokeWidth="1.9" strokeOpacity="0.65" strokeLinecap="round" />
      </svg>
    </span>
  );
}
