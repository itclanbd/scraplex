/* Each customer has their own account on the scraper APIs, created the first time it's needed. */
import { ApiError, createApiClient, type ApiClientOptions } from "./client";

/** A signed-in client for this customer. If somebody else already registered their address,
    so the password doesn't match, an alias of it is used instead. */
export async function signInCustomer(o: Omit<ApiClientOptions, "email" | "register">, userId: string, email: string) {
  const [name, domain] = email.split("@");
  const emails = [email, `${name}+scx-${userId.slice(0, 8)}@${domain}`];
  for (let i = 0; ; i++) {
    const client = createApiClient({ ...o, email: emails[i], register: true });
    try { await client.signIn(); return client; }
    catch (e) {
      if (!(e instanceof ApiError && e.kind === "auth") || i === emails.length - 1) throw e;
    }
  }
}
