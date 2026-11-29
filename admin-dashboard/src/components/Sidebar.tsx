import { 
  LayoutDashboard, 
  PlusCircle, 
  ListOrdered, 
  Clock, 
  CheckCircle2, 
  XCircle, 
  Settings, 
  LogOut,
  Leaf,
  Menu,
  X,
  Sun,
  Moon,
  TrendingUp,
  Package,
  Layers,
  ChevronDown,
  ChevronRight,
  FolderTree,
  ExternalLink,
  Store
} from 'lucide-react';
import { useAuth } from '../lib/AuthContext';
import { useTheme } from '../contexts/ThemeContext';
import { useState, useEffect } from 'react';

interface SidebarProps {
  currentPage: string;
  onPageChange: (page: any) => void;
}

export function Sidebar({ currentPage, onPageChange }: SidebarProps) {
  const { logout, user } = useAuth();
  const { theme, toggleTheme } = useTheme();
  const [isOpen, setIsOpen] = useState(false);

  const isCatalogActive =
    currentPage === 'products' ||
    currentPage === 'product-new' ||
    currentPage === 'product-edit' ||
    currentPage === 'collections' ||
    currentPage === 'collection-new' ||
    currentPage === 'collection-edit';

  const [catalogExpanded, setCatalogExpanded] = useState(isCatalogActive);

  useEffect(() => {
    if (isCatalogActive) {
      setCatalogExpanded(true);
    }
  }, [isCatalogActive]);

  const orderMenuItems = [
    { id: 'dashboard', label: 'Dashboard', icon: LayoutDashboard },
    { id: 'new-order', label: 'New Order', icon: PlusCircle },
    { id: 'all-orders', label: 'All Orders', icon: ListOrdered },
    { id: 'pending', label: 'Pending', icon: Clock },
    { id: 'completed', label: 'Completed', icon: CheckCircle2 },
    { id: 'cancelled', label: 'Cancelled', icon: XCircle },
  ];

  const handleNav = (id: string) => {
    onPageChange(id);
    setIsOpen(false);
  };

  return (
    <>
      {/* Mobile Toggle */}
      <button 
        className="md:hidden fixed top-4 right-4 z-50 p-2 bg-sawah-card border border-sawah-border rounded-md text-sawah-cream"
        onClick={() => setIsOpen(!isOpen)}
      >
        {isOpen ? <X size={20} /> : <Menu size={20} />}
      </button>

      {/* Sidebar Overlay */}
      {isOpen && (
        <div 
          className="md:hidden fixed inset-0 bg-black/50 z-40"
          onClick={() => setIsOpen(false)}
        />
      )}

      <aside className={`
        fixed md:relative inset-y-0 left-0 z-40 w-64 bg-sawah-sidebar border-r border-sawah-border flex flex-col transition-transform duration-300 transform
        ${isOpen ? 'translate-x-0' : '-translate-x-full md:translate-x-0'}
      `}>
        <div className="p-8 border-b border-sawah-border">
          <div className="flex items-center gap-3 mb-2">
            <Leaf className="w-6 h-6 text-sawah-cream" />
            <h2 className="text-2xl font-serif tracking-widest uppercase">Sawah</h2>
          </div>
          <p className="text-[10px] text-sawah-muted tracking-widest uppercase italic">Order Management</p>
        </div>

        <nav className="flex-1 py-6 overflow-y-auto no-scrollbar">
          <ul className="space-y-1 px-4">
            {orderMenuItems.map((item) => (
              <li key={item.id}>
                <button
                  onClick={() => handleNav(item.id)}
                  className={`
                    w-full flex items-center gap-3 px-4 py-3 rounded-md transition-all text-sm font-medium
                    ${currentPage === item.id 
                      ? 'bg-sawah-cream text-sawah-bg shadow-lg' 
                      : 'text-sawah-muted hover:text-sawah-cream hover:bg-sawah-card'}
                  `}
                >
                  <item.icon size={18} />
                  {item.label}
                </button>
              </li>
            ))}

            {/* Finance */}
            <li>
              <button
                onClick={() => handleNav('finance')}
                className={`
                  w-full flex items-center gap-3 px-4 py-3 rounded-md transition-all text-sm font-medium
                  ${currentPage === 'finance' 
                    ? 'bg-sawah-cream text-sawah-bg shadow-lg' 
                    : 'text-sawah-muted hover:text-sawah-cream hover:bg-sawah-card'}
                `}
              >
                <TrendingUp size={18} />
                Finance
              </button>
            </li>

            {/* Expandable Catalog Section */}
            <li className="pt-2">
              <button
                onClick={() => {
                  setCatalogExpanded(!catalogExpanded);
                  if (!catalogExpanded && !isCatalogActive) {
                    handleNav('products');
                  }
                }}
                className={`
                  w-full flex items-center justify-between px-4 py-3 rounded-md transition-all text-sm font-medium
                  ${isCatalogActive
                    ? 'text-sawah-cream bg-sawah-card'
                    : 'text-sawah-muted hover:text-sawah-cream hover:bg-sawah-card'}
                `}
              >
                <div className="flex items-center gap-3">
                  <FolderTree size={18} />
                  <span>Catalog</span>
                </div>
                {catalogExpanded ? <ChevronDown size={16} /> : <ChevronRight size={16} />}
              </button>

              {catalogExpanded && (
                <ul className="pl-6 pr-2 pt-1 pb-1 space-y-1">
                  <li>
                    <button
                      onClick={() => handleNav('products')}
                      className={`
                        w-full flex items-center gap-2.5 px-3 py-2 rounded text-xs transition-all font-medium
                        ${currentPage === 'products' || currentPage === 'product-new' || currentPage === 'product-edit'
                          ? 'bg-sawah-cream text-sawah-bg font-semibold shadow-xs'
                          : 'text-sawah-muted hover:text-sawah-cream hover:bg-sawah-sidebar/60'}
                      `}
                    >
                      <Package size={14} />
                      <span>Products</span>
                    </button>
                  </li>
                  <li>
                    <button
                      onClick={() => handleNav('collections')}
                      className={`
                        w-full flex items-center gap-2.5 px-3 py-2 rounded text-xs transition-all font-medium
                        ${currentPage === 'collections' || currentPage === 'collection-new' || currentPage === 'collection-edit'
                          ? 'bg-sawah-cream text-sawah-bg font-semibold shadow-xs'
                          : 'text-sawah-muted hover:text-sawah-cream hover:bg-sawah-sidebar/60'}
                      `}
                    >
                      <Layers size={14} />
                      <span>Collections</span>
                    </button>
                  </li>
                </ul>
              )}
            </li>

            {/* Google Merchant Center */}
            <li className="pt-1">
              <button
                onClick={() => handleNav('google-merchant')}
                className={`
                  w-full flex items-center gap-3 px-4 py-3 rounded-md transition-all text-sm font-medium
                  ${currentPage === 'google-merchant'
                    ? 'bg-sawah-cream text-sawah-bg shadow-lg'
                    : 'text-sawah-muted hover:text-sawah-cream hover:bg-sawah-card'}
                `}
              >
                <Store size={18} />
                Google Merchant
              </button>
            </li>
          </ul>

          <div className="mt-8 px-4">
            <div className="h-px bg-sawah-border mb-6 mx-4" />
            <ul className="space-y-1">
              <li>
                <a
                  href="/"
                  className="w-full flex items-center gap-3 px-4 py-3 rounded-md text-sawah-muted hover:text-sawah-cream hover:bg-sawah-card transition-all text-sm font-medium"
                >
                  <ExternalLink size={18} />
                  View Storefront
                </a>
              </li>
              <li>
                <button
                  onClick={() => handleNav('settings')}
                  className={`
                    w-full flex items-center gap-3 px-4 py-3 rounded-md transition-all text-sm font-medium
                    ${currentPage === 'settings' 
                      ? 'bg-sawah-cream text-sawah-bg' 
                      : 'text-sawah-muted hover:text-sawah-cream hover:bg-sawah-card'}
                  `}
                >
                  <Settings size={18} />
                  Settings
                </button>
              </li>
              <li>
                <button
                  onClick={toggleTheme}
                  className="w-full flex items-center gap-3 px-4 py-3 rounded-md text-sawah-muted hover:text-sawah-cream hover:bg-sawah-card transition-all text-sm font-medium"
                >
                  {theme === 'dark' ? <Sun size={18} /> : <Moon size={18} />}
                  {theme === 'dark' ? 'Light Mode' : 'Dark Mode'}
                </button>
              </li>
              <li>
                <button
                  onClick={logout}
                  className="w-full flex items-center gap-3 px-4 py-3 rounded-md text-sawah-muted hover:text-sawah-danger hover:bg-sawah-danger/10 transition-all text-sm font-medium"
                >
                  <LogOut size={18} />
                  Logout
                </button>
              </li>
            </ul>
          </div>
        </nav>

        <div className="p-6 bg-sawah-card/30 border-t border-sawah-border">
          <div className="flex items-center gap-3">
            <div className="w-8 h-8 rounded-full bg-sawah-cream flex items-center justify-center text-sawah-bg font-bold text-xs uppercase">
              {user?.email?.charAt(0)}
            </div>
            <div className="overflow-hidden">
              <p className="text-xs font-semibold truncate text-sawah-cream">{user?.email}</p>
              <p className="text-[10px] text-sawah-muted uppercase tracking-tighter">Admin Account</p>
            </div>
          </div>
        </div>
      </aside>
    </>
  );
}
