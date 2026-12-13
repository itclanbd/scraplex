import { Guard } from "@/components/admin/perms";
import { CustomerScreen } from "@/components/admin/screens/Customers";
export const metadata = { title: "Customer" };
export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  return <Guard perm="billing.view"><CustomerScreen id={(await params).id} /></Guard>;
}
