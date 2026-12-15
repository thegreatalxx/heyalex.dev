import type { Book } from "@/config/types";

export const bookshelfConfig = {
  title: "Bookshelf",
  href: "/#bookshelf",
  defaultBookId: "48-laws-of-power",
  coverUnavailable: "Cover unavailable",
  empty: "More books will find their way here.",
};

export const booksConfig: Book[] = [
  // Add real entries here. Empty until there are some.
];

export function getEnabledBooks() {
  return booksConfig
    .filter((book) => book.enabled !== false)
    .sort((a, b) => a.order - b.order);
}
