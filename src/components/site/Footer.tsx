import { SmartLink } from "./Btn";
import { RawHtml } from "./Html";
import { menuChildren } from "@/lib/site";
import type { SiteData } from "@/lib/types";


export function Footer({ site }: { site: SiteData }) {
  const { settings } = site;
  const cols = site.menus.footer?.items || [];
  return (
    <footer className="site-foot">
      <div className="wrap">
        <div className="foot-grid">
          <div className="foot-brand">
            <SmartLink className="brand" href="/"><span className="brand-mark">{settings.brand_mark}</span>{settings.site_name}</SmartLink>
            <p className="muted">{settings.footer_tagline}</p>
          </div>
          {cols.map(col => (
            <div key={col.id}>
              <h4>{col.href ? <SmartLink href={col.href} newTab={col.newTab}>{col.label}</SmartLink> : col.label}</h4>
              <ul>{menuChildren(col, site).map(l => <li key={l.id}><SmartLink href={l.href} newTab={l.newTab}>{l.label}</SmartLink></li>)}</ul>
            </div>
          ))}
        </div>
        <div className="foot-base">
          <RawHtml as="span" html={settings.footer_left} />
          <span>{settings.footer_right}</span>
        </div>
        {settings.footer_note ? <p className="foot-note">{settings.footer_note}</p> : null}
      </div>
    </footer>
  );
}
