import type { Metadata } from "next";
import type { SearchQueryRecord } from "@/components/search/search-params";
import { DirectoryView } from "@/components/directory/DirectoryView";
import { getDirectory, readDirectoryQuery } from "@/components/directory/directory";
import { JsonLd } from "@/components/seo/JsonLd";
import { buildDirectoryMetadata, directoryJsonLd } from "@/lib/seo/directory";

export const dynamic = "force-dynamic";

interface DevelopersDirectoryPageProps {
  searchParams: Promise<SearchQueryRecord>;
}

export async function generateMetadata({
  searchParams,
}: DevelopersDirectoryPageProps): Promise<Metadata> {
  return buildDirectoryMetadata("developers", readDirectoryQuery(await searchParams));
}

export default async function DevelopersDirectoryPage({
  searchParams,
}: DevelopersDirectoryPageProps) {
  const query = readDirectoryQuery(await searchParams);
  const result = await getDirectory("developers", query);

  return (
    <>
      <JsonLd data={directoryJsonLd("developers", result)} />
      <DirectoryView kind="developers" query={query} result={result} />
    </>
  );
}
