"use client";
import { useState } from "react";
export function Calculator({ initial }: { initial: Record<string, number> }) {
  const [v, setV] = useState(initial);
  const revenue = v.monthly * 1499 + (v.yearly * 15999) / 12 + v.setups * 10000;
  const costs = [["SMS service", v.sms * v.smsRate], ["Meta messages", v.meta * v.metaRate], ["Database", v.database]] as const;
  const total = costs.reduce((s, c) => s + c[1], 0);
  const rs = (n: number) => `₹${Math.round(n).toLocaleString("en-IN")}`;
  const fields = [["monthly", "Monthly subscribers"], ["yearly", "Yearly subscribers"], ["setups", "Setup fees collected this month (count)"], ["sms", "SMS this month"], ["smsRate", "Cost per SMS (₹)"], ["meta", "Meta messages this month"], ["metaRate", "Cost per Meta message (₹)"], ["database", "Database charge per month (₹)"]];
  return <><ul className="stats">{[["Gross revenue", revenue], ["Expenses", total], ["Gross profit", revenue - total]].map(([l, n]) => <li key={l}><strong>{rs(n as number)}</strong><span>{l} this month</span></li>)}</ul>
    <ul>{costs.map(([l, n]) => <li key={l} className="row"><span>{l}</span><strong>{rs(n)}</strong></li>)}</ul>
    <form onSubmit={e => e.preventDefault()}>{fields.map(([k, l]) => <label key={k}>{l}<input type="number" min="0" step="any" value={v[k]} onChange={e => setV({ ...v, [k]: Number(e.target.value) })} /></label>)}</form></>;
}
