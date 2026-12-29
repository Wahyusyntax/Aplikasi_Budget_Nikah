const IDR = new Intl.NumberFormat('id-ID', {
  style: 'currency',
  currency: 'IDR',
  maximumFractionDigits: 0,
});

const NUM = new Intl.NumberFormat('id-ID');

export const rupiah = (n) => IDR.format(Number(n) || 0);

export const shortMoney = (n) => {
  const v = Math.abs(Number(n) || 0);
  const sign = Number(n) < 0 ? '-' : '';
  if (v >= 1_000_000_000) return `${sign}${(v / 1_000_000_000).toLocaleString('id-ID', { maximumFractionDigits: 2 })} M`;
  if (v >= 1_000_000) return `${sign}${(v / 1_000_000).toLocaleString('id-ID', { maximumFractionDigits: v >= 10_000_000 ? 0 : 1 })} jt`;
  if (v >= 1_000) return `${sign}${(v / 1_000).toLocaleString('id-ID', { maximumFractionDigits: 0 })} rb`;
  return `${sign}${NUM.format(Math.round(v))}`;
};

const NUMF = (digits) => new Intl.NumberFormat('id-ID', { maximumFractionDigits: digits });

export const angka = (n, digits = 0) => NUMF(digits).format(Number(n) || 0);

export const persen = (n, digits = 0) => `${(Number(n) || 0).toLocaleString('id-ID', { maximumFractionDigits: digits })}%`;

export const parseNumber = (value) => {
  if (typeof value === 'number') return value;
  const cleaned = String(value ?? '').replace(/[^\d.,-]/g, '');
  if (!cleaned) return 0;
  if (/,/.test(cleaned) && /\./.test(cleaned)) return Number(cleaned.replace(/\./g, '').replace(',', '.')) || 0;
  if (/^\d{1,3}(\.\d{3})+$/.test(cleaned)) return Number(cleaned.replace(/\./g, '')) || 0;
  if (/^\d+,\d+$/.test(cleaned)) return Number(cleaned.replace(',', '.')) || 0;
  return Number(cleaned) || 0;
};

export const todayISO = () => new Date().toLocaleDateString('sv-SE');

export const isoToDate = (iso) => (iso ? new Date(`${String(iso).slice(0, 10)}T00:00:00`) : null);

export const tanggal = (iso) => {
  const d = isoToDate(iso);
  if (!d || Number.isNaN(d.getTime())) return '—';
  return d.toLocaleDateString('id-ID', { day: 'numeric', month: 'long', year: 'numeric' });
};

export const tanggalPendek = (iso) => {
  const d = isoToDate(iso);
  if (!d || Number.isNaN(d.getTime())) return '—';
  return d.toLocaleDateString('id-ID', { day: '2-digit', month: 'short', year: 'numeric' });
};

/** "H-45" / "H+12" / "Hari ini" */
export const hitungMundur = (iso) => {
  const d = isoToDate(iso);
  if (!d) return null;
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const diff = Math.round((d - today) / 86_400_000);
  if (diff === 0) return { label: 'Hari ini', days: 0, phase: 'today' };
  if (diff < 0) return { label: `Lewat ${Math.abs(diff)} hari`, days: diff, phase: 'past' };
  if (diff <= 7) return { label: `H-${diff}`, days: diff, phase: 'urgent' };
  if (diff <= 30) return { label: `H-${diff}`, days: diff, phase: 'soon' };
  if (diff >= 365) return { label: `${Math.floor(diff / 365)} th ${Math.round((diff % 365) / 30)} bln`, days: diff, phase: 'far' };
  return { label: `H-${diff}`, days: diff, phase: 'normal' };
};

export const bulanLabel = (ym) => {
  const [y, m] = String(ym).split('-').map(Number);
  if (!y || !m) return ym;
  return new Date(y, m - 1, 1).toLocaleDateString('id-ID', { month: 'short', year: '2-digit' });
};

export const statusLabel = {
  rencana: 'Rencana',
  negosiasi: 'Negosiasi',
  deal: 'Deal / DP',
  lunas: 'Lunas',
};

export const metodeLabel = {
  transfer: 'Transfer',
  tunai: 'Tunai',
  kartu_debit: 'Kartu debit',
  ewallet: 'E-wallet',
  kredit: 'Kartu kredit',
};

export const relasiLabel = {
  pengantin_wanita: 'Pengantin (pihak istri)',
  pengantin_pria: 'Pengantin (pihak suami)',
  keluarga_wanita: 'Keluarga istri',
  keluarga_pria: 'Keluarga suami',
  sponsor: 'Sponsor / bantuan',
  pinjaman: 'Pinjaman',
  hibah: 'Hibah / gift',
};

export const clamp = (n, min, max) => Math.min(max, Math.max(min, n));
