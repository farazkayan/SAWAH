import React, { useState, useEffect } from 'react';
import {
  AdminProduct,
  AdminCollection,
  createProduct,
  updateProduct,
  fetchCollections,
  fetchProduct,
  getStorefrontUrl,
  CatalogStatus,
  FrameFinish,
  FrameOrientation,
} from '../../lib/catalog';
import { ProductImageManager } from './ProductImageManager';
import { showToast } from '../../lib/toast';
import { ArrowLeft, Save, Loader2, Sparkles, ExternalLink, FileCode2 } from 'lucide-react';
import { StagedImportBanner } from './StagedImportBanner';
import { ProductComposeModal } from './ProductComposeModal';
import { StagedProduct } from '../../lib/yaml-importer/types';

interface ProductEditorProps {
  productId?: string; // If undefined, new product
  onBack: () => void;
  onSaved: (product: AdminProduct) => void;
  stagedQueue?: StagedProduct[];
  stagedIndex?: number;
  onSelectStagedIndex?: (index: number) => void;
  onClearStagedQueue?: () => void;
  onStagedProductSaved?: (stagedId: string, savedProduct: AdminProduct) => void;
  savedStagedIds?: string[];
  onImportProducts?: (products: StagedProduct[]) => void;
}

export const ProductEditor: React.FC<ProductEditorProps> = ({
  productId,
  onBack,
  onSaved,
  stagedQueue,
  stagedIndex = 0,
  onSelectStagedIndex,
  onClearStagedQueue,
  onStagedProductSaved,
  savedStagedIds = [],
  onImportProducts,
}) => {
  const [loading, setLoading] = useState(Boolean(productId));
  const [saving, setSaving] = useState(false);
  const [collections, setCollections] = useState<AdminCollection[]>([]);
  const [isImportModalOpen, setIsImportModalOpen] = useState(false);

  // Form State
  const [name, setName] = useState('');
  const [slug, setSlug] = useState('');
  const [tagline, setTagline] = useState('');
  const [description, setDescription] = useState('');
  const [basePrice, setBasePrice] = useState(499);
  const [status, setStatus] = useState<CatalogStatus>('draft');
  const [dimensions, setDimensions] = useState('210 × 297 mm');
  const [finish, setFinish] = useState<FrameFinish>('black');
  const [orientation, setOrientation] = useState<FrameOrientation>('portrait');
  const [profileDepth, setProfileDepth] = useState('24mm');
  const [profileWidth, setProfileWidth] = useState('20mm');
  const [glazing, setGlazing] = useState('Clear Optical Acrylic Glazing');
  const [weightEstimate, setWeightEstimate] = useState('1.1 kg');
  const [featured, setFeatured] = useState(false);
  const [sortOrder, setSortOrder] = useState(0);
  const [selectedCollections, setSelectedCollections] = useState<string[]>([]);
  const [images, setImages] = useState<any[]>([]);
  const [currentProduct, setCurrentProduct] = useState<AdminProduct | null>(null);

  const [effectiveProductId, setEffectiveProductId] = useState<string | undefined>(productId);
  const [slugManuallyEdited, setSlugManuallyEdited] = useState(Boolean(productId));

  const resetFormToDefault = () => {
    setName('');
    setSlug('');
    setSlugManuallyEdited(false);
    setTagline('');
    setDescription('');
    setBasePrice(499);
    setStatus('draft');
    setDimensions('210 × 297 mm');
    setFinish('black');
    setOrientation('portrait');
    setProfileDepth('24mm');
    setProfileWidth('20mm');
    setGlazing('Clear Optical Acrylic Glazing');
    setWeightEstimate('1.1 kg');
    setFeatured(false);
    setSortOrder(0);
    setSelectedCollections([]);
    setImages([]);
    setEffectiveProductId(undefined);
    setCurrentProduct(null);
  };

  const populateFromStaged = (item: StagedProduct) => {
    setName(item.name);
    setSlug(item.slug);
    setSlugManuallyEdited(Boolean(item.slug));
    setTagline(item.tagline || '');
    setDescription(item.description || '');
    setBasePrice(item.base_price || 499);
    setStatus(item.status || 'draft');
    setDimensions(item.dimensions || '210 × 297 mm');
    setFinish(item.finish || 'black');
    setOrientation(item.orientation || 'portrait');
    setProfileDepth(item.profile_depth || '24mm');
    setProfileWidth(item.profile_width || '20mm');
    setGlazing(item.glazing || 'Clear Optical Acrylic Glazing');
    setWeightEstimate(item.weight_estimate || '1.1 kg');
    setFeatured(Boolean(item.featured));
    setSortOrder(item.sort_order || 0);
    setSelectedCollections(item.collection_ids || []);
    setImages([]);
    setEffectiveProductId(undefined);
    setCurrentProduct(null);
  };

  useEffect(() => {
    if (!productId && stagedQueue && stagedQueue.length > 0 && stagedIndex !== undefined) {
      const activeStaged = stagedQueue[stagedIndex];
      if (activeStaged) {
        populateFromStaged(activeStaged);
      }
    }
  }, [productId, stagedQueue, stagedIndex]);

  useEffect(() => {
    setEffectiveProductId(productId);
  }, [productId]);

  useEffect(() => {
    let cancelled = false;
    async function loadInitial() {
      if (productId) {
        setLoading(true);
      }
      try {
        const cols = await fetchCollections();
        if (cancelled) return;
        setCollections(cols);

        if (productId) {
          const prod = await fetchProduct(productId);
          if (cancelled) return;
          if (prod) {
            setCurrentProduct(prod);
            setName(prod.name);
            setSlug(prod.slug);
            setSlugManuallyEdited(true);
            setTagline(prod.tagline || '');
            setDescription(prod.description || '');
            setBasePrice(prod.base_price ?? 499);
            setStatus(prod.status);
            setDimensions(prod.dimensions || '');
            setFinish(prod.finish || 'black');
            setOrientation(prod.orientation || 'portrait');
            setProfileDepth(prod.profile_depth || '24mm');
            setProfileWidth(prod.profile_width || '20mm');
            setGlazing(prod.glazing || 'Clear Optical Acrylic Glazing');
            setWeightEstimate(prod.weight_estimate || '1.1 kg');
            setFeatured(prod.featured);
            setSortOrder(prod.sort_order || 0);
            setSelectedCollections(prod.collection_ids || []);
            setImages(prod.images || []);
          }
        } else if (!stagedQueue || stagedQueue.length === 0) {
          resetFormToDefault();
        }
      } catch (err: any) {
        if (!cancelled) {
          showToast(`Error loading data: ${err.message}`, 'error');
        }
      } finally {
        if (!cancelled) {
          setLoading(false);
        }
      }
    }
    loadInitial();
    return () => {
      cancelled = true;
    };
  }, [productId]);

  // Auto slug generator if user is creating a new product and hasn't manually edited slug
  const handleNameChange = (val: string) => {
    setName(val);
    if (!productId && !effectiveProductId && !slugManuallyEdited) {
      const generated = val
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, '-')
        .replace(/^-+|-+$/g, '');
      setSlug(generated);
    }
  };

  const handleToggleCollection = (colId: string) => {
    setSelectedCollections((prev) =>
      prev.includes(colId) ? prev.filter((id) => id !== colId) : [...prev, colId]
    );
  };

  const handleAutoSaveProduct = async (): Promise<string | null> => {
    if (!name.trim()) {
      showToast('Please enter a product title before uploading artwork', 'error');
      return null;
    }
    const finalSlug = slug.trim() || name.trim().toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '');
    if (!finalSlug) {
      showToast('Please enter a URL slug before uploading artwork', 'error');
      return null;
    }
    if (!slug.trim()) {
      setSlug(finalSlug);
    }

    setSaving(true);
    try {
      const payload: Partial<AdminProduct> & { collection_ids: string[] } = {
        name: name.trim(),
        slug: finalSlug,
        tagline: tagline.trim() || null,
        description: description.trim(),
        base_price: Math.max(0, Math.floor(basePrice)),
        status,
        dimensions: dimensions.trim() || (orientation === 'landscape' ? '297 × 210 mm' : '210 × 297 mm'),
        finish,
        orientation,
        profile_depth: profileDepth.trim() || '24mm',
        profile_width: profileWidth.trim() || '20mm',
        glazing: glazing.trim() || 'Clear Optical Acrylic Glazing',
        weight_estimate: weightEstimate.trim() || '1.1 kg',
        featured,
        sort_order: sortOrder,
        collection_ids: selectedCollections,
      };

      let saved: AdminProduct;
      if (effectiveProductId) {
        saved = await updateProduct(effectiveProductId, payload);
      } else {
        saved = await createProduct(payload);
        setEffectiveProductId(saved.id);
        setCurrentProduct(saved);
        showToast('Draft product created! Proceeding to upload artwork...', 'info');
      }
      return saved.id;
    } catch (err: any) {
      showToast(`Could not save product: ${err.message}`, 'error');
      return null;
    } finally {
      setSaving(false);
    }
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) {
      showToast('Please enter a product title', 'error');
      return;
    }
    if (!slug.trim()) {
      showToast('Please enter a URL slug', 'error');
      return;
    }

    setSaving(true);
    try {
      const payload: Partial<AdminProduct> & { collection_ids: string[] } = {
        name: name.trim(),
        slug: slug.trim(),
        tagline: tagline.trim() || null,
        description: description.trim(),
        base_price: Math.max(0, Math.floor(basePrice)),
        status,
        dimensions: dimensions.trim() || (orientation === 'landscape' ? '297 × 210 mm' : '210 × 297 mm'),
        finish,
        orientation,
        profile_depth: profileDepth.trim() || '24mm',
        profile_width: profileWidth.trim() || '20mm',
        glazing: glazing.trim() || 'Clear Optical Acrylic Glazing',
        weight_estimate: weightEstimate.trim() || '1.1 kg',
        featured,
        sort_order: sortOrder,
        collection_ids: selectedCollections,
      };

      let saved: AdminProduct;
      const targetId = effectiveProductId || productId;
      if (targetId) {
        saved = await updateProduct(targetId, payload);
        showToast('Product updated successfully', 'success');
      } else {
        saved = await createProduct(payload);
        setEffectiveProductId(saved.id);
        showToast('Product created successfully', 'success');
      }

      if (stagedQueue && stagedIndex !== undefined && stagedQueue[stagedIndex]) {
        onStagedProductSaved?.(stagedQueue[stagedIndex].id, saved);
      }

      onSaved(saved);
    } catch (err: any) {
      console.error(err);
      showToast(`Save failed: ${err.message}`, 'error');
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return (
      <div className="py-20 flex flex-col items-center justify-center text-sawah-muted">
        <Loader2 className="w-8 h-8 animate-spin text-sawah-cream mb-2" />
        <span className="text-xs">Loading product details...</span>
      </div>
    );
  }

  return (
    <form onSubmit={handleSave} className="space-y-8 pb-16">
      {/* Top action bar */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-sawah-border pb-4">
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={onBack}
            className="p-2 text-sawah-muted hover:text-sawah-cream hover:bg-sawah-card rounded transition-colors"
          >
            <ArrowLeft className="w-5 h-5" />
          </button>
          <div>
            <h2 className="text-xl font-serif text-sawah-cream">
              {effectiveProductId || productId ? `Edit: ${name || 'Product'}` : 'New Picture Frame'}
            </h2>
            <p className="text-xs text-sawah-muted">
              {effectiveProductId || productId
                ? `ID: ${effectiveProductId || productId}`
                : 'Create a new handcrafted offering for the catalog.'}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-3">
          {(effectiveProductId || productId) && slug && (
            <a
              href={getStorefrontUrl(`/products/${slug}`)}
              target="_blank"
              rel="noreferrer"
              className="btn-secondary text-xs flex items-center gap-1.5 py-2 px-3"
            >
              <span>View on Store</span>
              <ExternalLink className="w-3.5 h-3.5" />
            </a>
          )}

          <button
            type="button"
            onClick={() => setIsImportModalOpen(true)}
            className="btn-secondary text-xs flex items-center gap-1.5 py-2 px-3 border-sawah-border hover:border-sawah-cream"
            title="Import products from YAML Compose configuration"
          >
            <FileCode2 className="w-3.5 h-3.5 text-emerald-400" />
            <span>Import</span>
          </button>

          <button
            type="submit"
            disabled={saving}
            className="btn-primary text-xs flex items-center gap-2 py-2 px-5"
          >
            {saving ? <Loader2 className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />}
            <span>{saving ? 'Saving...' : 'Save Product'}</span>
          </button>
        </div>
      </div>

      {/* Staged Import Queue Banner if active */}
      {stagedQueue && stagedQueue.length > 0 && (
        <StagedImportBanner
          queue={stagedQueue}
          currentIndex={stagedIndex || 0}
          onSelectIndex={onSelectStagedIndex || (() => {})}
          onClearQueue={onClearStagedQueue || (() => {})}
          onNext={() => {
            if (onSelectStagedIndex && stagedIndex !== undefined && stagedIndex < stagedQueue.length - 1) {
              onSelectStagedIndex(stagedIndex + 1);
            }
          }}
          savedProductIds={savedStagedIds}
        />
      )}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
        {/* Left Column: Form Details (8 cols) */}
        <div className="lg:col-span-8 space-y-6">
          {/* Card 1: Core Details */}
          <div className="card space-y-4">
            <h3 className="text-sm font-serif font-medium text-sawah-cream border-b border-sawah-border pb-2">
              General Information
            </h3>

            <div>
              <label className="label">Product Title *</label>
              <input
                type="text"
                required
                value={name}
                onChange={(e) => handleNameChange(e.target.value)}
                placeholder="e.g. A4 Black Frame · Portrait"
                className="input-field"
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="label">URL Slug *</label>
                <input
                  type="text"
                  required
                  value={slug}
                  onChange={(e) => {
                    const val = e.target.value;
                    setSlug(val);
                    setSlugManuallyEdited(val.trim().length > 0);
                  }}
                  placeholder="e.g. a4-black-portrait"
                  className="input-field font-mono text-xs"
                />
                <span className="text-[10px] text-sawah-muted mt-1 block">
                  Accessible at /products/{slug || '...'}
                </span>
              </div>

              <div>
                <label className="label">Base Price (BDT ৳) *</label>
                <input
                  type="number"
                  min="0"
                  step="1"
                  required
                  value={basePrice}
                  onChange={(e) => {
                    const parsed = parseInt(e.target.value, 10);
                    setBasePrice(Number.isFinite(parsed) ? Math.max(0, parsed) : 0);
                  }}
                  className="input-field font-mono"
                />
                <span className="text-[10px] text-sawah-muted mt-1 block">
                  Standard Sawah frame price (1 pc = ৳499)
                </span>
              </div>
            </div>

            <div>
              <label className="label">Tagline (Short Summary)</label>
              <input
                type="text"
                value={tagline}
                onChange={(e) => setTagline(e.target.value)}
                placeholder="e.g. Matte charcoal architectural profile · 210 × 297 mm"
                className="input-field"
              />
            </div>

            <div>
              <label className="label">Full Craft Description</label>
              <textarea
                rows={4}
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="Describe the aesthetic and architectural details..."
                className="input-field resize-y"
              />
            </div>
          </div>

          {/* Card 2: Physical Craft Specifications */}
          <div className="card space-y-4">
            <h3 className="text-sm font-serif font-medium text-sawah-cream border-b border-sawah-border pb-2">
              Physical Craft Specifications
            </h3>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="label">Frame Finish</label>
                <select
                  value={finish}
                  onChange={(e) => setFinish(e.target.value as FrameFinish)}
                  className="input-field capitalize"
                >
                  <option value="black">Matte Black (Charcoal)</option>
                  <option value="white">Studio White (Satin)</option>
                </select>
              </div>

              <div>
                <label className="label">Frame Orientation</label>
                <select
                  value={orientation}
                  onChange={(e) => {
                    const nextOrientation = e.target.value as FrameOrientation;
                    setOrientation(nextOrientation);
                    const trimmedDim = dimensions.trim();
                    if (
                      !trimmedDim ||
                      trimmedDim === '210 × 297 mm' ||
                      trimmedDim === '297 × 210 mm'
                    ) {
                      setDimensions(
                        nextOrientation === 'landscape' ? '297 × 210 mm' : '210 × 297 mm'
                      );
                    }
                  }}
                  className="input-field capitalize"
                >
                  <option value="portrait">Portrait (Vertical)</option>
                  <option value="landscape">Landscape (Horizontal)</option>
                </select>
              </div>
            </div>
          </div>

          {/* Card 3: Product Photographs & Gallery Manager */}
          <div className="card">
            <ProductImageManager
              productId={effectiveProductId || productId}
              images={images}
              onImagesChange={setImages}
              onRequestSaveProduct={handleAutoSaveProduct}
            />
          </div>
        </div>

        {/* Right Column: Visibility & Collections (4 cols) */}
        <div className="lg:col-span-4 space-y-6">
          {/* Publishing Card */}
          <div className="card space-y-4">
            <h3 className="text-sm font-serif font-medium text-sawah-cream border-b border-sawah-border pb-2">
              Visibility & Publishing
            </h3>

            <div>
              <label className="label">Status</label>
              <select
                value={status}
                onChange={(e) => setStatus(e.target.value as CatalogStatus)}
                className="input-field uppercase font-mono text-xs"
              >
                <option value="draft">Draft (Hidden from store)</option>
                <option value="published">Published (Visible on store)</option>
                <option value="archived">Archived (Catalog retired)</option>
              </select>
            </div>

            <div className="pt-2">
              <label className="flex items-center gap-2.5 cursor-pointer select-none">
                <input
                  type="checkbox"
                  checked={featured}
                  onChange={(e) => setFeatured(e.target.checked)}
                  className="w-4 h-4 rounded bg-sawah-sidebar border-sawah-border text-sawah-cream focus:ring-0"
                />
                <span className="text-xs font-medium text-sawah-cream">
                  Featured on Homepage
                </span>
              </label>
              <p className="text-[11px] text-sawah-muted mt-1 ml-6">
                Featured frames appear on the homepage showcase reel.
              </p>
            </div>

            <div>
              <label className="label">Display Priority (Sort Order)</label>
              <input
                type="number"
                min="0"
                step="1"
                value={sortOrder}
                onChange={(e) => {
                  const parsed = parseInt(e.target.value, 10);
                  setSortOrder(Number.isFinite(parsed) ? Math.max(0, parsed) : 0);
                }}
                className="input-field font-mono text-xs"
              />
              <span className="text-[10px] text-sawah-muted mt-1 block">
                Lower numbers appear first on the shop grid.
              </span>
            </div>
          </div>

          {/* Collections Association Card */}
          <div className="card space-y-4">
            <h3 className="text-sm font-serif font-medium text-sawah-cream border-b border-sawah-border pb-2">
              Collection Membership
            </h3>
            <p className="text-xs text-sawah-muted">
              Assign this frame to curated diptych sets or galleries.
            </p>

            {collections.length === 0 ? (
              <p className="text-xs text-sawah-muted italic">No collections available yet.</p>
            ) : (
              <div className="space-y-2">
                {collections.map((col) => {
                  const isChecked = selectedCollections.includes(col.id);
                  return (
                    <label
                      key={col.id}
                      className={`flex items-start gap-2.5 p-2 rounded border cursor-pointer transition-colors ${
                        isChecked
                          ? 'border-sawah-cream bg-sawah-sidebar/60'
                          : 'border-sawah-border bg-sawah-sidebar/20 hover:border-sawah-muted'
                      }`}
                    >
                      <input
                        type="checkbox"
                        checked={isChecked}
                        onChange={() => handleToggleCollection(col.id)}
                        className="w-4 h-4 mt-0.5 rounded bg-sawah-sidebar border-sawah-border text-sawah-cream focus:ring-0"
                      />
                      <div className="min-w-0">
                        <span className="text-xs font-medium text-sawah-cream block truncate">
                          {col.title}
                        </span>
                        <span className="text-[10px] text-sawah-muted font-mono block">
                          /collections/{col.slug}
                        </span>
                      </div>
                    </label>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Product Compose Importer Modal */}
      <ProductComposeModal
        isOpen={isImportModalOpen}
        onClose={() => setIsImportModalOpen(false)}
        availableCollections={collections}
        onConfirmImport={(stagedProducts) => {
          setIsImportModalOpen(false);
          if (onImportProducts) {
            onImportProducts(stagedProducts);
          } else if (stagedProducts.length > 0) {
            populateFromStaged(stagedProducts[0]);
            showToast(`Populated form with "${stagedProducts[0].name}"`, 'success');
          }
        }}
      />
    </form>
  );
};
