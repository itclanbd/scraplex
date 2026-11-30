import { Guard } from "@/components/admin/perms";
import { ScrapersList } from "@/components/admin/screens/Collections";
export const metadata = { title: "Scrapers" };
export default function Page() { return <Guard perm="scrapers.view"><ScrapersList /></Guard>; }
