import type { ReactNode } from "react";

type Props = {
  title: string;
  subtitle: ReactNode;
  /** The small pill over a plain hero's title. */
  eyebrow?: ReactNode;
  /** Fills the hero with this photo under a dark wash. */
  image?: string;
  /** CSS object-position that keeps the subject in frame, e.g. "50% 35%". */
  focalPoint?: string;
  /** Buttons under the copy. */
  children?: ReactNode;
};

/** A visitor page's opening: a photo on the home page, a white band on listings. */
export default function VisitorHero({ title, subtitle, eyebrow, image, focalPoint, children }: Props) {
  if (image) {
    return (
      <section className="relative overflow-hidden border-b border-stone-100">
        <div className="absolute inset-0">
          <img
            src={image}
            alt=""
            loading="eager"
            fetchPriority="high"
            className="absolute inset-0 h-full w-full object-cover"
            style={{ objectPosition: focalPoint }}
          />
          <div
            className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/60 to-black/40"
            aria-hidden
          />
        </div>
        <div className="relative mx-auto max-w-5xl px-5 py-20 text-center sm:py-24">
          <h1 className="mx-auto max-w-3xl text-4xl font-bold leading-tight tracking-tight text-white drop-shadow-lg sm:text-5xl">
            {title}
          </h1>
          <p className="mx-auto mt-4 max-w-2xl text-base leading-relaxed text-white/90 drop-shadow-sm sm:text-lg">
            {subtitle}
          </p>
          {children && <div className="mt-8 flex flex-wrap justify-center gap-3">{children}</div>}
        </div>
      </section>
    );
  }

  return (
    <section className="border-b border-stone-100 bg-white">
      <div className="mx-auto max-w-5xl px-5 py-12 text-center sm:py-16">
        {eyebrow && (
          <div className="mb-5 inline-flex items-center gap-2 rounded-full bg-red-50 px-3 py-1.5 text-xs font-semibold text-red-600 [&_svg]:size-3.5">
            {eyebrow}
          </div>
        )}
        <h1 className="text-4xl font-bold text-stone-900 sm:text-5xl">{title}</h1>
        <p className="mx-auto mt-4 max-w-2xl text-stone-500">{subtitle}</p>
        {children && <div className="mt-7 flex flex-wrap justify-center gap-3">{children}</div>}
      </div>
    </section>
  );
}
