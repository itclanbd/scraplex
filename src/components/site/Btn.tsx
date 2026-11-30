import NextLink from "next/link";
import type { Link } from "@/lib/types";

const STYLE: Record<string, string> = { mark: "btn-mark", ink: "btn-ink", plain: "" };

/** A link that uses client-side navigation for internal paths and a plain <a> for everything else. */
export function SmartLink({ href, newTab, className, children, ...rest }: { href: string; newTab?: boolean; className?: string; children: React.ReactNode } & React.AnchorHTMLAttributes<HTMLAnchorElement>) {
  const external = /^(https?:)?\/\//.test(href) || href.startsWith("mailto:") || href.startsWith("tel:");
  const target = newTab ? { target: "_blank", rel: "noopener" } : {};
  if (!external && href.startsWith("/")) return <NextLink href={href} className={className} {...target} {...rest}>{children}</NextLink>;
  return <a href={href} className={className} {...target} {...rest}>{children}</a>;
}

export function Btn({ link, small, className = "" }: { link: Link; small?: boolean; className?: string }) {
  if (!link?.label) return null;
  const cls = ["btn", STYLE[link.style || "plain"], small ? "btn-sm" : "", className].filter(Boolean).join(" ");
  return <SmartLink href={link.href || "#"} newTab={link.newTab} className={cls}>{link.label}</SmartLink>;
}

export function BtnRow({ links, small }: { links?: Link[]; small?: boolean }) {
  if (!links?.length) return null;
  return <div className="btn-row">{links.map((l, i) => <Btn key={i} link={l} small={small} />)}</div>;
}
