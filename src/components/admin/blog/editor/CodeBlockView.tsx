"use client";

import { NodeViewContent, NodeViewWrapper, type NodeViewProps } from "@tiptap/react";

const LANGUAGES = [
  "plaintext", "bash", "c", "cpp", "csharp", "css", "diff", "dockerfile", "go", "graphql", "html", "ini", "java",
  "javascript", "json", "jsx", "kotlin", "less", "lua", "makefile", "markdown", "nginx", "objectivec", "perl", "php",
  "python", "r", "ruby", "rust", "scss", "shell", "sql", "swift", "toml", "tsx", "typescript", "xml", "yaml",
];

/** Code block with a language picker in the top-right corner. */
export default function CodeBlockView({ node, updateAttributes, extension }: NodeViewProps) {
  const language = (node.attrs.language as string | null) ?? "plaintext";
  const registered: string[] | undefined = extension.options?.lowlight?.listLanguages?.();
  const options = registered ? LANGUAGES.filter((l) => l === "plaintext" || l === "html" || l === "jsx" || l === "tsx" || registered.includes(l)) : LANGUAGES;

  return (
    <NodeViewWrapper className="relative my-8">
      <div className="absolute top-2 right-2 z-10" contentEditable={false}>
        <select
          value={options.includes(language) ? language : "plaintext"}
          onChange={(e) => updateAttributes({ language: e.target.value })}
          aria-label="Code language"
          className="h-7 border border-border bg-background px-2 micro-cap text-muted-foreground focus:border-foreground focus:outline-none"
        >
          {options.map((l) => (
            <option key={l} value={l}>
              {l}
            </option>
          ))}
        </select>
      </div>
      <pre className="hljs" data-language={language}>
        <NodeViewContent<"code"> as="code" className={`language-${language}`} />
      </pre>
    </NodeViewWrapper>
  );
}
