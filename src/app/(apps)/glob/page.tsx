"use client";

import dynamic from "next/dynamic";
import Loader4 from "@/components/ui/loader-4";

const GlobApp = dynamic(() => import("@/apps/glob/GlobApp"), {
  ssr: false,
  loading: () => (
    <div className="flex min-h-screen items-center justify-center bg-[#1a1a1c]">
      <Loader4 />
    </div>
  ),
});

export default function GlobPage() {
  return <GlobApp />;
}
