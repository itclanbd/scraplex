import { Guard } from "@/components/admin/perms";
import { MenusScreen } from "@/components/admin/screens/Misc";
export const metadata = { title: "Menus" };
export default function Page() { return <Guard perm="menus.view"><MenusScreen /></Guard>; }
