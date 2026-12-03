import type { Metadata } from "next";
import type { SearchQueryRecord } from "@/components/search/search-params";
import { DirectoryView } from "@/components/directory/DirectoryView";
import { getDirectory, readDirectoryQuery } from "@/components/directory/directory";
import { JsonLd } from "@/components/seo/JsonLd";
import { buildDirectoryMetadata, directoryJsonLd } from "@/lib/seo/directory";

export const dynamic = "force-dynamic";

interface AgentsDirectoryPageProps {
  searchParams: Promise<SearchQueryRecord>;
}

export async function generateMetadata({
  searchParams,
}: AgentsDirectoryPageProps): Promise<Metadata> {
  return buildDirectoryMetadata("agents", readDirectoryQuery(await searchParams));
}

export default async function AgentsDirectoryPage({ searchParams }: AgentsDirectoryPageProps) {
  const query = readDirectoryQuery(await searchParams);
  const result = await getDirectory("agents", query);

  return (
    <>
      <JsonLd data={directoryJsonLd("agents", result)} />
      <DirectoryView kind="agents" query={query} result={result} />
    </>
  );
}
