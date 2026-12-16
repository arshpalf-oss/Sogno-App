import { notFound } from "next/navigation";
import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { getPublicStorefrontData } from "@/lib/services/catalog.service";
import { isDemoStoreAllowed, isMongoConfigured } from "@/lib/env";
import { SetupRequiredScreen } from "@/components/brand/SetupRequiredScreen";
import { StorefrontShell } from "@/components/storefront/StorefrontShell";
import { Card } from "@/components/ui/primitives";

export const dynamic = "force-dynamic";

export default async function PolicyPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  if (!isMongoConfigured() && !isDemoStoreAllowed()) {
    return <SetupRequiredScreen />;
  }
  const { slug } = await params;
  const data = await getPublicStorefrontData();
  const policy = data.settings.policies.find((p) => p.slug === slug);
  if (!policy) notFound();

  const paragraphs = policy.content.split(/\n\n+/).filter(Boolean);

  return (
    <StorefrontShell settings={data.settings} openNotice={data.openStatus.notice}>
      <div className="mx-auto max-w-3xl px-4 sm:px-6 py-10 space-y-6">
        <Link
          href="/"
          className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#805B22] hover:underline"
        >
          <ArrowLeft className="h-3.5 w-3.5" /> Back to Sogno
        </Link>

        <div className="space-y-2">
          <h1 className="font-display text-4xl sm:text-5xl font-semibold text-[#2A1A12]">
            {policy.title}
          </h1>
          <p className="text-sm text-[#6B5346]">{policy.summary}</p>
        </div>

        <Card className="p-6 sm:p-8 space-y-4">
          {paragraphs.map((para, idx) => (
            <p key={idx} className="text-sm leading-relaxed text-[#4E3427]">
              {para}
            </p>
          ))}
        </Card>

        <div className="rounded-2xl border border-[#E4D8C7] bg-[#F2EAE0]/60 p-5 text-xs text-[#5C4437] space-y-1">
          <p className="font-bold text-[#2A1A12]">{data.settings.legalName}</p>
          <p>{data.settings.storeAddress}</p>
          <p>
            GSTIN: {data.settings.gstin} · FSSAI: {data.settings.fssaiNumber}
          </p>
        </div>
      </div>
    </StorefrontShell>
  );
}
