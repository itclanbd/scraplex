import { SettingsForms } from "@/components/account/Actions";
import { Header } from "@/components/admin/ui";
import { pageAccount } from "@/lib/billing/account-data";

export const metadata = { title: "Account" };

export default async function Settings() {
  const { name, email } = await pageAccount();
  return (
    <>
      <Header title="Account" sub={email} />
      <SettingsForms name={name} />
    </>
  );
}
