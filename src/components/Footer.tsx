import React from 'react';
import { BrandMark } from './BrandMark';
import type { WebsiteSettingsRecord } from '../types/catalog';

interface FooterProps {
  settings: WebsiteSettingsRecord;
  onNavigate: (path: string) => void;
}

export const Footer: React.FC<FooterProps> = ({ settings, onNavigate }) => {
  const link = (path: string, label: string) => (
    <a
      href={path}
      onClick={(e) => {
        e.preventDefault();
        onNavigate(path);
      }}
      className="text-sm text-slate-400 hover:text-cyan-300 transition-colors"
    >
      {label}
    </a>
  );

  return (
    <footer className="relative z-10 border-t border-slate-800/80 bg-[#04060C] mt-24">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-14">
        <div className="grid grid-cols-1 md:grid-cols-4 gap-10">
          <div className="md:col-span-2 space-y-3">
            <a
              href="/"
              onClick={(e) => {
                e.preventDefault();
                onNavigate('/');
              }}
              className="inline-flex items-center gap-2.5 text-2xl font-extrabold tracking-[0.08em] text-white font-display-face"
            >
              <BrandMark className="w-8 h-8" />
              <span>{settings.siteName || 'RSG ESPORT'}</span>
            </a>
            <p className="text-xs font-mono tracking-[0.18em] text-cyan-300/90 uppercase">
              {settings.tagline || 'YOUR GAMES. YOUR WORLD.'}
            </p>
            <p className="text-sm text-slate-400 max-w-md leading-relaxed pt-1">
              {settings.footerText}
            </p>
          </div>

          <div className="space-y-3">
            <h4 className="text-sm font-semibold text-white tracking-wide">Catalog</h4>
            <ul className="space-y-2.5">
              <li>{link('/', 'Home')}</li>
              <li>{link('/games', 'Android Games')}</li>
              <li>{link('/apps', 'Android Apps')}</li>
              <li>{link('/trending', 'Trending Now')}</li>
              <li>{link('/latest', 'Latest Releases')}</li>
              <li>{link('/search', 'Search APKs')}</li>
            </ul>
          </div>

          <div className="space-y-3">
            <h4 className="text-sm font-semibold text-white tracking-wide">Platform</h4>
            <ul className="space-y-2.5">
              <li>{link('/contact', 'Contact & DMCA')}</li>
              <li>{link('/privacy', 'Privacy Policy')}</li>
              <li>{link('/terms', 'Terms & Conditions')}</li>
              <li>{link('/admin', 'Admin Dashboard')}</li>
            </ul>
          </div>
        </div>

        <div className="mt-12 pt-6 border-t border-slate-800/70 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 text-xs text-slate-500">
          <p>© {new Date().getFullYear()} {settings.siteName || 'RSG ESPORT'}. All rights reserved.</p>
          <p className="font-mono">{settings.contactEmail}</p>
        </div>
      </div>
    </footer>
  );
};
