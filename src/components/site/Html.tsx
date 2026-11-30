import { inline } from "@/lib/util";

/** Text with *highlight* markup, as a heading or any element. */
export function Hl({ text, as: Tag = "span", bold, className }: { text: string; as?: any; bold?: boolean; className?: string }) {
  const html = bold ? inline(text || "", "<b>", "</b>") : inline(text || "");
  return <Tag className={className} dangerouslySetInnerHTML={{ __html: html }} />;
}

/** Trusted HTML written by CMS editors. */
export function RawHtml({ html, as: Tag = "div", className }: { html: string; as?: any; className?: string }) {
  return <Tag className={className} dangerouslySetInnerHTML={{ __html: html || "" }} />;
}

export function SectionHead({ eyebrow, title, lede, style }: { eyebrow?: string; title?: string; lede?: string; style?: React.CSSProperties }) {
  if (!eyebrow && !title && !lede) return null;
  return (
    <div className="section-head" style={style}>
      {eyebrow ? <span className="eyebrow">{eyebrow}</span> : null}
      {title ? <Hl as="h2" text={title} /> : null}
      {lede ? <p className="lede">{lede}</p> : null}
    </div>
  );
}
