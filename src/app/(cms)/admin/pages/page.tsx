import { Guard } from "@/components/admin/perms";
import { PagesList } from "@/components/admin/screens/Pages";
export const metadata = { title: "Pages" };
export default function Page() { return <Guard perm="pages.view"><PagesList /></Guard>; }
