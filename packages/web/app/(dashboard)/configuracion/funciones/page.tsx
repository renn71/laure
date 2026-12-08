"use client";

import { FeaturesEditor } from "@/features/access/components/features-editor";
import { useAuth } from "@/hooks/use-auth";

export default function FeaturesPage() {
  const { user } = useAuth();
  return <FeaturesEditor farmId={user?.activeFarmId ?? ""} scope="tenant" />;
}
