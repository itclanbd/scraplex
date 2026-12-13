import { RunPanel } from "@/components/account/RunPanel";
import { Header } from "@/components/admin/ui";
import { pageAccount, rows } from "@/lib/billing/account-data";
import type { Account, OperationPrice } from "@/lib/billing/types";

export const metadata = { title: "Run a scraper" };

export default async function Run() {
  const { supabase, userId } = await pageAccount();
  const [prices, account] = await Promise.all([
    supabase.from("api_operations").select("*").then(r => rows<OperationPrice>(r)),
    supabase.from("credit_accounts").select("*").eq("user_id", userId).then(r => rows<Account>(r)[0]),
  ]);
  return (
    <>
      <Header title="Run a scraper" sub="You're charged only when results come back." />
      <RunPanel prices={prices} balance={account?.balance || 0} />
    </>
  );
}
