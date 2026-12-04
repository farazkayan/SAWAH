import React, { useState, useEffect } from 'react';
import {
  AdminCollection,
  fetchCollections,
  updateCollection,
  getMediaUrl,
  CatalogStatus,
} from '../../lib/catalog';
import { showToast } from '../../lib/toast';
import {
  Plus,
  RefreshCw,
  Loader2,
  PackageCheck,
  Eye,
  Archive,
  Layers,
  Sparkles,
} from 'lucide-react';

interface CollectionsListProps {
  onEditCollection: (col: AdminCollection) => void;
  onNewCollection: () => void;
}

export const CollectionsList: React.FC<CollectionsListProps> = ({
  onEditCollection,
  onNewCollection,
}) => {
  const [collections, setCollections] = useState<AdminCollection[]>([]);
  const [loading, setLoading] = useState(true);

  const loadData = async () => {
    setLoading(true);
    try {
      const data = await fetchCollections();
      setCollections(data);
    } catch (err: any) {
      showToast(`Failed to load collections: ${err.message}`, 'error');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  const handleToggleStatus = async (col: AdminCollection, targetStatus: CatalogStatus) => {
    try {
      await updateCollection(col.id, { status: targetStatus });
      showToast(`Collection "${col.title}" set to ${targetStatus}`, 'success');
      setCollections((prev) =>
        prev.map((c) => (c.id === col.id ? { ...c, status: targetStatus } : c))
      );
    } catch (err: any) {
      showToast(`Failed to update status: ${err.message}`, 'error');
    }
  };

  return (
    <div className="space-y-6">
      {/* Header bar */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-2xl font-serif text-sawah-cream tracking-tight">Curated Collections</h2>
          <p className="text-xs text-sawah-muted mt-0.5">
            Thematic diptych pairs and gallery groupings. Purchasable bundles automatically calculate pair pricing.
          </p>
        </div>

        <div className="flex items-center gap-3">
          <button
            onClick={loadData}
            title="Refresh Collections"
            className="btn-secondary text-xs p-2.5 flex items-center gap-1.5"
          >
            <RefreshCw className="w-3.5 h-3.5" />
          </button>

          <button
            onClick={onNewCollection}
            className="btn-primary text-xs py-2 px-4 flex items-center gap-2"
          >
            <Plus className="w-4 h-4" />
            <span>New Collection</span>
          </button>
        </div>
      </div>

      {loading ? (
        <div className="py-20 flex flex-col items-center justify-center text-sawah-muted">
          <Loader2 className="w-8 h-8 animate-spin text-sawah-cream mb-2" />
          <span className="text-xs">Loading collections...</span>
        </div>
      ) : collections.length === 0 ? (
        <div className="card py-16 text-center">
          <Layers className="w-8 h-8 text-sawah-muted mx-auto mb-2 opacity-50" />
          <p className="text-sawah-cream font-medium text-sm">No collections created yet</p>
          <p className="text-xs text-sawah-muted mt-1">
            Group frames into curated diptych pairs or editorial showcases.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {collections.map((col) => {
            const coverUrl = col.cover_image_key ? getMediaUrl(col.cover_image_key) : '';

            return (
              <div
                key={col.id}
                onClick={() => onEditCollection(col)}
                className="card p-0 overflow-hidden group hover:border-sawah-cream transition-all cursor-pointer flex flex-col justify-between"
              >
                {/* Visual Top Preview */}
                <div className="aspect-[16/9] bg-sawah-sidebar/80 relative overflow-hidden flex items-center justify-center border-b border-sawah-border">
                  {coverUrl ? (
                    <img
                      src={coverUrl}
                      alt={col.title}
                      className="w-full h-full object-cover group-hover:scale-102 transition-transform duration-300"
                    />
                  ) : (
                    <div className="text-center p-4">
                      <Layers className="w-8 h-8 text-sawah-muted mx-auto mb-1 opacity-40" />
                      <span className="text-[11px] text-sawah-muted font-mono">Diptych / Set</span>
                    </div>
                  )}

                  <div className="absolute top-3 left-3 flex flex-wrap gap-1.5">
                    {col.is_purchasable && (
                      <span className="bg-sawah-cream text-sawah-bg text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded shadow">
                        Purchasable Bundle · ৳{499 + (Math.max(2, col.product_count ?? 2) - 1) * 400}
                      </span>
                    )}
                    {col.featured && (
                      <span className="bg-amber-400 text-stone-900 text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded shadow flex items-center gap-1">
                        <Sparkles className="w-2.5 h-2.5" />
                        Featured
                      </span>
                    )}
                  </div>

                  <span
                    className={`absolute top-3 right-3 text-[10px] font-mono uppercase px-2 py-0.5 rounded shadow ${
                      col.status === 'published'
                        ? 'bg-emerald-950/80 text-emerald-400 border border-emerald-700'
                        : col.status === 'draft'
                        ? 'bg-amber-950/80 text-amber-400 border border-amber-700'
                        : 'bg-stone-900/80 text-stone-400 border border-stone-700'
                    }`}
                  >
                    {col.status}
                  </span>
                </div>

                {/* Details Body */}
                <div className="p-5 flex-1 flex flex-col justify-between">
                  <div>
                    <h3 className="font-serif text-lg text-sawah-cream font-medium leading-snug">
                      {col.title}
                    </h3>
                    <p className="font-mono text-xs text-sawah-muted mt-0.5">
                      /collections/{col.slug}
                    </p>
                    {col.tagline && (
                      <p className="text-xs text-sawah-cream/80 mt-2 line-clamp-2">
                        {col.tagline}
                      </p>
                    )}
                  </div>

                  <div className="pt-4 mt-4 border-t border-sawah-border/60 flex items-center justify-between gap-2 text-xs font-mono text-sawah-muted">
                    <span>
                      {col.product_count} {col.product_count === 1 ? 'Frame' : 'Frames'} included
                    </span>
                    <div className="flex items-center gap-1.5" onClick={(e) => e.stopPropagation()}>
                      {col.status !== 'published' ? (
                        <button
                          type="button"
                          onClick={() => handleToggleStatus(col, 'published')}
                          title="Publish collection to storefront"
                          className="p-1.5 text-emerald-400 hover:bg-emerald-950/40 rounded transition-colors"
                        >
                          <PackageCheck className="w-3.5 h-3.5" />
                        </button>
                      ) : (
                        <button
                          type="button"
                          onClick={() => handleToggleStatus(col, 'draft')}
                          title="Unpublish collection (move to draft)"
                          className="p-1.5 text-sawah-muted hover:text-amber-300 hover:bg-amber-950/40 rounded transition-colors"
                        >
                          <Eye className="w-3.5 h-3.5" />
                        </button>
                      )}
                      {col.status !== 'archived' && (
                        <button
                          type="button"
                          onClick={() => handleToggleStatus(col, 'archived')}
                          title="Archive collection"
                          className="p-1.5 text-sawah-muted hover:text-amber-400 hover:bg-amber-950/40 rounded transition-colors"
                        >
                          <Archive className="w-3.5 h-3.5" />
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => onEditCollection(col)}
                        className="text-sawah-cream underline hover:text-sawah-cream-hover pl-1"
                      >
                        Configure →
                      </button>
                    </div>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};
