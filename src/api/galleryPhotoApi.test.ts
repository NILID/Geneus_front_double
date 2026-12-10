import { normalizeGalleryPhoto, type GalleryPhoto } from './galleryPhotoApi';

const basePhoto: GalleryPhoto = {
  id: 1,
  user_id: 2,
  uploaded_by_email: null,
  caption: null,
  taken_year: null,
  image_url: '/rails/active_storage/blobs/proxy/full.png',
  created_at: '2026-01-01T00:00:00Z',
  tagged_people: [],
  comments_count: 0,
};

describe('normalizeGalleryPhoto', () => {
  it('normalizes thumbnail and preview urls', () => {
    const photo = normalizeGalleryPhoto({
      ...basePhoto,
      thumbnail_url: '/rails/active_storage/blobs/proxy/thumb.png',
      preview_url: '/rails/active_storage/blobs/proxy/preview.png',
    });

    expect(photo.thumbnail_url).toBe('/rails/active_storage/blobs/proxy/thumb.png');
    expect(photo.preview_url).toBe('/rails/active_storage/blobs/proxy/preview.png');
  });

  it('returns null for missing or blank derivative urls', () => {
    const photo = normalizeGalleryPhoto({
      ...basePhoto,
      thumbnail_url: '   ',
      preview_url: null,
    });

    expect(photo.thumbnail_url).toBeNull();
    expect(photo.preview_url).toBeNull();
  });
});
