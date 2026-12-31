import Link from "next/link";
import { ArrowRight } from "lucide-react";

const shell = "overflow-hidden rounded-3xl border border-stone-200 bg-white text-left shadow-sm";

/** One service on the home page. Without `href` it reads as coming soon. */
export default function CategoryCard({
  title,
  description,
  icon: Icon,
  href,
  image,
  cta,
}: {
  title: string;
  description: string;
  icon: React.ElementType;
  href?: string;
  image?: string | null;
  cta: string;
}) {
  const content = (
    <>
      <div className="relative flex aspect-[4/3] items-center justify-center overflow-hidden bg-stone-100 sm:aspect-[4/5]">
        {image ? (
          <img
            src={image}
            alt=""
            loading="lazy"
            className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-105"
          />
        ) : (
          <div
            className="flex h-full w-full items-center justify-center bg-gradient-to-br from-stone-100 to-stone-200"
            aria-hidden
          >
            <Icon className="h-12 w-12 text-stone-400" />
          </div>
        )}
        {!href && (
          <span className="absolute right-4 top-4 rounded-full bg-stone-950/90 px-3 py-1 text-xs font-semibold uppercase tracking-wide text-white">
            Coming soon
          </span>
        )}
      </div>
      <div className="p-5">
        <h3 className="text-lg font-bold">{title}</h3>
        <p className="mt-1.5 min-h-10 text-sm leading-relaxed text-stone-500">{description}</p>
        {href ? (
          <span className="mt-3 inline-flex items-center gap-2 text-sm font-medium text-red-600">
            {cta}
            <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-1" aria-hidden />
          </span>
        ) : (
          <span className="mt-3 inline-flex text-sm font-semibold text-stone-500">Coming soon</span>
        )}
      </div>
    </>
  );

  if (!href) return <article className={`${shell} opacity-80`}>{content}</article>;

  return (
    <Link
      href={href}
      className={`${shell} group transition-all hover:-translate-y-0.5 hover:border-stone-300 hover:shadow-lg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-red-500 focus-visible:ring-offset-2`}
    >
      {content}
    </Link>
  );
}
