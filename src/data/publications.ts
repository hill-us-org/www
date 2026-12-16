/**
 * Publications. Append an object when Peter has a real entry.
 * Do not invent a title, coauthor, year, or result.
 * `url` is the public link. `zenodo` is a Zenodo record or concept URL;
 * the page shows it when it is present and different from `url`.
 */
export type Publication = {
  title: string;
  year: number;
  authors?: string;
  url?: string;
  zenodo?: string;
  note?: string;
};

export const publications: Publication[] = [];
