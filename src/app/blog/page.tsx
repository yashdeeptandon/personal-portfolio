import Link from "next/link";
import { ArrowRight } from "lucide-react";
import Newsletter from "@/components/Newsletter";
import Navigation from "@/components/Navigation";
import Footer from "@/components/Footer";

// This would typically come from a CMS or database
const blogPosts = [
  {
    id: 1,
    title: "Building Scalable React Applications: Best Practices and Patterns",
    excerpt:
      "Learn how to structure React applications for scalability, maintainability, and performance. This comprehensive guide covers component architecture, state management, and optimization techniques.",
    category: "React",
    tags: ["React", "JavaScript", "Architecture", "Best Practices"],
    author: "Yashdeep Tandon",
    publishDate: "2024-01-15",
    readTime: "8 min read",
    featured: true,
    slug: "building-scalable-react-applications",
  },
  {
    id: 2,
    title: "The Future of Web Development: Trends to Watch in 2024",
    excerpt:
      "Explore the emerging trends shaping web development in 2024, from AI integration to new frameworks and development methodologies.",
    category: "Web Development",
    tags: ["Trends", "Web Development", "2024", "AI", "Future"],
    author: "Yashdeep Tandon",
    publishDate: "2024-01-10",
    readTime: "6 min read",
    featured: true,
    slug: "future-of-web-development-2024",
  },
  {
    id: 3,
    title: "Mastering TypeScript: Advanced Types and Patterns",
    excerpt:
      "Dive deep into TypeScript's advanced type system and learn how to leverage powerful patterns for better code quality and developer experience.",
    category: "TypeScript",
    tags: ["TypeScript", "JavaScript", "Types", "Advanced"],
    author: "Yashdeep Tandon",
    publishDate: "2024-01-05",
    readTime: "10 min read",
    featured: false,
    slug: "mastering-typescript-advanced-types",
  },
  {
    id: 4,
    title: "Optimizing Next.js Performance: A Complete Guide",
    excerpt:
      "Learn how to optimize your Next.js applications for maximum performance with code splitting, image optimization, and caching strategies.",
    category: "Next.js",
    tags: ["Next.js", "Performance", "Optimization", "React"],
    author: "Yashdeep Tandon",
    publishDate: "2023-12-28",
    readTime: "12 min read",
    featured: false,
    slug: "optimizing-nextjs-performance",
  },
  {
    id: 5,
    title: "Building RESTful APIs with Node.js and Express",
    excerpt:
      "A comprehensive guide to building robust, scalable RESTful APIs using Node.js, Express, and modern best practices.",
    category: "Backend",
    tags: ["Node.js", "Express", "API", "Backend", "REST"],
    author: "Yashdeep Tandon",
    publishDate: "2023-12-20",
    readTime: "15 min read",
    featured: true,
    slug: "building-restful-apis-nodejs-express",
  },
  {
    id: 6,
    title: "CSS Grid vs Flexbox: When to Use Which",
    excerpt:
      "Understanding the differences between CSS Grid and Flexbox, and knowing when to use each layout method for optimal results.",
    category: "CSS",
    tags: ["CSS", "Grid", "Flexbox", "Layout", "Frontend"],
    author: "Yashdeep Tandon",
    publishDate: "2023-12-15",
    readTime: "7 min read",
    featured: false,
    slug: "css-grid-vs-flexbox-when-to-use",
  },
];

type Post = (typeof blogPosts)[number];

const formatDate = (dateString: string) =>
  new Date(dateString).toLocaleDateString("en-US", {
    year: "numeric",
    month: "short",
    day: "2-digit",
  });

function PostRow({ post, index }: { post: Post; index: number }) {
  return (
    <li className="border-b border-border">
      <Link
        href={`/blog/${post.slug}`}
        className="group grid grid-cols-1 gap-4 py-8 transition-colors duration-300 md:grid-cols-[180px_1fr_auto] md:gap-10 md:py-10"
      >
        <div className="flex flex-row flex-wrap gap-x-4 gap-y-1 micro-cap text-muted-foreground md:flex-col">
          <span className="text-foreground">{String(index + 1).padStart(2, "0")}</span>
          <time dateTime={post.publishDate}>{formatDate(post.publishDate)}</time>
          <span>{post.category}</span>
        </div>
        <div className="min-w-0">
          <h3 className="display-md text-foreground underline-offset-[6px] group-hover:underline">
            {post.title}
          </h3>
          <p className="mt-3 max-w-3xl text-muted-foreground line-clamp-2">{post.excerpt}</p>
          <ul className="mt-4 flex flex-wrap gap-x-4 gap-y-1 micro-cap text-ink-mute" aria-label="Tags">
            {post.tags.slice(0, 3).map((tag) => (
              <li key={tag}>#{tag}</li>
            ))}
          </ul>
        </div>
        <div className="flex items-center justify-between gap-6 md:flex-col md:items-end md:justify-between">
          <span className="micro-cap text-muted-foreground">{post.readTime}</span>
          <span className="inline-flex items-center gap-2 button-cap text-foreground">
            <span className="sr-only md:not-sr-only">Read</span>
            <ArrowRight
              aria-hidden
              className="size-4 transition-transform duration-300 ease-out-expo group-hover:translate-x-1.5"
            />
          </span>
        </div>
      </Link>
    </li>
  );
}

export default function BlogPage() {
  const featuredPosts = blogPosts.filter((post) => post.featured);
  const recentPosts = blogPosts.slice(0, 6);

  return (
    <div className="min-h-screen bg-background text-foreground">
      <Navigation variant="page" />

      <main id="main">
        {/* Page header */}
        <header className="container-x pt-32 pb-16 md:pt-44 md:pb-24">
          <p className="mb-6 flex items-center gap-4 micro-cap text-muted-foreground">
            <span className="text-foreground">Journal</span>
            <span aria-hidden className="h-px w-10 bg-foreground" />
            <span>{blogPosts.length} entries</span>
          </p>
          <h1 className="display-xl text-foreground">Blog &amp; Articles</h1>
          <p className="mt-6 max-w-2xl body-lg text-muted-foreground">
            Insights, tutorials, and thoughts on web development, technology
            trends, and software engineering
          </p>
        </header>

        {/* Featured Posts */}
        <section aria-labelledby="featured-heading" className="border-t border-border">
          <div className="container-x py-16 md:py-24">
            <div className="mb-8 flex items-baseline justify-between gap-4">
              <h2 id="featured-heading" className="micro-cap text-foreground">
                01 — Featured Articles
              </h2>
              <span className="micro-cap text-muted-foreground">{featuredPosts.length}</span>
            </div>
            <ol className="border-t border-foreground">
              {featuredPosts.map((post, i) => (
                <PostRow key={post.id} post={post} index={i} />
              ))}
            </ol>
          </div>
        </section>

        {/* All Posts */}
        <section aria-labelledby="all-heading" className="border-t border-border">
          <div className="container-x py-16 md:py-24">
            <div className="mb-8 flex items-baseline justify-between gap-4">
              <h2 id="all-heading" className="micro-cap text-foreground">
                02 — All Articles
              </h2>
              <span className="micro-cap text-muted-foreground">{recentPosts.length}</span>
            </div>
            <ol className="border-t border-foreground">
              {recentPosts.map((post, i) => (
                <PostRow key={post.id} post={post} index={i} />
              ))}
            </ol>
          </div>
        </section>

        {/* Newsletter Signup */}
        <Newsletter />
      </main>

      <Footer />
    </div>
  );
}
