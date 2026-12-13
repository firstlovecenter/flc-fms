/* eslint-disable @next/next/no-img-element */

export default function HandoverPhotos({ photos }: { photos: string[] }) {
  if (photos.length === 0) return null;
  return (
    <div className="flex flex-wrap gap-2">
      {photos.map((url) => (
        <a key={url} href={url} target="_blank" rel="noreferrer"
          className="block h-20 w-20 overflow-hidden rounded-lg border border-[var(--border)]">
          <img src={`${url}?w=200&h=200&fit=crop`} alt="Handover photo" className="h-full w-full object-cover" />
        </a>
      ))}
    </div>
  );
}
