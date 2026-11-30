import { Guard } from "@/components/admin/perms";
import { GuideEdit } from "@/components/admin/screens/Collections";
export const metadata = { title: "Edit guide" };
export default async function Page({ params }: { params: Promise<{ id: string }> }) { return <Guard perm="guides.view"><GuideEdit id={(await params).id} /></Guard>; }
