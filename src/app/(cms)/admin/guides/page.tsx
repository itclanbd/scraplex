import { Guard } from "@/components/admin/perms";
import { GuidesList } from "@/components/admin/screens/Collections";
export const metadata = { title: "Guides" };
export default function Page() { return <Guard perm="guides.view"><GuidesList /></Guard>; }
