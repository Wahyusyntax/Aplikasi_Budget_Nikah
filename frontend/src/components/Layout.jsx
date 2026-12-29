import { useState } from 'react';
import { Icon } from './ui.jsx';
import { useApp } from '../lib/store.jsx';
import { hitungMundur, rupiah, tanggal } from '../lib/format.js';

export const NAV = [
  { key: 'dashboard', label: 'Dasbor', icon: 'home', title: 'Dasbor anggaran' },
  { key: 'anggaran', label: 'Anggaran', icon: 'budget', title: 'Rencana anggaran' },
  { key: 'pembayaran', label: 'Pembayaran', icon: 'receipt', title: 'Pembayaran & pelunasan' },
  { key: 'tanggungan', label: 'Tanggungan', icon: 'users', title: 'Pembagi beban biaya' },
  { key: 'checklist', label: 'Checklist', icon: 'checklist', title: 'Checklist & timeline' },
  { key: 'laporan', label: 'Laporan', icon: 'chart', title: 'Laporan & ekspor' },
  { key: 'pengaturan', label: 'Pengaturan', icon: 'settings', title: 'Pengaturan acara & akun' },
];

export default function Layout({ route, onNavigate, children, onNewEvent }) {
  const { events, eventId, selectEvent, summary, user, logout, busy } = useApp();
  const [open, setOpen] = useState(false);
  const meta = NAV.find((n) => n.key === route) || NAV[0];
  const ev = summary?.event;
  const cd = ev?.reception_date || ev?.akad_date;
  const cdInfo = hitungMundur(cd);

  const go = (key) => {
    onNavigate(key);
    setOpen(false);
  };

  return (
    <div className="app">
      <aside className={`sidebar ${open ? 'open' : ''}`}>
        <div className="brand">
          <span className="brand-mark">
            <Icon name="ring" size={21} strokeWidth={1.6} />
          </span>
          <div>
            <div className="brand-name">Budget Nikah</div>
            <div className="brand-sub">Rencana pernikahan tanpa bocor</div>
          </div>
        </div>

        <nav className="nav" aria-label="Navigasi utama">
          {NAV.map((n) => {
            const count =
              n.key === 'anggaran' ? summary?.totals?.item_count : n.key === 'checklist' ? summary?.progress?.task_late : null;
            return (
              <button
                key={n.key}
                type="button"
                className={`nav-link ${route === n.key ? 'is-active' : ''}`}
                onClick={() => go(n.key)}
                aria-current={route === n.key ? 'page' : undefined}
              >
                <Icon name={n.icon} />
                {n.label}
                {n.key === 'checklist' && count > 0 && <span className="pill" style={{ background: '#e0554f' }}>{count}</span>}
                {n.key === 'anggaran' && count != null && <span className="pill">{count}</span>}
              </button>
            );
          })}
        </nav>

        <div className="sidebar-foot">
          <button type="button" className="btn btn-block" onClick={onNewEvent} style={{ background: 'rgba(255,255,255,.1)', borderColor: 'rgba(255,255,255,.18)', color: '#fff' }}>
            <Icon name="plus" size={16} /> Acara baru
          </button>
          <div className="user-chip">
            <span className="avatar">{(user?.name || '?').slice(0, 2).toUpperCase()}</span>
            <div className="who">
              <strong>{user?.name}</strong>
              <span>{user?.email}</span>
            </div>
            <button type="button" className="btn btn-ghost btn-icon" onClick={logout} title="Keluar" aria-label="Keluar" style={{ color: '#cfc8ec', marginLeft: 'auto' }}>
              <Icon name="logout" size={17} />
            </button>
          </div>
        </div>
      </aside>

      {open && <div className="scrim" onClick={() => setOpen(false)} />}

      <div className="main">
        <header className="topbar">
          <button type="button" className="btn btn-ghost btn-icon menu-btn" onClick={() => setOpen(true)} aria-label="Buka menu">
            <Icon name="menu" size={20} />
          </button>
          <div>
            <h1>{meta.title}</h1>
            <div className="sub">
              {ev ? `${ev.title}${ev.guest_target ? ` · ${ev.guest_target} tamu` : ' · target tamu belum diisi'}` : 'Belum ada acara dipilih'}
              {ev?.reception_date ? ` · ${tanggal(ev.reception_date)}` : ''}
            </div>
          </div>

          <div className="topbar-actions">
            {events.length > 1 && (
              <select className="select" style={{ width: 'auto', minWidth: 168 }} value={eventId} onChange={(e) => selectEvent(e.target.value)} aria-label="Pilih acara">
                {events.map((e) => (
                  <option key={e.id} value={e.id}>
                    {e.title}
                  </option>
                ))}
              </select>
            )}
            {cdInfo && (
              <span className={`countdown ${cdInfo.phase}`}>
                <Icon name="calendar" size={15} />
                {cdInfo.label} {cdInfo.days > 0 ? 'menuju acara' : cdInfo.days === 0 ? 'hari bahagia' : ''}
              </span>
            )}
            {busy && <span className="badge amber">menyimpan…</span>}
          </div>
        </header>

        <main className="page">{children}</main>
      </div>

      <nav className="mobile-nav" aria-label="Navigasi bawah">
        {NAV.slice(0, 5).map((n) => (
          <a key={n.key} href={`#/${n.key}`} className={route === n.key ? 'is-active' : ''} onClick={(e) => { e.preventDefault(); go(n.key); }}>
            <Icon name={n.icon} size={19} />
            {n.label}
          </a>
        ))}
        <a href="#/laporan" className={route === 'laporan' || route === 'pengaturan' ? 'is-active' : ''} onClick={(e) => { e.preventDefault(); go(route === 'pengaturan' ? 'pengaturan' : 'laporan'); }}>
          <Icon name="chart" size={19} />
          {route === 'pengaturan' ? 'Setelan' : 'Laporan'}
        </a>
      </nav>
    </div>
  );
}
