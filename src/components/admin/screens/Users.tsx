"use client";
import { useMemo, useState } from "react";
import NextLink from "next/link";
import { usePathname } from "next/navigation";
import { Card, Empty, ErrorBox, Header, Loading, Modal, initials, timeAgo, useToast } from "../ui";
import { useCan, usePerms } from "../perms";
import { CustomerList } from "./Customers";
import {
  errorMessage, useCreateRoleMutation, useCreateUserMutation, useDeleteRoleMutation, useDeleteUserMutation,
  useListRolesQuery, useListUsersQuery, useUpdateRoleMutation, useUpdateUserMutation, type CmsUser,
} from "@/lib/store/api";
import { PERMISSION_GROUPS, REQUIRES, covers, normalizePermissions, type Permission, type Role } from "@/lib/permissions";

function Tabs() {
  const pathname = usePathname(), c = useCan();
  const tabs = [
    { href: "/admin/users", label: "Users", show: c("users.view") },
    { href: "/admin/users/roles", label: "Roles and permissions", show: c("roles.manage") || c("users.view") },
  ].filter(t => t.show);
  return <div className="a-tabs" role="tablist">{tabs.map(t => <NextLink key={t.href} href={t.href} role="tab" aria-selected={pathname === t.href}>{t.label}</NextLink>)}</div>;
}

function genPassword() {
  const chars = "ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnpqrstuvwxyz23456789-_";
  const a = new Uint32Array(16); crypto.getRandomValues(a);
  return Array.from(a, n => chars[n % chars.length]).join("");
}

function PasswordInput({ value, onChange, label = "Password" }: { value: string; onChange: (v: string) => void; label?: string }) {
  const [show, setShow] = useState(false);
  return (
    <div className="f-row wide">
      <span className="f-label">{label}</span>
      <div className="u-pw">
        <input className="f-in" type={show ? "text" : "password"} autoComplete="new-password" value={value} onChange={e => onChange(e.target.value)} />
        <button type="button" className="a-btn sm" onClick={() => setShow(s => !s)}>{show ? "Hide" : "Show"}</button>
        <button type="button" className="a-btn sm" onClick={() => { onChange(genPassword()); setShow(true); }}>Generate</button>
      </div>
      <small className="f-help">At least 10 characters. Share it privately; they can change it under Profile.</small>
    </div>
  );
}

