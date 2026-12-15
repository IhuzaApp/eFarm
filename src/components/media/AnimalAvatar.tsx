/** An animal's photo when it has one, otherwise its emoji. `className` sets the size and shape. */
export default function AnimalAvatar({ photo, emoji, name, className }: { photo?: string; emoji: string; name: string; className: string }) {
  if (photo) {
    // Photos come from our own /media route, which needs the browser's sign-in cookie, so the image optimizer is not used.
    // eslint-disable-next-line @next/next/no-img-element
    return <img src={photo} alt={name} loading="lazy" className={`${className} object-cover`} />;
  }
  return <span aria-hidden className={`${className} flex items-center justify-center`}>{emoji}</span>;
}
