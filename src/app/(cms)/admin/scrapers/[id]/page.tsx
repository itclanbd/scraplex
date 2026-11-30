import { ScraperEdit } from "@/components/admin/screens/Collections";
export const metadata = { title: "Edit scraper" };
export default async function Page({ params }: { params: Promise<{ id: string }> }) { return <ScraperEdit id={(await params).id} />; }
