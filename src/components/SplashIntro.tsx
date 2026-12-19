import { useEffect, useState } from 'react';
import { MindpipWordmark } from './MindpipWordmark';

interface SplashIntroProps {
  onDone: () => void;
}

export function SplashIntro({ onDone }: SplashIntroProps) {
  const [exiting, setExiting] = useState(false);

  const dismiss = () => {
    setExiting((prev) => {
      if (prev) return prev;
      return true;
    });
  };

  useEffect(() => {
    const autoTimer = window.setTimeout(() => {
      setExiting(true);
    }, 2400);

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Enter' || e.key === ' ' || e.key === 'Escape') {
        e.preventDefault();
        setExiting(true);
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => {
      window.clearTimeout(autoTimer);
      window.removeEventListener('keydown', onKeyDown);
    };
  }, []);

  useEffect(() => {
    if (!exiting) return;
    const endTimer = window.setTimeout(() => {
      onDone();
    }, 520);
    return () => window.clearTimeout(endTimer);
  }, [exiting, onDone]);

  return (
    <div
      role="button"
      tabIndex={0}
      aria-label="Enter MINDPIP"
      onClick={dismiss}
      className={`fixed inset-0 z-[100] flex flex-col items-center justify-center px-6 mp-bg mp-chart-bg mp-text cursor-pointer select-none transition-all duration-500 ease-out ${
        exiting ? 'opacity-0 scale-[1.015] pointer-events-none' : 'opacity-100 scale-100'
      }`}
    >
      {/* Subtle ambient green radial vignette anchored softly behind the wordmark */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0"
        style={{
          background:
            'radial-gradient(ellipse 60% 45% at 50% 50%, var(--mp-green-soft) 0%, transparent 72%)',
        }}
      />

      <div className="relative flex flex-col items-center justify-center w-full max-w-5xl text-center space-y-6 md:space-y-8">
        <div className="mp-splash-logo w-full flex justify-center">
          <MindpipWordmark size="hero" />
        </div>

        <div className="mp-splash-slogan space-y-2.5">
          <p className="text-xl sm:text-2xl md:text-3xl font-medium tracking-tight mp-text">
            You&apos;re one trade away.
          </p>
          <p className="text-xs sm:text-sm font-mono tracking-[0.2em] uppercase mp-green">
            The trader is the edge.
          </p>
          <p className="text-xs sm:text-sm font-mono tracking-[0.12em] mp-muted">
            Lock in season begins.
          </p>
        </div>
      </div>
    </div>
  );
}
