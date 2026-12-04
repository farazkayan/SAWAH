import React, { useState, useEffect } from 'react';
import {
  AdminCollection,
  AdminProduct,
  createCollection,
  updateCollection,
  fetchCollection,
  fetchProducts,
  uploadMediaAsset,
  getMediaUrl,
  getStorefrontUrl,
  CatalogStatus,
} from '../../lib/catalog';
import { showToast } from '../../lib/toast';
import { detectFileSignature, convertImageToWebp } from '../../lib/media-converter';
import {
  ArrowLeft,
  Save,
  Loader2,
  Upload,
  ExternalLink,
  Layers,
  Check,
  ArrowUp,
  ArrowDown,
} from 'lucide-react';

interface CollectionEditorProps {
  collectionId?: string;
  onBack: () => void;
  onSaved: (col: AdminCollection) => void;
}

export const CollectionEditor: React.FC<CollectionEditorProps> = ({
  collectionId,
  onBack,
  onSaved,
}) => {
  const [loading, setLoading] = useState(Boolean(collectionId));
  const [saving, setSaving] = useState(false);
  const [uploadingCover, setUploadingCover] = useState(false);
  const [availableProducts, setAvailableProducts] = useState<AdminProduct[]>([]);

  // Form State
  const [title, setTitle] = useState('');
  const [slug, setSlug] = useState('');
  const [tagline, setTagline] = useState('');
  const [description, setDescription] = useState('');
  const [leadStory, setLeadStory] = useState('');
  const [curatorialNote, setCuratorialNote] = useState('');
  const [coverImageKey, setCoverImageKey] = useState<string | null>(null);
  const [status, setStatus] = useState<CatalogStatus>('draft');
  const [featured, setFeatured] = useState(false);
  const [isPurchasable, setIsPurchasable] = useState(false);
  const [sortOrder, setSortOrder] = useState(0);
  const [memberProductIds, setMemberProductIds] = useState<string[]>([]);
  const [slugManuallyEdited, setSlugManuallyEdited] = useState(Boolean(collectionId));

  const resetFormToDefault = () => {
    setTitle('');
    setSlug('');
    setSlugManuallyEdited(false);
    setTagline('');
    setDescription('');
    setLeadStory('');
    setCuratorialNote('');
    setCoverImageKey(null);
    setStatus('draft');
    setFeatured(false);
    setIsPurchasable(false);
    setSortOrder(0);
    setMemberProductIds([]);
  };

  useEffect(() => {
    let cancelled = false;
    async function loadData() {
      if (collectionId) {
        setLoading(true);
      }
      try {
        const prods = await fetchProducts();
        if (cancelled) return;
        setAvailableProducts(prods);

        if (collectionId) {
          const col = await fetchCollection(collectionId);
          if (cancelled) return;
          if (col) {
            setTitle(col.title);
            setSlug(col.slug);
            setSlugManuallyEdited(true);
            setTagline(col.tagline || '');
            setDescription(col.description || '');
            setLeadStory(col.lead_story || '');
            setCuratorialNote(col.curatorial_note || '');
            setCoverImageKey(col.cover_image_key);
            setStatus(col.status);
            setFeatured(col.featured);
            setIsPurchasable(col.is_purchasable);
            setSortOrder(col.sort_order || 0);
            setMemberProductIds(col.product_ids || []);
          }
        } else {
          resetFormToDefault();
        }
      } catch (err: any) {
        if (!cancelled) {
          showToast(`Failed to load collection: ${err.message}`, 'error');
        }
      } finally {
        if (!cancelled) {
          setLoading(false);
        }
      }
    }
    loadData();
    return () => {
      cancelled = true;
    };
  }, [collectionId]);

  const handleTitleChange = (val: string) => {
    setTitle(val);
    if (!collectionId && !slugManuallyEdited) {
      const generated = val
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, '-')
        .replace(/^-+|-+$/g, '');
      setSlug(generated);
    }
  };

  const handleCoverUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    if (!collectionId) {
      showToast('Please save the collection first before uploading a cover image.', 'error');
      e.target.value = '';
      return;
    }

    setUploadingCover(true);
    let tempPreviewUrl: string | null = null;
    try {
      const signature = await detectFileSignature(file);
      if (signature !== 'jpeg' && signature !== 'png' && signature !== 'webp') {
        showToast('Unsupported cover image format. Please upload a valid JPEG, PNG, or WebP image.', 'error');
        return;
      }

      const converted = await convertImageToWebp(file, { quality: 0.9 });
      tempPreviewUrl = converted.previewUrl;

      const result = await uploadMediaAsset(
        converted.webpFile,
        'collection',
        collectionId,
        `${title || 'Collection'} Cover`
      );
      const uploadedKey = result.storageKey || (result as any).collection?.cover_image_key;
      if (uploadedKey) {
        setCoverImageKey(uploadedKey);
        showToast('Collection cover converted to WebP and updated', 'success');
      } else {
        showToast('Upload finished without returning a storage key. Please reload before saving.', 'error');
      }
    } catch (err: any) {
      showToast(`Upload failed: ${err.message}`, 'error');
    } finally {
      if (tempPreviewUrl) {
        URL.revokeObjectURL(tempPreviewUrl);
      }
      setUploadingCover(false);
      e.target.value = '';
    }
  };

  const handleToggleProduct = (prodId: string) => {
    setMemberProductIds((prev) =>
      prev.includes(prodId) ? prev.filter((id) => id !== prodId) : [...prev, prodId]
    );
  };

  const handleMoveProduct = (index: number, direction: 'up' | 'down') => {
    const targetIndex = direction === 'up' ? index - 1 : index + 1;
    if (targetIndex < 0 || targetIndex >= memberProductIds.length) return;
    const reordered = [...memberProductIds];
    const [moved] = reordered.splice(index, 1);
    reordered.splice(targetIndex, 0, moved);
    setMemberProductIds(reordered);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) {
      showToast('Please enter a collection title', 'error');
      return;
    }
    if (!slug.trim()) {
      showToast('Please enter a URL slug', 'error');
      return;
    }

    if (isPurchasable && memberProductIds.length < 2) {
      showToast('Purchasable collections must contain at least 2 frames for bundle pricing.', 'error');
      return;
    }

    if (isPurchasable && status === 'published') {
      const unpublished = availableProducts.filter(
        (p) => memberProductIds.includes(p.id) && p.status !== 'published'
      );
      if (unpublished.length > 0) {
        showToast(
          `Cannot publish bundle: Member frame "${unpublished.map((p) => p.name).join(', ')}" is not published.`,
          'error'
        );
        return;
      }
    }

    setSaving(true);
    try {
      const payload: Partial<AdminCollection> & { product_ids: string[] } = {
        title: title.trim(),
        slug: slug.trim(),
        tagline: tagline.trim() || null,
        description: description.trim(),
        lead_story: leadStory.trim() || null,
        curatorial_note: curatorialNote.trim() || null,
        cover_image_key: coverImageKey,
        status,
        featured,
        is_purchasable: isPurchasable,
        sort_order: sortOrder,
        product_ids: memberProductIds,
      };

      let saved: AdminCollection;
      if (collectionId) {
        saved = await updateCollection(collectionId, payload);
        showToast('Collection updated successfully', 'success');
      } else {
        saved = await createCollection(payload);
        showToast('Collection created successfully', 'success');
      }

      onSaved(saved);
    } catch (err: any) {
      showToast(`Save failed: ${err.message}`, 'error');
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return (
      <div className="py-20 flex flex-col items-center justify-center text-sawah-muted">
        <Loader2 className="w-8 h-8 animate-spin text-sawah-cream mb-2" />
        <span className="text-xs">Loading collection details...</span>
      </div>
    );
  }

  const productMap = new Map(availableProducts.map((p) => [p.id, p]));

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
              {collectionId ? `Edit Collection: ${title || 'Set'}` : 'New Curated Collection'}
            </h2>
            <p className="text-xs text-sawah-muted">
              {collectionId ? `ID: ${collectionId}` : 'Curate a diptych pair or thematic gallery set.'}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-3">
          {collectionId && slug && (
            <a
              href={getStorefrontUrl(`/collections/${slug}`)}
              target="_blank"
              rel="noreferrer"
              className="btn-secondary text-xs flex items-center gap-1.5 py-2 px-3"
            >
              <span>View on Store</span>
              <ExternalLink className="w-3.5 h-3.5" />
            </a>
          )}

          <button
            type="submit"
            disabled={saving}
            className="btn-primary text-xs flex items-center gap-2 py-2 px-5"
          >
            {saving ? <Loader2 className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />}
            <span>{saving ? 'Saving...' : 'Save Collection'}</span>
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
        {/* Left Column: Details (8 cols) */}
        <div className="lg:col-span-8 space-y-6">
          {/* General Information */}
          <div className="card space-y-4">
            <h3 className="text-sm font-serif font-medium text-sawah-cream border-b border-sawah-border pb-2">
              Collection Identity
            </h3>

            <div>
              <label className="label">Collection Title *</label>
              <input
                type="text"
                required
                value={title}
                onChange={(e) => handleTitleChange(e.target.value)}
                placeholder="e.g. The Black Collection"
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
                  placeholder="e.g. black-collection"
                  className="input-field font-mono text-xs"
                />
                <span className="text-[10px] text-sawah-muted mt-1 block">
                  Accessible at /collections/{slug || '...'}
                </span>
              </div>

              <div>
                <label className="label">Tagline</label>
                <input
                  type="text"
                  value={tagline}
                  onChange={(e) => setTagline(e.target.value)}
                  placeholder="e.g. Matte charcoal black frames"
                  className="input-field"
                />
              </div>
            </div>

            <div>
              <label className="label">Brief Description</label>
              <textarea
                rows={2}
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="Short summary for collections overview cards..."
                className="input-field resize-y"
              />
            </div>

            <div>
              <label className="label">Lead Story (Curatorial Narrative)</label>
              <textarea
                rows={4}
                value={leadStory}
                onChange={(e) => setLeadStory(e.target.value)}
                placeholder="Editorial narrative explaining why these frames were curated together..."
                className="input-field resize-y"
              />
            </div>

            <div>
              <label className="label">Curatorial Hanging & Spacing Note</label>
              <textarea
                rows={2}
                value={curatorialNote}
                onChange={(e) => setCuratorialNote(e.target.value)}
                placeholder="e.g. Recommended hanging: hang portrait and landscape frames 50mm apart at eye level (145cm from the floor)."
                className="input-field resize-y"
              />
            </div>
          </div>

          {/* Member Frames & Diptych Sequence */}
          <div className="card space-y-4">
            <div className="flex items-center justify-between border-b border-sawah-border pb-2">
              <div>
                <h3 className="text-sm font-serif font-medium text-sawah-cream">
                  Member Frames & Diptych Sequence
                </h3>
                <p className="text-xs text-sawah-muted">
                  Select and order the frames that compose this collection.
                </p>
              </div>
              <span className="text-xs font-mono text-sawah-cream bg-sawah-sidebar px-2.5 py-1 rounded border border-sawah-border">
                {memberProductIds.length} frames selected
              </span>
            </div>

            {/* Included Sequence */}
            {memberProductIds.length > 0 && (
              <div className="space-y-2">
                <label className="label">Ordered Sequence in this Collection</label>
                <div className="space-y-1.5">
                  {memberProductIds.map((pid, idx) => {
                    const prod = productMap.get(pid);
                    return (
                      <div
                        key={pid}
                        className="flex items-center justify-between p-2.5 bg-sawah-sidebar/60 border border-sawah-border rounded text-xs"
                      >
                        <div className="flex items-center gap-3">
                          <span className="font-mono text-sawah-muted">#{idx + 1}</span>
                          <div>
                            <span className="font-serif text-sawah-cream font-medium block">
                              {prod?.name || pid}
                            </span>
                            <span className="text-[10px] text-sawah-muted font-mono">
                              {prod?.dimensions} · {prod?.finish}
                            </span>
                          </div>
                        </div>

                        <div className="flex items-center gap-1">
                          <button
                            type="button"
                            onClick={() => handleMoveProduct(idx, 'up')}
                            disabled={idx === 0}
                            className="p-1 hover:text-sawah-cream disabled:opacity-20"
                            title="Move earlier"
                          >
                            <ArrowUp className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => handleMoveProduct(idx, 'down')}
                            disabled={idx === memberProductIds.length - 1}
                            className="p-1 hover:text-sawah-cream disabled:opacity-20"
                            title="Move later"
                          >
                            <ArrowDown className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => handleToggleProduct(pid)}
                            className="text-sawah-danger hover:underline ml-2 text-[11px]"
                          >
                            Remove
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}

            {/* Available Products Picker */}
            <div className="pt-2">
              <label className="label">Add Frames to this Collection</label>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 max-h-56 overflow-y-auto no-scrollbar">
                {availableProducts.map((prod) => {
                  const isMember = memberProductIds.includes(prod.id);
                  return (
                    <button
                      key={prod.id}
                      type="button"
                      onClick={() => handleToggleProduct(prod.id)}
                      className={`text-left p-2.5 rounded border transition-colors flex items-center justify-between ${
                        isMember
                          ? 'border-sawah-cream bg-sawah-sidebar/80 text-sawah-cream'
                          : 'border-sawah-border bg-sawah-sidebar/20 text-sawah-muted hover:border-sawah-muted'
                      }`}
                    >
                      <div className="min-w-0 pr-2">
                        <span className="text-xs font-medium block truncate text-sawah-cream">
                          {prod.name}
                        </span>
                        <span className="text-[10px] text-sawah-muted font-mono block">
                          {prod.finish} · {prod.orientation}
                        </span>
                      </div>
                      {isMember && <Check className="w-4 h-4 text-emerald-400 shrink-0" />}
                    </button>
                  );
                })}
              </div>
            </div>
          </div>
        </div>

        {/* Right Column: Settings & Cover Image (4 cols) */}
        <div className="lg:col-span-4 space-y-6">
          {/* Visibility and Bundle Settings */}
          <div className="card space-y-4">
            <h3 className="text-sm font-serif font-medium text-sawah-cream border-b border-sawah-border pb-2">
              Publishing & Bundling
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
                <option value="archived">Archived (Retired)</option>
              </select>
            </div>

            {/* Purchasable Bundle Toggle */}
            <div className="pt-2 border-t border-sawah-border/50">
              <label className="flex items-start gap-2.5 cursor-pointer select-none">
                <input
                  type="checkbox"
                  checked={isPurchasable}
                  onChange={(e) => setIsPurchasable(e.target.checked)}
                  className="w-4 h-4 mt-0.5 rounded bg-sawah-sidebar border-sawah-border text-sawah-cream focus:ring-0"
                />
                <div>
                  <span className="text-xs font-medium text-sawah-cream block">
                    Purchasable Multi-Frame Bundle
                  </span>
                  <span className="text-[11px] text-sawah-muted block mt-0.5 leading-relaxed">
                    {(() => {
                      const count = Math.max(2, memberProductIds.length);
                      const bundlePrice = 499 + (count - 1) * 400;
                      const savings = (count - 1) * 99;
                      return `When checked, customers can buy the complete set with 1 click. Applies sequential bundle pricing (${count} frames = ৳${bundlePrice}, Save ৳${savings}) and decomposes into physical frames during checkout.`;
                    })()}
                  </span>
                </div>
              </label>
            </div>

            <div className="pt-2 border-t border-sawah-border/50">
              <label className="flex items-center gap-2.5 cursor-pointer select-none">
                <input
                  type="checkbox"
                  checked={featured}
                  onChange={(e) => setFeatured(e.target.checked)}
                  className="w-4 h-4 rounded bg-sawah-sidebar border-sawah-border text-sawah-cream focus:ring-0"
                />
                <span className="text-xs font-medium text-sawah-cream">
                  Featured on Collections Landing
                </span>
              </label>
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
            </div>
          </div>

          {/* Collection Cover Image */}
          <div className="card space-y-4">
            <h3 className="text-sm font-serif font-medium text-sawah-cream border-b border-sawah-border pb-2">
              Collection Cover Image
            </h3>

            <div className="aspect-[16/9] bg-sawah-sidebar/60 border border-sawah-border rounded overflow-hidden flex items-center justify-center relative">
              {coverImageKey ? (
                <img
                  src={getMediaUrl(coverImageKey)}
                  alt={title}
                  className="w-full h-full object-cover"
                />
              ) : (
                <div className="text-center p-4">
                  <Layers className="w-8 h-8 text-sawah-muted mx-auto mb-1 opacity-40" />
                  <span className="text-[11px] text-sawah-muted font-mono">No cover uploaded</span>
                </div>
              )}
            </div>

            {collectionId ? (
              <label className="btn-secondary w-full text-center flex items-center justify-center gap-2 cursor-pointer text-xs py-2">
                {uploadingCover ? (
                  <Loader2 className="w-4 h-4 animate-spin" />
                ) : (
                  <Upload className="w-4 h-4" />
                )}
                <span>{uploadingCover ? 'Uploading to B2...' : 'Upload Cover Image'}</span>
                <input
                  type="file"
                  accept="image/jpeg,image/png,image/webp"
                  onChange={handleCoverUpload}
                  disabled={uploadingCover}
                  className="hidden"
                />
              </label>
            ) : (
              <p className="text-[11px] text-sawah-muted italic text-center">
                Save collection first to upload cover image.
              </p>
            )}
          </div>
        </div>
      </div>
    </form>
  );
};
