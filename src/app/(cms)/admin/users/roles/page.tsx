import { RolesScreen } from "@/components/admin/screens/Users";
export const metadata = { title: "Roles" };
// Any CMS user may look at the roles (read only); editing needs roles.manage.
export default function Page() { return <RolesScreen />; }
