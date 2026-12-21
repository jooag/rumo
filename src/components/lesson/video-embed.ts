/**
 * Video URL allowlist: only YouTube videos, always embedded from
 * youtube-nocookie.com (also the only frame-src besides youtube.com in the CSP).
 * Returns null for anything else, so arbitrary URLs never reach an <iframe>.
 */
const YT_HOSTS = new Set([
  "youtube.com",
  "www.youtube.com",
  "m.youtube.com",
  "youtube-nocookie.com",
  "www.youtube-nocookie.com",
  "youtu.be",
]);
const VIDEO_ID = /^[A-Za-z0-9_-]{11}$/;

export function toSafeYouTubeEmbed(raw: string | null | undefined): string | null {
  if (!raw) return null;
  let url: URL;
  try {
    url = new URL(raw);
  } catch {
    return null;
  }
  if (url.protocol !== "https:" || !YT_HOSTS.has(url.hostname)) return null;

  let id: string | null = null;
  if (url.hostname === "youtu.be") id = url.pathname.slice(1);
  else if (url.pathname === "/watch") id = url.searchParams.get("v");
  else {
    const m = url.pathname.match(/^\/(?:embed|shorts|live|v)\/([^/]+)/);
    id = m?.[1] ?? null;
  }
  if (!id || !VIDEO_ID.test(id)) return null;

  const start = Number.parseInt(url.searchParams.get("start") ?? url.searchParams.get("t") ?? "", 10);
  const qs = new URLSearchParams({ rel: "0", modestbranding: "1" });
  if (Number.isFinite(start) && start > 0) qs.set("start", String(start));
  return `https://www.youtube-nocookie.com/embed/${id}?${qs}`;
}
