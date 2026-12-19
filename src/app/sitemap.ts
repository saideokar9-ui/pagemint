import type { MetadataRoute } from 'next';

const BASE_URL = 'https://pagemint-bay.vercel.app';

export default function sitemap(): MetadataRoute.Sitemap {
  const routes = [
    '',
    '/merge',
    '/split',
    '/compress',
    '/rotate',
    '/organize',
    '/crop',
    '/watermark',
    '/page-numbers',
    '/pdf-to-images',
    '/images-to-pdf',
    '/pdf-to-word',
    '/metadata',
    '/protect',
    '/unlock',
  ];

  return routes.map((route) => ({
    url: `${BASE_URL}${route}`,
    lastModified: new Date(),
    changeFrequency: route === '' ? 'weekly' : 'monthly',
    priority: route === '' ? 1 : 0.8,
  }));
}
