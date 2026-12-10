/** The logo mark: a light and a dark build (the QR tile and ticks cut out to the page colour); CSS shows the one for the theme. */
export function BrandMark({ className = '', size }: { className?: string; size: number }) {
  return (
    <>
      <img className={`${className} brand-lt`} src="/logo-mark.svg" alt="" width={size} height={size} />
      <img className={`${className} brand-dk`} src="/logo-mark-dark.svg" alt="" width={size} height={size} />
    </>
  );
}
