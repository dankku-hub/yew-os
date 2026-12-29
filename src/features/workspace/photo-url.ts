export function showPhotoUrl(showId: string, photoId: string) {
  return `/api/show-photos/${encodeURIComponent(showId)}/${encodeURIComponent(photoId)}`;
}
