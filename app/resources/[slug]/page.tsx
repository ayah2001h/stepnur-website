import { notFound } from "next/navigation";
import { getRequestContext } from "@/lib/request-context";
import { GuidePage } from "@/app/components/resources";

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const { dict } = await getRequestContext();
  const guide = dict.content.guides.find((g) => g.slug === slug);
  return { title: guide?.title ?? dict.meta.pages.guideNotFound };
}

export default async function Page({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const { dict } = await getRequestContext();
  const guide = dict.content.guides.find((g) => g.slug === slug);
  if (!guide) notFound();
  return <GuidePage guide={guide} />;
}
