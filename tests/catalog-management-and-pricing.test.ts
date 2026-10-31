import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';

describe('Catalog Management, Matting Removal, & Sequential Pricing Tests', () => {

  describe('1. Matting and Fictional Option Removal Verification', () => {
    it('verifies ProductDetailPage.tsx has zero occurrences of MAT_OPTIONS or PHOTO MAT BORDER', () => {
      const filePath = path.resolve(process.cwd(), 'src/pages/ProductDetailPage.tsx');
      const content = fs.readFileSync(filePath, 'utf-8');

      assert.strictEqual(content.includes('MAT_OPTIONS'), false, 'MAT_OPTIONS should not exist in ProductDetailPage.tsx');
      assert.strictEqual(content.includes('PHOTO MAT BORDER'), false, 'PHOTO MAT BORDER should not exist in ProductDetailPage.tsx');
      assert.strictEqual(content.includes('selectedMat'), false, 'selectedMat state should not exist in ProductDetailPage.tsx');
      assert.strictEqual(content.includes('White Mat Window'), false, 'White Mat Window string should not exist in ProductDetailPage.tsx');
      assert.strictEqual(content.includes('Full Bleed (No Mat)'), false, 'Full Bleed string should not exist in ProductDetailPage.tsx');
    });

    it('verifies CollectionDetailPage.tsx does not set selectedMat', () => {
      const filePath = path.resolve(process.cwd(), 'src/pages/CollectionDetailPage.tsx');
      const content = fs.readFileSync(filePath, 'utf-8');

      assert.strictEqual(content.includes("selectedMat: 'White Mat Window'"), false, 'Hardcoded selectedMat must be removed from CollectionDetailPage.tsx');
    });

    it('verifies CartDrawer.tsx does not format item.selectedMat', () => {
      const filePath = path.resolve(process.cwd(), 'src/components/cart/CartDrawer.tsx');
      const content = fs.readFileSync(filePath, 'utf-8');

      assert.strictEqual(content.includes('item.selectedMat'), false, 'item.selectedMat should not be referenced in CartDrawer.tsx');
    });

    it('verifies CheckoutPage.tsx and OrderConfirmationPage.tsx do not reference item.selectedMat', () => {
      const checkoutPath = path.resolve(process.cwd(), 'src/pages/CheckoutPage.tsx');
      const checkoutContent = fs.readFileSync(checkoutPath, 'utf-8');
      assert.strictEqual(checkoutContent.includes('item.selectedMat'), false, 'item.selectedMat should not be referenced in CheckoutPage.tsx');

      const confirmPath = path.resolve(process.cwd(), 'src/pages/OrderConfirmationPage.tsx');
      const confirmContent = fs.readFileSync(confirmPath, 'utf-8');
      assert.strictEqual(confirmContent.includes('item.selectedMat'), false, 'item.selectedMat should not be referenced in OrderConfirmationPage.tsx');
    });

    it('verifies CartContext.tsx generates key without selectedMat', () => {
      const filePath = path.resolve(process.cwd(), 'src/context/CartContext.tsx');
      const content = fs.readFileSync(filePath, 'utf-8');

      assert.strictEqual(content.includes('selectedMat}'), false);
      assert.ok(content.includes('${newItem.productId}-${newItem.variantId}'));
      assert.ok(content.includes('normalizeStoredCart'));
    });
  });

  describe('2. Authoritative Sequential Frame Pricing Algorithm', () => {
    const FIRST_FRAME_PRICE = 499;
    const ADDITIONAL_FRAME_PRICE = 400;

    function calculateSubtotal(frameCount: number): number {
      if (frameCount <= 0) return 0;
      return FIRST_FRAME_PRICE + (frameCount - 1) * ADDITIONAL_FRAME_PRICE;
    }

    function allocateSequentialPrices(physicalFrames: Array<{ id: string; name: string }>) {
      return physicalFrames.map((frame, index) => {
        const unitPrice = index === 0 ? FIRST_FRAME_PRICE : ADDITIONAL_FRAME_PRICE;
        return {
          ...frame,
          quantity: 1,
          unit_price: unitPrice,
          total_price: unitPrice,
        };
      });
    }

    it('Case 1: 1 Individual Frame (N=1) -> ৳499', () => {
      const frames = [{ id: 'p1', name: 'Portrait Black' }];
      const allocated = allocateSequentialPrices(frames);
      const subtotal = calculateSubtotal(frames.length);

      assert.strictEqual(allocated.length, 1);
      assert.strictEqual(allocated[0].unit_price, 499);
      assert.strictEqual(allocated[0].total_price, 499);
      assert.strictEqual(subtotal, 499);
      assert.strictEqual(allocated.reduce((sum, item) => sum + item.total_price, 0), subtotal);
    });

    it('Case 2: 1 Two-Frame Bundle (N=2, The Black Collection) -> ৳899', () => {
      const frames = [
        { id: 'b1', name: 'Black Portrait' },
        { id: 'b2', name: 'Black Landscape' },
      ];
      const allocated = allocateSequentialPrices(frames);
      const subtotal = calculateSubtotal(frames.length);

      assert.strictEqual(allocated.length, 2);
      assert.strictEqual(allocated[0].unit_price, 499);
      assert.strictEqual(allocated[0].total_price, 499);
      assert.strictEqual(allocated[1].unit_price, 400);
      assert.strictEqual(allocated[1].total_price, 400);
      assert.strictEqual(subtotal, 899);
      assert.strictEqual(allocated.reduce((sum, item) => sum + item.total_price, 0), subtotal);
    });

    it('Case 3: 1 Bundle + 1 Individual Frame (N=3) -> ৳1,299', () => {
      const frames = [
        { id: 'b1', name: 'Black Portrait' },
        { id: 'b2', name: 'Black Landscape' },
        { id: 'p1', name: 'White Portrait' },
      ];
      const allocated = allocateSequentialPrices(frames);
      const subtotal = calculateSubtotal(frames.length);

      assert.strictEqual(allocated.length, 3);
      assert.strictEqual(allocated[0].unit_price, 499);
      assert.strictEqual(allocated[1].unit_price, 400);
      assert.strictEqual(allocated[2].unit_price, 400);
      assert.strictEqual(subtotal, 1299);
      assert.strictEqual(allocated.reduce((sum, item) => sum + item.total_price, 0), subtotal);
    });

    it('Case 4: Two 2-Frame Bundles (N=4, Black + White) -> ৳1,699', () => {
      const frames = [
        { id: 'b1', name: 'Black Portrait' },
        { id: 'b2', name: 'Black Landscape' },
        { id: 'w1', name: 'White Portrait' },
        { id: 'w2', name: 'White Landscape' },
      ];
      const allocated = allocateSequentialPrices(frames);
      const subtotal = calculateSubtotal(frames.length);

      assert.strictEqual(allocated.length, 4);
      assert.strictEqual(allocated[0].unit_price, 499);
      assert.strictEqual(allocated[1].unit_price, 400);
      assert.strictEqual(allocated[2].unit_price, 400);
      assert.strictEqual(allocated[3].unit_price, 400);
      assert.strictEqual(subtotal, 1699);
      assert.strictEqual(allocated.reduce((sum, item) => sum + item.total_price, 0), subtotal);
    });

    it('Case 5: Multiple Quantities of a Bundle (qty=2, N=4) -> ৳1,699', () => {
      const singleBundle = [
        { id: 'b1', name: 'Black Portrait' },
        { id: 'b2', name: 'Black Landscape' },
      ];
      const qty = 2;
      const frames: Array<{ id: string; name: string }> = [];
      for (let q = 0; q < qty; q++) {
        for (const item of singleBundle) {
          frames.push({ ...item, name: `${item.name} (Set #${q + 1})` });
        }
      }

      const allocated = allocateSequentialPrices(frames);
      const subtotal = calculateSubtotal(frames.length);

      assert.strictEqual(allocated.length, 4);
      assert.strictEqual(allocated[0].unit_price, 499);
      assert.strictEqual(allocated[1].unit_price, 400);
      assert.strictEqual(allocated[2].unit_price, 400);
      assert.strictEqual(allocated[3].unit_price, 400);
      assert.strictEqual(subtotal, 1699);
      assert.strictEqual(allocated.reduce((sum, item) => sum + item.total_price, 0), subtotal);
    });

    it('Case 6: Mixed 2 Individual Frames + 1 Bundle (N=4) -> ৳1,699', () => {
      const frames = [
        { id: 'ind1', name: 'Individual 1' },
        { id: 'ind2', name: 'Individual 2' },
        { id: 'b1', name: 'Bundle Frame 1' },
        { id: 'b2', name: 'Bundle Frame 2' },
      ];

      const allocated = allocateSequentialPrices(frames);
      const subtotal = calculateSubtotal(frames.length);

      assert.strictEqual(allocated.length, 4);
      assert.strictEqual(allocated[0].unit_price, 499);
      assert.strictEqual(allocated[1].unit_price, 400);
      assert.strictEqual(allocated[2].unit_price, 400);
      assert.strictEqual(allocated[3].unit_price, 400);
      assert.strictEqual(subtotal, 1699);
      assert.strictEqual(allocated.reduce((sum, item) => sum + item.total_price, 0), subtotal);
    });
  });

  describe('3. Database Migration Invariants', () => {
    it('verifies 20261101000000_catalog_management.sql enforces primary image triggers and constraints', () => {
      const migrationPath = path.resolve(process.cwd(), 'supabase/migrations/20261101000000_catalog_management.sql');
      const sql = fs.readFileSync(migrationPath, 'utf-8');

      // Check key tables
      assert.ok(sql.includes('CREATE TABLE IF NOT EXISTS public.products'));
      assert.ok(sql.includes('CREATE TABLE IF NOT EXISTS public.product_images'));
      assert.ok(sql.includes('CREATE TABLE IF NOT EXISTS public.collections'));
      assert.ok(sql.includes('CREATE TABLE IF NOT EXISTS public.collection_products'));

      // Check partial unique index
      assert.ok(sql.includes('idx_single_primary_image_per_product'));
      assert.ok(sql.includes('WHERE (is_primary = true)'));

      // Check AFTER DELETE trigger for primary promotion
      assert.ok(sql.includes('AFTER DELETE ON public.product_images'));
      assert.ok(sql.includes('handle_product_image_after_delete'));

      // Check reorder RPC
      assert.ok(sql.includes('reorder_product_images'));

      // Check saved_cart_items alter
      assert.ok(sql.includes('ALTER TABLE public.saved_cart_items'));
      assert.ok(sql.includes('ALTER COLUMN selected_mat DROP NOT NULL'));
    });
  });
});
