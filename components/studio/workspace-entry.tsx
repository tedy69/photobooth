"use client";

import { usePathname } from "next/navigation";
import PhotoBooth from "@/components/photo-booth";

export default function WorkspaceEntry() {
  const path = usePathname() === "/gallery" ? "/gallery" : "/studio";
  return <PhotoBooth path={path} />;
}
