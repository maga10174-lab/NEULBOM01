import React, { useEffect, useMemo, useState } from 'react';
import { Modal } from './Modal';
import { PrinterIcon } from './icons';

export interface InvoiceStay {
  key: string;
  guestName: string;
  company?: string;
  people: number;
  checkIn: string;
  checkOut: string;
  nights: number;
  houseLabel: string;
  flightNumber?: string;
}

type Currency = 'USD' | 'MXN' | 'KRW';

const RATE_STORE_KEY = 'neulbom_invoice_rates';
const DEFAULT_STORE_KEY = 'neulbom_invoice_default';

const readStore = <T,>(key: string, fallback: T): T => {
  try {
    const raw = localStorage.getItem(key);
    return raw ? (JSON.parse(raw) as T) : fallback;
  } catch {
    return fallback;
  }
};
const writeStore = (key: string, value: unknown) => {
  try { localStorage.setItem(key, JSON.stringify(value)); } catch { /* storage unavailable */ }
};

const fmtMoney = (n: number, c: Currency) =>
  new Intl.NumberFormat(c === 'KRW' ? 'ko-KR' : 'en-US', {
    style: 'currency',
    currency: c,
    maximumFractionDigits: c === 'KRW' ? 0 : 2,
  }).format(n || 0);

const fmtDate = (s: string) => (s ? s.replace(/-/g, '.') : '-');

export const invoiceNumber = (stay: { key: string; checkIn: string }) =>
  `NB-${stay.checkIn.slice(2, 4)}${stay.checkIn.slice(5, 7)}-${stay.key.replace(/[^a-zA-Z0-9]/g, '').slice(-5).toUpperCase()}`;

