import { LEX_SVG } from "@/lib/lex";

export function Lex({ className = "", label }: { className?: string; label?: string }) {
  return (
    <svg
      className={"lex" + (className ? " " + className : "")}
      viewBox="0 0 80 80"
      {...(label ? { role: "img", "aria-label": label } : { "aria-hidden": true })}
      dangerouslySetInnerHTML={{ __html: LEX_SVG }}
    />
  );
}
