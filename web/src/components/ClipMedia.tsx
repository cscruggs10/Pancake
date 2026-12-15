import type { ClipDTO } from "@/lib/types";

export function withFrameHint(url: string | null | undefined) {
  if (!url) return undefined;
  return url.includes("#") ? url : `${url}#t=0.1`;
}

export function ClipThumb({ clip }: { clip: Pick<ClipDTO, "posterUrl" | "thumbUrl" | "rawUrl" | "editUrl"> }) {
  const poster = clip.posterUrl || clip.thumbUrl;
  if (poster) return <img className="clip-poster" src={poster} alt="" />;
  const src = clip.rawUrl || clip.editUrl;
  if (!src) return null;
  return <video className="clip-poster" src={withFrameHint(src)} preload="metadata" playsInline muted />;
}

export function ClipPlayer({ src, poster }: { src: string | null | undefined; poster?: string | null }) {
  if (!src && !poster) return null;
  if (!src) return <img className="clip-poster" src={poster || undefined} alt="" />;
  return (
    <video
      className="clip-player"
      key={src}
      poster={poster || undefined}
      controls
      playsInline
      preload="metadata"
    >
      <source src={withFrameHint(src)} type="video/mp4" />
    </video>
  );
}