export const StayInvoiceModal: React.FC<{ stay: InvoiceStay | null; onClose: () => void }> = ({ stay, onClose }) => {
  const defaults = readStore<{ rate: number; currency: Currency }>(DEFAULT_STORE_KEY, { rate: 0, currency: 'USD' });
  const [rate, setRate] = useState<number>(0);
  const [currency, setCurrency] = useState<Currency>(defaults.currency);
  const [extra, setExtra] = useState<number>(0);
  const [extraLabel, setExtraLabel] = useState('');

  useEffect(() => {
    if (!stay) return;
    const saved = readStore<Record<string, { rate: number; currency: Currency; extra?: number; extraLabel?: string }>>(RATE_STORE_KEY, {});
    const s = saved[stay.key];
    setRate(s?.rate ?? defaults.rate);
    setCurrency(s?.currency ?? defaults.currency);
    setExtra(s?.extra ?? 0);
    setExtraLabel(s?.extraLabel ?? '');
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [stay?.key]);

  const subtotal = useMemo(() => (stay ? rate * stay.nights : 0), [rate, stay]);
  const total = subtotal + (extra || 0);

  if (!stay) return null;

  const save = () => {
    const saved = readStore<Record<string, unknown>>(RATE_STORE_KEY, {});
    saved[stay.key] = { rate, currency, extra, extraLabel };
    writeStore(RATE_STORE_KEY, saved);
    writeStore(DEFAULT_STORE_KEY, { rate, currency });
  };

  const billTo = stay.company ? `${stay.company}${stay.guestName ? ` (${stay.guestName})` : ''}` : stay.guestName || '-';
  const invNo = invoiceNumber(stay);
  const issued = new Date().toISOString().slice(0, 10);

  const handlePrint = () => {
    save();
    const w = window.open('', '_blank', 'width=820,height=1000');
    if (!w) { alert('팝업이 차단되었습니다. 팝업을 허용해주세요.'); return; }
    const esc = (t: string) => t.replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]!));
    w.document.write(`<!DOCTYPE html><html><head><meta charset="utf-8"><title>Invoice ${invNo}</title>
<style>
body{font-family:'Noto Sans KR',Arial,sans-serif;color:#111;margin:48px;font-size:13px}
h1{font-size:28px;margin:0;letter-spacing:2px}.muted{color:#777}.row{display:flex;justify-content:space-between}
table{width:100%;border-collapse:collapse;margin-top:28px}th,td{padding:10px 8px;border-bottom:1px solid #e5e5e5;text-align:left}
th{background:#f6f6f6;font-weight:600}.r{text-align:right}.total td{font-weight:700;font-size:15px;border-bottom:2px solid #111}
</style></head><body>
<div class="row"><div><h1>INVOICE</h1><div class="muted">늘봄 게스트하우스 · Neulbom Guesthouse<br>Monterrey, N.L., México</div></div>
<div class="r"><b>${invNo}</b><br><span class="muted">발행일 ${fmtDate(issued)}</span></div></div>
<div style="margin-top:32px" class="row"><div><div class="muted">Bill to</div><b>${esc(billTo)}</b></div>
<div class="r"><div class="muted">Stay</div>${fmtDate(stay.checkIn)} → ${fmtDate(stay.checkOut)}<br>${esc(stay.houseLabel)}</div></div>
<table><thead><tr><th>항목 (Concepto)</th><th class="r">수량</th><th class="r">단가</th><th class="r">금액</th></tr></thead><tbody>
<tr><td>숙박 (Hospedaje) · ${stay.people}명</td><td class="r">${stay.nights}박</td><td class="r">${fmtMoney(rate, currency)}</td><td class="r">${fmtMoney(subtotal, currency)}</td></tr>
${extra ? `<tr><td>${esc(extraLabel || '기타 (Otros)')}</td><td class="r">1</td><td class="r">${fmtMoney(extra, currency)}</td><td class="r">${fmtMoney(extra, currency)}</td></tr>` : ''}
<tr class="total"><td colspan="3">합계 (Total)</td><td class="r">${fmtMoney(total, currency)}</td></tr>
</tbody></table>
<p class="muted" style="margin-top:40px">감사합니다. Gracias por su estancia.</p>
<script>window.onload=()=>{window.print()}</script></body></html>`);
    w.document.close();
  };

  return (
    <Modal isOpen={!!stay} onClose={() => { save(); onClose(); }} title={`인보이스 · ${invNo}`} size="lg">
      <div className="space-y-5 text-sm">
        <div className="flex justify-between gap-6">
          <div>
            <p className="text-xs text-gray-400">Bill to</p>
            <p className="font-semibold text-gray-900">{billTo}</p>
          </div>
          <div className="text-right">
            <p className="text-xs text-gray-400">Stay</p>
            <p className="text-gray-800 tabular-nums">{fmtDate(stay.checkIn)} → {fmtDate(stay.checkOut)}</p>
            <p className="text-gray-500">{stay.houseLabel}</p>
          </div>
        </div>

        <div className="grid grid-cols-3 gap-3">
          <label className="col-span-2">
            <span className="text-xs text-gray-500">1박 요금 (Tarifa/noche)</span>
            <input type="number" min={0} value={rate || ''} onChange={e => setRate(Number(e.target.value))}
              className="mt-1 w-full h-10 px-3 rounded-lg border border-gray-200 focus:outline-none focus:ring-2 focus:ring-primary-500" placeholder="0" />
          </label>
          <label>
            <span className="text-xs text-gray-500">통화</span>
            <select value={currency} onChange={e => setCurrency(e.target.value as Currency)}
              className="mt-1 w-full h-10 px-2 rounded-lg border border-gray-200 bg-white">
              <option>USD</option><option>MXN</option><option>KRW</option>
            </select>
          </label>
          <label className="col-span-2">
            <span className="text-xs text-gray-500">추가 항목 (선택)</span>
            <input value={extraLabel} onChange={e => setExtraLabel(e.target.value)} placeholder="예: 공항 픽업"
              className="mt-1 w-full h-10 px-3 rounded-lg border border-gray-200 focus:outline-none focus:ring-2 focus:ring-primary-500" />
          </label>
          <label>
            <span className="text-xs text-gray-500">금액</span>
            <input type="number" min={0} value={extra || ''} onChange={e => setExtra(Number(e.target.value))} placeholder="0"
              className="mt-1 w-full h-10 px-3 rounded-lg border border-gray-200 focus:outline-none focus:ring-2 focus:ring-primary-500" />
          </label>
        </div>

        <table className="w-full border-t border-gray-200">
          <tbody className="divide-y divide-gray-100">
            <tr><td className="py-2 text-gray-600">숙박 {stay.nights}박 × {fmtMoney(rate, currency)}</td><td className="py-2 text-right tabular-nums">{fmtMoney(subtotal, currency)}</td></tr>
            {extra > 0 && <tr><td className="py-2 text-gray-600">{extraLabel || '기타'}</td><td className="py-2 text-right tabular-nums">{fmtMoney(extra, currency)}</td></tr>}
            <tr><td className="py-3 font-bold text-gray-900">합계 (Total)</td><td className="py-3 text-right font-bold text-lg tabular-nums">{fmtMoney(total, currency)}</td></tr>
          </tbody>
        </table>

        <div className="flex justify-end gap-2">
          <button onClick={() => { save(); onClose(); }} className="px-4 h-10 rounded-lg text-gray-600 hover:bg-gray-100">닫기</button>
          <button onClick={handlePrint} className="px-4 h-10 rounded-lg bg-gray-900 text-white font-medium flex items-center gap-2 hover:bg-gray-800">
            <PrinterIcon className="w-4 h-4" /> 인쇄 / PDF 저장
          </button>
        </div>
      </div>
    </Modal>
  );
};
