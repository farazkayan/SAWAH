/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useState, useEffect } from 'react';
import { AuthProvider, useAuth } from './lib/AuthContext';
import { ThemeProvider } from './contexts/ThemeContext';
import { Login } from './components/Login';
import { Sidebar } from './components/Sidebar';
import { Dashboard } from './components/Dashboard';
import { NewOrder } from './components/NewOrder';
import { AllOrders } from './components/AllOrders';
import { Settings } from './components/Settings';
import { Finance } from './components/Finance';
import { OrderDetail } from './components/OrderDetail';
import { EditOrder } from './components/EditOrder';
import { ToastContainer } from './components/Toast';
import { ErrorBoundary } from './components/ErrorBoundary';
import { ProductsList } from './components/catalog/ProductsList';
import { ProductEditor } from './components/catalog/ProductEditor';
import { CollectionsList } from './components/catalog/CollectionsList';
import { CollectionEditor } from './components/catalog/CollectionEditor';
import { GoogleMerchant } from './components/GoogleMerchant';
import { Order, AdminSettings } from './types';
import { subscribeToOrders } from './lib/orders';
import { subscribeToSettings } from './lib/settings';
import { motion, AnimatePresence } from 'motion/react';
import { StagedProduct } from './lib/yaml-importer/types';
import {
  isActiveOrderStatus,
  isCancelledOrRefundedStatus,
  isCompletedOrderStatus,
} from './lib/order-analytics';

type Page = 
  | 'dashboard' 
  | 'new-order' 
  | 'all-orders' 
  | 'pending' 
  | 'completed' 
  | 'cancelled' 
  | 'settings' 
  | 'finance'
  | 'products'
  | 'product-new'
  | 'product-edit'
  | 'collections'
  | 'collection-new'
  | 'collection-edit'
  | 'google-merchant';

