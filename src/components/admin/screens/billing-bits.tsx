"use client";
import { useToast, ErrorBox, Loading } from "../ui";
import { errorMessage } from "@/lib/store/api";
import { useBillingGetQuery, useBillingSendMutation } from "@/lib/store/billing";

export type Owned = { email: string; full_name: string; user_id: string };

/** Loads billing/<path> and renders it once it's there. */
export function Load<T>({ path, children, poll }: { path: string; children: (data: T) => React.ReactNode; poll?: number }) {
  const { currentData, error, refetch } = useBillingGetQuery(path, { pollingInterval: poll, refetchOnMountOrArgChange: true });
  if (error) return <ErrorBox text={errorMessage(error)} retry={refetch} />;
  if (currentData === undefined) return <Loading />;
  return <>{children(currentData as T)}</>;
}

/** Sends a change and reports the outcome. Resolves to true when it worked. */
export function useSend() {
  const [send, state] = useBillingSendMutation();
  const toast = useToast();
  const run = async (method: "POST" | "PUT" | "DELETE", path: string, body?: unknown, ok = "Saved.") => {
    const r = await send({ path, method, body });
    if ("error" in r) { toast(errorMessage(r.error), "err"); return false; }
    toast(ok);
    return true;
  };
  return [run, state.isLoading] as const;
}
