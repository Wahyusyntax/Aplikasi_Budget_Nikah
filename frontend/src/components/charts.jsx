import { shortMoney, persen, bulanLabel } from '../lib/format.js';

/** Cincin proporsi anggaran per kategori. */
export function Donut({ data = [], size = 168, thickness = 22, centerTop, centerBottom, stack = false }) {
  const total = data.reduce((a, d) => a + Math.max(0, d.value), 0);
  const r = (size - thickness) / 2;
  const c = 2 * Math.PI * r;
  let acc = 0;

  return (
    <div className={`donut-wrap${stack ? ' is-stack' : ''}`}>
      <div style={{ width: size, height: size, position: 'relative', flex: '0 0 auto' }}>
        <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} role="img" aria-label="Proporsi anggaran per kategori">
          <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke="#eeeaf8" strokeWidth={thickness} />
          {total > 0 &&
            data.map((d, i) => {
              const frac = Math.max(0, d.value) / total;
              const dash = `${frac * c} ${c}`;
              const offset = -acc * c;
              acc += frac;
              return (
                <circle
                  key={d.label + i}
                  cx={size / 2}
                  cy={size / 2}
                  r={r}
                  fill="none"
                  stroke={d.color || '#6366f1'}
                  strokeWidth={thickness}
                  strokeDasharray={dash}
                  strokeDashoffset={offset}
                  transform={`rotate(-90 ${size / 2} ${size / 2})`}
                  strokeLinecap="butt"
                />
              );
            })}
        </svg>
        <div style={{ position: 'absolute', inset: 0, display: 'grid', placeItems: 'center', textAlign: 'center' }}>
          <div>
            <div className="donut-center" style={{ fontSize: size / 8, lineHeight: 1.15 }}>
              {centerTop}
            </div>
            <div style={{ fontSize: 11.5, color: 'var(--muted)', marginTop: 2 }}>{centerBottom}</div>
          </div>
        </div>
      </div>
      <div className="chart-legend donut-legend">
        {data.map((d, i) => (
          <div className="legend-item" key={d.label + i}>
            <i className="dot" style={{ background: d.color || '#6366f1' }} />
            <span className="nm">{d.label}</span>
            <span className="vl">{shortMoney(d.value)}</span>
            <span className="pc">{total > 0 ? persen((d.value / total) * 100, 1) : '0%'}</span>
          </div>
        ))}
        {data.length === 0 && <span className="hint">Belum ada data.</span>}
      </div>
    </div>
  );
}

/** Pagu vs realisasi per kategori: baris dengan penanda batas pagu. */
export function BudgetBars({ rows = [], onSelect = null }) {
  const max = Math.max(1, ...rows.map((r) => Math.max(r.planned_amount, r.itemized)));
  return (
    <div className="bar-list">
      {rows.map((r) => {
        const over = r.planned_amount > 0 && r.itemized > r.planned_amount;
        const width = (r.itemized / max) * 100;
        const capPos = r.planned_amount > 0 ? (r.planned_amount / max) * 100 : null;
        return (
          <div
            className="bar-row"
            key={r.id}
            onClick={() => onSelect && onSelect(r)}
            style={onSelect ? { cursor: 'pointer' } : undefined}
          >
            <div className="head">
              <i className="dot" style={{ background: r.color }} />
              <span className="nm">{r.name}</span>
              {over && <span className="badge red">lebih {shortMoney(Math.abs(r.variance))}</span>}
              <span className="amt">
                {shortMoney(r.itemized)} <span style={{ color: 'var(--muted)', fontWeight: 500 }}>/ {shortMoney(r.planned_amount)}</span>
              </span>
            </div>
            <div className="bar-track" title={`${r.name}: realisasi ${shortMoney(r.itemized)} dari pagu ${shortMoney(r.planned_amount)}`}>
              <span className="bar-fill" style={{ width: `${width}%`, background: over ? 'linear-gradient(90deg,#f87171,#dc2626)' : r.color }} />
              {capPos !== null && <span className="bar-cap" style={{ left: `${Math.min(capPos, 100)}%` }} />}
            </div>
          </div>
        );
      })}
      {rows.length === 0 && <span className="hint">Belum ada kategori.</span>}
    </div>
  );
}

/** Pembayaran per bulan (batang bertumpuk: terbayar vs rencana sisa). */
export function Trend({ monthly = {}, budget = 0 }) {
  const entries = Object.entries(monthly).sort(([a], [b]) => (a < b ? -1 : 1));
  if (entries.length === 0) {
    return <p className="hint">Belum ada pembayaran tercatat. Catat DP di menu Pembayaran untuk melihat tren.</p>;
  }
  const max = Math.max(...entries.map(([, v]) => v), 1);
  return (
    <div className="trend">
      {entries.map(([ym, v]) => (
        <div className="col" key={ym}>
          <div className="stack-bar" style={{ height: 104 }} title={`${bulanLabel(ym)}: ${shortMoney(v)}`}>
            <div className="seg-paid" style={{ height: `${(v / max) * 100}%` }} />
          </div>
          <span className="lb">{bulanLabel(ym)}</span>
          <span className="lb" style={{ color: 'var(--ink-2)', fontWeight: 600 }}>
            {shortMoney(v)}
          </span>
        </div>
      ))}
    </div>
  );
}

/** Ring kecil untuk satu metrik (0-100). */
export function Ring({ value = 0, size = 92, thickness = 10, color = 'var(--primary)', label }) {
  const r = (size - thickness) / 2;
  const c = 2 * Math.PI * r;
  const pct = Math.max(0, Math.min(100, value));
  return (
    <div className="kpi-ring" style={{ width: size, height: size }}>
      <svg width={size} height={size}>
        <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke="#eeeaf8" strokeWidth={thickness} />
        <circle
          cx={size / 2}
          cy={size / 2}
          r={r}
          fill="none"
          stroke={color}
          strokeWidth={thickness}
          strokeLinecap="round"
          strokeDasharray={`${(pct / 100) * c} ${c}`}
          transform={`rotate(-90 ${size / 2} ${size / 2})`}
          style={{ transition: 'stroke-dasharray .6s cubic-bezier(.22,1,.36,1)' }}
        />
      </svg>
      <div className="mid">
        <b>{persen(pct, 0)}</b>
        <span>{label}</span>
      </div>
    </div>
  );
}
