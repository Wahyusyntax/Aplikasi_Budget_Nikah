import { Component, useEffect, useRef, useState } from 'react';

/* ------------------------------ Icons ------------------------------ */
const P = {
  home: 'M3 10.5 12 3l9 7.5M5.5 9.5V20h4.25v-5h4.5v5H18.5V9.5',
  budget: 'M4 7h16M4 12h16M4 17h10M4 4.5h16a1 1 0 0 1 1 1v13a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1v-13a1 1 0 0 1 1-1Z',
  receipt: 'M6 3h12v18l-3-2-3 2-3-2-3 2V3Zm3 5h6M9 12h6',
  users: 'M16 20v-1.5a3.5 3.5 0 0 0-3.5-3.5h-5A3.5 3.5 0 0 0 4 18.5V20m12-13.2a3.2 3.2 0 1 0 0-6.4 3.2 3.2 0 0 0 0 6.4Zm4 13.2v-1.6a3.4 3.4 0 0 0-2.6-3.3M11 10.4a3.2 3.2 0 1 0 0-6.4 3.2 3.2 0 0 0 0 6.4Z',
  check: 'M20 6.5 9.6 17 4 11.5',
  checklist: 'M4 6.5h2l1.5 1.5L10 6M4 12.5h2l1.5 1.5L10 12M4 18.5h2l1.5 1.5L10 18M13 7h7M13 13h7M13 19h7',
  chart: 'M4 20V10M10 20V4M16 20v-7M22 20H2',
  settings: 'M12 15.2a3.2 3.2 0 1 0 0-6.4 3.2 3.2 0 0 0 0 6.4Zm8-3.2a8 8 0 0 0-.14-1.42l2-1.55-2-3.46-2.36.96a8 8 0 0 0-2.45-1.42L14.6 2h-4l-.45 2.7a8 8 0 0 0-2.45 1.42L5.34 5.16l-2 3.46 2 1.55A8 8 0 0 0 5.2 12c0 .49.05.96.14 1.42l-2 1.55 2 3.46 2.36-.96a8 8 0 0 0 2.45 1.42L10.6 22h4l.45-2.7a8 8 0 0 0 2.45-1.42l2.36.96 2-3.46-2-1.55c.09-.46.14-.93.14-1.42Z',
  plus: 'M12 5v14M5 12h14',
  edit: 'M4 20h4L20 8l-4-4L4 16v4Z',
  trash: 'M4 7h16M9 7V4.5h6V7m-8 0 .8 13h8.4L19 7M10 11v6M14 11v6',
  close: 'M6 6l12 12M18 6 6 18',
  menu: 'M4 7h16M4 12h16M4 17h16',
  download: 'M12 3v12m0 0 4.5-4.5M12 15l-4.5-4.5M4 20h16',
  search: 'M11 19a8 8 0 1 0 0-16 8 8 0 0 0 0 16Zm10 2-4.5-4.5',
  ring: 'M12 3.5 8.5 8h7L12 3.5ZM8.5 8a5.5 5.5 0 1 0 7 0',
  warn: 'M12 3.5 2.8 20h18.4L12 3.5ZM12 9.5v5M12 17.2h.01',
  info: 'M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18Zm0-13h.01M11.5 11h1v5h1',
  bolt: 'M13 2 4.5 13.5H11l-1 8.5L19.5 10H13V2Z',
  copy: 'M9 9h10v11H9zM5 15H4V4h11v1',
  calendar: 'M4 6h16v15H4zM4 10h16M8 3v4M16 3v4',
  chevron: 'm9 6 6 6-6 6',
  eye: 'M2.5 12S6 5.8 12 5.8 21.5 12 21.5 12 18 18.2 12 18.2 2.5 12 2.5 12Zm9.5 2.4a2.4 2.4 0 1 0 0-4.8 2.4 2.4 0 0 0 0 4.8Z',
  logout: 'M15 4h4.5v16H15M11 8l-4 4 4 4M7 12h10',
  wallet: 'M3 8.5h18a1 1 0 0 1 1 1v9a1 1 0 0 1-1 1H3a1 1 0 0 1-1-1v-10a2 2 0 0 1 2-2h13.5M17 14h.01',
  target: 'M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18Zm0-4.5a4.5 4.5 0 1 0 0-9 4.5 4.5 0 0 0 0 9Zm0-4.5a.5.5 0 1 0 0-1 .5.5 0 0 0 0 1Z',
  spark: 'M12 3v4M12 17v4M3 12h4M17 12h4M6.5 6.5 9 9M15 15l2.5 2.5M17.5 6.5 15 9M9 15l-2.5 2.5',
};

