import { useState, useMemo, useEffect, FormEvent, MouseEvent } from 'react';
import { Order, OrderStatus } from '../types';
import { formatDate } from '../lib/utils';
import * as XLSX from 'xlsx';
import { 
  Search, 
  Filter, 
  Printer, 
  Ban, 
  Eye, 
  ChevronLeft, 
  ChevronRight,
  TrendingUp,
  Package,
  Calendar,
  X,
  Download
} from 'lucide-react';
import { updateOrderStatus } from '../lib/orders';
import {
  calculateAverageOrderValue,
  calculateTotalRevenue,
  escapeCsvCell,
  parseLocalDateEndMs,
  parseLocalDateStartMs,
} from '../lib/order-analytics';

import { toast } from '../lib/toast';

interface AllOrdersProps {
  orders: Order[];
  onOrderClick: (order: Order) => void;
  title: string;
  showUrgency?: boolean;
  showStats?: boolean;
}

function CancelConfirmButton({ onConfirm, orderId }: { onConfirm: (e: MouseEvent) => void, orderId: string }) {
  const [isConfirming, setIsConfirming] = useState(false);

  if (isConfirming) {
    return (
      <div className="flex items-center gap-1 animate-in fade-in slide-in-from-right-1">
        <button 
          onClick={(e) => { e.stopPropagation(); onConfirm(e); setIsConfirming(false); }}
          className="bg-sawah-danger text-white text-[9px] font-bold uppercase px-2 py-1 rounded hover:bg-red-600 transition-colors"
          aria-label={`Confirm cancel order ${orderId}`}
        >
          Cancel Order
        </button>
        <button 
          onClick={(e) => { e.stopPropagation(); setIsConfirming(false); }}
          className="text-sawah-muted hover:text-sawah-cream p-1"
          aria-label="Dismiss cancel confirmation"
        >
          <X size={12} />
        </button>
      </div>
    );
  }

  return (
    <button 
      onClick={(e) => { e.stopPropagation(); setIsConfirming(true); }}
      className="p-1.5 hover:bg-sawah-card rounded transition-colors text-sawah-muted hover:text-sawah-danger"
      title="Cancel Order"
      aria-label={`Cancel order ${orderId}`}
    >
      <Ban size={14} />
    </button>
  );
}

