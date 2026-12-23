import { notFound } from "next/navigation";

import { HelpTopicPage } from "@/features/help";
import { helpTopic } from "@/features/help/content";

export default async function Page({ params }: { params: Promise<{ tema: string }> }) {
  const { tema } = await params;
  if (!helpTopic(tema)) notFound();
  return <HelpTopicPage key={tema} topicKey={tema} />;
}
