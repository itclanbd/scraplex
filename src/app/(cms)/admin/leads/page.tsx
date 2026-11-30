import { Guard } from "@/components/admin/perms";
import { LeadsScreen } from "@/components/admin/screens/Misc";
export const metadata = { title: "Leads" };
export default function Page() { return <Guard perm="leads.view"><LeadsScreen /></Guard>; }
