"use client";

import { useRef, useState } from "react";
import { Camera, X } from "lucide-react";
import { useI18n } from "@/lib/i18n/client";
import { Button } from "@/components/ui/button";

const MAX_SIDE = 800;

/** Downscales a picture to a small JPEG data URL, so it fits in browser storage. */
async function resize(file: File): Promise<string> {
  const bitmap = await createImageBitmap(file);
  const scale = Math.min(1, MAX_SIDE / Math.max(bitmap.width, bitmap.height));
  const canvas = document.createElement("canvas");
  canvas.width = Math.round(bitmap.width * scale);
  canvas.height = Math.round(bitmap.height * scale);
  canvas.getContext("2d")!.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
  bitmap.close();
  return canvas.toDataURL("image/jpeg", 0.8);
}

export function PhotoInput({ value, onChange, alt }: { value: string; onChange: (dataUrl: string) => void; alt: string }) {
  const { t } = useI18n();
  const f = t.waste.form;
  const input = useRef<HTMLInputElement>(null);
  const [failed, setFailed] = useState(false);

  return (
    <div className="flex flex-col gap-1.5">
      <span id="photo-label" className="text-sm font-medium">
        {f.photo}
      </span>
      <div className="flex flex-wrap items-center gap-3">
        {value && (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={value} alt={alt} className="size-20 rounded-xl border border-border object-cover" />
        )}
        <input
          ref={input}
          type="file"
          accept="image/*"
          className="sr-only"
          tabIndex={-1}
          aria-labelledby="photo-label"
          onChange={async (event) => {
            const file = event.target.files?.[0];
            event.target.value = "";
            if (!file) return;
            try {
              onChange(await resize(file));
              setFailed(false);
            } catch {
              setFailed(true);
            }
          }}
        />
        <Button variant="secondary" size="sm" onClick={() => input.current?.click()} aria-describedby="photo-hint">
          <Camera className="size-3.5" aria-hidden />
          {value ? f.photoChange : f.photoAdd}
        </Button>
        {value && (
          <Button variant="ghost" size="sm" onClick={() => onChange("")}>
            <X className="size-3.5" aria-hidden />
            {f.photoRemove}
          </Button>
        )}
      </div>
      <p id="photo-hint" className="text-xs text-muted">
        {failed ? <span className="font-medium text-ink">{f.photoError}</span> : f.photoHint}
      </p>
    </div>
  );
}
