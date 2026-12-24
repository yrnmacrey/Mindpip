import { Shield, Sun, Moon } from 'lucide-react';
import type { SystemStatus, ThemeMode } from '../types/mindpip';
import { MindpipWordmark } from './MindpipWordmark';

interface MaintenanceScreenProps {
  status: SystemStatus;
  theme: ThemeMode;
  onToggleTheme: () => void;
  onAdminSignIn: () => void;
  isSignedIn: boolean;
  onSignOut: () => void;
  userEmail?: string | null;
}

export function MaintenanceScreen({
  status,
  theme,
  onToggleTheme,
  onAdminSignIn,
  isSignedIn,
  onSignOut,
  userEmail,
}: MaintenanceScreenProps) {
  return (
    <div className="min-h-screen mp-doodle-bg mp-text flex flex-col">
      <header className="flex items-center justify-between px-6 py-4 border-b mp-border">
        <MindpipWordmark size="sm" />
        <button
          type="button"
          onClick={onToggleTheme}
          className="inline-flex items-center gap-2 px-3.5 py-1.5 text-xs font-medium rounded-full border mp-border mp-surface hover:opacity-90 transition-opacity cursor-pointer"
          aria-label="Toggle theme"
        >
          {theme === 'dark' ? <Sun className="w-3.5 h-3.5" /> : <Moon className="w-3.5 h-3.5" />}
          <span>{theme === 'dark' ? 'Light' : 'Dark'}</span>
        </button>
      </header>

      <main className="flex-1 flex items-center justify-center p-6">
        <div className="max-w-xl w-full mp-surface border mp-border rounded-2xl p-9 md:p-11 space-y-6 mp-shadow">
          <div className="space-y-3">
            <p className="text-xs font-mono uppercase tracking-wider mp-muted">
              Scheduled Maintenance · Version {status.currentVersion}
            </p>
            <h1 className="text-2xl md:text-3xl font-semibold leading-tight">
              {status.maintenanceTitle || 'TradeMind is temporarily offline for updates'}
            </h1>
            <p className="text-sm md:text-base mp-muted leading-relaxed">
              {status.maintenanceMessage ||
                'We are applying updates and integrity checks. All journal entries, checklists, and psychology logs remain safely preserved.'}
            </p>
          </div>

          {status.estimatedReturn && (
            <div className="border-t border-b mp-border py-3 flex items-center justify-between text-xs">
              <span className="mp-muted">Estimated return</span>
              <span className="font-mono font-medium">{status.estimatedReturn}</span>
            </div>
          )}

          <div className="flex flex-wrap items-center justify-between gap-4 pt-1">
            {isSignedIn ? (
              <div className="flex items-center gap-3 text-xs mp-muted">
                <span>Signed in as {userEmail}</span>
                <button
                  type="button"
                  onClick={onSignOut}
                  className="underline hover:opacity-80 cursor-pointer"
                >
                  Sign out
                </button>
              </div>
            ) : (
              <button
                type="button"
                onClick={onAdminSignIn}
                className="inline-flex items-center gap-2 text-xs mp-muted hover:mp-text transition-colors cursor-pointer"
              >
                <Shield className="w-3.5 h-3.5" />
                <span>Developer sign-in</span>
              </button>
            )}
            <span className="text-xs mp-faint font-mono">YOU'RE ONE TRADE AWAY · THE TRADER IS THE EDGE.</span>
          </div>
        </div>
      </main>
    </div>
  );
}
