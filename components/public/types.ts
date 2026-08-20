export type PublicService = {
  id: string;
  name: string;
  description?: string | null;
  priceCents: number;
  durationMinutes: number;
};

export type GalleryImage = {
  src: string;
  alt: string;
};
