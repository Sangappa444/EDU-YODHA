import type { MetadataRoute } from 'next';

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: 'EDU YODHA LLP — Study Notes & VTU Internships',
    short_name: 'EDU YODHA',
    description:
      'Official app for EDU YODHA LLP (VTU Internship Portal Approved Company) — study materials, internship programs, and order tracking.',
    start_url: '/',
    display: 'standalone',
    background_color: '#ffffff',
    theme_color: '#0f172a',
    icons: [
      {
        src: '/eduyodha-logo.jpg',
        sizes: '900x900',
        type: 'image/jpeg',
        purpose: 'any',
      },
      {
        src: '/eduyodha-logo.jpg',
        sizes: '900x900',
        type: 'image/jpeg',
        purpose: 'maskable',
      },
    ],
  };
}
