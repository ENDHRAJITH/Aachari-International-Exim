import Hero from "@/components/Hero/Hero";
import FeaturedProducts from "@/components/products/FeaturedProducts";
import HomeAbout from "@/components/About/HomeAbout";
import InternationalStandards from "@/components/certificates/InternationalStandards";
import TradeNetworkLoader from "@/components/TradeNetworkLoader";
import Contact from "@/components/Contact/Contact";
import FAQ from "@/components/FAQ/FAQ";
import type { ComponentProps } from "react";
import { getFaqs, getFeaturedProducts, getStats } from "@/lib/data";

// Pre-render with data, refresh every 5 minutes (ISR).
export const revalidate = 300;

export default async function Home() {
  const [stats, products, faqs] = await Promise.all([
    getStats(),
    getFeaturedProducts(6),
    getFaqs(),
  ]);

  return (
    <>
      <Hero initialStats={stats as ComponentProps<typeof Hero>["initialStats"]} />
      <HomeAbout />
      <FeaturedProducts initialProducts={products as ComponentProps<typeof FeaturedProducts>["initialProducts"]} />
      <TradeNetworkLoader />
      <FAQ initialFaqs={faqs as ComponentProps<typeof FAQ>["initialFaqs"]} />
      <InternationalStandards />
      <Contact />
    </>
  );
}
