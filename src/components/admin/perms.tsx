"use client";
import { createContext, useContext } from "react";
import { can, type Permission } from "@/lib/permissions";

/* The signed-in user's permissions, for hiding what their role can't do. The API and the database enforce the same rules. */
const PermsCtx = createContext<string[]>([]);
export const PermsProvider = PermsCtx.Provider;
export const usePerms = () => useContext(PermsCtx);
export function useCan() {
  const perms = useContext(PermsCtx);
  return (p: Permission) => can(perms, p);
}

/** Shows children only when the user holds the permission; otherwise a short explanation. */
export function Guard({ perm, children }: { perm: Permission; children: React.ReactNode }) {
  const allowed = useCan()(perm);
  if (allowed) return <>{children}</>;
  return (
    <div className="a-denied">
      <h1>Not available with your role</h1>
      <p>Your role doesn&apos;t include access to this part of the CMS. Ask an administrator if you need it.</p>
    </div>
  );
}

type Area = "pages" | "scrapers" | "guides";

/** What the user may do with one page, scraper or guide, given its saved status. */
export function useDocAccess(area: Area, savedStatus?: string) {
  const c = useCan();
  const canCreate = c(`${area}.edit` as Permission);
  const canPublish = c(`${area}.publish` as Permission);
  const live = savedStatus === "published";
  const canEdit = canCreate && (!live || canPublish);
  const canDelete = c(`${area}.delete` as Permission) && (!live || canPublish);
  const reason = !canCreate ? "Read only: your role can view this but not edit it."
    : live && !canPublish ? "Read only: this is live, and your role can only edit drafts. Ask someone who can publish."
    : "";
  return { canCreate, canEdit, canPublish, canDelete, reason };
}

/** Published/Draft picker that only offers Published to roles allowed to publish. */
export function StatusSelect({ value, onChange, canPublish, disabled }: { value: string; onChange: (v: "published" | "draft") => void; canPublish: boolean; disabled?: boolean }) {
  return (
    <select className="f-in a-status-sel" value={value} disabled={disabled} onChange={e => onChange(e.target.value as "published" | "draft")} aria-label="Status"
      title={canPublish ? undefined : "Your role can save drafts; someone who can publish puts them live."}>
      <option value="published" disabled={!canPublish}>Published</option>
      <option value="draft">Draft</option>
    </select>
  );
}

export function ReadOnlyNote({ text }: { text: string }) {
  return text ? <p className="a-warn a-readonly">{text}</p> : null;
}
