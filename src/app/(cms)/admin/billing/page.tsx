import { Guard } from "@/components/admin/perms";
import { BillingScreen } from "@/components/admin/screens/Billing";
export const metadata = { title: "Billing" };
export default function Page() { return <Guard perm="billing.view"><BillingScreen /></Guard>; }
