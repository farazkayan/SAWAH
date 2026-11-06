import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { mapDbProduct, mapDbCollection } from '../src/services/product-service';

describe('SAWAH — Dynamic Collection Carousels & Cover-Only Frame Rendering Tests', () => {
  describe('FEATURE 1 — Automatic Collection Preview Carousel Invariants', () => {
    const coverMediaFile = path.resolve(process.cwd(), 'src/components/ui/CollectionCoverMedia.tsx');
    const coverMediaContent = fs.readFileSync(coverMediaFile, 'utf-8');

    const carouselFile = path.resolve(process.cwd(), 'src/components/ui/CollectionFrameCarousel.tsx');
    const carouselContent = fs.readFileSync(carouselFile, 'utf-8');

    it('verifies 3-tier fallback hierarchy in CollectionCoverMedia', () => {
      // Tier 1: Custom thumbnail
      assert.ok(
        coverMediaContent.includes('showManualThumbnail'),
        'Must check for manual thumbnail eligibility'
      );
      assert.ok(
        coverMediaContent.includes('onError={() => setImageFailed(true)}'),
        'Must handle custom thumbnail loading failure gracefully'
      );

      // Tier 2: Automatic Collection Preview Carousel
      assert.ok(
        coverMediaContent.includes('<CollectionFrameCarousel'),
        'Must render CollectionFrameCarousel when no manual thumbnail is present'
      );
      assert.ok(
        coverMediaContent.includes('eligibleProducts.length > 0'),
        'Must gate carousel on having eligible products'
      );

      // Tier 3: Tasteful architectural design-system fallback
      assert.ok(
        coverMediaContent.includes('<ArchitecturalDiptychFallback'),
        'Must render ArchitecturalDiptychFallback when no thumbnail and 0 products'
      );
      assert.ok(
        coverMediaContent.includes('eligibleProducts.length === 0'),
        'Must trigger fallback when eligible products array is empty'
      );
    });

    it('verifies CollectionCoverMedia never renders an empty image container', () => {
      assert.strictEqual(
        coverMediaContent.includes('return null;'),
        false,
        'Should never return null or empty container'
      );
      assert.ok(
        coverMediaContent.includes('data-testid="collection-cover-media"'),
        'Must have standard container test identifier'
      );
    });

    it('verifies CollectionFrameCarousel implements auto-slideshow with slide-in animation and hardware-accelerated 3D transform', () => {
      assert.ok(
        carouselContent.includes('translate3d'),
        'Must use hardware-accelerated 3D transform'
      );
      assert.ok(
        carouselContent.includes('autoPlayInterval') || carouselContent.includes('setInterval'),
        'Must implement interval-based auto slideshow'
      );
      assert.ok(
        carouselContent.includes('requestAnimationFrame'),
        'Must use requestAnimationFrame for fluid gesture tracking'
      );
      assert.ok(
        carouselContent.includes('cancelAnimationFrame'),
        'Must clean up animation frame on unmount'
      );
    });

    it('verifies CollectionFrameCarousel supports pointer drag & touch swipe without breaking page scroll', () => {
      assert.ok(
        carouselContent.includes("touchAction: 'pan-y'"),
        'Must declare touchAction: pan-y so vertical page scrolling is never blocked'
      );
      assert.ok(
        carouselContent.includes('onPointerDown'),
        'Must handle pointer down for mouse and touch'
      );
      assert.ok(
        carouselContent.includes('onPointerMove'),
        'Must handle pointer move for interactive dragging'
      );
      assert.ok(
        carouselContent.includes('onPointerUp'),
        'Must handle pointer up'
      );
      assert.ok(
        carouselContent.includes('onTouchStart') && carouselContent.includes('onTouchMove') && carouselContent.includes('onTouchEnd'),
        'Must handle mobile touch gestures for swipe navigation'
      );
      assert.ok(
        carouselContent.includes('carousel-prev-button') && carouselContent.includes('carousel-next-button'),
        'Must render desktop navigation arrow buttons'
      );
    });

    it('verifies CollectionFrameCarousel pauses on user hover and supports prefers-reduced-motion', () => {
      assert.ok(
        carouselContent.includes('onPointerEnter={() => setIsHovered(true)}'),
        'Must pause on hover'
      );
      assert.ok(
        carouselContent.includes('onPointerLeave={() => setIsHovered(false)}'),
        'Must resume on leave'
      );
      assert.ok(
        carouselContent.includes('prefers-reduced-motion: reduce'),
        'Must respect prefers-reduced-motion'
      );
    });

    it('verifies single-product collections render elegant centered frame preview', () => {
      assert.ok(
        carouselContent.includes('if (eligibleProducts.length === 1)'),
        'Must specialize single product rendering'
      );
      assert.ok(
        carouselContent.includes('data-testid="collection-single-frame-preview"'),
        'Must provide testable identifier for single-frame preview'
      );
    });

    it('verifies mapDbCollection does not fabricate fake thumbnail paths when cover_image_key is absent', () => {
      const rawCollectionWithoutThumb = {
        id: 'col-modern-minimalist',
        title: 'Modern Minimalist',
        slug: 'modern-minimalist',
        tagline: 'Clean Lines',
        description: 'Understated frames',
        cover_image_key: null,
        display_order: 1,
        is_active: true,
        collection_products: [],
      };

      const mapped = mapDbCollection(rawCollectionWithoutThumb);
      assert.strictEqual(
        mapped.imagePath,
        '',
        'imagePath should be empty string when no cover_image_key is present'
      );
    });
  });

  describe('FEATURE 2 — Cover-Only Frame Rendering Invariants', () => {
    const detailFile = path.resolve(process.cwd(), 'src/pages/ProductDetailPage.tsx');
    const detailContent = fs.readFileSync(detailFile, 'utf-8');

    it('verifies ProductDetailPage gates FramePreview exclusively to the primary cover photograph', () => {
      assert.ok(
        detailContent.includes('const isCoverActive = currentImageUrl === product.imagePath;'),
        'Must check if active image is the primary cover image'
      );
      assert.ok(
        detailContent.includes('if (isCoverActive) {'),
        'Must branch on whether active image is the cover'
      );
    });

    it('verifies lifestyle mockups are rendered untouched without moulding, bevel, mat, or simulated glass', () => {
      // Find the mockup rendering branch
      const mockupBranchIndex = detailContent.indexOf('lifestyle mockup view');
      assert.ok(mockupBranchIndex > 0, 'Must have clear mockup rendering block');

      const mockupSnippet = detailContent.substring(mockupBranchIndex - 200, mockupBranchIndex + 300);
      assert.strictEqual(
        mockupSnippet.includes('<FramePreview'),
        false,
        'Lifestyle mockup branch must NOT render FramePreview'
      );
      assert.ok(
        mockupSnippet.includes('<img'),
        'Lifestyle mockup branch must render clean img tag'
      );
      assert.ok(
        mockupSnippet.includes('object-contain'),
        'Lifestyle mockup must preserve original aspect ratio with object-contain'
      );
    });

    it('verifies thumbnail selector applies FramePreview to cover and raw img to mockups', () => {
      const thumbnailSectionIndex = detailContent.indexOf('role="tablist"');
      assert.ok(thumbnailSectionIndex > 0);

      const thumbnailSnippet = detailContent.substring(thumbnailSectionIndex, thumbnailSectionIndex + 1200);
      assert.ok(
        thumbnailSnippet.includes('const isCover = rawUrl === product.imagePath;'),
        'Thumbnails must distinguish between cover and mockups'
      );
      assert.ok(
        thumbnailSnippet.includes('{isCover ? ('),
        'Thumbnails must conditionally render FramePreview only for isCover'
      );
    });

    it('verifies mapDbProduct designates is_primary as product.imagePath and remaining photos as detailImages', () => {
      const mockDbRow = {
        id: 'prod-black-portrait',
        name: 'The Classic Black · Portrait',
        slug: 'a4-black-portrait',
        frame_tone: 'black',
        orientation: 'portrait',
        status: 'published',
        base_price: 499,
        created_at: new Date().toISOString(),
        updated_at: new Date().toISOString(),
        product_images: [
          {
            id: 'img-mockup-1',
            storage_key: 'mockups/lifestyle-living-room.webp',
            is_primary: false,
            sort_order: 1,
            product_id: 'prod-black-portrait',
          },
          {
            id: 'img-cover-hero',
            storage_key: 'covers/a4-black-portrait-primary.webp',
            is_primary: true,
            sort_order: 0,
            product_id: 'prod-black-portrait',
          },
          {
            id: 'img-mockup-2',
            storage_key: 'mockups/desk-closeup.webp',
            is_primary: false,
            sort_order: 2,
            product_id: 'prod-black-portrait',
          },
        ],
      };

      const mapped = mapDbProduct(mockDbRow);

      // Primary cover image MUST resolve from the image where is_primary is true
      assert.ok(
        mapped.imagePath.includes('covers/a4-black-portrait-primary.webp'),
        'product.imagePath must contain the explicit is_primary image storage key'
      );

      // Remaining gallery images MUST NOT include the primary image
      assert.strictEqual(mapped.detailImages.length, 2);
      assert.ok(mapped.detailImages[0].includes('mockups/lifestyle-living-room.webp'));
      assert.ok(mapped.detailImages[1].includes('mockups/desk-closeup.webp'));
    });
  });
});
