import ArticleEnhancer from "./ArticleEnhancer";

/**
 * Renders the sanitized HTML produced by `deriveContent()`. The HTML was
 * sanitized at save time with a strict allowlist (see src/lib/blog/content.ts),
 * so this is the one place `dangerouslySetInnerHTML` is used for post bodies.
 */
export default function ArticleBody({ html, id = "article-body" }: { html: string; id?: string }) {
  return (
    <ArticleEnhancer>
      <div id={id} className="prose-mono mx-auto" dangerouslySetInnerHTML={{ __html: html }} />
    </ArticleEnhancer>
  );
}
