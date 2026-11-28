import Navigation from "@/components/Navigation";
import Hero from "@/components/Hero";
import About from "@/components/About";
import EngineeringStats from "@/components/EngineeringStats";
import Skills from "@/components/Skills";
import Experience from "@/components/Experience";
import Projects from "@/components/Projects";
import Education from "@/components/Education";
import Contact from "@/components/Contact";
import Footer from "@/components/Footer";

export default function Home() {
  return (
    <div className="min-h-screen bg-background text-foreground">
      <Navigation variant="home" />
      <main id="main">
        <Hero />
        <About index="01" />
        {/* Telemetry band is unnumbered ("LIVE"): it hides itself when the API is down. */}
        <EngineeringStats index="LIVE" />
        <Skills index="02" />
        <Experience index="03" />
        <Projects index="04" />
        <Education index="05" />
        <Contact index="06" />
      </main>
      <Footer />
    </div>
  );
}
