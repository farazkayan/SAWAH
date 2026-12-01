import { Product } from '../types';
import { formatPrice } from './pricing';

export interface PictureRailItem {
  id: string;
  title: string;
  artist?: string;
  year?: string | number;
  image: string;
  aspect?: number;
  frame?: 'black' | 'white' | 'oak' | string;
  mat?: boolean;
  drop?: number;
  tag?: string;
  details?: string[];
  productId?: string;
  slug?: string;
  product?: Product;
}

/**
 * Transforms SAWAH live published catalog products into PictureRailItems.
 * Extracted into a lightweight pure module so HomePage can adapt catalog data
 * without statically importing the heavy PictureRailGallery bundle.
 */
export function adaptProductsToPictureRailItems(products: Product[]): PictureRailItem[] {
  // Rhythm drops for natural physical gallery hanging aesthetic
  const drops = [0.04, -0.02, 0.08, 0.02, -0.04, 0.06];

  return products.map((prod, idx) => {
    const isLandscape = prod.orientation === 'landscape';
    const isWhite = prod.finish === 'white';

    return {
      id: prod.id,
      productId: prod.id,
      slug: prod.slug,
      title: prod.name,
      artist: isWhite ? 'Studio Satin White' : 'Matte Charcoal Black',
      year: isLandscape ? '297 × 210 MM' : '210 × 297 MM',
      image: prod.imagePath,
      aspect: isLandscape ? 297 / 210 : 210 / 297,
      frame: isWhite ? 'white' : 'black',
      mat: false,
      drop: drops[idx % drops.length],
      tag: formatPrice(prod.basePrice),
      details: [
        `A4 ${isLandscape ? 'Landscape' : 'Portrait'}`,
        prod.dimensions || (isLandscape ? '297 × 210 mm' : '210 × 297 mm'),
        isWhite ? 'Studio Satin White' : 'Matte Charcoal Black',
        prod.specs?.glazing || 'Shatterproof Acrylic Front Protection',
        'Pre-Installed Wall-Hanging Hook',
      ],
      product: prod,
    };
  });
}
