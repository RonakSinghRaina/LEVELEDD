import test from 'node:test';
import assert from 'node:assert/strict';
import { extractUniqueSpotlightImages, preloadSpotlightImages } from './spotlightMedia';

test('extractUniqueSpotlightImages returns 3 strictly distinct images for the same game', () => {
  const result = extractUniqueSpotlightImages({
    bannerUrl: '/assets/banner.jpg',
    coverUrl: '/assets/cover.jpg',
    screenshots: ['/assets/scene.jpg', '/assets/banner.jpg', '/assets/cover.jpg'],
  });

  assert.equal(result.primary, '/assets/banner.jpg');
  assert.equal(result.left, '/assets/cover.jpg');
  assert.equal(result.right, '/assets/scene.jpg');
  assert.deepEqual(result.allUrls, ['/assets/banner.jpg', '/assets/cover.jpg', '/assets/scene.jpg']);
});

test('extractUniqueSpotlightImages never duplicates URLs when only 2 unique images exist', () => {
  const result = extractUniqueSpotlightImages({
    bannerUrl: '/assets/banner.jpg',
    coverUrl: '/assets/cover.jpg',
    screenshots: ['/assets/banner.jpg', '/assets/cover.jpg'],
  });

  assert.equal(result.primary, '/assets/banner.jpg');
  assert.equal(result.left, '/assets/cover.jpg');
  assert.equal(result.right, null);
  assert.equal(result.allUrls.length, 2);
});

test('extractUniqueSpotlightImages adapts cleanly to 1 image without duplicating slots', () => {
  const result = extractUniqueSpotlightImages({
    bannerUrl: 'https://cdn.example.com/same.jpg',
    coverUrl: '  https://cdn.example.com/SAME.jpg  ',
    screenshots: ['https://cdn.example.com/same.jpg'],
  });

  assert.equal(result.primary, 'https://cdn.example.com/same.jpg');
  assert.equal(result.left, null);
  assert.equal(result.right, null);
  assert.deepEqual(result.allUrls, ['https://cdn.example.com/same.jpg']);
});

test('extractUniqueSpotlightImages falls back to screenshots and cover when bannerUrl is blank', () => {
  const result = extractUniqueSpotlightImages({
    bannerUrl: '   ',
    coverUrl: '/assets/cover.jpg',
    screenshots: ['/assets/shot1.jpg', '/assets/shot2.jpg'],
  });

  assert.equal(result.primary, '/assets/shot1.jpg');
  assert.equal(result.left, '/assets/cover.jpg');
  assert.equal(result.right, '/assets/shot2.jpg');
});

test('extractUniqueSpotlightImages handles null or image-less game safely', () => {
  assert.deepEqual(extractUniqueSpotlightImages(null), {
    primary: null,
    left: null,
    right: null,
    allUrls: [],
  });

  assert.deepEqual(
    extractUniqueSpotlightImages({
      bannerUrl: '',
      coverUrl: '',
      screenshots: ['', '   '],
    }),
    {
      primary: null,
      left: null,
      right: null,
      allUrls: [],
    }
  );
});

test('preloadSpotlightImages resolves safely in non-browser Node environments', async () => {
  const res = await preloadSpotlightImages(['/a.jpg', '/b.jpg', '/a.jpg']);
  assert.deepEqual(res.loaded, ['/a.jpg', '/b.jpg']);
  assert.deepEqual(res.failed, []);
  assert.equal(res.timedOut, false);
});