/* ---------- Users ---------- */
export function UsersScreen() {
  const { data, isLoading, error, refetch } = useListUsersQuery();
  const { data: roles = [] } = useListRolesQuery();
  const myPerms = usePerms(), c = useCan();
  const manage = c("users.manage");
  const [adding, setAdding] = useState(false);
  const [editing, setEditing] = useState<CmsUser | null>(null);
  const roleName = (k: string) => roles.find(r => r.key === k)?.name || k;
  const canTouch = (u: CmsUser) => manage && covers(myPerms, roles.find(r => r.key === u.role)?.permissions || []);

  return (
    <>
      <Header title="Users" sub="Staff who can sign in to the CMS, and people who signed up on the site."
        actions={manage ? <button className="a-btn primary" onClick={() => setAdding(true)} disabled={data && !data.server_ready}>Add user</button> : null} />
      <Tabs />
      {data && !data.server_ready ? <p className="a-warn">Adding, editing and removing users needs <code>SUPABASE_SERVICE_ROLE_KEY</code> on the server (on Vercel: Settings &gt; Environment Variables, then redeploy).</p> : null}
      <Card>
        {isLoading ? <Loading /> : error ? <ErrorBox text={errorMessage(error)} retry={refetch} /> : !data?.users.length ? <Empty>No users.</Empty> : (
          <table className="a-table">
            <thead><tr><th>User</th><th>Role</th><th>Status</th><th>Last sign-in</th><th></th></tr></thead>
            <tbody>
              {data.users.map(u => (
                <tr key={u.id} className={u.active ? "" : "u-off"}>
                  <td>
                    <div className="u-who">
                      {u.avatar_url ? <img src={u.avatar_url} alt="" className="a-avatar" /> : <span className="a-avatar">{initials(u.full_name, u.email)}</span>}
                      <span><b>{u.full_name || u.email.split("@")[0]}</b>{u.id === data.me ? <span className="a-badge">you</span> : null}<div className="a-muted">{u.email}</div></span>
                    </div>
                  </td>
                  <td><span className={"a-badge" + (roles.find(r => r.key === u.role)?.permissions.includes("*") ? " s-new" : "")}>{roleName(u.role)}</span></td>
                  <td>{u.active ? <span className="a-badge s-published">active</span> : <span className="a-badge s-lost">disabled</span>}</td>
                  <td className="a-muted">{u.last_sign_in_at ? timeAgo(u.last_sign_in_at) : "never"}</td>
                  <td className="a-right">{canTouch(u) && data.server_ready ? <button className="a-btn sm" onClick={() => setEditing(u)}>Edit</button> : null}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </Card>
      {c("billing.view") ? <CustomerList title="Signed up on the site" /> : null}
      {adding ? <AddUser roles={roles} onClose={() => setAdding(false)} /> : null}
      {editing ? <EditUser user={editing} self={editing.id === data?.me} roles={roles} onClose={() => setEditing(null)} /> : null}
    </>
  );
}

function RoleSelect({ roles, value, onChange, disabled }: { roles: Role[]; value: string; onChange: (v: string) => void; disabled?: boolean }) {
  const myPerms = usePerms();
  return (
    <select className="f-in" value={value} disabled={disabled} onChange={e => onChange(e.target.value)}>
      {roles.map(r => <option key={r.key} value={r.key} disabled={!covers(myPerms, r.permissions)}>{r.name}{covers(myPerms, r.permissions) ? "" : " (beyond your role)"}</option>)}
    </select>
  );
}

function AddUser({ roles, onClose }: { roles: Role[]; onClose: () => void }) {
  const myPerms = usePerms();
  const firstRole = roles.find(r => r.key === "author" && covers(myPerms, r.permissions)) || roles.find(r => !r.permissions.includes("*") && r.permissions.length && covers(myPerms, r.permissions));
  const [form, setForm] = useState({ full_name: "", email: "", role: firstRole?.key || "none", password: genPassword() });
  const [done, setDone] = useState(false);
  const [create, { isLoading }] = useCreateUserMutation();
  const toast = useToast();
  const set = (p: Partial<typeof form>) => setForm({ ...form, ...p });
  if (done) {
    const text = `Sign in at ${location.origin}/login\nEmail: ${form.email}\nPassword: ${form.password}`;
    return (
      <Modal title="User added" onClose={onClose}>
        <p>Send these sign-in details to {form.full_name || form.email} privately. They can change the password under Profile.</p>
        <pre className="u-cred">{text}</pre>
        <div className="a-actions"><button className="a-btn primary" onClick={async () => { try { await navigator.clipboard.writeText(text); toast("Copied."); } catch { prompt("Copy this", text); } }}>Copy</button><button className="a-btn" onClick={onClose}>Done</button></div>
      </Modal>
    );
  }
  return (
    <Modal title="Add a user" onClose={onClose}>
      <form className="f-grid" onSubmit={async e => {
        e.preventDefault();
        const r = await create(form);
        if ("error" in r) toast(errorMessage(r.error), "err"); else setDone(true);
      }}>
        <label className="f-row wide"><span className="f-label">Name</span><input className="f-in" autoFocus value={form.full_name} onChange={e => set({ full_name: e.target.value })} /></label>
        <label className="f-row wide"><span className="f-label">Email</span><input className="f-in" type="email" required value={form.email} onChange={e => set({ email: e.target.value })} /></label>
        <label className="f-row wide"><span className="f-label">Role</span><RoleSelect roles={roles} value={form.role} onChange={role => set({ role })} />
          <small className="f-help">{roles.find(r => r.key === form.role)?.description}</small></label>
        <PasswordInput value={form.password} onChange={password => set({ password })} />
        <div className="a-actions wide"><button className="a-btn primary" disabled={isLoading}>{isLoading ? "Adding…" : "Add user"}</button></div>
      </form>
    </Modal>
  );
}

function EditUser({ user, self, roles, onClose }: { user: CmsUser; self: boolean; roles: Role[]; onClose: () => void }) {
  const [form, setForm] = useState({ full_name: user.full_name, role: user.role, active: user.active, password: "" });
  const [update, { isLoading }] = useUpdateUserMutation();
  const [del] = useDeleteUserMutation();
  const toast = useToast();
  const set = (p: Partial<typeof form>) => setForm({ ...form, ...p });
  return (
    <Modal title={`Edit ${user.full_name || user.email}`} onClose={onClose}>
      <form className="f-grid" onSubmit={async e => {
        e.preventDefault();
        const body: Parameters<typeof update>[0] = { id: user.id, full_name: form.full_name };
        if (!self) { body.role = form.role; body.active = form.active; }
        if (form.password) body.password = form.password;
        const r = await update(body);
        if ("error" in r) toast(errorMessage(r.error), "err"); else { toast("User updated."); onClose(); }
      }}>
        <p className="wide a-muted" style={{ margin: 0 }}>{user.email}</p>
        <label className="f-row wide"><span className="f-label">Name</span><input className="f-in" value={form.full_name} onChange={e => set({ full_name: e.target.value })} /></label>
        <label className="f-row wide"><span className="f-label">Role</span><RoleSelect roles={roles} value={form.role} disabled={self} onChange={role => set({ role })} />
          <small className="f-help">{self ? "You can't change your own role." : roles.find(r => r.key === form.role)?.description}</small></label>
        <label className="f-check wide"><input type="checkbox" checked={form.active} disabled={self} onChange={e => set({ active: e.target.checked })} /> Account active</label>
        {!form.active && !self ? <p className="a-warn wide">Disabled users can&apos;t sign in, and lose access straight away.</p> : null}
        <PasswordInput label="New password (optional)" value={form.password} onChange={password => set({ password })} />
        <div className="a-actions wide u-split">
          <button className="a-btn primary" disabled={isLoading}>{isLoading ? "Saving…" : "Save"}</button>
          {!self ? <button type="button" className="a-btn danger" onClick={async () => {
            if (!confirm(`Remove ${user.email}? They won't be able to sign in again. Their content stays.`)) return;
            const r = await del(user.id);
            if ("error" in r) toast(errorMessage(r.error), "err"); else { toast("User removed."); onClose(); }
          }}>Remove user</button> : null}
        </div>
      </form>
    </Modal>
  );
}

/* ---------- Roles ---------- */
export function RolesScreen() {
  const { data: roles, isLoading, error, refetch } = useListRolesQuery();
  const c = useCan(), myPerms = usePerms();
  const manage = c("roles.manage");
  const [editing, setEditing] = useState<Role | "new" | null>(null);
  const count = (r: Role) => (r.permissions.includes("*") ? "Everything" : r.permissions.length ? `${r.permissions.length} permission${r.permissions.length === 1 ? "" : "s"}` : "Nothing");
  return (
    <>
      <Header title="Users" sub="A role is a set of permissions. Give each user the smallest role that lets them do their job."
        actions={manage ? <button className="a-btn primary" onClick={() => setEditing("new")}>New role</button> : null} />
      <Tabs />
      <Card>
        {isLoading ? <Loading /> : error ? <ErrorBox text={errorMessage(error)} retry={refetch} /> : (
          <table className="a-table">
            <thead><tr><th>Role</th><th>Can do</th><th>Users</th><th></th></tr></thead>
            <tbody>
              {(roles || []).map(r => (
                <tr key={r.key}>
                  <td><b>{r.name}</b>{r.is_system ? <span className="a-badge">built-in</span> : null}<div className="a-muted">{r.description}</div></td>
                  <td>{count(r)}</td>
                  <td>{c("users.view") ? r.user_count : "—"}</td>
                  <td className="a-right">{manage && covers(myPerms, r.permissions) ? <button className="a-btn sm" onClick={() => setEditing(r)}>{r.permissions.includes("*") || r.key === "none" ? "Rename" : "Edit"}</button> : <button className="a-btn sm ghost" onClick={() => setEditing(r)}>View</button>}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </Card>
      {editing ? <RoleEditor role={editing === "new" ? null : editing} readOnly={!manage || (editing !== "new" && !covers(myPerms, editing.permissions))} onClose={() => setEditing(null)} /> : null}
    </>
  );
}

/* Permissions that need p, so unticking p unticks them too. */
const DEPENDENTS = (() => {
  const m = new Map<string, string[]>();
  for (const [p, reqs] of Object.entries(REQUIRES)) for (const r of reqs || []) m.set(r, [...(m.get(r) || []), p]);
  return m;
})();
function without(set: Set<string>, p: string) {
  set.delete(p);
  for (const d of DEPENDENTS.get(p) || []) if (set.has(d)) without(set, d);
}

function RoleEditor({ role, readOnly, onClose }: { role: Role | null; readOnly: boolean; onClose: () => void }) {
  const [name, setName] = useState(role?.name || "");
  const [description, setDescription] = useState(role?.description || "");
  const [perms, setPerms] = useState<Set<string>>(() => new Set(role?.permissions || []));
  const [create, s1] = useCreateRoleMutation();
  const [update, s2] = useUpdateRoleMutation();
  const [del] = useDeleteRoleMutation();
  const myPerms = usePerms(), toast = useToast();
  const isAdmin = !!role?.permissions.includes("*"), isNone = role?.key === "none";
  const lockedPerms = readOnly || isAdmin || isNone;
  const toggle = (p: Permission, on: boolean) => {
    const next = new Set(perms);
    if (on) normalizePermissions([...next, p]).forEach(x => next.add(x)); else without(next, p);
    setPerms(next);
  };
  const changed = useMemo(() => !role || name !== role.name || description !== role.description || [...perms].sort().join() !== [...role.permissions].sort().join(), [role, name, description, perms]);

  return (
    <Modal title={role ? (readOnly ? role.name : `Edit ${role.name}`) : "New role"} onClose={onClose} wide>
      <form onSubmit={async e => {
        e.preventDefault();
        const body = { name, description, permissions: [...perms] };
        const r = role ? await update({ key: role.key, name, description, ...(lockedPerms ? {} : { permissions: [...perms] }) }) : await create(body);
        if ("error" in r) toast(errorMessage(r.error), "err"); else { toast(role ? "Role saved." : "Role created."); onClose(); }
      }}>
        <fieldset className="a-fieldset" disabled={readOnly}>
          <div className="f-grid">
            <label className="f-row"><span className="f-label">Name</span><input className="f-in" required value={name} onChange={e => setName(e.target.value)} /></label>
            <label className="f-row"><span className="f-label">Description</span><input className="f-in" value={description} onChange={e => setDescription(e.target.value)} /></label>
          </div>
        </fieldset>
        {isAdmin ? <p className="a-warn" style={{ marginTop: 16 }}>Administrators always have every permission, including users, roles and email settings.</p> : null}
        {isNone ? <p className="a-warn" style={{ marginTop: 16 }}>This role has no permissions. People who sign up on their own start here until someone gives them a role.</p> : null}
        {!isAdmin && !isNone ? (
          <fieldset className="a-fieldset r-matrix" disabled={lockedPerms}>
            {PERMISSION_GROUPS.map(g => (
              <div key={g.group} className="r-group">
                <b>{g.group}</b>
                <div className="r-items">
                  {g.items.map(it => {
                    const mine = myPerms.includes("*") || myPerms.includes(it.key);
                    return (
                      <label key={it.key} className={"r-item" + (mine ? "" : " r-na")} title={mine ? it.help : "Your own role doesn't have this, so you can't give it out."}>
                        <input type="checkbox" checked={perms.has(it.key)} disabled={!mine} onChange={e => toggle(it.key, e.target.checked)} />
                        <span>{it.label}{it.help ? <small>{it.help}</small> : null}</span>
                      </label>
                    );
                  })}
                </div>
              </div>
            ))}
          </fieldset>
        ) : null}
        {!readOnly ? (
          <div className="a-actions u-split" style={{ marginTop: 18 }}>
            <button className="a-btn primary" disabled={!changed || s1.isLoading || s2.isLoading || !name.trim()}>{role ? "Save role" : "Create role"}</button>
            {role && !role.is_system ? <button type="button" className="a-btn danger" onClick={async () => {
              if (!confirm(`Delete the ${role.name} role?`)) return;
              const r = await del(role.key);
              if ("error" in r) toast(errorMessage(r.error), "err"); else { toast("Role deleted."); onClose(); }
            }}>Delete role</button> : null}
          </div>
        ) : null}
      </form>
    </Modal>
  );
}
