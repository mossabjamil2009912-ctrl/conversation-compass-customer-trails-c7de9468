import entries from "@/assets/catalog-library/index.json";

export type LibraryEntry = {
  id: string; title: string; description: string; keywords: string; brand: string;
  language: string; page_count: number; created_at: string;
  file_url: string; cover_url: string | null; doc_type: string; media_type: string;
};

export const libraryEntries: LibraryEntry[] = entries;
export const libraryEntry = (id: string) => libraryEntries.find((entry) => entry.id === id);