import type { Metadata } from "next";
import LinePage, { type Query } from "../components/line-page";

export const metadata: Metadata = { alternates: { canonical: "/" } };

export default async function Page({ searchParams }: { searchParams: Promise<Query> }) {
  return <LinePage slug="yongsan-mokpo" q={await searchParams} />;
}
