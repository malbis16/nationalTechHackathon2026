import type { Metadata } from "next";
import { Suspense } from "react";
import { PontePilasApp } from "@/components/ponte-pilas/ponte-pilas-app";

export const metadata: Metadata = { title: "Seguimiento" };

/** Shareable tracking link: opens the app on the delivery with that code. */
export default function TrackingPage({ params }: PageProps<"/[locale]/seguimiento/[code]">) {
  return (
    <Suspense fallback={<div className="pp-root" />}>
      {params.then(({ code }) => (
        <PontePilasApp initialTrackingCode={decodeURIComponent(code)} />
      ))}
    </Suspense>
  );
}
