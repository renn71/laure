"use client";

import { EditOnly } from "@/components/edit-only";
import { FeaturesEditor } from "@/features/access/components/features-editor";
import { useAuth } from "@/hooks/use-auth";

export default function FeaturesPage() {
  const { user } = useAuth();
  return (
    <EditOnly permission="settings.farm.edit">
      <FeaturesEditor farmId={user?.activeFarmId ?? ""} scope="tenant" />
    </EditOnly>
  );
}
