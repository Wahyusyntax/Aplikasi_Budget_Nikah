import { useEffect, useState } from 'react';
import Layout, { NAV } from './components/Layout.jsx';
import NewEventModal from './components/NewEventModal.jsx';
import { Card, ErrorBoundary, Icon, SkeletonPage, Toasts } from './components/ui.jsx';
import { useApp } from './lib/store.jsx';
import Auth from './pages/Auth.jsx';
import Dashboard from './pages/Dashboard.jsx';
import Anggaran from './pages/Anggaran.jsx';
import Pembayaran from './pages/Pembayaran.jsx';
import Tanggungan from './pages/Tanggungan.jsx';
import Checklist from './pages/Checklist.jsx';
import Laporan from './pages/Laporan.jsx';
import Pengaturan from './pages/Pengaturan.jsx';

const PAGES = { dashboard: Dashboard, anggaran: Anggaran, pembayaran: Pembayaran, tanggungan: Tanggungan, checklist: Checklist, laporan: Laporan, pengaturan: Pengaturan };

const readRoute = () => {
  const raw = (window.location.hash || '').replace(/^#\/?/, '').split('?')[0];
  return NAV.some((n) => n.key === raw) ? raw : 'dashboard';
};

export default function App() {
  const { booting, user, summary, toasts, dismissToast } = useApp();
  const [route, setRoute] = useState(readRoute);
  const [newEvent, setNewEvent] = useState(false);

  useEffect(() => {
    const onHash = () => setRoute(readRoute());
    window.addEventListener('hashchange', onHash);
    if (!window.location.hash) window.location.hash = '#/dashboard';
    return () => window.removeEventListener('hashchange', onHash);
  }, []);

  const go = (key) => {
    window.location.hash = `#/${key}`;
    setRoute(key);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  if (booting) {
    return (
      <>
        <SkeletonPage />
        <Toasts items={toasts} onDismiss={dismissToast} />
      </>
    );
  }

  if (!user) {
    return (
      <>
        <ErrorBoundary>
          <Auth />
        </ErrorBoundary>
        <Toasts items={toasts} onDismiss={dismissToast} />
      </>
    );
  }

  const Page = PAGES[route] || Dashboard;

  return (
    <ErrorBoundary>
      <Layout route={route} onNavigate={go} onNewEvent={() => setNewEvent(true)}>
        {!summary ? (
          <Card>
            <div className="empty">
              <Icon name="ring" size={30} />
              <h3 style={{ marginTop: 10 }}>Belum ada acara</h3>
              <p style={{ fontSize: 13.5, maxWidth: '44ch', margin: '0 auto 14px' }}>
                Buat rencana anggaran pertama Anda. Kami siapkan 11 kategori preset beserta item dan timeline persiapannya.
              </p>
              <button type="button" className="btn btn-primary" onClick={() => setNewEvent(true)}>
                <Icon name="plus" size={16} /> Buat acara pertama
              </button>
            </div>
          </Card>
        ) : (
          <div className="reveal" key={`${route}-${summary.event?.id || 0}`}>
            <Page onNavigate={go} onNewEvent={() => setNewEvent(true)} />
          </div>
        )}
      </Layout>

      {newEvent && <NewEventModal onClose={() => setNewEvent(false)} />}
      <Toasts items={toasts} onDismiss={dismissToast} />
    </ErrorBoundary>
  );
}
