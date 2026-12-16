'use client';

import { usePathname } from 'next/navigation';
import Navbar from "@/components/Navbar";
import Footer from "@/components/Footer";
import WhatsAppButton from "@/components/WhatsAppButton";

export default function SiteShell({
  children,
  showCertificates,
}: {
  children: React.ReactNode
  showCertificates: boolean
}) {
  const pathname = usePathname();
  const isCataloguePage = pathname === '/catalogue' || pathname.startsWith('/catalogue/');

  return (
    <>
      {!isCataloguePage && <Navbar showCertificates={showCertificates} />}

      <main>{children}</main>

      {!isCataloguePage && <Footer showCertificates={showCertificates} />}
      <WhatsAppButton />
    </>
  )
}
