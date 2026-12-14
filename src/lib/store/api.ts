import { createApi, fetchBaseQuery, type FetchBaseQueryError } from "@reduxjs/toolkit/query/react";
import type { SerializedError } from "@reduxjs/toolkit";
import { browserClient } from "../supabase/browser";
import { MEDIA_BUCKET } from "../supabase/env";
import type { Guide, Lead, MediaFile, Menu, Page, Profile, Scraper, Settings } from "../types";
import type { Role } from "../permissions";

/* RTK Query API for the CMS. Everything goes through /api/admin/* (which checks the session,
   writes to Supabase and refreshes the public pages), except media, which uploads straight
   to Supabase Storage from the browser so large files skip the server. */

export type PageSummary = Pick<Page, "id" | "path" | "title" | "status" | "sort" | "noindex" | "updated_at">;
export type ScraperSummary = Pick<Scraper, "id" | "slug" | "name" | "status" | "sort" | "price" | "unit" | "icon_url" | "cat_name" | "updated_at" | "run_on_platform" | "cost_per_record">;
export type GuideSummary = Pick<Guide, "id" | "slug" | "title" | "status" | "date" | "scraper_slug" | "read_time" | "updated_at">;
export type ProfileFull = Profile & { pending_email: string; last_sign_in_at: string | null; role_name: string; permissions: string[] };
export type CmsUser = Pick<Profile, "id" | "email" | "full_name" | "avatar_url" | "role"> & { active: boolean; created_at: string; last_sign_in_at: string | null };
export interface MailSettingsView {
  enabled: boolean; smtp_host: string; smtp_port: number; smtp_secure: boolean; smtp_user: string;
  /** Always "" from the server; type a new one to change it. */
  smtp_pass: string; has_password: boolean; clear_password?: boolean;
  from_name: string; from_email: string; notify_to: string; notify_subject: string;
  autoreply_enabled: boolean; autoreply_subject: string; autoreply_body: string;
  /** False when SUPABASE_SERVICE_ROLE_KEY isn't set on the server, so form emails can't be sent. */
  server_ready: boolean;
  updated_at?: string;
}

export interface Stats { pages: number | null; scrapers: number | null; guides: number | null; new_leads: number | null; recent_leads: Pick<Lead, "id" | "created_at" | "name" | "email" | "sites" | "status">[] | null }

const MEDIA_FOLDER = "uploads";

