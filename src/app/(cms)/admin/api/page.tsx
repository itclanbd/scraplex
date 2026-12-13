import { Guard } from "@/components/admin/perms";
import { ApiScreen } from "@/components/admin/screens/Billing";
export const metadata = { title: "API" };
export default function Page() { return <Guard perm="billing.view"><ApiScreen /></Guard>; }