export function Icon({ name, size = 18, className = '', strokeWidth = 1.7 }) {
  return (
    <svg
      className={`ico ${className}`}
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={strokeWidth}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      focusable="false"
    >
      <path d={P[name] || P.info} />
    </svg>
  );
}

/* ------------------------------ Layout bits ------------------------------ */
export function Card({ title, hint, right, children, className = '', lg = false }) {
  return (
    <section className={`card ${lg ? 'card-pad-lg' : ''} ${className}`}>
      {(title || right) && (
        <header className="card-head">
          {title && <h3>{title}</h3>}
          {hint && <span className="hint">{hint}</span>}
          {right && <div className="right">{right}</div>}
        </header>
      )}
      {children}
    </section>
  );
}

export function Stat({ label, value, foot, tone = 'var(--primary)', trend }) {
  return (
    <div className="stat" style={{ '--accent': tone }}>
      <div className="label">{label}</div>
      <div className="value">{value}</div>
      {foot && <div className={`foot ${trend || ''}`}>{foot}</div>}
    </div>
  );
}

export function Badge({ children, tone = 'primary', dot = null }) {
  return (
    <span className={`badge ${tone}`}>
      {dot && <i className="dot" style={{ background: dot }} />}
      {children}
    </span>
  );
}

export function Progress({ value, max = 100, tone = '', thin = false, label = null }) {
  const pct = max > 0 ? Math.min(100, Math.max(0, (value / max) * 100)) : 0;
  return (
    <div className="meter">
      {label && (
        <div className="top">
          <span>{label}</span>
          <span>{Math.round(pct)}%</span>
        </div>
      )}
      <div className={`progress ${tone} ${thin ? 'thin' : ''}`} role="progressbar" aria-valuenow={Math.round(pct)} aria-valuemin={0} aria-valuemax={100}>
        <span style={{ width: `${pct}%` }} />
      </div>
    </div>
  );
}

export function Empty({ title, text, action = null, icon = 'budget' }) {
  return (
    <div className="empty">
      <Icon name={icon} size={30} />
      <h3 style={{ marginTop: 10 }}>{title}</h3>
      {text && <p style={{ fontSize: 13.5, maxWidth: '42ch', margin: '0 auto 14px' }}>{text}</p>}
      {action}
    </div>
  );
}

/* ------------------------------ Form controls ------------------------------ */
export function Field({ label, error, hint, children, className = '' }) {
  return (
    <div className={`field ${className}`}>
      {label && <label>{label}</label>}
      {children}
      {error ? <span className="err">{error}</span> : hint ? <span className="hint">{hint}</span> : null}
    </div>
  );
}

export function MoneyInput({ value, onChange, id, placeholder = '0', error = false }) {
  const [text, setText] = useState(() => (value ? String(value) : ''));
  const focused = useRef(false);

  useEffect(() => {
    if (!focused.current) setText(value === 0 || value ? String(value) : '');
  }, [value]);

  return (
    <div className="input-group">
      <span className="prefix">Rp</span>
      <input
        id={id}
        className={`input input-money ${error ? 'is-error' : ''}`}
        inputMode="decimal"
        autoComplete="off"
        placeholder={placeholder}
        value={text}
        onFocus={() => {
          focused.current = true;
        }}
        onBlur={() => {
          focused.current = false;
          const n = Number(text.replace(/[^\d.-]/g, '')) || 0;
          setText(n ? String(n) : '');
          onChange(n);
        }}
        onChange={(e) => {
          setText(e.target.value);
          onChange(Number(e.target.value.replace(/[^\d.-]/g, '')) || 0);
        }}
      />
    </div>
  );
}

/* ------------------------------ Modal ------------------------------ */
export function Modal({ title, onClose, children, footer, wide = false }) {
  useEffect(() => {
    const onKey = (e) => e.key === 'Escape' && onClose();
    document.addEventListener('keydown', onKey);
    const prev = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.removeEventListener('keydown', onKey);
      document.body.style.overflow = prev;
    };
  }, [onClose]);

  return (
    <div className="modal-backdrop" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <div className="modal" role="dialog" aria-modal="true" aria-label={title} style={wide ? { width: 'min(860px, 100%)' } : undefined}>
        <header className="modal-head">
          <h3>{title}</h3>
          <button type="button" className="btn btn-ghost btn-icon spacer" style={{ marginLeft: 'auto' }} onClick={onClose} aria-label="Tutup">
            <Icon name="close" size={17} />
          </button>
        </header>
        <div className="modal-body">{children}</div>
        {footer && <footer className="modal-foot">{footer}</footer>}
      </div>
    </div>
  );
}

