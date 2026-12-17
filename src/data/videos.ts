export type Video = {
  title: string;
  youtubeId: string;
  /** True for music videos that must be labeled as AI-generated. */
  aiGenerated: boolean;
  /** film = long-form; music = Claudia music video. */
  group: "film" | "music";
};

/**
 * Videos on The Civilization Curve.
 * Append an entry to list another one. Set aiGenerated for AI music videos.
 */
export const videos: Video[] = [
  {
    title: "The Cost Curve That Changes Everything",
    youtubeId: "MpEOvChzfmg",
    aiGenerated: false,
    group: "film",
  },
  {
    title: "Humans In the Loop (featuring Claudia)",
    youtubeId: "j_5cdwIFM4U",
    aiGenerated: true,
    group: "music",
  },
  {
    title: "This Generation (featuring Claudia)",
    youtubeId: "ihCAnCF55Xg",
    aiGenerated: true,
    group: "music",
  },
  {
    title: "We Go Into the Black (featuring Claudia)",
    youtubeId: "q_W-SvDZkUY",
    aiGenerated: true,
    group: "music",
  },
  {
    title: "Keeping Up With The Kardashevs (featuring Claudia)",
    youtubeId: "NrzbZaSMa_k",
    aiGenerated: true,
    group: "music",
  },
];

export function thumbSrc(id: string): string {
  return `/thumbs/${id}.webp`;
}

export function thumbSrcSet(id: string): string {
  return `/thumbs/${id}-640.webp 640w, /thumbs/${id}.webp 1280w`;
}
