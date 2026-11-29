"use client";

import { useState } from "react";
import { Check, Loader2 } from "lucide-react";
import { validateEmail } from "@/lib/utils/formValidation";
import { buttonVariants } from "@/components/ui/button";
import StatusMessage from "@/components/ui/StatusMessage";

interface NewsletterFormData {
  email: string;
  name: string;
  preferences: {
    blogUpdates: boolean;
    projectUpdates: boolean;
    newsletter: boolean;
  };
}

const Newsletter = () => {
  const [formData, setFormData] = useState<NewsletterFormData>({
    email: "",
    name: "",
    preferences: {
      blogUpdates: true,
      projectUpdates: true,
      newsletter: true,
    },
  });

  const [isSubmitting, setIsSubmitting] = useState(false);
  const [submitStatus, setSubmitStatus] = useState<"idle" | "success" | "error">("idle");
  const [errorMessage, setErrorMessage] = useState("");

  const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const { name, value, type, checked } = e.target;

    if (type === "checkbox") {
      if (name.startsWith("preferences.")) {
        const prefKey = name.split(".")[1] as keyof typeof formData.preferences;
        setFormData(prev => ({
          ...prev,
          preferences: {
            ...prev.preferences,
            [prefKey]: checked,
          },
        }));
      }
    } else {
      setFormData(prev => ({
        ...prev,
        [name]: value,
      }));
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsSubmitting(true);
    setSubmitStatus("idle");
    setErrorMessage("");

    // Validate email
    const emailValidation = validateEmail(formData.email);
    if (!emailValidation.isValid) {
      setSubmitStatus("error");
      setErrorMessage(emailValidation.error || "Invalid email address");
      setIsSubmitting(false);
      return;
    }

    try {
      const response = await fetch("/api/newsletter", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          email: formData.email.trim(),
          name: formData.name.trim() || undefined,
          source: "website",
          preferences: formData.preferences,
        }),
      });

      const data = await response.json();

      if (!response.ok) {
        if (response.status === 409) {
          throw new Error("This email is already subscribed to our newsletter.");
        } else if (response.status === 422) {
          throw new Error(data.error || "Please check your input and try again.");
        } else {
          throw new Error(data.message || "Failed to subscribe to newsletter");
        }
      }

      setSubmitStatus("success");
      setFormData({
        email: "",
        name: "",
        preferences: {
          blogUpdates: true,
          projectUpdates: true,
          newsletter: true,
        },
      });
    } catch (error) {
      console.error("Newsletter subscription error:", error);
      setSubmitStatus("error");
      setErrorMessage(
        error instanceof Error ? error.message : "An unexpected error occurred"
      );
    } finally {
      setIsSubmitting(false);

      // Auto-clear status after 5 seconds
      setTimeout(() => {
        setSubmitStatus("idle");
        setErrorMessage("");
      }, 5000);
    }
  };

  const inputClass =
    "min-h-11 w-full border border-border bg-transparent px-4 py-3 text-base text-foreground transition-colors duration-200 placeholder:text-ink-mute hover:border-muted-foreground focus-visible:border-foreground focus-visible:outline-none";

  const prefs: { key: keyof NewsletterFormData["preferences"]; label: string; hint: string }[] = [
    { key: "blogUpdates", label: "Blog Updates", hint: "New articles and tutorials" },
    { key: "projectUpdates", label: "Project Updates", hint: "Latest work and case studies" },
    { key: "newsletter", label: "Newsletter", hint: "Monthly roundups and exclusive content" },
  ];

  return (
    <section aria-labelledby="newsletter-heading" className="border-t border-border bg-background">
      <div className="container-x py-20 md:py-28">
        <div className="grid grid-cols-1 gap-12 lg:grid-cols-[1fr_1.1fr] lg:gap-20">
          <div>
            <p className="mb-6 flex items-center gap-4 micro-cap text-muted-foreground">
              <span className="text-foreground">Newsletter</span>
              <span aria-hidden className="h-px w-10 bg-foreground" />
              <span>Transmission</span>
            </p>
            <h2 id="newsletter-heading" className="display-lg text-foreground">
              Stay Updated
            </h2>
            <p className="mt-6 max-w-xl body-lg text-muted-foreground">
              Subscribe to my newsletter to get the latest updates on my projects,
              blog posts, and insights into web development.
            </p>
          </div>

          <form onSubmit={handleSubmit} className="space-y-8">
            {/* Email Field */}
            <div>
              <label htmlFor="newsletter-email" className="mb-2 block micro-cap text-muted-foreground">
                Email Address *
              </label>
              <input
                type="email"
                id="newsletter-email"
                name="email"
                value={formData.email}
                onChange={handleChange}
                required
                autoComplete="email"
                className={inputClass}
                placeholder="your.email@example.com"
              />
            </div>

            {/* Name Field */}
            <div>
              <label htmlFor="newsletter-name" className="mb-2 block micro-cap text-muted-foreground">
                Name (Optional)
              </label>
              <input
                type="text"
                id="newsletter-name"
                name="name"
                value={formData.name}
                onChange={handleChange}
                autoComplete="name"
                className={inputClass}
                placeholder="Your Name"
              />
            </div>

            {/* Preferences */}
            <fieldset>
              <legend className="mb-3 micro-cap text-muted-foreground">
                What would you like to receive?
              </legend>
              <div className="border-t border-border">
                {prefs.map((pref) => (
                  <label
                    key={pref.key}
                    className="flex min-h-11 cursor-pointer items-center gap-4 border-b border-border py-3"
                  >
                    <span className="relative inline-flex size-4 shrink-0">
                      <input
                        type="checkbox"
                        name={`preferences.${pref.key}`}
                        checked={formData.preferences[pref.key]}
                        onChange={handleChange}
                        className="peer size-4 cursor-pointer appearance-none border border-foreground bg-transparent checked:bg-foreground"
                      />
                      <Check
                        aria-hidden
                        className="pointer-events-none absolute inset-0 m-auto size-3 text-background opacity-0 peer-checked:opacity-100"
                        strokeWidth={3}
                      />
                    </span>
                    <span className="text-sm text-foreground">
                      {pref.label}
                      <span className="text-muted-foreground"> — {pref.hint}</span>
                    </span>
                  </label>
                ))}
              </div>
            </fieldset>

            {/* Submit Button */}
            <button
              type="submit"
              disabled={isSubmitting}
              aria-busy={isSubmitting}
              className={buttonVariants({ variant: "solid", size: "cta", className: "w-full sm:w-auto" })}
            >
              {isSubmitting && <Loader2 aria-hidden className="animate-spin" />}
              {isSubmitting ? "Subscribing..." : "Subscribe to Newsletter"}
            </button>

            {/* Status Messages */}
            {submitStatus === "success" && (
              <StatusMessage kind="success" title="Check your inbox">
                Almost there! Click the confirmation link we just emailed you to finish subscribing.
              </StatusMessage>
            )}

            {submitStatus === "error" && errorMessage && (
              <StatusMessage kind="error">{errorMessage}</StatusMessage>
            )}

            {/* Privacy Note */}
            <p className="caption text-ink-mute">
              I respect your privacy. Unsubscribe at any time. No spam, ever.
            </p>
          </form>
        </div>
      </div>
    </section>
  );
};

export default Newsletter;
