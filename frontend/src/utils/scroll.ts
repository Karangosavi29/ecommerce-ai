// JavaScript smooth scrolling ignores the CSS reduced-motion rule, so check it here.
export function scrollToElement(element: Element | null) {
  const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  element?.scrollIntoView({ behavior: reduce ? "auto" : "smooth", block: "start" });
}