export const cmsApi = createApi({
  reducerPath: "cmsApi",
  baseQuery: fetchBaseQuery({ baseUrl: "/api/admin" }),
  tagTypes: ["Settings", "Menu", "Page", "Scraper", "Guide", "Lead", "Media", "Profile", "Stats", "Mail", "User", "Role"],
  endpoints: b => ({
    /* Dashboard */
    getStats: b.query<Stats, void>({ query: () => "stats", providesTags: ["Stats"] }),

    /* Settings */
    getSettings: b.query<Settings & { _updated_at?: string }, void>({ query: () => "settings", providesTags: ["Settings"] }),
    saveSettings: b.mutation<Settings, Settings>({ query: body => ({ url: "settings", method: "PUT", body }), invalidatesTags: ["Settings"] }),

    /* Email for the free-pilot form */
    getMail: b.query<MailSettingsView, void>({ query: () => "mail", providesTags: ["Mail"] }),
    saveMail: b.mutation<MailSettingsView, Partial<MailSettingsView>>({ query: body => ({ url: "mail", method: "PUT", body }), invalidatesTags: ["Mail"] }),
    testMail: b.mutation<{ ok: true; messageId: string }, Partial<MailSettingsView> & { to: string }>({ query: body => ({ url: "mail/test", method: "POST", body }) }),

    /* Menus */
    getMenus: b.query<Menu[], void>({ query: () => "menus", providesTags: ["Menu"] }),
    saveMenu: b.mutation<Menu, Menu>({ query: m => ({ url: `menus/${m.key}`, method: "PUT", body: m }), invalidatesTags: ["Menu"] }),
    deleteMenu: b.mutation<{ ok: true }, string>({ query: key => ({ url: `menus/${key}`, method: "DELETE" }), invalidatesTags: ["Menu"] }),

    /* Pages */
    listPages: b.query<PageSummary[], void>({ query: () => "pages", providesTags: [{ type: "Page", id: "LIST" }] }),
    getPage: b.query<Page, string>({ query: id => `pages/${id}`, providesTags: (_r, _e, id) => [{ type: "Page", id }] }),
    createPage: b.mutation<Page, Partial<Page>>({ query: body => ({ url: "pages", method: "POST", body }), invalidatesTags: [{ type: "Page", id: "LIST" }, "Stats"] }),
    savePage: b.mutation<Page, Partial<Page> & { id: string }>({
      query: ({ id, ...body }) => ({ url: `pages/${id}`, method: "PUT", body }),
      invalidatesTags: (_r, _e, { id }) => [{ type: "Page", id }, { type: "Page", id: "LIST" }],
    }),
    deletePage: b.mutation<{ ok: true }, string>({ query: id => ({ url: `pages/${id}`, method: "DELETE" }), invalidatesTags: [{ type: "Page", id: "LIST" }, "Stats"] }),

    /* Scrapers */
    listScrapers: b.query<ScraperSummary[], void>({ query: () => "scrapers", providesTags: [{ type: "Scraper", id: "LIST" }] }),
    getScraper: b.query<Scraper, string>({ query: id => `scrapers/${id}`, providesTags: (_r, _e, id) => [{ type: "Scraper", id }] }),
    createScraper: b.mutation<Scraper, Partial<Scraper>>({ query: body => ({ url: "scrapers", method: "POST", body }), invalidatesTags: [{ type: "Scraper", id: "LIST" }, "Stats"] }),
    saveScraper: b.mutation<Scraper, Partial<Scraper> & { id: string }>({
      query: ({ id, ...body }) => ({ url: `scrapers/${id}`, method: "PUT", body }),
      invalidatesTags: (_r, _e, { id }) => [{ type: "Scraper", id }, { type: "Scraper", id: "LIST" }],
    }),
    reorderScrapers: b.mutation<{ ok: true }, string[]>({
      query: ids => ({ url: "scrapers/reorder", method: "PUT", body: { ids } }),
      invalidatesTags: (_r, _e, ids) => [{ type: "Scraper", id: "LIST" }, ...ids.map(id => ({ type: "Scraper" as const, id }))],
    }),
    deleteScraper: b.mutation<{ ok: true }, string>({ query: id => ({ url: `scrapers/${id}`, method: "DELETE" }), invalidatesTags: [{ type: "Scraper", id: "LIST" }, "Stats"] }),

    /* Guides */
    listGuides: b.query<GuideSummary[], void>({ query: () => "guides", providesTags: [{ type: "Guide", id: "LIST" }] }),
    getGuide: b.query<Guide, string>({ query: id => `guides/${id}`, providesTags: (_r, _e, id) => [{ type: "Guide", id }] }),
    createGuide: b.mutation<Guide, Partial<Guide>>({ query: body => ({ url: "guides", method: "POST", body }), invalidatesTags: [{ type: "Guide", id: "LIST" }, "Stats"] }),
    saveGuide: b.mutation<Guide, Partial<Guide> & { id: string }>({
      query: ({ id, ...body }) => ({ url: `guides/${id}`, method: "PUT", body }),
      invalidatesTags: (_r, _e, { id }) => [{ type: "Guide", id }, { type: "Guide", id: "LIST" }],
    }),
    deleteGuide: b.mutation<{ ok: true }, string>({ query: id => ({ url: `guides/${id}`, method: "DELETE" }), invalidatesTags: [{ type: "Guide", id: "LIST" }, "Stats"] }),

    /* Leads */
    listLeads: b.query<Lead[], string>({ query: status => `leads?status=${encodeURIComponent(status)}`, providesTags: ["Lead"] }),
    updateLead: b.mutation<Lead, Pick<Lead, "id"> & Partial<Pick<Lead, "status" | "notes">>>({
      query: ({ id, ...body }) => ({ url: `leads/${id}`, method: "PUT", body }), invalidatesTags: ["Lead", "Stats"],
    }),
    deleteLead: b.mutation<{ ok: true }, string>({ query: id => ({ url: `leads/${id}`, method: "DELETE" }), invalidatesTags: ["Lead", "Stats"] }),

    /* Profile */
    getProfile: b.query<ProfileFull, void>({ query: () => "profile", providesTags: ["Profile"] }),
    saveProfile: b.mutation<Profile, Pick<Profile, "full_name" | "avatar_url">>({ query: body => ({ url: "profile", method: "PUT", body }), invalidatesTags: ["Profile"] }),

    /* Users and roles */
    listUsers: b.query<{ server_ready: boolean; me: string; users: CmsUser[] }, void>({ query: () => "users", providesTags: ["User"] }),
    createUser: b.mutation<{ id: string }, { email: string; full_name: string; role: string; password: string }>({
      query: body => ({ url: "users", method: "POST", body }), invalidatesTags: ["User", "Role"],
    }),
    updateUser: b.mutation<{ ok: true }, { id: string; full_name?: string; role?: string; active?: boolean; password?: string }>({
      query: ({ id, ...body }) => ({ url: `users/${id}`, method: "PUT", body }), invalidatesTags: ["User", "Role", "Profile"],
    }),
    deleteUser: b.mutation<{ ok: true }, string>({ query: id => ({ url: `users/${id}`, method: "DELETE" }), invalidatesTags: ["User", "Role"] }),
    listRoles: b.query<Role[], void>({ query: () => "roles", providesTags: ["Role"] }),
    createRole: b.mutation<Role, Pick<Role, "name" | "description" | "permissions">>({ query: body => ({ url: "roles", method: "POST", body }), invalidatesTags: ["Role"] }),
    updateRole: b.mutation<Role, Pick<Role, "key"> & Partial<Pick<Role, "name" | "description" | "permissions">>>({
      query: ({ key, ...body }) => ({ url: `roles/${key}`, method: "PUT", body }), invalidatesTags: ["Role", "Profile"],
    }),
    deleteRole: b.mutation<{ ok: true }, string>({ query: key => ({ url: `roles/${key}`, method: "DELETE" }), invalidatesTags: ["Role"] }),

    /* Media (Supabase Storage, direct from the browser; storage policies allow CMS users only) */
    listMedia: b.query<MediaFile[], void>({
      async queryFn() {
        const storage = browserClient().storage.from(MEDIA_BUCKET);
        const { data, error } = await storage.list(MEDIA_FOLDER, { limit: 1000, sortBy: { column: "created_at", order: "desc" } });
        if (error) return { error: { status: "CUSTOM_ERROR", error: error.message } as FetchBaseQueryError };
        return {
          data: data.filter(f => f.id && f.name !== ".emptyFolderPlaceholder").map(f => {
            const path = `${MEDIA_FOLDER}/${f.name}`;
            return { name: f.name, path, url: storage.getPublicUrl(path).data.publicUrl, size: f.metadata?.size || 0, type: f.metadata?.mimetype || "", created_at: f.created_at || "" };
          }),
        };
      },
      providesTags: ["Media"],
    }),
    uploadMedia: b.mutation<MediaFile, File>({
      async queryFn(file) {
        const storage = browserClient().storage.from(MEDIA_BUCKET);
        const dot = file.name.lastIndexOf(".");
        const base = (dot > 0 ? file.name.slice(0, dot) : file.name).toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 60) || "file";
        const ext = dot > 0 ? file.name.slice(dot + 1).toLowerCase().replace(/[^a-z0-9]/g, "") : "";
        const path = `${MEDIA_FOLDER}/${Date.now().toString(36)}-${base}${ext ? "." + ext : ""}`;
        const { error } = await storage.upload(path, file, { contentType: file.type || undefined, cacheControl: "31536000", upsert: false });
        if (error) return { error: { status: "CUSTOM_ERROR", error: error.message } as FetchBaseQueryError };
        return { data: { name: path.split("/").pop()!, path, url: storage.getPublicUrl(path).data.publicUrl, size: file.size, type: file.type, created_at: new Date().toISOString() } };
      },
      invalidatesTags: ["Media"],
    }),
    deleteMedia: b.mutation<{ ok: true }, string>({
      async queryFn(path) {
        const { error } = await browserClient().storage.from(MEDIA_BUCKET).remove([path]);
        if (error) return { error: { status: "CUSTOM_ERROR", error: error.message } as FetchBaseQueryError };
        return { data: { ok: true } };
      },
      invalidatesTags: ["Media"],
    }),
  }),
});

