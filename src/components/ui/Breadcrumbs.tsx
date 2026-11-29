import Link from "next/link";
import { parentOf, type Crumb } from "@/lib/breadcrumbs";
import { cn } from "@/lib/utils";
import BackButton from "./BackButton";

interface Props {
  crumbs: Crumb[];
  /** Show the smart back button before the trail (needs a parent crumb). */
  back?: boolean;
  className?: string;
}

/**
 * Location trail + smart back. Server-renderable; only the back button
 * hydrates. Separators are CSS-generated (see `.breadcrumbs` in
 * globals.css) so screen readers don't announce them.
 */
export default function Breadcrumbs({ crumbs, back = true, className }: Props) {
  if (crumbs.length === 0) return null;
  const parent = parentOf(crumbs);
  const showBack = back && parent !== undefined;

  return (
    <div className={cn("flex min-w-0 flex-wrap items-center gap-x-5 gap-y-1", className)}>
      {showBack && (
        <>
          <BackButton fallback={parent} />
          <span aria-hidden className="hidden h-4 w-px bg-border sm:block" />
        </>
      )}
      <nav aria-label="Breadcrumbs" className="min-w-0">
        <ol className="breadcrumbs flex min-w-0 flex-wrap items-center gap-y-1 micro-cap">
          {crumbs.map((crumb, i) => {
            const current = i === crumbs.length - 1;
            return (
              <li key={crumb.href} className={cn("flex items-center", current ? "min-w-0" : "max-w-[18ch]")}>
                <Link
                  href={crumb.href}
                  aria-current={current ? "page" : undefined}
                  title={current ? undefined : crumb.label}
                  className={cn(
                    "block py-2 underline-offset-4 transition-colors hover:underline focus-visible:underline",
                    current
                      ? "font-semibold text-foreground [overflow-wrap:anywhere]"
                      : "truncate text-muted-foreground hover:text-foreground"
                  )}
                >
                  {crumb.label}
                </Link>
              </li>
            );
          })}
        </ol>
      </nav>
    </div>
  );
}
