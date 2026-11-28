import { notFound } from "next/navigation";
import Link from "next/link";
import { ArrowLeft, ArrowRight } from "lucide-react";
import Newsletter from "@/components/Newsletter";
import Navigation from "@/components/Navigation";
import Footer from "@/components/Footer";
import Badge from "@/components/ui/Badge";

// This would typically come from a CMS or database
const blogPosts = [
  {
    id: 1,
    title: "Building Scalable React Applications: Best Practices and Patterns",
    excerpt:
      "Learn how to structure React applications for scalability, maintainability, and performance. This comprehensive guide covers component architecture, state management, and optimization techniques.",
    content: `
# Building Scalable React Applications: Best Practices and Patterns

React has become the go-to library for building user interfaces, but as applications grow in complexity, maintaining scalability becomes crucial. In this comprehensive guide, we'll explore the best practices and patterns that will help you build React applications that can scale effectively.

## Component Architecture

### 1. Component Composition over Inheritance

React favors composition over inheritance. Instead of creating complex inheritance hierarchies, compose smaller, focused components to build larger ones.

\`\`\`jsx
// Good: Composition
const UserProfile = ({ user }) => (
  <div>
    <Avatar user={user} />
    <UserInfo user={user} />
    <UserActions user={user} />
  </div>
);

// Avoid: Large monolithic components
const UserProfile = ({ user }) => (
  <div>
    {/* 200+ lines of JSX */}
  </div>
);
\`\`\`

### 2. Single Responsibility Principle

Each component should have a single, well-defined responsibility. This makes components easier to test, maintain, and reuse.

## State Management

### 1. Local State vs Global State

Not all state needs to be global. Use local state for component-specific data and global state for data that needs to be shared across multiple components.

\`\`\`jsx
// Local state for form inputs
const ContactForm = () => {
  const [formData, setFormData] = useState({});
  // ...
};

// Global state for user authentication
const useAuth = () => {
  const { user, setUser } = useContext(AuthContext);
  // ...
};
\`\`\`

### 2. State Normalization

Normalize your state structure to avoid deeply nested objects and make updates more efficient.

## Performance Optimization

### 1. React.memo and useMemo

Use React.memo for component memoization and useMemo for expensive calculations.

\`\`\`jsx
const ExpensiveComponent = React.memo(({ data }) => {
  const processedData = useMemo(() => {
    return data.map(item => expensiveOperation(item));
  }, [data]);

  return <div>{processedData}</div>;
});
\`\`\`

### 2. Code Splitting

Implement code splitting to reduce initial bundle size and improve loading performance.

\`\`\`jsx
const LazyComponent = lazy(() => import('./LazyComponent'));

const App = () => (
  <Suspense fallback={<Loading />}>
    <LazyComponent />
  </Suspense>
);
\`\`\`

## Testing Strategy

### 1. Unit Tests

Test individual components in isolation using React Testing Library.

\`\`\`jsx
import { render, screen } from '@testing-library/react';
import UserProfile from './UserProfile';

test('renders user name', () => {
  const user = { name: 'Yashdeep Tandon' };
  render(<UserProfile user={user} />);
  expect(screen.getByText('Yashdeep Tandon')).toBeInTheDocument();
});
\`\`\`

### 2. Integration Tests

Test how components work together and interact with external services.

## Conclusion

Building scalable React applications requires careful planning and adherence to best practices. By following these patterns and principles, you'll create applications that are maintainable, performant, and easy to scale as your project grows.

Remember, scalability isn't just about handling more users—it's about creating code that can evolve with your requirements while maintaining quality and performance.
    `,
    category: "React",
    tags: ["React", "JavaScript", "Architecture", "Best Practices"],
    author: "Yashdeep Tandon",
    publishDate: "2024-01-15",
    readTime: "8 min read",
    featured: true,
    image: "/blog-react-patterns.jpg",
    slug: "building-scalable-react-applications",
  },
  {
    id: 2,
    title: "The Future of Web Development: Trends to Watch in 2024",
    excerpt:
      "Explore the emerging trends shaping web development in 2024, from AI integration to new frameworks and development methodologies.",
    content: `
# The Future of Web Development: Trends to Watch in 2024

As we progress through 2024, the web development landscape continues to evolve rapidly. New technologies, frameworks, and methodologies are reshaping how we build and deploy web applications. Let's explore the key trends that are defining the future of web development.

## 1. AI-Powered Development Tools

Artificial Intelligence is revolutionizing how developers write code, debug applications, and optimize performance.

### GitHub Copilot and Beyond

AI-powered code completion tools are becoming more sophisticated, helping developers write better code faster.

### Automated Testing and QA

AI is being integrated into testing frameworks to automatically generate test cases and identify potential bugs.

## 2. Edge Computing and CDNs

The shift towards edge computing is bringing computation closer to users, resulting in faster load times and better user experiences.

### Edge Functions

Serverless functions running at the edge are enabling new possibilities for dynamic content delivery.

### Global Distribution

Modern CDNs are becoming more intelligent, automatically optimizing content delivery based on user location and device capabilities.

## 3. WebAssembly (WASM) Adoption

WebAssembly is gaining traction for performance-critical applications, allowing developers to run near-native code in browsers.

### Use Cases

- Image and video processing
- Games and simulations
- Scientific computing
- Legacy application migration

## 4. Progressive Web Apps (PWAs) Evolution

PWAs continue to bridge the gap between web and native applications, with improved capabilities and better platform integration.

### New APIs

- Web Share API
- Background Sync
- Push Notifications
- Offline Storage

## 5. Micro-Frontends Architecture

Large organizations are adopting micro-frontends to enable independent team development and deployment.

### Benefits

- Team autonomy
- Technology diversity
- Independent deployments
- Scalable development

## 6. Sustainability in Web Development

Environmental consciousness is driving the adoption of green coding practices and energy-efficient web development.

### Green Metrics

- Carbon footprint measurement
- Energy-efficient algorithms
- Optimized resource usage
- Sustainable hosting solutions

## Conclusion

The future of web development is exciting and full of possibilities. By staying informed about these trends and continuously learning new technologies, developers can build better, faster, and more sustainable web applications.

The key is to balance innovation with practicality, adopting new technologies when they provide real value while maintaining focus on user experience and performance.
    `,
    category: "Web Development",
    tags: ["Trends", "Web Development", "2024", "AI", "Future"],
    author: "Yashdeep Tandon",
    publishDate: "2024-01-10",
    readTime: "6 min read",
    featured: true,
    image: "/blog-web-trends.jpg",
    slug: "future-of-web-development-2024",
  },
  // Add more blog posts as needed
];

