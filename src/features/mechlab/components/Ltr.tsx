import { Fragment, type ReactNode } from "react";

const LRI = "\u2066";
const PDI = "\u2069";

/**
 * Isolates Latin technical content (units, symbols, coordinates, formulas)
 * so it keeps its left-to-right order inside Arabic RTL text.
 */
export function Ltr({ children, className }: { children: ReactNode; className?: string }) {
  return (
    <span dir="ltr" style={{ unicodeBidi: "isolate" }} className={className}>
      {children}
    </span>
  );
}

/** Wraps plain text with Unicode left-to-right isolate controls for attributes/titles. */
export function bidiIsolate(text: string): string {
  return `${LRI}${text}${PDI}`;
}

/**
 * Translation strings may mark technical fragments as [[...]]. In JSX those
 * fragments are rendered inside <Ltr>; in plain-text attributes they are
 * converted to Unicode isolate controls.
 */
export function renderIsolationMarkers(text: string): string {
  return text.replace(/\[\[(.+?)\]\](?!\])/g, (_match, inner: string) => bidiIsolate(inner));
}

export function IsolatedText({ text, className }: { text: string; className?: string }) {
  const parts = text.split(/(\[\[.+?\]\](?!\]))/g);
  return (
    <span className={className}>
      {parts.map((part, index) => {
        if (part.startsWith("[[") && part.endsWith("]]")) {
          return <Ltr key={index}>{part.slice(2, -2)}</Ltr>;
        }
        return <Fragment key={index}>{part}</Fragment>;
      })}
    </span>
  );
}
