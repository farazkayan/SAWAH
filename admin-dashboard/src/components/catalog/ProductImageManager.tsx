import React, { useState } from 'react';
import {
  AdminProductImage,
  uploadMediaAsset,
  setPrimaryImage,
  reorderImages,
  deleteProductImage,
  getMediaUrl,
} from '../../lib/catalog';
import { showToast } from '../../lib/toast';
import {
  Upload,
  Star,
  Trash2,
  ArrowUp,
  ArrowDown,
  Loader2,
  Image as ImageIcon,
} from 'lucide-react';

interface ProductImageManagerProps {
  productId?: string; // If undefined, product hasn't been saved yet
  images: AdminProductImage[];
  onImagesChange: (images: AdminProductImage[]) => void;
}

export const ProductImageManager: React.FC<ProductImageManagerProps> = ({
  productId,
  images,
  onImagesChange,
}) => {
  const [uploading, setUploading] = useState(false);
  const [uploadProgress, setUploadProgress] = useState<string | null>(null);

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files;
    if (!files || files.length === 0) return;

    if (!productId) {
      showToast('Please save the product first before uploading images.', 'error');
      return;
    }

    setUploading(true);
    let successCount = 0;

    for (let i = 0; i < files.length; i++) {
      const file = files[i];
      setUploadProgress(`Uploading ${i + 1} of ${files.length}: ${file.name}`);

      try {
        const result = await uploadMediaAsset(file, 'product', productId, file.name.split('.')[0]);
        if (result.image) {
          successCount++;
          // Append new image
          onImagesChange([...images, result.image]);
        }
      } catch (err: any) {
        console.error('Upload failed:', err);
        showToast(`Failed to upload ${file.name}: ${err.message}`, 'error');
      }
    }

    setUploading(false);
    setUploadProgress(null);
    if (successCount > 0) {
      showToast(`Successfully uploaded ${successCount} image(s).`, 'success');
    }
    // Reset file input
    e.target.value = '';
  };

  const handleSetPrimary = async (imageId: string) => {
    if (!productId) return;
    try {
      const targetIndex = images.findIndex((img) => img.id === imageId);
      if (targetIndex === -1) return;

      // Move the designated cover image to position 0 (first in sequence)
      const newOrder = [...images];
      const [chosen] = newOrder.splice(targetIndex, 1);
      newOrder.unshift(chosen);

      // Re-sequence and mark the first image as primary
      const finalSequence = newOrder.map((img, idx) => ({
        ...img,
        display_order: idx,
        is_primary: idx === 0,
      }));

      onImagesChange(finalSequence);

      // Sync display order and primary cover in database
      await reorderImages(productId, finalSequence.map((img) => img.id));
      await setPrimaryImage(productId, imageId);

      showToast('Cover image updated and moved to first position', 'success');
    } catch (err: any) {
      showToast(`Failed to set cover image: ${err.message}`, 'error');
    }
  };

  const handleMove = async (index: number, direction: 'up' | 'down') => {
    if (!productId) return;
    const targetIndex = direction === 'up' ? index - 1 : index + 1;
    if (targetIndex < 0 || targetIndex >= images.length) return;

    const newOrder = [...images];
    const [moved] = newOrder.splice(index, 1);
    newOrder.splice(targetIndex, 0, moved);

    // Update display_order sequence and ensure first image is primary
    const finalSequence = newOrder.map((img, idx) => ({
      ...img,
      display_order: idx,
      is_primary: idx === 0,
    }));
    onImagesChange(finalSequence);

    try {
      await reorderImages(productId, finalSequence.map((img) => img.id));
      // If the image at index 0 changed, synchronize primary status in DB
      if (finalSequence[0]?.id !== images[0]?.id) {
        await setPrimaryImage(productId, finalSequence[0].id);
      }
    } catch (err: any) {
      showToast(`Failed to save image order: ${err.message}`, 'error');
    }
  };

  const handleDelete = async (imageId: string) => {
    if (!window.confirm('Are you sure you want to remove this photograph?')) return;
    try {
      await deleteProductImage(imageId);
      const filtered = images.filter((img) => img.id !== imageId);
      // Re-sequence and ensure the new first image is designated as primary cover
      const finalSequence = filtered.map((img, idx) => ({
        ...img,
        display_order: idx,
        is_primary: idx === 0,
      }));

      onImagesChange(finalSequence);

      if (finalSequence.length > 0 && productId) {
        await setPrimaryImage(productId, finalSequence[0].id);
      }
      showToast('Image removed', 'success');
    } catch (err: any) {
      showToast(`Failed to delete image: ${err.message}`, 'error');
    }
  };

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <div>
          <h4 className="text-sm font-medium text-sawah-cream">Product Photographs</h4>
          <p className="text-xs text-sawah-muted">
            Uploaded directly to private Backblaze B2 storage &amp; delivered through Cloudflare CDN. The first photo is always the cover.
          </p>
        </div>

        {productId && (
          <label className="btn-primary flex items-center gap-2 cursor-pointer text-xs py-2 px-3">
            {uploading ? <Loader2 className="w-4 h-4 animate-spin" /> : <Upload className="w-4 h-4" />}
            <span>{uploading ? 'Uploading...' : 'Upload Photos'}</span>
            <input
              type="file"
              multiple
              accept="image/jpeg,image/png,image/webp"
              onChange={handleFileUpload}
              disabled={uploading}
              className="hidden"
            />
          </label>
        )}
      </div>

      {uploadProgress && (
        <div className="p-3 bg-sawah-sidebar/60 border border-sawah-border rounded text-xs font-mono text-sawah-cream flex items-center gap-2">
          <Loader2 className="w-3.5 h-3.5 animate-spin text-sawah-warning" />
          <span>{uploadProgress}</span>
        </div>
      )}

      {!productId ? (
        <div className="border border-dashed border-sawah-border p-6 rounded text-center text-xs text-sawah-muted bg-sawah-sidebar/30">
          Save this product first to enable multiple photograph uploads to Backblaze B2.
        </div>
      ) : images.length === 0 ? (
        <div className="border border-dashed border-sawah-border p-8 rounded text-center bg-sawah-sidebar/20">
          <ImageIcon className="w-8 h-8 text-sawah-muted mx-auto mb-2 opacity-50" />
          <p className="text-xs text-sawah-cream font-medium">No photographs uploaded yet</p>
          <p className="text-[11px] text-sawah-muted mt-1">
            PNG, JPEG, or WebP up to 25 MB. The first photo in the gallery is always the cover image.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-3">
          {images.map((img, idx) => (
            <div
              key={img.id}
              className={`group relative bg-sawah-sidebar border rounded overflow-hidden flex flex-col ${
                idx === 0 ? 'border-sawah-cream ring-1 ring-sawah-cream' : 'border-sawah-border'
              }`}
            >
              {/* Thumbnail Display */}
              <div className="aspect-square bg-black/20 relative overflow-hidden flex items-center justify-center">
                <img
                  src={getMediaUrl(img.storage_key)}
                  alt={img.alt_text || 'Product image'}
                  className="w-full h-full object-cover"
                />

                {idx === 0 && (
                  <span className="absolute top-2 left-2 bg-[#1F211D] text-sawah-cream text-[9px] font-mono font-bold uppercase tracking-wider px-2 py-0.5 rounded-[1px] border border-sawah-cream/30 shadow">
                    COVER
                  </span>
                )}

                {/* Hover Quick Actions */}
                <div className="absolute inset-0 bg-black/60 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center gap-2 p-2">
                  {idx > 0 && (
                    <button
                      type="button"
                      onClick={() => handleSetPrimary(img.id)}
                      title="Make Cover (Move to First)"
                      className="p-1.5 bg-sawah-cream text-sawah-bg rounded hover:bg-sawah-cream-hover transition-colors"
                    >
                      <Star className="w-3.5 h-3.5" />
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => handleDelete(img.id)}
                    title="Remove Image"
                    className="p-1.5 bg-sawah-danger text-white rounded hover:bg-red-700 transition-colors"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>

              {/* Order and Details Bar */}
              <div className="p-2 border-t border-sawah-border flex items-center justify-between text-[11px] text-sawah-muted font-mono">
                <span>#{idx + 1}</span>
                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    onClick={() => handleMove(idx, 'up')}
                    disabled={idx === 0}
                    className="p-1 hover:text-sawah-cream disabled:opacity-20"
                    title="Move earlier"
                  >
                    <ArrowUp className="w-3 h-3" />
                  </button>
                  <button
                    type="button"
                    onClick={() => handleMove(idx, 'down')}
                    disabled={idx === images.length - 1}
                    className="p-1 hover:text-sawah-cream disabled:opacity-20"
                    title="Move later"
                  >
                    <ArrowDown className="w-3 h-3" />
                  </button>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};
