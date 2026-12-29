"use client";

import { ChevronDown, Trash2 } from "lucide-react";
import { useState, type ReactNode } from "react";
import { ShowDetailLayout } from "./show-layout";
import type { Show } from "../demo/model";
import { useDemo } from "../demo/demo-provider";
import { calculateFinance, initialLedger, paymentStatuses, toCents, type LedgerRow } from "../workspace/show-finance";
import { positionColor } from "../workspace/team-projection";

const currency = new Intl.NumberFormat("th-TH", {
  style: "currency",
  currency: "THB",
  trailingZeroDisplay: "stripIfInteger",
});
export const formatShowBaht = (baht: number) => currency.format(baht);
const money = (cents: number) => formatShowBaht(cents / 100);

function Amount({ label, cents, change }: { label: string; cents: number; change: (cents: number) => void }) {
  return <input aria-label={label} className="finance-amount" type="number" min="0" max="10000000000" step="0.01"
    defaultValue={cents ? cents / 100 : ""} placeholder="0" onChange={e => change(toCents(Number(e.target.value) || 0))} />;
}

export function ShowFinance({ show, notify }: { show: Show; notify: (message: string) => void }) {
  const { state, updateShow } = useDemo();
  const [ledger, setLedger] = useState(() => initialLedger(show));
  const [fee, setFee] = useState(show.fee);
  const [busy, setBusy] = useState(false);
  const result = calculateFinance(show, state.contacts, ledger, fee);
  function put(row: LedgerRow) {
    setLedger(prev => ({ ...prev, rows: prev.rows.some(item => item.id === row.id)
      ? prev.rows.map(item => item.id === row.id ? row : item) : [...prev.rows, row] }));
  }
  function remove(id: string) {
    setLedger(prev => ({ ...prev, rows: prev.rows.filter(row => row.id !== id) }));
  }
  function fixed(key: "travelIncome" | "fuel" | "toll" | "food", label: string) {
    return <FinanceRow name={label} amount={<Amount label={label} cents={ledger[key]}
      change={cents => setLedger(prev => ({ ...prev, [key]: cents }))} />} />;
  }

  function entries(category: LedgerRow["category"]) {
    return result.rows.filter(row => row.category === category).map(row => <FinanceRow key={row.id}
      name={row.personId ? <div className="finance-person">
        <span className="position-tag" title={row.role} style={{ backgroundColor: positionColor(row.role, state.options) }}>{row.role}</span>
        <span className="finance-person-name" title={row.name}>{row.name}</span>
      </div> : <>
        <input className="input" aria-label={category === "crew" ? "ชื่อทีมงาน" : "ชื่อรายการ"}
          placeholder={category === "crew" ? "ชื่อทีมงาน" : "ชื่อรายการ"} required maxLength={500} value={row.name}
          onChange={e => put({ ...row, name: e.target.value })} />
        {category === "crew" && <input className="input" aria-label="ตำแหน่ง" placeholder="ตำแหน่ง"
          required maxLength={500} value={row.role} onChange={e => put({ ...row, role: e.target.value })} />}
      </>}
      amount={<Amount label={row.personId ? `จำนวนเงิน · ${row.name} · ${row.role}` : "จำนวนเงิน"}
        cents={row.cents} change={cents => put({ ...row, cents })} />}
      action={!row.personId && <button className="btn btn-quiet admin-icon" type="button"
        aria-label={`ลบรายการ ${row.name}`} title="ลบรายการ" onClick={() => remove(row.id)}><Trash2 size={15} aria-hidden /></button>}
    />);
  }

  function add(category: "crew" | "other", label: string) {
    return <tr><td colSpan={3}><button className="btn btn-quiet" type="button"
      onClick={() => put({ id: crypto.randomUUID(), category, personId: null, name: "", role: "", cents: 0 })}>+ {label}</button></td></tr>;
  }

  return <ShowDetailLayout title={show.name} date={show.date} back={`/admin/shows/${show.id}`} backLabel="กลับไปที่โชว์">
    <form className="finance-page" onSubmit={async e => {
      e.preventDefault();
      if (busy) return;
      setBusy(true);
      try {
        if (await updateShow(show.id, { fee, ledger: { ...ledger, rows: result.rows }, expenses: result.costs / 100 })) notify("บันทึกบัญชีแล้ว");
      } finally { setBusy(false); }
    }}>
      <div className="finance-toolbar">
        <h2>บัญชีโชว์</h2>
        <button className="btn btn-primary" type="submit" disabled={busy}>{busy ? "กำลังบันทึก…" : "บันทึกบัญชี"}</button>
      </div>
      <dl className="finance-summary">
        <div className="card"><dt>รายรับทั้งหมด</dt><dd>{money(result.income)}</dd></div>
        <div className="card"><dt>รายจ่ายก่อนแบ่งศิลปิน</dt><dd>{money(result.costs)}</dd></div>
        <div className="card finance-summary-balance"><dt>ยอดคงเหลือสำหรับศิลปิน</dt><dd>{money(result.pool)}</dd></div>
        <div className="card">
          <dt id="finance-payment-label">สถานะการชำระเงิน</dt>
          <dd className="finance-payment-status" data-payment-status={ledger.paymentStatus}>
            <span className="finance-payment-value" aria-hidden="true">{ledger.paymentStatus ?? "เลือกสถานะ"}</span>
            <select aria-labelledby="finance-payment-label" disabled={busy} value={ledger.paymentStatus ?? ""} onChange={event => {
              const paymentStatus = paymentStatuses.find(status => status === event.target.value);
              setLedger(current => ({ ...current, paymentStatus }));
            }}>
              <option value="" disabled>เลือกสถานะ</option>
              {paymentStatuses.map(status => <option key={status}>{status}</option>)}
            </select>
            <ChevronDown size={16} aria-hidden />
          </dd>
        </div>
      </dl>
      <fieldset className="finance-sections" disabled={busy}>
        <FinanceSection name="รายรับ">
          <FinanceRow name="ค่าตัว" amount={<Amount label="ค่าตัว" cents={toCents(fee)} change={cents => setFee(cents / 100)} />} />
          {fixed("travelIncome", "ค่าเดินทางที่ได้รับ")}
        </FinanceSection>
        <FinanceSection name="หักเข้าวง">
          <FinanceRow name="10% ของค่าตัว" amount={money(result.deduction)} />
        </FinanceSection>
        <FinanceSection name="ค่าใช้จ่ายทีมงาน" subtotal={result.subtotals.crew}>
          {entries("crew")}
          {add("crew", "เพิ่มทีมงานเอง")}
        </FinanceSection>
        <FinanceSection name="ค่าใช้จ่ายการเดินทาง" subtotal={result.subtotals.van}>
          {entries("van")}
          {fixed("fuel", "ค่าน้ำมัน")}
          {fixed("toll", "ค่าทางด่วน")}
        </FinanceSection>
        <FinanceSection name="ค่าใช้จ่ายอื่น ๆ" subtotal={result.subtotals.other}>
          {fixed("food", "ค่าอาหาร")}
          {entries("other")}
          {add("other", "เพิ่มค่าใช้จ่ายอื่น")}
        </FinanceSection>
        <FinanceSection name="ส่วนแบ่งศิลปิน">
          {result.artists.map(artist => <FinanceRow key={artist.id} name={artist.name} amount={<strong>{money(artist.cents)}</strong>} className="finance-artist" />)}
          {!result.artists.length && <tr><td colSpan={3}>ยังไม่มีสมาชิก Band ในโชว์นี้</td></tr>}
        </FinanceSection>
      </fieldset>
    </form>
  </ShowDetailLayout>;
}

function FinanceSection({ name, subtotal, children }: { name: string; subtotal?: number; children: ReactNode }) {
  return <section className="finance-section">
    <h3>{name}</h3>
    <table className="finance-table" aria-label={name}>
      <colgroup><col /><col className="finance-money-column" /><col className="finance-action-column" /></colgroup>
      <thead><tr><th scope="col">รายการ</th><th scope="col">จำนวนเงิน (บาท)</th><td /></tr></thead>
      <tbody>{children}</tbody>
      {subtotal !== undefined && <tfoot><FinanceRow name="รวมหมวดนี้" amount={money(subtotal)} /></tfoot>}
    </table>
  </section>;
}

function FinanceRow({ name, amount, action, className }: { name: ReactNode; amount: ReactNode; action?: ReactNode; className?: string }) {
  return <tr className={className}>
    <th scope="row">{name}</th>
    <td className="finance-money">{amount}</td>
    <td className="finance-action">{action}</td>
  </tr>;
}
