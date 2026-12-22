export const site = {
  name: "Peter J. Hill",
  url: "https://www.hill.us.org",
  x: {
    label: "X",
    handle: "@peterjhill",
    href: "https://x.com/peterjhill",
  },
  youtube: {
    label: "YouTube",
    name: "The Civilization Curve",
    href: "https://www.youtube.com/@TheCivilizationCurve",
  },
  claudia: {
    href: "https://claudia.gallery",
    affiliation: "Not affiliated with Anthropic.",
  },
} as const;

export const pages = [
  { href: "/", label: "Home" },
  { href: "/writing", label: "Writing" },
  { href: "/films", label: "Films" },
  { href: "/research", label: "Research" },
  { href: "/contact", label: "Contact" },
] as const;
