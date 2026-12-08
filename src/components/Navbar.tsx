import React, { useState } from 'react';
import { Menu, X } from 'lucide-react';
import { BrandMark } from './BrandMark';

interface NavbarProps {
  currentPath: string;
  siteName: string;
  onNavigate: (path: string) => void;
}

const NAV_LINKS = [
  { label: 'Home', path: '/' },
  { label: 'Games', path: '/games' },
  { label: 'Apps', path: '/apps' },
  { label: 'Trending', path: '/trending' },
  { label: 'Latest', path: '/latest' },
];

export const Navbar: React.FC<NavbarProps> = ({ currentPath, siteName, onNavigate }) => {
  const [mobileOpen, setMobileOpen] = useState(false);

  const handleNav = (e: React.MouseEvent, path: string) => {
    e.preventDefault();
    setMobileOpen(false);
    onNavigate(path);
  };

  return (
    <header className="sticky top-0 z-40 rsg-glass border-x-0 border-t-0">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-8">
        {/* Zone 1: Brand wordmark (single clean line) */}
        <a
          href="/"
          onClick={(e) => handleNav(e, '/')}
          className="inline-flex items-center gap-2.5 text-xl font-extrabold tracking-[0.08em] text-white font-display-face whitespace-nowrap shrink-0"
        >
          <BrandMark className="w-8 h-8 shrink-0" />
          <span>{siteName || 'RSG ESPORT'}</span>
        </a>

        {/* Zone 2: 5 concise single-line navigation links */}
        <nav aria-label="Primary navigation" className="hidden md:flex items-center gap-7">
          {NAV_LINKS.map((item) => {
            const active =
              item.path === '/'
                ? currentPath === '/'
                : currentPath === item.path || currentPath.startsWith(`${item.path}/`);
            return (
              <a
                key={item.path}
                href={item.path}
                onClick={(e) => handleNav(e, item.path)}
                className={`relative py-1 text-sm font-medium transition-colors whitespace-nowrap shrink-0 ${
                  active ? 'text-cyan-300' : 'text-slate-300 hover:text-white'
                }`}
              >
                {item.label}
                <span
                  aria-hidden="true"
                  className={`absolute left-0 right-0 -bottom-0.5 h-[2px] bg-gradient-to-r from-cyan-400 to-violet-500 transition-transform duration-200 origin-left ${
                    active ? 'scale-x-100' : 'scale-x-0'
                  }`}
                />
              </a>
            );
          })}
        </nav>

        {/* Zone 3: 1 primary action */}
        <div className="flex items-center gap-3 shrink-0">
          <a
            href="/admin"
            onClick={(e) => handleNav(e, '/admin')}
            className="hidden sm:inline-flex items-center justify-center px-4 py-2 rounded-lg border border-cyan-400/35 bg-cyan-500/10 text-cyan-200 hover:bg-cyan-500/20 hover:border-cyan-300/60 text-xs font-semibold tracking-wide transition-colors whitespace-nowrap shrink-0"
          >
            Admin Panel
          </a>
          <button
            type="button"
            onClick={() => setMobileOpen((v) => !v)}
            className="md:hidden w-10 h-10 inline-flex items-center justify-center rounded-lg border border-slate-700/80 text-slate-200 hover:text-white hover:border-cyan-400/50 transition-colors"
            aria-label={mobileOpen ? 'Close navigation menu' : 'Open navigation menu'}
            aria-expanded={mobileOpen}
          >
            {mobileOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
          </button>
        </div>
      </div>

      {/* Mobile slide-down drawer */}
      {mobileOpen && (
        <div className="md:hidden border-t border-slate-800/90 bg-[#070B18]/98 backdrop-blur-xl px-4 py-4 space-y-1">
          {NAV_LINKS.map((item) => {
            const active = item.path === '/' ? currentPath === '/' : currentPath === item.path;
            return (
              <a
                key={item.path}
                href={item.path}
                onClick={(e) => handleNav(e, item.path)}
                className={`block px-3 py-3 rounded-lg text-sm font-medium transition-colors ${
                  active
                    ? 'bg-cyan-500/12 text-cyan-300'
                    : 'text-slate-200 hover:bg-slate-800/60 hover:text-white'
                }`}
              >
                {item.label}
              </a>
            );
          })}
          <a
            href="/search"
            onClick={(e) => handleNav(e, '/search')}
            className="block px-3 py-3 rounded-lg text-sm font-medium text-slate-200 hover:bg-slate-800/60 hover:text-white"
          >
            Search Catalog
          </a>
          <a
            href="/admin"
            onClick={(e) => handleNav(e, '/admin')}
            className="mt-2 block px-3 py-3 rounded-lg rsg-btn-primary text-center text-sm font-semibold"
          >
            Admin Panel
          </a>
        </div>
      )}
    </header>
  );
};
