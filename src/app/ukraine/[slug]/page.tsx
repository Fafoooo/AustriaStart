import { notFound } from "next/navigation";
import type { Metadata } from "next";
import { db } from "@/lib/db";
import { GuideView } from "@/components/guide-view";

export async function generateMetadata(props: PageProps<"/ukraine/[slug]">): Promise<Metadata> {
  const { slug } = await props.params;
  const g = await db.guide.findUnique({ where: { slug }, select: { title: true, summary: true } });
  return g ? { title: g.title, description: g.summary } : {};
}

export default async function UkraineGuidePage(props: PageProps<"/ukraine/[slug]">) {
  const { slug } = await props.params;
  const guide = await db.guide.findUnique({ where: { slug } });
  if (!guide || guide.category !== "UKRAINE") notFound();
  return <GuideView guide={guide} backHref="/ukraine" backLabel="For Ukrainians" />;
}
