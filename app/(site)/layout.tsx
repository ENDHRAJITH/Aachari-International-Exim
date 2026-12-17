import SiteShell from "@/components/SiteShell";
import { getSiteSettings } from "@/lib/siteSettings";

export default async function SiteLayout({
  children
}: {
  children: React.ReactNode
}) {
  const { showCertificates } = await getSiteSettings();
  return <SiteShell showCertificates={showCertificates}>{children}</SiteShell>;
}
