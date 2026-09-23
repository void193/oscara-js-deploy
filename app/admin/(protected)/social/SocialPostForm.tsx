"use client";

import { useMemo, useState } from "react";
import { MediaUploader } from "@/components/admin/MediaUploader";
import { SaveForm } from "@/components/admin/SaveForm";
import { SaveButton } from "@/components/admin/SaveButton";
import { getSocialEmbed } from "@/lib/socialEmbed";

const inputClass =
  "mt-1 w-full rounded-md border border-white/15 bg-black/20 px-3 py-2 text-sm outline-none focus:border-gold-400";
const labelClass = "block text-xs uppercase tracking-wide text-bone/50";

const LINK_HINT: Record<string, string> = {
  INSTAGRAM: "A direct link to the reel/post — e.g. instagram.com/reel/AbC123xyz/ — not your profile link.",
  FACEBOOK: "A direct link to the reel/video/post — e.g. facebook.com/reel/1234567890 — not your page link.",
  TIKTOK: "A direct link to the video — e.g. tiktok.com/@you/video/1234567890, or the share-sheet short link.",
};

export function SocialPostForm({
  action,
  initial,
  submitLabel = "Save",
}: {
  action: (formData: FormData) => Promise<void>;
  initial?: { platform?: string; embedUrl?: string; caption?: string | null; thumbnail?: string | null };
  submitLabel?: string;
}) {
  const [thumbnail, setThumbnail] = useState<string | null>(initial?.thumbnail ?? null);
  const [platform, setPlatform] = useState((initial?.platform ?? "INSTAGRAM").toUpperCase());
  const [embedUrl, setEmbedUrl] = useState(initial?.embedUrl ?? "");

  // Mirrors exactly what the public page checks before deciding to embed —
  // so what the admin sees here is what a visitor will actually get, instead
  // of finding out only after saving and checking the live site.
  const willEmbed = useMemo(() => {
    if (!embedUrl.trim()) return null;
    if (/vm\.tiktok\.com|vt\.tiktok\.com|fb\.watch/i.test(embedUrl)) return "unknown";
    return getSocialEmbed(platform, embedUrl) ? "yes" : "no";
  }, [platform, embedUrl]);

  return (
    <SaveForm action={action} className="space-y-3">
      <input type="hidden" name="thumbnail" value={thumbnail ?? ""} />

      <div className="grid gap-3 sm:grid-cols-2">
        <div>
          <label className={labelClass}>Platform</label>
          <select
            name="platform"
            value={platform}
            onChange={(e) => setPlatform(e.target.value)}
            className={inputClass}
          >
            <option value="INSTAGRAM">Instagram</option>
            <option value="FACEBOOK">Facebook</option>
            <option value="TIKTOK">TikTok</option>
          </select>
        </div>
        <div>
          <label className={labelClass}>Post link</label>
          <input
            name="embedUrl"
            required
            value={embedUrl}
            onChange={(e) => setEmbedUrl(e.target.value)}
            className={inputClass}
          />
        </div>
      </div>

      <p className="text-xs text-bone/40">{LINK_HINT[platform]}</p>
      {willEmbed === "yes" && (
        <p className="text-xs font-medium text-emerald-400">✓ This will play inline on the site.</p>
      )}
      {willEmbed === "unknown" && (
        <p className="text-xs font-medium text-gold-300">
          Short link — we&apos;ll resolve it to the real post when you save, then it should play inline.
        </p>
      )}
      {willEmbed === "no" && (
        <p className="text-xs font-medium text-amber-400">
          ⚠ This doesn&apos;t look like a specific post/reel/video link, so it won&apos;t play inline — visitors will
          see a thumbnail that opens {platform === "TIKTOK" ? "TikTok" : platform.charAt(0) + platform.slice(1).toLowerCase()} instead.
        </p>
      )}

      <div>
        <label className={labelClass}>Caption</label>
        <textarea name="caption" rows={2} defaultValue={initial?.caption ?? ""} className={inputClass} />
      </div>

      <div>
        <label className={labelClass}>Thumbnail</label>
        {thumbnail && (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={thumbnail} alt="" className="mt-1 h-24 w-24 rounded-md object-cover" />
        )}
        <div className="mt-1">
          <MediaUploader section="social" accept="image/*" label={thumbnail ? "Replace thumbnail" : "Upload thumbnail"} onUploaded={(r) => setThumbnail(r.url)} />
        </div>
      </div>

      <SaveButton label={submitLabel} />
    </SaveForm>
  );
}
