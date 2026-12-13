/* The permissions a role can hold. The database checks the same names (supabase/migrations/0003_roles.sql). */

export type Permission =
  | "pages.view" | "pages.edit" | "pages.publish" | "pages.delete"
  | "menus.view" | "menus.edit"
  | "scrapers.view" | "scrapers.edit" | "scrapers.publish" | "scrapers.delete"
  | "guides.view" | "guides.edit" | "guides.publish" | "guides.delete"
  | "media.view" | "media.upload" | "media.delete"
  | "leads.view" | "leads.edit" | "leads.delete"
  | "settings.view" | "settings.edit" | "mail.manage"
  | "users.view" | "users.manage" | "roles.manage"
  | "billing.view" | "billing.manage";

const content = (key: "pages" | "scrapers" | "guides", noun: string) => [
  { key: `${key}.view` as Permission, label: `See ${noun}`, help: "Open them in the CMS, including drafts." },
  { key: `${key}.edit` as Permission, label: "Create and edit drafts", help: "Changes to published items also need Publish." },
  { key: `${key}.publish` as Permission, label: "Publish", help: "Make items live, take them offline, and edit live items." },
  { key: `${key}.delete` as Permission, label: "Delete" },
];

export const PERMISSION_GROUPS: { group: string; items: { key: Permission; label: string; help?: string }[] }[] = [
  { group: "Pages", items: content("pages", "pages") },
  { group: "Menus", items: [{ key: "menus.view", label: "See menus" }, { key: "menus.edit", label: "Edit menus" }] },
  { group: "Scrapers", items: content("scrapers", "scrapers") },
  { group: "Guides", items: content("guides", "guides") },
  { group: "Media", items: [{ key: "media.view", label: "See the media library" }, { key: "media.upload", label: "Upload files" }, { key: "media.delete", label: "Delete files" }] },
  { group: "Leads", items: [
    { key: "leads.view", label: "See leads", help: "Includes names and email addresses, and CSV export." },
    { key: "leads.edit", label: "Change status and notes" },
    { key: "leads.delete", label: "Delete leads" },
  ] },
  { group: "Settings", items: [
    { key: "settings.view", label: "See site settings" },
    { key: "settings.edit", label: "Edit site settings and page templates" },
    { key: "mail.manage", label: "Email settings", help: "SMTP server and password for form emails." },
  ] },
  { group: "Billing", items: [
    { key: "billing.view", label: "See customers, payments and API usage", help: "Includes names, email addresses and balances." },
    { key: "billing.manage", label: "Manage plans, credits and payments", help: "Confirm payments, add or remove credits, suspend customers." },
  ] },
  { group: "Users", items: [
    { key: "users.view", label: "See users" },
    { key: "users.manage", label: "Add, edit and remove users", help: "Can only give out roles with permissions they have themselves." },
    { key: "roles.manage", label: "Create and edit roles" },
  ] },
];

export const ALL_PERMISSIONS = PERMISSION_GROUPS.flatMap(g => g.items.map(i => i.key));

/** Ticking an action also ticks what it needs (you can't edit what you can't see). */
export const REQUIRES: Partial<Record<Permission, Permission[]>> = {
  "pages.edit": ["pages.view"], "pages.publish": ["pages.edit", "pages.view"], "pages.delete": ["pages.view"],
  "menus.edit": ["menus.view"],
  "scrapers.edit": ["scrapers.view"], "scrapers.publish": ["scrapers.edit", "scrapers.view"], "scrapers.delete": ["scrapers.view"],
  "guides.edit": ["guides.view"], "guides.publish": ["guides.edit", "guides.view"], "guides.delete": ["guides.view"],
  "media.upload": ["media.view"], "media.delete": ["media.view"],
  "leads.edit": ["leads.view"], "leads.delete": ["leads.view"],
  "settings.edit": ["settings.view"],
  "users.manage": ["users.view"], "roles.manage": ["users.view"],
  "billing.manage": ["billing.view"],
};

/** Valid, de-duplicated permissions with their requirements added. */
export function normalizePermissions(list: unknown): Permission[] {
  const set = new Set<Permission>();
  const add = (p: Permission) => { if (set.has(p)) return; set.add(p); (REQUIRES[p] || []).forEach(add); };
  for (const p of Array.isArray(list) ? list : []) if (ALL_PERMISSIONS.includes(p as Permission)) add(p as Permission);
  return ALL_PERMISSIONS.filter(p => set.has(p));
}

export const can = (perms: readonly string[] | undefined, p: Permission) => !!perms && (perms.includes("*") || perms.includes(p));
export const isAdminPerms = (perms: readonly string[] | undefined) => !!perms?.includes("*");

/** True when every permission in `wanted` is also held by `holder` (so the holder may hand it out). */
export function covers(holder: readonly string[], wanted: readonly string[]) {
  if (holder.includes("*")) return true;
  if (wanted.includes("*")) return false;
  return wanted.every(p => holder.includes(p));
}

export interface Role {
  key: string;
  name: string;
  description: string;
  permissions: string[];
  is_system: boolean;
  sort: number;
  user_count?: number;
  updated_at?: string;
}
