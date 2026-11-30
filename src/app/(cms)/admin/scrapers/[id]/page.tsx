import { Guard } from "@/components/admin/perms";
import { ScraperEdit } from "@/components/admin/screens/Collections";
export const metadata = { title: "Edit scraper" };
export default async function Page({ params }: { params: Promise<{ id: string }> }) { return <Guard perm="scrapers.view"><ScraperEdit id={(await params).id} /></Guard>; }