export function AllOrders({ orders, onOrderClick, title, showUrgency, showStats }: AllOrdersProps) {
  const [searchTerm, setSearchTerm] = useState('');
  const [statusFilter, setStatusFilter] = useState('All');
  const [page, setPage] = useState(1);
  const [dateRange, setDateRange] = useState({ start: '', end: '' });
  const itemsPerPage = 10;

  useEffect(() => {
    setPage(1);
  }, [searchTerm, statusFilter, dateRange.start, dateRange.end]);

  const filteredOrders = useMemo(() => {
    const startMs = parseLocalDateStartMs(dateRange.start);
    const endMs = parseLocalDateEndMs(dateRange.end);

    return orders.filter(order => {
      const matchesSearch = 
        (order.customerName?.toLowerCase() || '').includes(searchTerm.toLowerCase()) ||
        (order.phone || '').includes(searchTerm) ||
        (order.id?.toLowerCase() || '').includes(searchTerm.toLowerCase());
      
      const matchesStatus = statusFilter === 'All' || order.status === statusFilter;

      let matchesDate = true;
      if (startMs !== null) {
        matchesDate = matchesDate && order.createdAt >= startMs;
      }
      if (endMs !== null) {
        matchesDate = matchesDate && order.createdAt <= endMs;
      }
      
      return matchesSearch && matchesStatus && matchesDate;
    });
  }, [orders, searchTerm, statusFilter, dateRange]);

  const exportToCSV = () => {
    const headers = ['Order ID', 'Customer Name', 'Phone', 'Address', 'Product Type', 'Status', 'Grand Total', 'Balance Due', 'Payment Status', 'Created At'];
    const csvRows = filteredOrders.map(o => [
      escapeCsvCell(o.id),
      escapeCsvCell(o.customerName),
      escapeCsvCell(o.phone),
      escapeCsvCell(o.address),
      escapeCsvCell(o.productType),
      escapeCsvCell(o.status),
      escapeCsvCell(o.grandTotal),
      escapeCsvCell(o.balanceDue),
      escapeCsvCell(o.paymentStatus),
      escapeCsvCell(formatDate(o.createdAt))
    ].join(','));
    
    const csvString = [headers.join(','), ...csvRows].join('\n');
    const blob = new Blob([csvString], { type: 'text/csv;charset=utf-8;' });
    const link = document.createElement('a');
    if (link.download !== undefined) {
      const url = URL.createObjectURL(blob);
      link.setAttribute('href', url);
      link.setAttribute('download', `sawah_orders_${new Date().toISOString().split('T')[0]}.csv`);
      link.style.visibility = 'hidden';
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      URL.revokeObjectURL(url);
    }
  };

  const exportToExcel = () => {
    const data = filteredOrders.map(o => ({
      'Order ID': o.id,
      'Customer Name': o.customerName,
      'Phone': o.phone,
      'Address': o.address,
      'District': o.district,
      'Product Type': o.productType,
      'Frame Color': o.frameColor,
      'Design': o.designSelected,
      'Quantity': o.quantity,
      'Unit Price': o.unitPrice,
      'Total Price': o.totalPrice,
      'Delivery Charge': o.deliveryCharge,
      'Grand Total': o.grandTotal,
      'Amount Received': o.amountReceived,
      'Balance Due': o.balanceDue,
      'Payment Status': o.paymentStatus,
      'Order Status': o.status,
      'Delivery Method': o.deliveryMethod,
      'Estimated Delivery Date': o.estimatedDeliveryDate,
      'Special Notes': o.specialNotes || '',
      'Created By': o.createdBy,
      'Date Created': formatDate(o.createdAt)
    }));

    const worksheet = XLSX.utils.json_to_sheet(data);
    const workbook = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(workbook, worksheet, 'Orders');
    
    const dateStr = new Date().toISOString().split('T')[0];
    XLSX.writeFile(workbook, `Sawah-Orders-${dateStr}.xlsx`);
  };

  const totalPages = Math.max(1, Math.ceil(filteredOrders.length / itemsPerPage));
  const safePage = Math.min(page, totalPages);
  const paginatedOrders = filteredOrders.slice((safePage - 1) * itemsPerPage, safePage * itemsPerPage);

  const handleCancelOrder = async (e: MouseEvent, id: string) => {
    e.stopPropagation();
    try {
      await updateOrderStatus(id, 'Cancelled');
      toast.success('Order Cancelled', `Order ${id} marked as Cancelled and synced to customer tracking.`);
    } catch (err: any) {
      toast.error('Cancel Failed', err?.message || 'Please try again later.');
    }
  };

  const revenue = calculateTotalRevenue(filteredOrders);
  const avgValue = calculateAverageOrderValue(filteredOrders);

  return (
    <div className="space-y-8 pb-12">
      <header className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <h1 className="text-4xl font-serif">{title}</h1>
        <div className="flex flex-wrap items-center gap-2">
          <button 
            onClick={exportToExcel}
            className="btn-secondary flex items-center gap-2 text-[10px] uppercase font-bold py-1.5"
          >
            <Download size={14} />
            Excel
          </button>
          <button 
            onClick={exportToCSV}
            className="flex items-center gap-2 bg-sawah-sidebar hover:bg-sawah-card border border-sawah-border px-3 py-1.5 rounded-md text-[10px] uppercase font-bold transition-colors"
          >
            <Download size={14} />
            CSV
          </button>
          <div className="relative">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-sawah-muted" size={16} />
            <input 
              type="text" 
              placeholder="Search orders..." 
              className="input-field pl-10 w-48 text-[10px]"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
            />
          </div>
          <select 
            className="input-field w-36 text-[10px]"
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
          >
            <option value="All">All Status</option>
            <option value="Pending">Pending</option>
            <option value="Confirmed">Confirmed</option>
            <option value="Processing">Processing</option>
            <option value="Shipped">Shipped</option>
            <option value="Out for Delivery">Out for Delivery</option>
            <option value="Delivered">Delivered</option>
            <option value="Completed">Completed</option>
            <option value="Cancelled">Cancelled</option>
            <option value="Refunded">Refunded</option>
          </select>
          <div className="flex items-center gap-2 bg-sawah-sidebar border border-sawah-border rounded-md px-2">
            <Calendar size={14} className="text-sawah-muted" />
            <input 
              type="date" 
              className="bg-transparent border-none text-[10px] text-sawah-cream focus:ring-0 py-1"
              value={dateRange.start}
              onChange={(e) => setDateRange(prev => ({ ...prev, start: e.target.value }))}
            />
            <span className="text-sawah-muted text-[10px]">to</span>
            <input 
              type="date" 
              className="bg-transparent border-none text-[10px] text-sawah-cream focus:ring-0 py-1"
              value={dateRange.end}
              onChange={(e) => setDateRange(prev => ({ ...prev, end: e.target.value }))}
            />
          </div>
        </div>
      </header>

      {showStats && (
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <div className="card flex items-center gap-4">
            <div className="p-3 bg-sawah-cream/10 rounded-full text-sawah-cream">
              <TrendingUp size={24} />
            </div>
            <div>
              <p className="label font-bold">Revenue</p>
              <h3 className="text-2xl font-serif">৳{revenue.toLocaleString()}</h3>
            </div>
          </div>
          <div className="card flex items-center gap-4">
            <div className="p-3 bg-sawah-cream/10 rounded-full text-sawah-cream">
              <Package size={24} />
            </div>
            <div>
              <p className="label font-bold">Total Orders</p>
              <h3 className="text-2xl font-serif">{filteredOrders.length}</h3>
            </div>
          </div>
          <div className="card flex items-center gap-4">
            <div className="p-3 bg-sawah-cream/10 rounded-full text-sawah-cream">
              <Calendar size={24} />
            </div>
            <div>
              <p className="label font-bold">Avg. Order Value</p>
              <h3 className="text-2xl font-serif">৳{avgValue}</h3>
            </div>
          </div>
        </div>
      )}

      <div className="card p-0 overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="bg-sawah-sidebar text-sawah-muted uppercase text-[10px] tracking-widest font-semibold font-sans">
              <tr>
                <th className="px-6 py-4">ID</th>
                <th className="px-6 py-4">Customer</th>
                <th className="px-6 py-4">Product</th>
                <th className="px-6 py-4">Total</th>
                <th className="px-6 py-4">Payment</th>
                <th className="px-6 py-4">Status</th>
                <th className="px-6 py-4">Date</th>
                <th className="px-6 py-4 text-center">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-sawah-border">
              {paginatedOrders.length > 0 ? (
                paginatedOrders.map((order) => {
                  const daysOld = Math.floor((Date.now() - order.createdAt) / (1000 * 60 * 60 * 24));
                  const isUrgent =
                    showUrgency &&
                    daysOld >= 3 &&
                    (order.status === 'Pending' ||
                      order.status === 'Confirmed' ||
                      order.status === 'Processing');

                  return (
                    <tr 
                      key={order.id} 
                      className={`
                        hover:bg-sawah-sidebar/50 cursor-pointer transition-colors
                        ${isUrgent ? 'bg-sawah-danger/5 border-l-4 border-l-sawah-danger' : ''}
                      `}
                      onClick={() => onOrderClick(order)}
                    >
                      <td className="px-6 py-4">
                        <span className="font-mono bg-sawah-sidebar px-1.5 py-0.5 rounded text-[10px] text-sawah-cream border border-sawah-border/50">
                          {order.id}
                        </span>
                      </td>
                      <td className="px-6 py-4">
                        <div className="font-medium text-sawah-cream">{order.customerName}</div>
                        <div className="text-[10px] text-sawah-muted">{order.phone}</div>
                      </td>
                      <td className="px-6 py-4">
                        <div className="truncate max-w-[120px]">{order.productType}</div>
                        <div className="text-[10px] text-sawah-muted tracking-tight">{order.frameColor} Frame</div>
                      </td>
                      <td className="px-6 py-4">
                        <div className="font-bold">৳{order.grandTotal}</div>
                        <div className="text-[10px] text-sawah-muted">Qty: {order.quantity}</div>
                      </td>
                      <td className="px-6 py-4">
                        <span className={`text-[10px] font-bold uppercase ${
                          order.paymentStatus === 'Paid' ? 'text-sawah-success' : 
                          order.paymentStatus === 'Partially Paid' ? 'text-blue-400' : 'text-sawah-warning'
                        }`}>
                          {order.paymentStatus}
                        </span>
                      </td>
                      <td className="px-6 py-4">
                        <span className={`
                          px-2 py-1 rounded-full text-[10px] font-bold uppercase tracking-tighter
                          ${['Completed', 'Delivered'].includes(order.status) ? 'bg-sawah-success/20 text-sawah-success' : ''}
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
                      <td className="px-6 py-4 text-[10px] text-sawah-muted whitespace-nowrap">
                        {formatDate(order.createdAt)}
                      </td>
                      <td className="px-6 py-4">
                        <div className="flex gap-2 justify-center">
                          <button 
                            onClick={(e) => { e.stopPropagation(); onOrderClick(order); }}
                            className="p-1.5 hover:bg-sawah-card rounded transition-colors text-sawah-muted hover:text-sawah-cream"
                            title="View Details"
                          >
                            <Eye size={14} />
                          </button>
                          {!['Cancelled', 'Refunded', 'Completed', 'Delivered'].includes(order.status) && (
                            <CancelConfirmButton 
                              onConfirm={(e) => handleCancelOrder(e, order.id)}
                              orderId={order.id}
                            />
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })
              ) : (
                <tr>
                  <td colSpan={8} className="px-6 py-20 text-center text-sawah-muted italic text-xs">
                    {searchTerm 
                      ? `No orders matching "${searchTerm}"` 
                      : 'No orders yet. Every great brand starts with the first one, in shaa Allah. 🌿'}
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
        
        {/* Pagination */}
        {Math.ceil(filteredOrders.length / itemsPerPage) > 1 && (
          <div className="p-4 bg-sawah-sidebar border-t border-sawah-border flex items-center justify-between">
            <p className="text-xs text-sawah-muted">
              Showing <span className="font-bold">{(safePage - 1) * itemsPerPage + 1}</span> to <span className="font-bold">{Math.min(safePage * itemsPerPage, filteredOrders.length)}</span> of <span className="font-bold">{filteredOrders.length}</span> orders
            </p>
            <div className="flex gap-2">
              <button 
                onClick={() => setPage(prev => Math.max(1, Math.min(prev, totalPages) - 1))}
                disabled={safePage === 1}
                className="p-2 bg-sawah-card border border-sawah-border rounded-md text-sawah-muted hover:text-sawah-cream disabled:opacity-30"
              >
                <ChevronLeft size={16} />
              </button>
              <button 
                onClick={() => setPage(prev => Math.min(totalPages, Math.min(prev, totalPages) + 1))}
                disabled={safePage === totalPages}
                className="p-2 bg-sawah-card border border-sawah-border rounded-md text-sawah-muted hover:text-sawah-cream disabled:opacity-30"
              >
                <ChevronRight size={16} />
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
