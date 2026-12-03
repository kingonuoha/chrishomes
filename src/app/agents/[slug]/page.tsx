import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { AgentProfileView } from "@/components/directory/AgentProfileView";
import { getDirectoryProfile } from "@/components/directory/directory";
import { JsonLd } from "@/components/seo/JsonLd";
import { buildProfileMetadata, profileJsonLd } from "@/lib/seo/directory";

export const dynamic = "force-dynamic";

interface AgentProfilePageProps {
  params: Promise<{ slug: string }>;
}

export async function generateMetadata({ params }: AgentProfilePageProps): Promise<Metadata> {
  const { slug } = await params;
  return buildProfileMetadata("agents", slug);
}

export default async function AgentProfilePage({ params }: AgentProfilePageProps) {
  const { slug } = await params;
  if (!slug || slug.length > 200) notFound();

  const result = await getDirectoryProfile("agents", slug);
  if (!result.ok && (result.error.code === "NOT_FOUND" || result.error.code === "INVALID_QUERY")) {
    notFound();
  }

  return (
    <>
      <JsonLd data={profileJsonLd("agents", result)} />
      <AgentProfileView kind="agents" result={result} />
    </>
  );
}
