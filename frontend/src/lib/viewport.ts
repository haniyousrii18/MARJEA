/**
 * The whole page is drawn at a fixed zoom (`html { zoom }`, set in theme.css as --ui-zoom). The browser then reports
 * rectangles and window sizes in screen pixels, while a `top` or `left` written back to a fixed element is read in the
 * zoomed pixels the page lays out in. Anything that positions a floating panel from a measurement goes through these.
 */
export const uiZoom = (): number => parseFloat(getComputedStyle(document.documentElement).zoom) || 1;

/** An element's box in the page's own (zoomed) pixels. */
export const cssRect = (el: Element) => {
  const z = uiZoom();
  const r = el.getBoundingClientRect();
  return { left: r.left / z, right: r.right / z, top: r.top / z, bottom: r.bottom / z, width: r.width / z, height: r.height / z };
};

/** The window's size in the page's own (zoomed) pixels. */
export const cssViewport = () => {
  const z = uiZoom();
  return { w: window.innerWidth / z, h: window.innerHeight / z };
};
