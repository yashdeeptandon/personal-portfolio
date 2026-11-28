"use client";

import { Section, SectionHeader } from "@/components/ui/Section";
import AnimatedSection from "@/components/ui/AnimatedSection";
import Badge from "@/components/ui/Badge";

const education = {
  degree: "Bachelor of Science in Computer Science",
  institution: "DIT University",
  location: "Dehradun, India",
  period: "2020 - 2024",
  gpa: "8.79/10.0",
  description:
    "Focused on software engineering, algorithms, and data structures. Completed senior capstone project on machine learning applications.",
  coursework: [
    "Data Structures and Algorithms",
    "Software Engineering",
    "Database Systems",
    "Computer Networks",
    "Machine Learning",
    "Web Development",
  ],
  achievements: [
    "Dean's List for 6 semesters",
    "Computer Science Department Honor Roll",
    "Senior Capstone Project: ML-based Recommendation System",
    "Teaching Assistant for Introduction to Programming",
  ],
};

export default function Education({ index = "05" }: { index?: string }) {
  const e = education;
  return (
    <Section id="education">
      <SectionHeader index={index} label="Education" title="Academic foundation" />

      <AnimatedSection>
        <article className="grid gap-8 border-y border-border py-10 md:grid-cols-12 md:gap-6">
          <div className="md:col-span-3">
            <p className="micro-cap text-foreground">{e.period}</p>
            <p className="mt-2 micro-cap text-muted-foreground">{e.location}</p>
          </div>

          <div className="md:col-span-6">
            <h3 className="display-md text-foreground">{e.institution}</h3>
            <p className="mt-2 text-foreground">{e.degree}</p>
            <p className="mt-5 max-w-2xl body-lg text-muted-foreground">{e.description}</p>

            <h4 className="mt-8 mb-3 micro-cap text-ink-mute">Achievements</h4>
            <ul className="border-t border-border">
              {e.achievements.map((a, i) => (
                <li key={a} className="flex gap-5 border-b border-border py-3 text-sm text-foreground">
                  <span className="micro-cap pt-0.5 text-ink-mute">{String(i + 1).padStart(2, "0")}</span>
                  {a}
                </li>
              ))}
            </ul>

            <h4 className="mt-8 mb-3 micro-cap text-ink-mute">Relevant coursework</h4>
            <ul className="flex flex-wrap gap-2">
              {e.coursework.map((c) => (
                <li key={c}>
                  <Badge variant="outline">{c}</Badge>
                </li>
              ))}
            </ul>
          </div>

          <div className="md:col-span-3 md:text-right">
            <p className="micro-cap text-muted-foreground">GPA</p>
            <p className="mt-2 metric text-5xl text-foreground">{e.gpa.split("/")[0]}</p>
            <p className="mt-1 micro-cap text-ink-mute">/ {e.gpa.split("/")[1]}</p>
          </div>
        </article>
      </AnimatedSection>
    </Section>
  );
}
