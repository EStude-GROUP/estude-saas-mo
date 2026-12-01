export interface School {
  id: string;
  slug: string;
  name: string;
  portalUrl: string;
  logoUrl: string;
  branding?: {
    displayName: string;
    logoUrl: string | null;
    /** Optional header photo; absent on schools saved before covers existed. */
    coverUrl?: string | null;
    primaryColor: string;
    revision: number;
  };
}

export interface SchoolDirectory {
  items: School[];
  hasMore: boolean;
  nextOffset: number | null;
}
