import { useState, useEffect } from 'react';
import { AdminSettings } from '../types';
import { subscribeToSettings, updateAdminSettings, DEFAULT_SETTINGS } from '../lib/settings';
import { 
  Save, 
  Plus, 
  Trash2, 
  Store, 
  Instagram, 
  Package, 
  Box,
  Check,
  AlertCircle
} from 'lucide-react';
import { motion } from 'motion/react';
import { toast } from '../lib/toast';

export function Settings() {
  const [settings, setSettings] = useState<AdminSettings | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [saveSuccess, setSaveSuccess] = useState(false);

  // New item inputs
  const [newProduct, setNewProduct] = useState('');
  const [newFrame, setNewFrame] = useState('');

  useEffect(() => {
    const unsubscribe = subscribeToSettings(
      (data) => {
        setSettings(data);
        setError(null);
        setLoading(false);
      },
      (err) => {
        console.error('Settings load failed:', err);
        let errorMsg = 'Could not load settings from server. Check your admin permissions or internet connection.';
        try {
          const detail = JSON.parse(err.message);
          if (detail.error) errorMsg += ` (Error: ${detail.error})`;
          if (detail.authInfo?.email) errorMsg += ` - Logged in as: ${detail.authInfo.email}`;
        } catch (e) {
          errorMsg += ` (${err.message})`;
        }
        setError(errorMsg);
        setSettings(DEFAULT_SETTINGS);
        setLoading(false);
      }
    );
    return unsubscribe;
  }, []);

  const handleSave = async () => {
    if (!settings) return;
    setSaving(true);
    try {
      const cleanedPackaging = (settings.packagingItems || [])
        .map((item) => item.trim())
        .filter((item) => item.length > 0);
      const validProductSet = new Set(settings.productTypes);
      const cleanedProductCosts = Object.fromEntries(
        Object.entries(settings.productCosts || {}).filter(([key]) => validProductSet.has(key))
      );
      const cleanedSettings: AdminSettings = {
        ...settings,
        businessName: (settings.businessName || '').trim() || 'Sawah',
        instagramHandle: (settings.instagramHandle || '').trim().replace(/^@+/, ''),
        packagingItems: cleanedPackaging,
        productCosts: cleanedProductCosts,
      };
      setSettings(cleanedSettings);
      await updateAdminSettings(cleanedSettings);
      setSaveSuccess(true);
      toast.success('Settings Saved', 'Your changes have been applied to the dashboard.');
      setTimeout(() => setSaveSuccess(false), 3000);
    } catch (err) {
      toast.error('Save Failed', 'Please check your connection and try again.');
    } finally {
      setSaving(false);
    }
  };

  const addItem = (type: 'product' | 'frame') => {
    if (!settings) return;
    if (type === 'product' && newProduct.trim()) {
      const candidate = newProduct.trim();
      const exists = settings.productTypes.some(
        (item) => item.trim().toLowerCase() === candidate.toLowerCase()
      );
      if (exists) {
        toast.error('Duplicate Product', `"${candidate}" is already in the list.`);
        return;
      }
      setSettings({
        ...settings,
        productTypes: [...settings.productTypes, candidate]
      });
      setNewProduct('');
    } else if (type === 'frame' && newFrame.trim()) {
      const candidate = newFrame.trim();
      const exists = settings.frameColors.some(
        (item) => item.trim().toLowerCase() === candidate.toLowerCase()
      );
      if (exists) {
        toast.error('Duplicate Frame Color', `"${candidate}" is already in the list.`);
        return;
      }
      setSettings({
        ...settings,
        frameColors: [...settings.frameColors, candidate]
      });
      setNewFrame('');
    }
  };

  const removeItem = (type: 'product' | 'frame' | 'packaging', index: number) => {
    if (!settings) return;
    if (type === 'product') {
      const removed = settings.productTypes[index];
      const newList = [...settings.productTypes];
      newList.splice(index, 1);
      const nextCosts = { ...(settings.productCosts || {}) };
      if (removed) {
        delete nextCosts[removed];
      }
      setSettings({ ...settings, productTypes: newList, productCosts: nextCosts });
    } else if (type === 'frame') {
      const newList = [...settings.frameColors];
      newList.splice(index, 1);
      setSettings({ ...settings, frameColors: newList });
    } else if (type === 'packaging') {
      const newList = [...(settings.packagingItems || [])];
      newList.splice(index, 1);
      setSettings({ ...settings, packagingItems: newList });
    }
  };

  const addPackagingItem = () => {
    if (!settings || (settings.packagingItems?.length || 0) >= 6) return;
    setSettings({
      ...settings,
      packagingItems: [...(settings.packagingItems || []), 'New Item']
    });
  };

  const updatePackagingItem = (index: number, value: string) => {
    if (!settings) return;
    const newList = [...(settings.packagingItems || [])];
    newList[index] = value;
    setSettings({ ...settings, packagingItems: newList });
  };

  const updateProductCost = (product: string, rawCost: string) => {
    if (!settings) return;
    const parsed = rawCost === '' ? 0 : Math.max(0, Number(rawCost));
    setSettings({
      ...settings,
      productCosts: {
        ...(settings.productCosts || {}),
        [product]: Number.isFinite(parsed) ? parsed : 0
      }
    });
  };

  if (loading || !settings) {
    return (
      <div className="flex justify-center py-20">
        <div className="w-8 h-8 border-2 border-sawah-cream border-t-transparent rounded-full animate-spin" />
      </div>
    );
  }

  return (
    <div className="max-w-4xl mx-auto space-y-8 pb-20">
      <header className="flex justify-between items-center">
        <div>
          <h1 className="text-4xl font-serif">Settings</h1>
          <p className="text-sawah-muted">Manage your business details and product catalog.</p>
        </div>
        <button 
          onClick={handleSave}
          disabled={saving}
          className="btn-primary flex items-center gap-2"
        >
          {saving ? (
            <div className="w-4 h-4 border-2 border-sawah-bg border-t-transparent rounded-full animate-spin" />
          ) : saveSuccess ? (
            <Check size={18} />
          ) : (
            <Save size={18} />
          )}
          {saveSuccess ? 'Saved!' : 'Save All Changes'}
        </button>
      </header>

      {error && (
        <div className="bg-sawah-warning/10 border border-sawah-warning/30 p-4 rounded-lg flex items-center gap-3 text-sawah-warning">
          <AlertCircle size={18} />
          <p className="text-xs font-medium">{error}</p>
        </div>
      )}

      <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
        {/* Business Info */}
        <section className="space-y-6">
          <div className="card space-y-4">
            <div className="flex items-center gap-2 text-sawah-muted border-b border-sawah-border pb-3 mb-2">
              <Store size={18} />
              <h3 className="text-xs font-bold uppercase tracking-widest">Business Info</h3>
            </div>
            <div>
              <label className="label">Business Name</label>
              <input 
                type="text" 
                className="input-field"
                value={settings.businessName}
                onChange={(e) => setSettings({ ...settings, businessName: e.target.value })}
              />
            </div>
            <div>
              <label className="label">Instagram Handle</label>
              <div className="relative">
                <Instagram className="absolute left-3 top-1/2 -translate-y-1/2 text-sawah-muted" size={14} />
                <input 
                  type="text" 
                  className="input-field pl-10"
                  value={
                    settings.instagramHandle
                      ? settings.instagramHandle.startsWith('@')
                        ? settings.instagramHandle
                        : `@${settings.instagramHandle}`
                      : ''
                  }
                  onChange={(e) => {
                    const val = e.target.value.replace(/^@+/, '');
                    setSettings({ ...settings, instagramHandle: val });
                  }}
                  placeholder="sawah.official"
                />
              </div>
            </div>
            <div className="grid grid-cols-2 gap-4 pt-2">
              <div>
                <label className="label">Default Unit Price</label>
                <input 
                  type="number"
                  min="0"
                  className="input-field"
                  value={settings.defaultUnitPrice}
                  onChange={(e) => {
                    const parsed = e.target.value === '' ? 0 : Math.max(0, Number(e.target.value));
                    setSettings({ ...settings, defaultUnitPrice: Number.isFinite(parsed) ? parsed : 0 });
                  }}
                />
              </div>
              <div>
                <label className="label">Default Delivery</label>
                <input 
                  type="number"
                  min="0"
                  className="input-field"
                  value={settings.defaultDeliveryCharge}
                  onChange={(e) => {
                    const parsed = e.target.value === '' ? 0 : Math.max(0, Number(e.target.value));
                    setSettings({ ...settings, defaultDeliveryCharge: Number.isFinite(parsed) ? parsed : 0 });
                  }}
                />
              </div>
            </div>
          </div>

          <div className="card space-y-4">
            <div className="flex items-center gap-2 text-sawah-muted border-b border-sawah-border pb-3 mb-2">
              <Box size={18} />
              <h3 className="text-xs font-bold uppercase tracking-widest">Frame Colors</h3>
            </div>
            <div className="flex gap-2">
              <input 
                type="text" 
                placeholder="Add frame color..." 
                className="input-field"
                value={newFrame}
                onChange={(e) => setNewFrame(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    e.preventDefault();
                    addItem('frame');
                  }
                }}
              />
              <button 
                type="button"
                onClick={() => addItem('frame')}
                className="p-2 bg-sawah-cream text-sawah-bg rounded-md hover:bg-sawah-cream-hover transition-colors"
              >
                <Plus size={20} />
              </button>
            </div>
            <div className="flex flex-wrap gap-2">
              {settings.frameColors.map((frame, idx) => (
                <div key={idx} className="flex items-center gap-2 bg-sawah-sidebar border border-sawah-border px-3 py-1.5 rounded-full text-sm">
                  <span>{frame}</span>
                  <button 
                    onClick={() => removeItem('frame', idx)}
                    className="text-sawah-muted hover:text-sawah-danger transition-colors"
                  >
                    <Trash2 size={12} />
                  </button>
                </div>
              ))}
            </div>
          </div>

          <div className="card space-y-4">
            <div className="flex items-center justify-between gap-2 text-sawah-muted border-b border-sawah-border pb-3 mb-2">
              <div className="flex items-center gap-2">
                <Check size={18} />
                <h3 className="text-xs font-bold uppercase tracking-widest">Packaging Items (Max 6)</h3>
              </div>
              <button 
                onClick={addPackagingItem}
                disabled={(settings.packagingItems?.length || 0) >= 6}
                className="text-sawah-cream hover:text-sawah-cream-hover disabled:text-sawah-muted bg-sawah-sidebar px-2 py-1 rounded text-[10px] font-bold uppercase transition-colors"
              >
                Add Item
              </button>
            </div>
            
            <div className="space-y-2">
              {(settings.packagingItems || []).map((item, idx) => (
                <div key={idx} className="flex gap-2 items-center">
                  <input 
                    type="text" 
                    className="input-field py-1 px-3 text-sm"
                    value={item}
                    onChange={(e) => updatePackagingItem(idx, e.target.value)}
                  />
                  <button 
                    onClick={() => removeItem('packaging', idx)}
                    className="p-2 text-sawah-muted hover:text-sawah-danger transition-colors"
                  >
                    <Trash2 size={16} />
                  </button>
                </div>
              ))}
              {(settings.packagingItems || []).length === 0 && (
                <p className="text-center text-xs text-sawah-muted py-4 italic">No packaging items defined.</p>
              )}
            </div>
          </div>
        </section>

        {/* Product Types & Costs */}
        <div className="space-y-8">
          <section className="card space-y-4">
            <div className="flex items-center gap-2 text-sawah-muted border-b border-sawah-border pb-3 mb-2">
              <Package size={18} />
              <h3 className="text-xs font-bold uppercase tracking-widest">Manage Products</h3>
            </div>
            <p className="text-xs text-sawah-muted italic">These items will appear in the "Product Type" dropdown when creating new orders.</p>
            
            <div className="flex gap-2">
              <input 
                type="text" 
                placeholder="e.g. A3 Canvas Print" 
                className="input-field"
                value={newProduct}
                onChange={(e) => setNewProduct(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    e.preventDefault();
                    addItem('product');
                  }
                }}
              />
              <button 
                type="button"
                onClick={() => addItem('product')}
                className="p-2 bg-sawah-cream text-sawah-bg rounded-md hover:bg-sawah-cream-hover transition-colors"
              >
                <Plus size={20} />
              </button>
            </div>

            <div className="space-y-4 mt-4">
              {settings.productTypes.map((product, idx) => (
                <motion.div 
                  layout
                  key={`${product}-${idx}`}
                  className="space-y-2"
                >
                  <div className="flex items-center justify-between p-3 bg-sawah-sidebar border border-sawah-border rounded-md group">
                    <span className="font-medium text-sm">{product}</span>
                    <button 
                      type="button"
                      onClick={() => removeItem('product', idx)}
                      aria-label={`Remove product type ${product}`}
                      className="text-sawah-muted hover:text-sawah-danger transition-colors opacity-100 sm:opacity-0 sm:group-hover:opacity-100"
                    >
                      <Trash2 size={16} />
                    </button>
                  </div>
                  <div className="flex items-center gap-3 pl-2">
                    <label className="text-[10px] font-bold text-sawah-muted uppercase w-20">Cost (৳)</label>
                    <input 
                      type="number"
                      min="0"
                      className="input-field py-1 px-3 text-sm w-32"
                      value={settings.productCosts?.[product] || 0}
                      onChange={(e) => updateProductCost(product, e.target.value)}
                      placeholder="Cost Price"
                    />
                  </div>
                </motion.div>
              ))}
            </div>
          </section>
        </div>
      </div>
    </div>
  );
}
