export type Video = {
  title: string;
  youtubeId: string;
  /** True for music videos that must be labeled as AI-generated. */
  aiGenerated: boolean;
};

/**
 * Videos on The Civilization Curve.
 * Append an entry to list another one. Set aiGenerated for AI music videos.
 */
export const videos: Video[] = [
  {
    title: "Humans In the Loop (featuring Claudia)",
    youtubeId: "j_5cdwIFM4U",
    aiGenerated: true,
  },
  {
    title: "This Generation (featuring Claudia)",
    youtubeId: "ihCAnCF55Xg",
    aiGenerated: true,
  },
  {
    title: "We Go Into the Black (featuring Claudia)",
    youtubeId: "q_W-SvDZkUY",
    aiGenerated: true,
  },
  {
    title: "Keeping Up With The Kardashevs (featuring Claudia)",
    youtubeId: "NrzbZaSMa_k",
    aiGenerated: true,
  },
  {
    title: "The Cost Curve That Changes Everything",
    youtubeId: "MpEOvChzfmg",
    aiGenerated: false,
  },
];
