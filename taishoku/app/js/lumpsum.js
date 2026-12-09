// Lump-sum Withdrawal Payment (脱退一時金) — rough estimate only. Pure functions, tested.
// Source: Japan Pension Service 「脱退一時金の制度」(page updated 2026-04-01, checked 2026-12-10)
//   https://www.nenkin.go.jp/service/jukyu/seido/sonota-kyufu/dattai-ichiji/20150406.html
// National Pension: premium of the fiscal year of the last paid month × 1/2 × factor
// Employees' Pension: average standard remuneration × payment rate,
//   payment rate = insurance rate × 1/2 × factor (rounded to 1 decimal place)
// Factor: 6,12,...,60 by coverage months (max 60 months when the last month is April 2021 or later).
// The real amount is decided by the Japan Pension Service from its records.

export const SOURCE = 'https://www.nenkin.go.jp/service/jukyu/seido/sonota-kyufu/dattai-ichiji/20150406.html';
export const SOURCE_EN = 'https://www.nenkin.go.jp/international/english/japanese-system/benefit/payment.html';
export const CHECKED = '2026-12-10';

// National Pension monthly premium by fiscal year (April–March).
// FY2026: 53,760 yen for factor 6 on the JPS table → 17,920 yen.
export const NP_PREMIUM = { 2026: 17920 };
// Employees' Pension insurance rate (fixed at 18.3% since September 2017).
export const EPI_RATE = 0.183;

export function factor(months) {
  const m = Math.floor(+months || 0);
  if (m < 6) return 0;
  return Math.min(60, Math.floor(m / 6) * 6);
}

// fiscal year of a 'YYYY-MM' month (April start)
export function fiscalYear(ym) {
  const [y, m] = String(ym).split('-').map(Number);
  return m >= 4 ? y : y - 1;
}

export function npEstimate({ months, lastPaidMonth }) {
  const f = factor(months);
  const fy = fiscalYear(lastPaidMonth);
  const premium = NP_PREMIUM[fy];
  if (!f) return { ok: false, reason: 'short', factor: 0 };
  if (!premium) return { ok: false, reason: 'year', factor: f, fy };
  return { ok: true, factor: f, fy, premium, amount: premium * f / 2 };
}

export function epiRate(months) {
  const f = factor(months);
  return Math.round(EPI_RATE * 0.5 * f * 10) / 10;
}

export function epiEstimate({ months, avgStandard }) {
  const f = factor(months);
  if (!f) return { ok: false, reason: 'short', factor: 0 };
  const avg = Math.max(0, +avgStandard || 0);
  if (!avg) return { ok: false, reason: 'avg', factor: f };
  const rate = epiRate(months);
  return { ok: true, factor: f, rate, amount: Math.round(avg * rate) };
}
