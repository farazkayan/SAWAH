import { Order, AdminSettings } from '../types';
import { formatDate } from '../lib/utils';
import { calculateMonthlyFinancials } from '../lib/finance';
import { 
  Package, 
  Clock, 
  CheckCircle2, 
  XCircle, 
  TrendingUp, 
  Calendar,
  ArrowRight,
  DollarSign,
  PlusCircle,
  TrendingDown
} from 'lucide-react';
import { motion } from 'motion/react';
import {
  calculateTotalBalanceOwed,
  getLocalMonthKey,
  isActiveOrderStatus,
  isCompletedOrderStatus,
} from '../lib/order-analytics';

interface DashboardProps {
  orders: Order[];
  settings: AdminSettings | null;
  onOrderClick: (order: Order) => void;
  onPageChange: (page: any) => void;
}

export function Dashboard({ orders, settings, onOrderClick, onPageChange }: DashboardProps) {
  const currentMonth = getLocalMonthKey();
  const { monthlyRevenue, monthlyNetProfit } = calculateMonthlyFinancials(
    orders,
    settings,
    currentMonth
  );

  const stats = [
    { 
      label: 'Total Orders', 
      value: orders.length, 
      icon: Package, 
      color: 'text-sawah-cream',
      bg: 'bg-sawah-sidebar'
    },
    { 
      label: 'Net Profit (Month)', 
      value: `৳${monthlyNetProfit.toLocaleString()}`, 
      icon: TrendingUp, 
      color: 'text-sawah-success',
      bg: 'bg-sawah-success/10'
    },
    { 
      label: 'Completed', 
      value: orders.filter(o => isCompletedOrderStatus(o.status)).length, 
      icon: CheckCircle2, 
      color: 'text-sawah-success',
      bg: 'bg-sawah-success/10'
    },
    { 
      label: 'Pending', 
      value: orders.filter(o => isActiveOrderStatus(o.status)).length, 
      icon: Clock, 
      color: 'text-sawah-warning',
      bg: 'bg-sawah-warning/10'
    },
    { 
      label: 'Balance Owed', 
      value: `৳${calculateTotalBalanceOwed(orders).toLocaleString()}`, 
      icon: DollarSign, 
      color: 'text-sawah-warning',
      bg: 'bg-sawah-warning/10'
    },
    { 
      label: 'This Month (Orders)', 
      value: orders.filter(o => {
        const date = new Date(o.createdAt);
        const now = new Date();
        return date.getMonth() === now.getMonth() && date.getFullYear() === now.getFullYear();
      }).length, 
      icon: Calendar, 
      color: 'text-sawah-cream',
      bg: 'bg-sawah-sidebar'
    },
  ];

  const recentOrders = orders.slice(0, 10);

  if (orders.length === 0) {
    return (
      <div className="min-h-[80vh] flex flex-col items-center justify-center text-center p-8 space-y-6">
        <div className="w-24 h-24 bg-sawah-card rounded-full flex items-center justify-center text-sawah-muted">
          <Package size={48} />
        </div>
        <div>
          <h1 className="text-4xl font-serif mb-4">Assalamu Alaikum 🌿</h1>
          <p className="text-sawah-muted max-w-md mx-auto">
            No orders yet — create your first one! Every great brand starts with a single sincere step, in shaa Allah.
          </p>
        </div>
        <button 
          onClick={() => onPageChange('new-order')}
          className="btn-primary flex items-center gap-2"
        >
          <PlusCircle size={18} />
          Create First Order
        </button>
      </div>
    );
  }

  return (
    <div className="space-y-8 pb-12">
      <header className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h1 className="text-4xl font-serif mb-2">Assalamu Alaikum 🌿</h1>
          <p className="text-sawah-muted">Here's what's happening with Sawah today.</p>
        </div>
        <button 
          onClick={() => onPageChange('new-order')}
          className="btn-primary flex items-center gap-2 self-start"
        >
          <Package size={18} />
          New Order
        </button>
      </header>

      {/* Stats Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6 gap-4">
        {stats.map((stat, idx) => (
          <motion.div 
            key={stat.label}
            initial={{ opacity: 0, scale: 0.9 }}
            animate={{ opacity: 1, scale: 1 }}
            transition={{ delay: idx * 0.05 }}
            className={`card flex flex-col gap-3 group hover:border-sawah-cream/30 transition-all`}
          >
            <div className={`w-10 h-10 rounded-lg ${stat.bg} flex items-center justify-center ${stat.color}`}>
              <stat.icon size={22} />
            </div>
            <div>
              <p className="text-xs text-sawah-muted font-medium uppercase tracking-wider mb-1">{stat.label}</p>
              <h3 className="text-2xl font-bold">{stat.value}</h3>
            </div>
          </motion.div>
        ))}
      </div>

      {/* Monthly Revenue Chart */}
      <motion.div 
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        className="card space-y-6"
      >
        <div className="flex items-center justify-between border-b border-sawah-border pb-4">
          <h3 className="text-xl font-serif">Revenue Overview — Last 6 Months</h3>
          <span className="text-[10px] uppercase font-bold tracking-widest text-sawah-muted flex items-center gap-2">
            <TrendingUp size={12} />
            Growth Trend
          </span>
        </div>

        <div className="pt-4 h-48 flex items-end justify-between px-4 sm:px-12 gap-2 sm:gap-4">
          {(() => {
            const now = new Date();
            const last6Months = Array.from({ length: 6 }, (_, i) => {
              const d = new Date(now.getFullYear(), now.getMonth() - (5 - i), 1);
              return { 
                month: d.toLocaleString('default', { month: 'short' }), 
                monthIndex: d.getMonth(),
                year: d.getFullYear(), 
                revenue: 0 
              };
            });

            orders.filter(o => isCompletedOrderStatus(o.status)).forEach(o => {
              const d = new Date(o.createdAt);
              const idx = last6Months.findIndex(m => m.monthIndex === d.getMonth() && m.year === d.getFullYear());
              if (idx !== -1) last6Months[idx].revenue += o.grandTotal;
            });

            const maxRevenue = Math.max(...last6Months.map(m => m.revenue), 1000);

            return last6Months.map((m, i) => (
              <div key={`${m.year}-${m.monthIndex}`} className="flex-1 flex flex-col items-center gap-3">
                <div className="relative w-full group">
                  <div className="opacity-0 group-hover:opacity-100 absolute -top-8 left-1/2 -translate-x-1/2 bg-sawah-card border border-sawah-border px-2 py-1 rounded text-[10px] font-mono whitespace-nowrap z-10 transition-opacity">
                    ৳{m.revenue.toLocaleString()}
                  </div>
                  <motion.div 
                    initial={{ height: 0 }}
                    animate={{ height: `${(m.revenue / maxRevenue) * 120}px` }}
                    transition={{ delay: 0.3 + (i * 0.1), duration: 0.8, ease: "easeOut" }}
                    className="w-full max-w-[40px] mx-auto bg-sawah-cream/80 hover:bg-sawah-cream rounded-t-sm transition-colors cursor-pointer"
                  />
                </div>
                <div className="text-[10px] font-bold uppercase tracking-tighter text-sawah-muted">
                  {m.month}
                </div>
              </div>
            ));
          })()}
        </div>

        {orders.filter(o => isCompletedOrderStatus(o.status)).length === 0 && (
          <div className="text-center pb-4 text-sawah-muted italic text-xs">
            No revenue data yet. Start completing orders to see trends. 🌿
          </div>
        )}
      </motion.div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
        {/* Today's Orders & Recent Orders */}
        <div className="lg:col-span-2 space-y-8">
          {/* Today's Orders */}
          <div className="card overflow-hidden p-0 border-sawah-cream/30 border-2">
            <div className="p-6 border-b border-sawah-border flex items-center justify-between bg-sawah-cream/5">
              <div className="flex items-center gap-3">
                <div className="w-2 h-2 rounded-full bg-sawah-success animate-pulse" />
                <h3 className="text-xl font-serif">Today's Orders</h3>
              </div>
              <span className="text-xs font-bold text-sawah-cream bg-sawah-sidebar px-2 py-1 rounded">
                {orders.filter(o => {
                  const d = new Date(o.createdAt);
                  const today = new Date();
                  return d.getDate() === today.getDate() && 
                         d.getMonth() === today.getMonth() && 
                         d.getFullYear() === today.getFullYear();
                }).length} New
              </span>
            </div>
            <div className="overflow-x-auto">
              {(() => {
                const todayOrders = orders.filter(o => {
                  const d = new Date(o.createdAt);
                  const today = new Date();
                  return d.getDate() === today.getDate() && 
                         d.getMonth() === today.getMonth() && 
                         d.getFullYear() === today.getFullYear();
                });

                return todayOrders.length > 0 ? (
                  <table className="w-full text-left text-sm">
                    <tbody className="divide-y divide-sawah-border">
                      {todayOrders.map((order) => (
                        <tr 
                          key={order.id} 
                          className="hover:bg-sawah-sidebar/50 cursor-pointer transition-colors"
                          onClick={() => onOrderClick(order)}
                        >
                          <td className="px-6 py-4 font-mono text-[10px]">{order.id}</td>
                          <td className="px-6 py-4 font-medium">{order.customerName}</td>
                          <td className="px-6 py-4 text-sawah-muted">{order.productType}</td>
                          <td className="px-6 py-4 font-bold text-sawah-cream">৳{order.grandTotal}</td>
                          <td className="px-6 py-4 text-right">
                            <ArrowRight size={14} className="inline text-sawah-muted" />
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                ) : (
                  <div className="px-6 py-12 text-center text-sawah-muted italic text-xs">
                    No orders recorded yet today. Check back later! 🌿
                  </div>
                );
              })()}
            </div>
          </div>

          {/* Recent Orders Table */}
          <div className="card overflow-hidden p-0">
          <div className="p-6 border-b border-sawah-border flex items-center justify-between">
            <h3 className="text-xl font-serif">Recent Orders</h3>
            <button 
              onClick={() => onPageChange('all-orders')}
              className="text-xs text-sawah-muted hover:text-sawah-cream flex items-center gap-1 transition-colors"
            >
              View all <ArrowRight size={12} />
            </button>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="bg-sawah-sidebar text-sawah-muted uppercase text-[10px] tracking-widest font-semibold font-sans">
                <tr>
                  <th className="px-6 py-4">ID</th>
                  <th className="px-6 py-4">Customer</th>
                  <th className="px-6 py-4">Product</th>
                  <th className="px-6 py-4">Total</th>
                  <th className="px-6 py-4">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-sawah-border">
                {recentOrders.length > 0 ? (
                  recentOrders.map((order) => (
                    <tr 
                      key={order.id} 
                      className="hover:bg-sawah-sidebar/50 cursor-pointer transition-colors"
                      onClick={() => onOrderClick(order)}
                    >
                      <td className="px-6 py-4">
                        <span className="font-mono bg-sawah-sidebar px-1.5 py-0.5 rounded text-[10px] text-sawah-cream border border-sawah-border/50">
                          {order.id}
                        </span>
                      </td>
                      <td className="px-6 py-4">{order.customerName}</td>
                      <td className="px-6 py-4 max-w-[150px] truncate">{order.productType}</td>
                      <td className="px-6 py-4 font-semibold">৳{order.grandTotal}</td>
                      <td className="px-6 py-4">
                        <span className={`
                          px-2 py-1 rounded-full text-[10px] font-bold uppercase tracking-tighter
                          ${isCompletedOrderStatus(order.status) ? 'bg-sawah-success/20 text-sawah-success' : ''}
                          ${order.status === 'Pending' ? 'bg-sawah-warning/20 text-sawah-warning' : ''}
                          ${order.status === 'Confirmed' ? 'bg-blue-500/20 text-blue-400' : ''}
                          ${order.status === 'Processing' ? 'bg-indigo-500/20 text-indigo-400' : ''}
                          ${['Cancelled', 'Refunded'].includes(order.status) ? 'bg-sawah-danger/20 text-sawah-danger' : ''}
                          ${order.status === 'Shipped' ? 'bg-purple-500/20 text-purple-400' : ''}
                          ${order.status === 'Out for Delivery' ? 'bg-amber-500/20 text-amber-300' : ''}
                        `}>
                          {order.status}
                        </span>
                      </td>
                    </tr>
                  ))
                ) : (
                  <tr key="empty">
                    <td colSpan={5} className="px-6 py-12 text-center text-sawah-muted italic text-xs">
                      No orders yet. Every great brand starts with the first one, in shaa Allah. 🌿
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>
      </div>

      <div className="space-y-8">
          <div className="card">
            <h3 className="text-xl font-serif mb-6">Status Breakdown</h3>
            <div className="space-y-4">
              {['Pending', 'Confirmed', 'Processing', 'Shipped', 'Out for Delivery', 'Delivered', 'Completed', 'Cancelled', 'Refunded']
                .filter((status) => ['Pending', 'Processing', 'Shipped', 'Completed', 'Cancelled'].includes(status) || orders.some(o => o.status === status))
                .map((status) => {
                const count = orders.filter(o => o.status === status).length;
                const percentage = orders.length > 0 ? (count / orders.length) * 100 : 0;
                let colorClass = 'bg-sawah-warning';
                if (isCompletedOrderStatus(status)) colorClass = 'bg-sawah-success';
                if (status === 'Cancelled' || status === 'Refunded') colorClass = 'bg-sawah-danger';
                if (status === 'Confirmed') colorClass = 'bg-blue-400';
                if (status === 'Processing') colorClass = 'bg-indigo-400';
                if (status === 'Shipped') colorClass = 'bg-purple-400';
                if (status === 'Out for Delivery') colorClass = 'bg-amber-300';

                return (
                  <div key={status}>
                    <div className="flex justify-between text-xs mb-1">
                      <span className="text-sawah-muted font-medium">{status}</span>
                      <span className="font-bold">{count}</span>
                    </div>
                    <div className="h-1.5 bg-sawah-bg rounded-full overflow-hidden">
                      <motion.div 
                        initial={{ width: 0 }}
                        animate={{ width: `${percentage}%` }}
                        className={`h-full ${colorClass}`}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          <div className="card">
            <h3 className="text-xl font-serif mb-6">Latest Activity</h3>
            <div className="space-y-4">
              {orders.slice(0, 5).map((order) => (
                <div key={order.id} className="flex gap-3 text-xs">
                  <div className="w-2 h-2 rounded-full bg-sawah-cream mt-1.5 flex-shrink-0" />
                  <div>
                    <p className="text-sawah-cream">
                      Order <span className="font-mono font-bold">{order.id}</span> was added for <span className="font-bold">{order.customerName}</span>
                    </p>
                    <p className="text-sawah-muted text-[10px] mt-1">
                      {formatDate(order.createdAt)}
                    </p>
                  </div>
                </div>
              ))}
              {orders.length === 0 && (
                <p className="text-sawah-muted text-center italic py-4">No recent activity.</p>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
