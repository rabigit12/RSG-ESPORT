import React, { useEffect } from 'react';
import { CheckCircle2, Info, ShieldAlert, X } from 'lucide-react';
import { ErrorBoundary } from './components/ErrorBoundary';
import { StoreProvider, useStore } from './context/StoreContext';
import { useRouter } from './lib/router';
import { ParticleField } from './components/ParticleField';
import { Navbar } from './components/Navbar';
import { Footer } from './components/Footer';
import { HomePage } from './pages/HomePage';
import { CatalogPage } from './pages/CatalogPage';
import { GameDetailsPage } from './pages/GameDetailsPage';
import { AdminPage } from './pages/AdminPage';
import {
  ContactPage,
  NotFoundPage,
  PrivacyPage,
  TermsPage,
} from './pages/StaticPages';

const AppShell: React.FC = () => {
  const { location, navigate } = useRouter();
  const { settings, isAdmin, toast, dismissToast } = useStore();
  const path = location.pathname;
  const isAdminRoute = path === '/admin' || path.startsWith('/admin/');

  // Sync document title cleanly per route
  useEffect(() => {
    const brand = settings.siteName || 'RSG ESPORT';
    if (path === '/') document.title = `${brand} — ${settings.tagline || 'YOUR GAMES. YOUR WORLD.'}`;
    else if (path === '/games') document.title = `Android Games — ${brand}`;
    else if (path === '/apps') document.title = `Android Apps — ${brand}`;
    else if (path === '/trending') document.title = `Trending — ${brand}`;
    else if (path === '/latest') document.title = `Latest Releases — ${brand}`;
    else if (path === '/search') document.title = `Search — ${brand}`;
    else if (isAdminRoute) document.title = `Admin Dashboard — ${brand}`;
    else if (path === '/privacy') document.title = `Privacy Policy — ${brand}`;
    else if (path === '/terms') document.title = `Terms & Conditions — ${brand}`;
    else if (path === '/contact') document.title = `Contact — ${brand}`;
  }, [isAdminRoute, path, settings.siteName, settings.tagline]);

  const renderPublicRoute = () => {
    if (settings.maintenanceMode && !isAdmin) {
      return (
        <div className="relative z-10 max-w-xl mx-auto px-4 py-28 text-center space-y-5">
          <p className="text-xs font-mono text-cyan-300 uppercase tracking-widest">
            Scheduled Maintenance
          </p>
          <h1 className="text-4xl sm:text-5xl font-extrabold text-white uppercase">
            {settings.siteName} is Upgrading
          </h1>
          <p className="text-sm text-slate-400 leading-relaxed">
            Our APK mirrors are receiving a brief maintenance update. Please check back shortly.
          </p>
          <button
            type="button"
            onClick={() => navigate('/admin')}
            className="px-4 py-2 rounded-lg border border-slate-700 text-xs text-slate-300 hover:text-white"
          >
            Administrator Login
          </button>
        </div>
      );
    }

    if (path === '/') return <HomePage onNavigate={navigate} />;

    if (path === '/games' || path === '/apps' || path === '/trending' || path === '/latest' || path === '/search') {
      const mode = path.slice(1) as 'games' | 'apps' | 'trending' | 'latest' | 'search';
      return (
        <CatalogPage
          mode={mode}
          initialQuery={location.params.get('q') || ''}
          initialCategory={location.params.get('category') || 'all'}
          initialSort={location.params.get('sort') || ''}
          onNavigate={navigate}
        />
      );
    }

    if (path.startsWith('/game/')) {
      const slug = decodeURIComponent(path.slice('/game/'.length));
      return <GameDetailsPage slug={slug} onNavigate={navigate} />;
    }

    if (path === '/privacy') return <PrivacyPage onNavigate={navigate} />;
    if (path === '/terms') return <TermsPage onNavigate={navigate} />;
    if (path === '/contact') return <ContactPage onNavigate={navigate} />;

    return <NotFoundPage onNavigate={navigate} />;
  };

  return (
    <div className="min-h-screen flex flex-col bg-[#05070E] text-slate-100 relative">
      {!isAdminRoute && <ParticleField />}

      {isAdminRoute ? (
        <AdminPage onNavigate={navigate} />
      ) : (
        <>
          <Navbar
            currentPath={path}
            siteName={settings.siteName}
            onNavigate={navigate}
          />
          <main className="flex-1">{renderPublicRoute()}</main>
          <Footer settings={settings} onNavigate={navigate} />
        </>
      )}

      {/* Global Toast Notification */}
      {toast && (
        <div
          role="status"
          aria-live="polite"
          className="fixed bottom-5 right-5 z-50 max-w-sm w-[calc(100%-2.5rem)] rounded-xl bg-[#0C1328]/95 backdrop-blur-xl border border-slate-700/80 shadow-2xl p-4 flex items-start gap-3"
        >
          {toast.tone === 'success' ? (
            <CheckCircle2 className="w-5 h-5 text-cyan-300 shrink-0 mt-0.5" />
          ) : toast.tone === 'error' ? (
            <ShieldAlert className="w-5 h-5 text-rose-400 shrink-0 mt-0.5" />
          ) : (
            <Info className="w-5 h-5 text-blue-300 shrink-0 mt-0.5" />
          )}
          <div className="min-w-0 flex-1">
            <p className="text-sm font-semibold text-white">{toast.title}</p>
            {toast.detail && (
              <p className="text-xs text-slate-400 mt-0.5 break-words">{toast.detail}</p>
            )}
          </div>
          <button
            type="button"
            onClick={dismissToast}
            className="text-slate-500 hover:text-white p-0.5 shrink-0"
            aria-label="Dismiss notification"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      )}
    </div>
  );
};

export default function App() {
  return (
    <ErrorBoundary>
      <StoreProvider>
        <AppShell />
      </StoreProvider>
    </ErrorBoundary>
  );
}
