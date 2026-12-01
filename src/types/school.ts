export interface School {
  id: string;
  slug: string;
  name: string;
  portalUrl: string;
  logoUrl: string;
  branding?: {
    displayName: string;
    logoUrl: string | null;
    primaryColor: string;
    revision: number;
  };
}

export interface SchoolDirectory {
  items: School[];
  hasMore: boolean;
  nextOffset: number | null;
}
