import { saveCampaign } from "@backend/actions/dashboard";
export function CampaignForm({ c }: { c?: Record<string, string | number | null> }) {
  return <form action={saveCampaign}><input type="hidden" name="id" value={c?.id ?? ""} />
    <label>Campaign name<input name="name" required maxLength={80} defaultValue={c?.name ?? ""} /></label>
    <label>Approved WhatsApp template name<input name="template_name" required pattern="[a-z0-9_]+" defaultValue={c?.template_name ?? ""} /></label>
    <label>Template language code<input name="language" required defaultValue={c?.language ?? "en"} /></label>
    <label>Discount %<input name="percent" type="number" min="0.5" max="100" step="0.5" required defaultValue={c?.percent ?? 10} /></label>
    <label>Minimum bill (₹)<input name="min_bill" type="number" min="0" required defaultValue={c?.min_bill ?? 0} /></label>
    <label>Maximum discount (₹, optional)<input name="max_discount" type="number" min="1" defaultValue={c?.max_discount ?? ""} /></label>
    <label>Coupon valid for (days)<input name="valid_days" type="number" min="1" max="90" required defaultValue={c?.valid_days ?? 15} /></label>
    <button>Save draft</button></form>;
}
