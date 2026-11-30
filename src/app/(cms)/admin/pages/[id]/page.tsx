import { PageEdit } from "@/components/admin/screens/Pages";
export const metadata = { title: "Edit page" };
export default async function Page({ params }: { params: Promise<{ id: string }> }) { return <PageEdit id={(await params).id} />; }