export function Confirm({ title = 'Yakin?', text, confirmLabel = 'Hapus', onConfirm, onCancel, busy = false, tone = 'danger' }) {
  return (
    <Modal
      title={title}
      onClose={onCancel}
      footer={
        <>
          <button type="button" className="btn" onClick={onCancel} disabled={busy}>
            Batal
          </button>
          <button type="button" className={`btn btn-${tone}`} onClick={onConfirm} disabled={busy}>
            {busy ? 'Menunggu…' : confirmLabel}
          </button>
        </>
      }
    >
      <p style={{ fontSize: 14, lineHeight: 1.55, color: 'var(--ink-2)' }}>{text}</p>
    </Modal>
  );
}

/* ------------------------------ Toasts ------------------------------ */
export function Toasts({ items, onDismiss }) {
  return (
    <div className="toasts" aria-live="polite">
      {items.map((t) => (
        <div key={t.id} className={`toast ${t.kind}`}>
          <Icon name={t.kind === 'error' ? 'warn' : t.kind === 'success' ? 'check' : 'info'} size={17} />
          <div style={{ minWidth: 0 }}>
            <div>{t.message}</div>
            {t.fields &&
              Object.entries(t.fields).map(([k, v]) => (
                <div key={k} style={{ fontSize: 12, opacity: 0.85, marginTop: 3 }}>
                  {k}: {v}
                </div>
              ))}
          </div>
          <button type="button" className="x" onClick={() => onDismiss(t.id)} aria-label="Tutup notifikasi">
            ✕
          </button>
        </div>
      ))}
    </div>
  );
}

/* ------------------------------ Boot skeleton ------------------------------ */
export function SkeletonPage() {
  return (
    <div className="app">
      <aside className="sidebar">
        <div className="brand">
          <span className="brand-mark">
            <Icon name="ring" size={21} strokeWidth={1.6} />
          </span>
          <div>
            <div className="brand-name">Budget Nikah</div>
            <div className="brand-sub">memuat data…</div>
          </div>
        </div>
        <nav className="nav" aria-hidden="true">
          {Array.from({ length: 6 }).map((_, i) => (
            <div key={i} className="skeleton" style={{ height: 34, borderRadius: 10 }} />
          ))}
        </nav>
      </aside>
      <div className="main">
        <header className="topbar">
          <div>
            <div className="skeleton" style={{ width: 190, height: 22, borderRadius: 8 }} />
            <div className="skeleton" style={{ width: 260, height: 12, borderRadius: 6, marginTop: 8 }} />
          </div>
        </header>
        <main className="page">
          <div className="grid grid-stats">
            {Array.from({ length: 4 }).map((_, i) => (
              <div key={i} className="skeleton" style={{ height: 92, borderRadius: 14 }} />
            ))}
          </div>
          <div className="grid split-70-30">
            <div className="skeleton" style={{ height: 320, borderRadius: 16 }} />
            <div className="skeleton" style={{ height: 320, borderRadius: 16 }} />
          </div>
        </main>
      </div>
    </div>
  );
}

/* ------------------------------ Error boundary ------------------------------ */
export class ErrorBoundary extends Component {
  constructor(props) {
    super(props);
    this.state = { error: null };
  }

  static getDerivedStateFromError(error) {
    return { error };
  }

  componentDidCatch(error, info) {
    console.error('UI crash:', error, info?.componentStack);
  }

  render() {
    if (this.state.error) {
      return (
        <div style={{ padding: 40, maxWidth: 620, margin: '40px auto' }} className="card">
          <h3 style={{ fontFamily: 'var(--font-display)', marginBottom: 8 }}>Halaman gagal ditampilkan</h3>
          <p style={{ fontSize: 13.5, color: 'var(--muted)', lineHeight: 1.6, marginBottom: 14 }}>{String(this.state.error?.message || this.state.error)}</p>
          <button type="button" className="btn btn-primary" onClick={() => window.location.reload()}>
            Muat ulang halaman
          </button>
        </div>
      );
    }
    return this.props.children;
  }
}
