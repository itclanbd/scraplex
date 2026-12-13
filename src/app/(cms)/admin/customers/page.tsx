import { Guard } from "@/components/admin/perms";
import { CustomersScreen } from "@/components/admin/screens/Customers";
export const metadata = { title: "Customers" };
export default function Page() { return <Guard perm="billing.view"><CustomersScreen /></Guard>; }
