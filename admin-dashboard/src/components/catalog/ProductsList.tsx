import React, { useState, useEffect } from 'react';
import {
  AdminProduct,
  AdminCollection,
  fetchProducts,
  fetchCollections,
  setProductStatus,
  getMediaUrl,
  CatalogStatus,
} from '../../lib/catalog';
import { showToast } from '../../lib/toast';
import {
  Search,
  Plus,
  Eye,
  Archive,
  CheckCircle,
  FileText,
  Loader2,
  SlidersHorizontal,
  RefreshCw,
  FileCode2,
} from 'lucide-react';
import { ProductComposeModal } from './ProductComposeModal';
import { StagedProduct } from '../../lib/yaml-importer/types';

interface ProductsListProps {
  onEditProduct: (product: AdminProduct) => void;
  onNewProduct: () => void;
  onImportProducts?: (products: StagedProduct[]) => void;
}

export const ProductsList: React.FC<ProductsListProps> = ({
  onEditProduct,
  onNewProduct,
  onImportProducts,
}) => {
  const [products, setProducts] = useState<AdminProduct[]>([]);
  const [collections, setCollections] = useState<AdminCollection[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<'all' | CatalogStatus>('all');
  const [isImportModalOpen, setIsImportModalOpen] = useState(false);

  const loadData = async () => {
    setLoading(true);
    try {
      const [prods, cols] = await Promise.all([fetchProducts(), fetchCollections()]);
      setProducts(prods);
      setCollections(cols);
    } catch (err: any) {
      console.error(err);
      showToast(`Failed to load catalog products: ${err.message}`, 'error');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  const handleToggleStatus = async (product: AdminProduct, targetStatus: CatalogStatus) => {
    try {
      await setProductStatus(product.id, targetStatus);
      showToast(`Product "${product.name}" set to ${targetStatus}`, 'success');
      setProducts((prev) =>
        prev.map((p) => (p.id === product.id ? { ...p, status: targetStatus } : p))
      );
    } catch (err: any) {
      showToast(`Failed to update status: ${err.message}`, 'error');
    }
  };

  const collectionMap = new Map(collections.map((c) => [c.id, c.title]));

  const filteredProducts = products.filter((p) => {
    if (statusFilter !== 'all' && p.status !== statusFilter) return false;
    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase();
      const matchName = p.name.toLowerCase().includes(q);
      const matchSlug = p.slug.toLowerCase().includes(q);
      const matchFinish = (p.finish || '').toLowerCase().includes(q);
      const matchOrientation = (p.orientation || '').toLowerCase().includes(q);
      if (!matchName && !matchSlug && !matchFinish && !matchOrientation) return false;
    }
    return true;
  });

  return (
    <div className="space-y-6">
      {/* Header bar */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-2xl font-serif text-sawah-cream tracking-tight">Products Catalog</h2>
          <p className="text-xs text-sawah-muted mt-0.5">
            Manage every frame offered by SAWAH. Realtime updates reflect immediately on the storefront.
          </p>
        </div>

        <div className="flex items-center gap-3">
          <button
            onClick={loadData}
            title="Refresh Catalog"
            className="btn-secondary text-xs p-2.5 flex items-center gap-1.5"
          >
            <RefreshCw className="w-3.5 h-3.5" />
          </button>

          <button
            type="button"
            onClick={() => setIsImportModalOpen(true)}
            className="btn-secondary text-xs py-2 px-3.5 flex items-center gap-2 border-sawah-border hover:border-sawah-cream"
            title="Import products from YAML Compose configuration"
          >
            <FileCode2 className="w-4 h-4 text-emerald-400" />
            <span>Import</span>
          </button>

          <button
            onClick={onNewProduct}
            className="btn-primary text-xs py-2 px-4 flex items-center gap-2"
          >
            <Plus className="w-4 h-4" />
            <span>New Product</span>
          </button>
        </div>
      </div>

      {/* Filter and Search Bar */}
      <div className="bg-sawah-card border border-sawah-border p-4 rounded-lg flex flex-col md:flex-row md:items-center justify-between gap-4">
        {/* Search */}
        <div className="relative flex-1 max-w-md">
          <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-sawah-muted" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search by product name, slug, finish..."
            className="input-field pl-9"
          />
        </div>

        {/* Status Pills */}
        <div className="flex items-center gap-1.5 border border-sawah-border rounded-md p-1 bg-sawah-sidebar/60 self-start md:self-auto">
          {(['all', 'published', 'draft', 'archived'] as const).map((st) => (
            <button
              key={st}
              onClick={() => setStatusFilter(st)}
              className={`text-xs px-3 py-1.5 rounded transition-all capitalize font-medium ${
                statusFilter === st
                  ? 'bg-sawah-cream text-sawah-bg font-semibold shadow'
                  : 'text-sawah-muted hover:text-sawah-cream'
              }`}
            >
              {st}
            </button>
          ))}
        </div>
      </div>

      {/* Products Table */}
      {loading ? (
        <div className="py-20 flex flex-col items-center justify-center text-sawah-muted">
          <Loader2 className="w-8 h-8 animate-spin text-sawah-cream mb-2" />
          <span className="text-xs">Loading catalog products...</span>
        </div>
      ) : filteredProducts.length === 0 ? (
        <div className="card py-16 text-center">
          <p className="text-sawah-cream font-medium text-sm">No products found</p>
          <p className="text-xs text-sawah-muted mt-1">
            {searchQuery ? 'Try clearing your search query.' : 'Create your first product to begin.'}
          </p>
        </div>
      ) : (
        <div className="card p-0 overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm text-sawah-cream">
              <thead className="bg-sawah-sidebar/50 text-xs font-mono text-sawah-muted border-b border-sawah-border uppercase">
                <tr>
                  <th className="px-5 py-3 w-16">Cover</th>
                  <th className="px-5 py-3">Product Name & Slug</th>
                  <th className="px-5 py-3">Format / Specs</th>
                  <th className="px-5 py-3">Collections</th>
                  <th className="px-5 py-3 text-right">Price</th>
                  <th className="px-5 py-3 text-center">Status</th>
                  <th className="px-5 py-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-sawah-border">
                {filteredProducts.map((product) => {
                  const primaryImg = (product.images || []).find((i) => i.is_primary) || (product.images || [])[0];
                  const thumbUrl = primaryImg ? getMediaUrl(primaryImg.storage_key) : '';

                  return (
                    <tr
                      key={product.id}
                      onClick={() => onEditProduct(product)}
                      className="hover:bg-sawah-sidebar/40 transition-colors cursor-pointer group"
                    >
                      {/* Thumbnail */}
                      <td className="px-5 py-3.5">
                        <div className="w-12 h-12 rounded bg-black/20 border border-sawah-border overflow-hidden flex items-center justify-center">
                          {thumbUrl ? (
                            <img
                              src={thumbUrl}
                              alt={product.name}
                              className="w-full h-full object-cover"
                            />
                          ) : (
                            <span className="text-[10px] text-sawah-muted font-mono">No pic</span>
                          )}
                        </div>
                      </td>

                      {/* Title & Slug */}
                      <td className="px-5 py-3.5">
                        <span className="font-serif text-base text-sawah-cream font-medium block">
                          {product.name}
                        </span>
                        <span className="font-mono text-xs text-sawah-muted">
                          /products/{product.slug}
                        </span>
                      </td>

                      {/* Specs */}
                      <td className="px-5 py-3.5 text-xs text-sawah-muted">
                        <div className="flex flex-wrap items-center gap-1.5 font-mono">
                          {product.dimensions && <span>{product.dimensions}</span>}
                          {product.finish && (
                            <span className="capitalize">· {product.finish}</span>
                          )}
                          {product.orientation && (
                            <span className="capitalize">· {product.orientation}</span>
                          )}
                        </div>
                      </td>

                      {/* Collections */}
                      <td className="px-5 py-3.5 text-xs text-sawah-muted">
                        {(product.collection_ids || []).length === 0 ? (
                          <span className="italic text-sawah-muted/60">—</span>
                        ) : (
                          <div className="flex flex-wrap gap-1">
                            {product.collection_ids!.map((cid) => (
                              <span
                                key={cid}
                                className="px-2 py-0.5 rounded bg-sawah-sidebar text-[11px] text-sawah-cream border border-sawah-border"
                              >
                                {collectionMap.get(cid) || 'Collection'}
                              </span>
                            ))}
                          </div>
                        )}
                      </td>

                      {/* Price */}
                      <td className="px-5 py-3.5 text-right font-mono font-medium text-sawah-cream">
                        ৳{product.base_price.toLocaleString()}
                      </td>

                      {/* Status */}
                      <td className="px-5 py-3.5 text-center">
                        <span
                          className={`inline-flex items-center gap-1.5 text-xs font-mono uppercase px-2.5 py-1 rounded-full ${
                            product.status === 'published'
                              ? 'bg-emerald-950/60 text-emerald-400 border border-emerald-800'
                              : product.status === 'draft'
                              ? 'bg-amber-950/60 text-amber-400 border border-amber-800'
                              : 'bg-stone-900/60 text-stone-400 border border-stone-800'
                          }`}
                        >
                          <span className="w-1.5 h-1.5 rounded-full bg-current" />
                          {product.status}
                        </span>
                      </td>

                      {/* Actions */}
                      <td
                        className="px-5 py-3.5 text-right space-x-2"
                        onClick={(e) => e.stopPropagation()}
                      >
                        <button
                          type="button"
                          onClick={() => onEditProduct(product)}
                          className="btn-secondary text-xs py-1.5 px-3"
                        >
                          Edit
                        </button>

                        {product.status !== 'published' && (
                          <button
                            type="button"
                            onClick={() => handleToggleStatus(product, 'published')}
                            title="Publish product to storefront"
                            className="p-1.5 text-emerald-400 hover:bg-emerald-950/40 rounded transition-colors"
                          >
                            <CheckCircle className="w-4 h-4" />
                          </button>
                        )}

                        {product.status === 'published' && (
                          <button
                            type="button"
                            onClick={() => handleToggleStatus(product, 'draft')}
                            title="Unpublish product (move to draft)"
                            className="p-1.5 text-sawah-muted hover:text-amber-300 hover:bg-amber-950/40 rounded transition-colors"
                          >
                            <FileText className="w-4 h-4" />
                          </button>
                        )}

                        {product.status !== 'archived' && (
                          <button
                            type="button"
                            onClick={() => handleToggleStatus(product, 'archived')}
                            title="Archive product (removes from store without breaking order history)"
                            className="p-1.5 text-sawah-muted hover:text-amber-400 hover:bg-amber-950/40 rounded transition-colors"
                          >
                            <Archive className="w-4 h-4" />
                          </button>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Product Compose Importer Modal */}
      <ProductComposeModal
        isOpen={isImportModalOpen}
        onClose={() => setIsImportModalOpen(false)}
        availableCollections={collections}
        onConfirmImport={(stagedProducts) => {
          setIsImportModalOpen(false);
          if (onImportProducts) {
            onImportProducts(stagedProducts);
          } else {
            showToast(`Staged ${stagedProducts.length} product(s)`, 'info');
          }
        }}
      />
    </div>
  );
};
