import { notFound, redirect } from "next/navigation";
import type { Metadata } from "next";
import { db } from "@/lib/db";
import { GuideView } from "@/components/guide-view";

export async function generateMetadata(props: PageProps<"/guides/[slug]">): Promise<Metadata> {
  const { slug } = await props.params;
  const g = await db.guide.findUnique({ where: { slug }, select: { title: true, summary: true } });
  return g ? { title: g.title, description: g.summary } : {};
}

export default async function GuidePage(props: PageProps<"/guides/[slug]">) {
  const { slug } = await props.params;
  const guide = await db.guide.findUnique({ where: { slug } });
  if (!guide) notFound();
  if (guide.category === "UKRAINE") redirect(`/ukraine/${slug}`);
  return <GuideView guide={guide} backHref="/guides" backLabel="All guides" />;
}
