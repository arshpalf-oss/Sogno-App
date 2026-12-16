"use client";

import { useEffect } from "react";
import Link from "next/link";
import { Button } from "@/components/ui/primitives";
import { SognoLogo } from "@/components/brand/SognoBrand";

export default function GlobalErrorPage({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    console.error("Sogno app error:", error?.digest || error?.message);
  }, [error]);

  return (
    <main className="min-h-screen bg-[#FAF6F0] text-[#2A1A12] flex items-center justify-center p-6">
      <div className="w-full max-w-md rounded-3xl border border-[#E4D8C7] bg-[#FFFDF9] p-8 text-center space-y-5 shadow-sm">
        <div className="flex justify-center">
          <SognoLogo />
        </div>
        <div className="space-y-2">
          <h1 className="font-display text-3xl font-semibold">Something went wrong</h1>
          <p className="text-sm text-[#5C4437]">
            We hit a temporary server error loading Sogno. Please try again in a moment.
          </p>
          {error?.digest && (
            <p className="font-mono text-[11px] text-[#8E7A6E]">Ref: {error.digest}</p>
          )}
        </div>
        <div className="flex justify-center gap-3">
          <Button onClick={() => reset()}>Try Again</Button>
          <Link href="/">
            <Button variant="outline">Back Home</Button>
          </Link>
        </div>
      </div>
    </main>
  );
}
