import { Menu, X } from 'lucide-react';
import { useState } from 'react';

export type NavTab = 'courses' | 'quests' | 'leaderboard' | 'portal' | 'webinars';

interface TopNavProps {
  activeTab: NavTab;
  onSelectTab: (tab: NavTab) => void;
  userDisplayName: string | null;
  isSigningIn: boolean;
  signInLabel?: string;
  onSignIn: () => void;
  onSignOut: () => void;
}

const NAV_ITEMS: { id: NavTab; label: string }[] = [
  { id: 'courses', label: 'Kelas' },
  { id: 'quests', label: 'Misi Harian' },
  { id: 'leaderboard', label: 'Peringkat' },
  { id: 'portal', label: 'Keluarga & Sekolah' },
  { id: 'webinars', label: 'Webinar' },
];

export function TopNav({
  activeTab,
  onSelectTab,
  userDisplayName,
  isSigningIn,
  signInLabel = 'Masuk Google',
  onSignIn,
  onSignOut,
}: TopNavProps) {
  const [mobileOpen, setMobileOpen] = useState(false);

  return (
    <header className="sticky top-0 z-30 bg-slate-950/95 backdrop-blur border-b border-slate-800/90 text-white">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-8">
        {/* Zone 1: Single-line wordmark */}
        <button
          type="button"
          onClick={() => {
            onSelectTab('courses');
            setMobileOpen(false);
          }}
          className="font-display text-lg font-bold tracking-tight text-white whitespace-nowrap shrink-0 hover:text-sky-300 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-400 rounded"
        >
          ION Edutech
        </button>

        {/* Zone 2: 5 concise single-line nav links */}
        <nav aria-label="Navigasi utama" className="hidden md:flex items-center gap-6">
          {NAV_ITEMS.map((item) => {
            const isActive = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => onSelectTab(item.id)}
                className={`py-1.5 text-sm font-medium whitespace-nowrap shrink-0 border-b-2 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-400 ${
                  isActive
                    ? 'border-sky-400 text-white'
                    : 'border-transparent text-slate-300 hover:text-white hover:border-slate-600'
                }`}
              >
                {item.label}
              </button>
            );
          })}
        </nav>

        {/* Zone 3: 1 primary action */}
        <div className="flex items-center gap-3 shrink-0">
          {userDisplayName ? (
            <button
              type="button"
              onClick={onSignOut}
              title={`Masuk sebagai ${userDisplayName}. Klik untuk keluar.`}
              className="px-4 py-2 text-xs sm:text-sm font-medium text-slate-100 bg-slate-800 hover:bg-slate-700 border border-slate-700 rounded-lg transition-colors whitespace-nowrap shrink-0 max-w-[190px] truncate focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-400"
            >
              Keluar ({userDisplayName.split(' ')[0]})
            </button>
          ) : (
            <button
              type="button"
              onClick={onSignIn}
              disabled={isSigningIn}
              className="px-4 py-2 text-xs sm:text-sm font-semibold text-white bg-sky-600 hover:bg-sky-500 disabled:opacity-60 rounded-lg transition-colors whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-400 focus-visible:ring-offset-2 focus-visible:ring-offset-slate-950"
            >
              {isSigningIn ? 'Sedang masuk...' : signInLabel}
            </button>
          )}

          <button
            type="button"
            onClick={() => setMobileOpen((prev) => !prev)}
            aria-label={mobileOpen ? 'Tutup menu navigasi' : 'Buka menu navigasi'}
            aria-expanded={mobileOpen}
            className="md:hidden p-2 text-slate-200 hover:bg-slate-800 rounded-lg min-h-[40px] min-w-[40px] flex items-center justify-center"
          >
            {mobileOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
          </button>
        </div>
      </div>

      {mobileOpen && (
        <nav
          aria-label="Navigasi seluler"
          className="md:hidden border-t border-slate-800 bg-slate-900 px-4 py-3 flex flex-col gap-1"
        >
          {NAV_ITEMS.map((item) => {
            const isActive = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => {
                  onSelectTab(item.id);
                  setMobileOpen(false);
                }}
                className={`text-left px-3 py-2.5 text-sm font-medium rounded-lg transition-colors min-h-[44px] ${
                  isActive
                    ? 'bg-sky-500/15 text-sky-300'
                    : 'text-slate-200 hover:bg-slate-800'
                }`}
              >
                {item.label}
              </button>
            );
          })}
        </nav>
      )}
    </header>
  );
}
