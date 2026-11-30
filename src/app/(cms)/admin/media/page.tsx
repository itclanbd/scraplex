import { Guard } from "@/components/admin/perms";
import { MediaScreen } from "@/components/admin/screens/Misc";
export const metadata = { title: "Media" };
export default function Page() { return <Guard perm="media.view"><MediaScreen /></Guard>; }
