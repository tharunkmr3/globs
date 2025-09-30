import { appRegistry } from "@/apps/registry";
import AppsShell from "@/components/AppsShell";
import { getDefaultApp } from "@/config/apps";
import { notFound } from "next/navigation";

export default function RootPage() {
  const defaultApp = getDefaultApp();
  if (!defaultApp) {
    notFound();
  }

  const AppComponent = defaultApp ? appRegistry[defaultApp.slug] : undefined;
  if (!AppComponent) {
    notFound();
  }

  return (
    <AppsShell>
      <AppComponent />
    </AppsShell>
  );
}
