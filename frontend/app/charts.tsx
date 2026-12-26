export function Columns({ rows }: { rows: { label: string; n: number }[] }) {
  const max = Math.max(...rows.map(r => r.n), 1);
  return <div className="cols">{rows.map((r, i) => <div key={i}><b>{r.n}</b><i style={{ height: `${(r.n / max) * 100}%` }} /><span>{r.label}</span></div>)}</div>;
}
export function Meter({ label, used, limit }: { label: string; used: number; limit: number }) {
  const pct = limit ? Math.min(100, (used / limit) * 100) : 100;
  return <div className={`meter ${pct >= 100 ? "full" : pct >= 80 ? "warn" : ""}`}>
    <p className="row"><strong>{label}</strong><span>{used} / {limit}</span></p><div><i style={{ width: `${pct}%` }} /></div>
    {pct >= 100 ? <small>Limit reached for this month.</small> : pct >= 80 && <small>Almost at your monthly limit.</small>}</div>;
}
