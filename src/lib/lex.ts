/* Lex the bot: SVG markup and typed speech. */
export const LEX_SVG = `<g stroke-width="3.5" stroke-linecap="round" fill="none"><path class="lex-leg" d="M14 46 L4 40"/><path class="lex-leg" d="M13 55 L3 57"/><path class="lex-leg" d="M16 63 L8 71"/><path class="lex-leg" d="M66 46 L76 40"/><path class="lex-leg" d="M67 55 L77 57"/><path class="lex-leg" d="M64 63 L72 71"/></g><line class="lex-ant" x1="40" y1="20" x2="40" y2="10" stroke-width="3" stroke-linecap="round"/><circle class="lex-bulb" cx="40" cy="8" r="4.5" stroke-width="2.5"/><rect class="lex-body" x="12" y="19" width="56" height="50" rx="15"/><rect class="lex-screen" x="19" y="27" width="42" height="26" rx="9"/><g class="lex-eyes"><g class="lex-blink"><circle class="lex-eye" cx="31" cy="40" r="4.6"/><circle class="lex-eye" cx="49" cy="40" r="4.6"/></g></g><path class="lex-smile" d="M35 47 Q40 50.5 45 47" stroke-width="2.4" fill="none" stroke-linecap="round"/>`;

export const lexMarkup = (cls = "") => `<svg class="lex${cls ? " " + cls : ""}" viewBox="0 0 80 80" aria-hidden="true">${LEX_SVG}</svg>`;

export const reduceMotion = () => typeof window !== "undefined" && matchMedia("(prefers-reduced-motion: reduce)").matches;
export const sleep = (ms: number) => new Promise<void>(r => setTimeout(r, ms));

const typers = new WeakMap<Element, number>();

/** Type text into el character by character, with a caret. A newer call on the same element cancels the older one. */
export function say(el: HTMLElement | null, text: string, speed = 22): Promise<void> {
  if (!el) return Promise.resolve();
  const tok = (typers.get(el) || 0) + 1;
  typers.set(el, tok);
  if (reduceMotion()) { el.textContent = text; return Promise.resolve(); }
  el.innerHTML = '<span></span><span class="caret"></span>';
  const out = el.firstChild as HTMLElement;
  return new Promise(async res => {
    for (let i = 1; i <= text.length; i++) {
      if (typers.get(el) !== tok) return res();
      out.textContent = text.slice(0, i);
      await sleep(speed);
    }
    setTimeout(() => {
      const last = el.lastChild as HTMLElement | null;
      if (typers.get(el) === tok && last && last.classList) last.remove();
    }, 1400);
    res();
  });
}
