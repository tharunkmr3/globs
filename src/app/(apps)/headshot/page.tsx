"use client";

import dynamic from "next/dynamic";
import Loader4 from "@/components/ui/loader-4";

const HeadshotApp = dynamic(() => import("@/apps/headshot/HeadshotApp"), {
  ssr: false,
  loading: () => (
    <div className="flex min-h-screen items-center justify-center bg-[#1a1a1c]">
      <Loader4 />
    </div>
  ),
});

export default function HeadshotPage() {
  return <HeadshotApp />;
}
