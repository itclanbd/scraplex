import { cmsApi } from "./api";

/* /api/admin/billing/*. Any change refetches whatever billing data is on screen. */
export const billingApi = cmsApi.enhanceEndpoints({ addTagTypes: ["Billing"] }).injectEndpoints({
  endpoints: b => ({
    billingGet: b.query<unknown, string>({ query: path => `billing/${path}`, providesTags: ["Billing"] }),
    billingSend: b.mutation<unknown, { path: string; method: "POST" | "PUT" | "DELETE"; body?: unknown }>({
      query: ({ path, method, body }) => ({ url: `billing/${path}`, method, body }),
      invalidatesTags: ["Billing"],
    }),
  }),
});
export const { useBillingGetQuery, useBillingSendMutation } = billingApi;
