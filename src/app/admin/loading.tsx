export default function Loading() {
  return (
    <div className="flex min-h-screen items-center justify-center bg-background">
      <span
        role="status"
        aria-live="polite"
        className="inline-flex items-center gap-3 micro-cap text-muted-foreground"
      >
        <span aria-hidden className="block size-2.5 bg-foreground animate-blink" />
        Loading
      </span>
    </div>
  );
}
