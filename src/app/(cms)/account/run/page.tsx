import { RunPanel } from "@/components/account/RunPanel";
import { Header } from "@/components/admin/ui";
import { pageAccount, rows } from "@/lib/billing/account-data";
import type { Account, OperationPrice } from "@/lib/billing/types";

export const metadata = { title: "Run a scraper" };

export default async function Run() {
  const { supabase, userId } = await pageAccount();
  const [opsRes, account, scrapersRes, settingsRes] = await Promise.all([
    supabase.from("api_operations").select("*").then(r => rows<OperationPrice>(r)),
    supabase.from("credit_accounts").select("*").eq("user_id", userId).then(r => rows<Account>(r)[0]),
    supabase.from("scrapers").select("slug, name, unit, cost_per_record, run_on_platform").then(r => (r.error ? [] : r.data || []) as { slug: string; name: string; unit: string; cost_per_record: number | null; run_on_platform: boolean }[]),
    supabase.from("billing_settings").select("default_cost_per_record").eq("id", 1).maybeSingle(),
  ]);
  const defRate = Number((settingsRes.data as { default_cost_per_record?: number } | null)?.default_cost_per_record ?? 0.1);
  const bySlug = new Map(scrapersRes.map(s => [s.slug, s]));
  const prices: OperationPrice[] = opsRes.map(op => {
    const sc = op.scraper_slug ? bySlug.get(op.scraper_slug) : undefined;
    const cpr = sc ? (sc.cost_per_record != null ? Number(sc.cost_per_record) : defRate) : null;
    return {
      ...op,
      cost_per_unit: Number(op.cost_per_unit),
      cost_per_record: cpr,
      scraper_name: sc?.name,
      record_unit: sc?.unit,
    };
  });
  return (
    <>
      <Header title="Run a scraper" sub="You're charged only when results come back." />
      <RunPanel prices={prices} balance={account?.balance || 0} />
    </>
  );
}