export const {
  useGetStatsQuery,
  useGetSettingsQuery, useSaveSettingsMutation,
  useGetMailQuery, useSaveMailMutation, useTestMailMutation,
  useGetMenusQuery, useSaveMenuMutation, useDeleteMenuMutation,
  useListPagesQuery, useGetPageQuery, useCreatePageMutation, useSavePageMutation, useDeletePageMutation,
  useListScrapersQuery, useGetScraperQuery, useCreateScraperMutation, useSaveScraperMutation, useReorderScrapersMutation, useDeleteScraperMutation,
  useListGuidesQuery, useGetGuideQuery, useCreateGuideMutation, useSaveGuideMutation, useDeleteGuideMutation,
  useListLeadsQuery, useUpdateLeadMutation, useDeleteLeadMutation,
  useGetProfileQuery, useSaveProfileMutation,
  useListUsersQuery, useCreateUserMutation, useUpdateUserMutation, useDeleteUserMutation,
  useListRolesQuery, useCreateRoleMutation, useUpdateRoleMutation, useDeleteRoleMutation,
  useListMediaQuery, useUploadMediaMutation, useDeleteMediaMutation,
} = cmsApi;

/** Human-readable message from an RTK Query error. */
export function errorMessage(e: FetchBaseQueryError | SerializedError | undefined): string {
  if (!e) return "";
  if ("status" in e) {
    if (e.status === "CUSTOM_ERROR" || e.status === "FETCH_ERROR" || e.status === "PARSING_ERROR" || e.status === "TIMEOUT_ERROR") return String(e.error);
    const d = e.data as { error?: string } | undefined;
    return d?.error || `Request failed (${e.status}).`;
  }
  return e.message || "Something went wrong.";
}
