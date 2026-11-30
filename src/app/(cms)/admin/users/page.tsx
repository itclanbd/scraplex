import { Guard } from "@/components/admin/perms";
import { UsersScreen } from "@/components/admin/screens/Users";
export const metadata = { title: "Users" };
export default function Page() { return <Guard perm="users.view"><UsersScreen /></Guard>; }
