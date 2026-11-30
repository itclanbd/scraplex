import { GuideEdit } from "@/components/admin/screens/Collections";
export const metadata = { title: "Edit guide" };
export default async function Page({ params }: { params: Promise<{ id: string }> }) { return <GuideEdit id={(await params).id} />; }
