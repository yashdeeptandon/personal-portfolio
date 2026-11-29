import { AUTHOR } from "@/lib/site";

export default function AuthorCard() {
  return (
    <div className="mx-auto flex max-w-[680px] items-start gap-6">
      <div
        aria-hidden
        className="flex size-16 shrink-0 items-center justify-center border border-foreground display-sm text-foreground"
      >
        {AUTHOR.initials}
      </div>
      <div className="min-w-0">
        <p className="micro-cap text-muted-foreground">Written by</p>
        <h2 className="mt-1 display-sm text-foreground">{AUTHOR.name}</h2>
        <p className="mt-1 text-muted-foreground">{AUTHOR.title}</p>
        <p className="mt-2 caption text-ink-mute">{AUTHOR.bio}</p>
        <ul className="mt-4 flex flex-wrap gap-x-5 gap-y-1 micro-cap">
          <li>
            <a href={AUTHOR.twitterUrl} target="_blank" rel="noopener noreferrer" className="text-muted-foreground transition-colors hover:text-foreground">
              X <span aria-hidden>↗</span>
            </a>
          </li>
          <li>
            <a href={AUTHOR.github} target="_blank" rel="noopener noreferrer" className="text-muted-foreground transition-colors hover:text-foreground">
              GitHub <span aria-hidden>↗</span>
            </a>
          </li>
          <li>
            <a href={AUTHOR.linkedin} target="_blank" rel="noopener noreferrer" className="text-muted-foreground transition-colors hover:text-foreground">
              LinkedIn <span aria-hidden>↗</span>
            </a>
          </li>
        </ul>
      </div>
    </div>
  );
}
