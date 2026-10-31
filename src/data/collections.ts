import { Collection } from '../types';

export const COLLECTIONS: Collection[] = [
  {
    id: 'black-collection',
    slug: 'black-collection',
    title: 'The Black Collection',
    tagline: 'Matte charcoal black frames',
    description:
      'Two A4 frames in matte black — one portrait, one landscape. Designed to hang together as a pair.',
    imagePath: '/images/collections/collection-black.webp',
    productIds: ['a4-black-portrait', 'a4-black-landscape'],
    featured: true,
    isPurchasable: true,
    leadStory:
      'The Black Collection pairs one portrait and one landscape A4 frame in matte charcoal black. Together, they create a balanced diptych for photographs, sketches, and prints.',
    curatorialNote:
      'Recommended hanging: hang portrait and landscape frames 50mm apart at eye level (around 145cm from the floor).',
  },
  {
    id: 'white-collection',
    slug: 'white-collection',
    title: 'The White Collection',
    tagline: 'Studio satin white frames',
    description:
      'Two A4 frames in studio white — one portrait, one landscape. Bright and subtle on any wall.',
    imagePath: '/images/collections/collection-white.webp',
    productIds: ['a4-white-portrait', 'a4-white-landscape'],
    featured: true,
    isPurchasable: true,
    leadStory:
      'The White Collection pairs one portrait and one landscape A4 frame in studio satin white. The subtle finish lets your photos stand out with a soft, clean border.',
    curatorialNote:
      'Recommended hanging: hang portrait and landscape frames 50mm apart at eye level (around 145cm from the floor).',
  },
  {
    id: 'portrait-gallery',
    slug: 'portrait-gallery',
    title: 'Portrait Gallery',
    tagline: 'Vertical 210 × 297 mm frames',
    description:
      'Two vertical A4 frames — one in matte black and one in studio white.',
    imagePath: '/images/collections/collection-portrait.webp',
    productIds: ['a4-black-portrait', 'a4-white-portrait'],
    featured: true,
    isPurchasable: false,
    leadStory:
      'The Portrait Gallery pairs two vertical A4 frames: one in matte black and one in studio white. Hang them side by side or across adjoining walls.',
    curatorialNote:
      'Recommended hanging: hang side by side with 50mm spacing to balance the black and white finishes.',
  },
  {
    id: 'landscape-editions',
    slug: 'landscape-editions',
    title: 'Landscape Editions',
    tagline: 'Horizontal 297 × 210 mm frames',
    description:
      'Two horizontal A4 frames — one in matte black and one in studio white.',
    imagePath: '/images/collections/collection-landscape.webp',
    productIds: ['a4-black-landscape', 'a4-white-landscape'],
    featured: true,
    isPurchasable: false,
    leadStory:
      'The Landscape Editions pairs two horizontal A4 frames in matte black and studio white, ideal for wide prints, architectural drawings, and panorama photos.',
    curatorialNote:
      'Recommended hanging: hang side by side or stacked vertically with 50mm spacing above a desk or console.',
  },
];