function AppContent() {
  const { user, loading } = useAuth();
  const [currentPage, setCurrentPage] = useState<Page>('dashboard');
  const [orders, setOrders] = useState<Order[]>([]);
  const [settings, setSettings] = useState<AdminSettings | null>(null);
  const [selectedOrder, setSelectedOrder] = useState<Order | null>(null);
  const [editingOrder, setEditingOrder] = useState<Order | null>(null);
  const [selectedProductId, setSelectedProductId] = useState<string | undefined>(undefined);
  const [selectedCollectionId, setSelectedCollectionId] = useState<string | undefined>(undefined);
  const [stagedQueue, setStagedQueue] = useState<StagedProduct[]>([]);
  const [stagedIndex, setStagedIndex] = useState<number>(0);
  const [savedStagedIds, setSavedStagedIds] = useState<string[]>([]);

  const handleImportProducts = (items: StagedProduct[]) => {
    setStagedQueue(items);
    setStagedIndex(0);
    setSavedStagedIds([]);
    setSelectedProductId(undefined);
    setCurrentPage('product-new');
  };

  useEffect(() => {
    if (user) {
      const unsubscribe = subscribeToOrders((data) => {
        setOrders(data);
      });
      const unsubSettings = subscribeToSettings(setSettings);
      return () => {
        unsubscribe();
        unsubSettings();
      };
    }
  }, [user]);

  // Update selected order details when orders list changes
  useEffect(() => {
    if (selectedOrder) {
      const updated = orders.find(o => o.id === selectedOrder.id);
      if (updated && JSON.stringify(updated) !== JSON.stringify(selectedOrder)) {
        setSelectedOrder(updated);
      }
    }
  }, [orders, selectedOrder]);

  // Keyboard shortcut: Press N for new order with robust undefined and modifier checks
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      // Guard against synthetic or undefined event or key
      if (!e || typeof e.key !== 'string') return;

      // Do not trigger while unauthenticated or while modals are open
      if (!user || selectedOrder || editingOrder) return;

      // Don't trigger if modifier keys (Ctrl, Alt, Meta) are held
      if (e.ctrlKey || e.metaKey || e.altKey) return;

      // Don't trigger if any input/textarea/select or contenteditable is focused
      const activeElement = document.activeElement;
      const isInputFocused =
        activeElement instanceof HTMLInputElement ||
        activeElement instanceof HTMLTextAreaElement ||
        activeElement instanceof HTMLSelectElement ||
        (activeElement instanceof HTMLElement && activeElement.isContentEditable);

      if (e.key.toLowerCase() === 'n' && !isInputFocused) {
        setCurrentPage('new-order');
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [user, selectedOrder, editingOrder]);

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-sawah-bg">
        <div className="w-12 h-12 border-4 border-sawah-cream border-t-transparent rounded-full animate-spin"></div>
      </div>
    );
  }

  if (!user) {
    return <Login />;
  }

  return (
    <div className="flex min-h-screen bg-sawah-bg text-sawah-cream overflow-hidden">
      <Sidebar currentPage={currentPage} onPageChange={setCurrentPage} />
      
      <main className="flex-1 overflow-y-auto h-screen p-4 md:p-8 no-scrollbar">
        <ErrorBoundary key={currentPage} fallbackTitle={`Error Loading ${currentPage} Section`}>
          <AnimatePresence mode="wait">
            <motion.div
              key={currentPage}
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -10 }}
              transition={{ duration: 0.2 }}
            >
              {currentPage === 'dashboard' && (
                <Dashboard 
                  orders={orders} 
                  settings={settings} 
                  onOrderClick={setSelectedOrder} 
                  onPageChange={setCurrentPage} 
                />
              )}
              {currentPage === 'new-order' && (
                <NewOrder onSuccess={() => setCurrentPage('all-orders')} />
              )}
              {currentPage === 'all-orders' && (
                <AllOrders 
                  orders={orders} 
                  onOrderClick={setSelectedOrder} 
                  title="All Orders"
                />
              )}
              {currentPage === 'pending' && (
                <AllOrders 
                  orders={orders.filter(o => isActiveOrderStatus(o.status))} 
                  onOrderClick={setSelectedOrder}
                  title="Pending Orders"
                  showUrgency
                />
              )}
              {currentPage === 'completed' && (
                <AllOrders 
                  orders={orders.filter(o => isCompletedOrderStatus(o.status))} 
                  onOrderClick={setSelectedOrder}
                  title="Completed Orders"
                  showStats
                />
              )}
              {currentPage === 'cancelled' && (
                <AllOrders 
                  orders={orders.filter(o => isCancelledOrRefundedStatus(o.status))} 
                  onOrderClick={setSelectedOrder}
                  title="Cancelled Orders"
                />
              )}
              {currentPage === 'settings' && (
                <Settings />
              )}
              {currentPage === 'finance' && (
                <Finance onPageChange={(page) => setCurrentPage(page as Page)} />
              )}
              {currentPage === 'products' && (
                <ProductsList
                  onEditProduct={(p) => {
                    setSelectedProductId(p.id);
                    setCurrentPage('product-edit');
                  }}
                  onNewProduct={() => {
                    setSelectedProductId(undefined);
                    setCurrentPage('product-new');
                  }}
                  onImportProducts={handleImportProducts}
                />
              )}
              {(currentPage === 'product-new' || currentPage === 'product-edit') && (
                <ProductEditor
                  productId={selectedProductId}
                  onBack={() => setCurrentPage('products')}
                  onSaved={() => {
                    if (stagedQueue.length > 0 && stagedIndex < stagedQueue.length - 1) {
                      setStagedIndex((prev) => prev + 1);
                    } else {
                      setCurrentPage('products');
                    }
                  }}
                  stagedQueue={stagedQueue}
                  stagedIndex={stagedIndex}
                  onSelectStagedIndex={setStagedIndex}
                  onClearStagedQueue={() => {
                    setStagedQueue([]);
                    setStagedIndex(0);
                    setSavedStagedIds([]);
                  }}
                  onStagedProductSaved={(stagedId, savedProd) => {
                    setSavedStagedIds((prev) => [...prev, stagedId, savedProd.slug, savedProd.id]);
                  }}
                  savedStagedIds={savedStagedIds}
                  onImportProducts={handleImportProducts}
                />
              )}
              {currentPage === 'collections' && (
                <CollectionsList
                  onEditCollection={(c) => {
                    setSelectedCollectionId(c.id);
                    setCurrentPage('collection-edit');
                  }}
                  onNewCollection={() => {
                    setSelectedCollectionId(undefined);
                    setCurrentPage('collection-new');
                  }}
                />
              )}
              {(currentPage === 'collection-new' || currentPage === 'collection-edit') && (
                <CollectionEditor
                  collectionId={selectedCollectionId}
                  onBack={() => setCurrentPage('collections')}
                  onSaved={() => setCurrentPage('collections')}
                />
              )}
              {currentPage === 'google-merchant' && <GoogleMerchant />}
            </motion.div>
          </AnimatePresence>
        </ErrorBoundary>
      </main>

      {selectedOrder && (
        <OrderDetail 
          order={selectedOrder} 
          isEditing={Boolean(editingOrder)}
          onClose={() => setSelectedOrder(null)} 
          onEdit={(order) => { setEditingOrder(order); }}
        />
      )}

      <AnimatePresence>
        {editingOrder && (
          <EditOrder 
            order={editingOrder} 
            onClose={() => setEditingOrder(null)}
            onSuccess={() => {
              setEditingOrder(null);
            }}
          />
        )}
      </AnimatePresence>

      <ToastContainer />
    </div>
  );
}

export default function App() {
  return (
    <ErrorBoundary fallbackTitle="Admin Dashboard Application Error">
      <ThemeProvider>
        <AuthProvider>
          <AppContent />
        </AuthProvider>
      </ThemeProvider>
    </ErrorBoundary>
  );
}
