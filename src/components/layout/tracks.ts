import { Crosshair, Trophy, Waves, type LucideIcon } from "lucide-react";

export type TrackSlug = "flow" | "focus" | "mastery";

export type TrackMeta = {
  slug: TrackSlug;
  name: string;
  tagline: string;
  icon: LucideIcon;
  /** Scope class: sets --track-* vars so children can use bg-track, text-track-strong, ... */
  scope: string;
  /** Solid gradient background class for this track. */
  gradient: string;
};

export const TRACKS: Record<TrackSlug, TrackMeta> = {
  flow: {
    slug: "flow",
    name: "Flow",
    tagline: "Comece leve e ganhe ritmo",
    icon: Waves,
    scope: "track-flow",
    gradient: "bg-gradient-flow",
  },
  focus: {
    slug: "focus",
    name: "Focus",
    tagline: "Profundidade e concentração",
    icon: Crosshair,
    scope: "track-focus",
    gradient: "bg-gradient-focus",
  },
  mastery: {
    slug: "mastery",
    name: "Mastery",
    tagline: "Excelência e conquista",
    icon: Trophy,
    scope: "track-mastery",
    gradient: "bg-gradient-mastery",
  },
};

export const TRACK_ORDER: TrackSlug[] = ["flow", "focus", "mastery"];

export function isTrackSlug(value: string): value is TrackSlug {
  return value === "flow" || value === "focus" || value === "mastery";
}

/** Falls back to "focus" for unknown/legacy values coming from the DB. */
export function getTrack(slug: string): TrackMeta {
  return isTrackSlug(slug) ? TRACKS[slug] : TRACKS.focus;
}