interface BlogPostPageProps {
  params: Promise<{
    slug: string;
  }>;
}

export default async function BlogPostPage({ params }: BlogPostPageProps) {
  const { slug } = await params;
  const post = blogPosts.find((p) => p.slug === slug);

  if (!post) {
    notFound();
  }

  const formatDate = (dateString: string) => {
    return new Date(dateString).toLocaleDateString("en-US", {
      year: "numeric",
      month: "long",
      day: "numeric",
    });
  };

  return (
    <div className="min-h-screen bg-background text-foreground">
      <Navigation variant="page" />

      <main id="main">
        <article>
          {/* Article header */}
          <header className="container-x pt-32 pb-16 md:pt-44 md:pb-20">
            <Link
              href="/blog"
              className="group mb-12 inline-flex min-h-11 items-center gap-2 micro-cap text-muted-foreground transition-colors hover:text-foreground"
            >
              <ArrowLeft
                aria-hidden
                className="size-3.5 transition-transform duration-300 group-hover:-translate-x-1"
              />
              Back to Blog
            </Link>

            <div className="flex flex-wrap items-center gap-x-6 gap-y-2 border-y border-border py-3 micro-cap text-muted-foreground">
              <span className="text-foreground">{post.category}</span>
              <time dateTime={post.publishDate}>{formatDate(post.publishDate)}</time>
              <span>{post.readTime}</span>
              <span>By {post.author}</span>
            </div>

            <h1 className="mt-10 max-w-5xl display-xl text-foreground">{post.title}</h1>

            <p className="mt-8 max-w-2xl body-lg text-muted-foreground">{post.excerpt}</p>

            <ul className="mt-8 flex flex-wrap gap-2" aria-label="Tags">
              {post.tags.map((tag) => (
                <li key={tag}>
                  <Badge variant="outline">#{tag}</Badge>
                </li>
              ))}
            </ul>
          </header>

          {/* Article Body */}
          <div className="border-t border-border">
            <div className="container-x py-16 md:py-24">
              <div
                className="prose-mono mx-auto"
                dangerouslySetInnerHTML={{
                  __html: post.content.replace(/\n/g, "<br />"),
                }}
              />
            </div>
          </div>

          {/* Author Section */}
          <aside aria-label="Author" className="border-t border-border">
            <div className="container-x py-12 md:py-16">
              <div className="mx-auto flex max-w-[680px] items-start gap-6">
                <div
                  aria-hidden
                  className="flex size-16 shrink-0 items-center justify-center border border-foreground display-sm text-foreground"
                >
                  JD
                </div>
                <div>
                  <p className="micro-cap text-muted-foreground">Written by</p>
                  <h2 className="mt-1 display-sm text-foreground">{post.author}</h2>
                  <p className="mt-1 text-muted-foreground">
                    Full-Stack Developer & Sr. Software Engineer
                  </p>
                  <p className="mt-2 caption text-ink-mute">
                    Passionate about building scalable web applications and
                    sharing knowledge with the developer community.
                  </p>
                </div>
              </div>
            </div>
          </aside>

          {/* Related Posts */}
          <section aria-labelledby="more-heading" className="border-t border-border">
            <div className="container-x py-16 md:py-24">
              <h2 id="more-heading" className="mb-8 micro-cap text-foreground">
                More Articles
              </h2>
              <div className="hairline-grid grid-cols-1 md:grid-cols-2">
                {blogPosts
                  .filter((p) => p.id !== post.id)
                  .slice(0, 2)
                  .map((relatedPost) => (
                    <Link
                      key={relatedPost.id}
                      href={`/blog/${relatedPost.slug}`}
                      className="group flex flex-col gap-4 p-6 transition-colors duration-300 hover:bg-surface md:p-10"
                    >
                      <div className="flex flex-wrap items-center gap-x-4 micro-cap text-muted-foreground">
                        <span className="text-foreground">{relatedPost.category}</span>
                        <span>{relatedPost.readTime}</span>
                      </div>
                      <h3 className="display-md text-foreground">{relatedPost.title}</h3>
                      <p className="text-muted-foreground">
                        {relatedPost.excerpt.substring(0, 120)}...
                      </p>
                      <span className="mt-auto inline-flex items-center gap-2 pt-2 button-cap text-foreground">
                        Read
                        <ArrowRight
                          aria-hidden
                          className="size-4 transition-transform duration-300 group-hover:translate-x-1.5"
                        />
                      </span>
                    </Link>
                  ))}
              </div>
            </div>
          </section>
        </article>

        {/* Newsletter Signup */}
        <Newsletter />
      </main>

      <Footer />
    </div>
  );
}

export async function generateStaticParams() {
  return blogPosts.map((post) => ({
    slug: post.slug,
  }));
}
