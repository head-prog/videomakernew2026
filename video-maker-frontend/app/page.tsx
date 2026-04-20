import { LandingNav } from "@/components/landing/landing-nav";
import { Hero } from "@/components/landing/hero";
import { Features } from "@/components/landing/features";
import { Templates } from "@/components/landing/templates";
import { CtaSection, Footer } from "@/components/landing/cta-footer";

export default function Home() {
  return (
    <main className="vignette">
      <LandingNav />
      <Hero />
      <Features />
      <Templates />
      <CtaSection />
      <Footer />
    </main>
  );
}
