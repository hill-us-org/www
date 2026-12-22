/** Large heading on the home page, and that page's document title. */
export const heading = "Singularity Sidebar";

/** One sentence under the heading, also used as the home page meta description. */
export const description =
  "This site is built to house a few of my personal interests and creative outputs—with emphasis on space, AI, and the long-term future of mankind.";

/** Short line above the interests list. */
export const interestsLead = "A short list of what I spend time on.";

/** Edit this list to change the home page interests. Keep entries factual and short. */
export const interests = [
  "Space exploration and the space economy",
  "AI and superintelligence",
  "Hard science fiction",
  "Information security and technology risk",
  "Linux and open source",
  "Finance and economics",
  "Classical music",
  "Health",
] as const;

/** Routes shown under “On this site”. */
export const routes = [
  {
    href: "/writing",
    label: "Writing",
    note: "Essays on AI governance and technology risk",
  },
  {
    href: "/films",
    label: "Films",
    note: "Long-form films and AI music videos",
  },
  {
    href: "/research",
    label: "Research",
    note: "Citizen-science astronomy, coming soon",
  },
] as const;
