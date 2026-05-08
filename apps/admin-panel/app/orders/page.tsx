'use client'

import React, { useState } from 'react'
import { useSearchParams } from 'next/navigation'
import Link from 'next/link'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { ordersAPI, partnersAPI, invoicesAPI } from '@/lib/api'
import { Button } from '@/components/ui/button'
import { DropdownMenu, DropdownMenuTrigger, DropdownMenuContent, DropdownMenuItem } from '@/components/ui/dropdown-menu'
import { 
  Package, Clock, CheckCircle, TruckIcon, MapPin, 
  User, RefreshCw, AlertCircle, Phone, MoreHorizontal, ArrowLeft,
  Calendar, FileText, IndianRupee, Search, Download, CheckCircle2, XCircle, X
} from 'lucide-react'
import { LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip as RechartsTooltip, ResponsiveContainer, PieChart as RechartsPieChart, Pie, Cell } from 'recharts'

const STATUS_CONFIG: Record<string, { label: string; variant: string; color: string }> = {
  pending:        { label: 'New',             variant: 'outline',     color: '#f97316' },
  assigned:       { label: 'Assigned',        variant: 'secondary',   color: '#3b82f6' },
  accepted:       { label: 'Accepted',        variant: 'secondary',   color: '#8b5cf6' },
  on_the_way:     { label: 'On The Way',      variant: 'secondary',   color: '#06b6d4' },
  arrived:        { label: 'Arrived',         variant: 'default',     color: '#16a34a' },
  otp_verified:   { label: 'OTP Verified',    variant: 'default',     color: '#16a34a' },
  invoice_submitted:{ label:'Invoice Pending',variant: 'outline',     color: '#f59e0b' },
  completed:      { label: 'Completed',       variant: 'default',     color: '#16a34a' },
  cancelled:      { label: 'Cancelled',       variant: 'destructive', color: '#ef4444' },
}

const FILTERS = ['all', 'pending', 'assigned', 'on_the_way', 'arrived', 'completed', 'cancelled', 'scheduled', 'ongoing']


export default function OrdersPage() {
  const searchParams = useSearchParams()
  const initialFilter = searchParams.get('filter') || 'all'
  const [filter, setFilter] = useState(FILTERS.includes(initialFilter) ? initialFilter : 'all')
  const [selectedOrder, setSelectedOrder] = useState<any>(null)
  const [selectedInvoice, setSelectedInvoice] = useState<any>(null)
  const [isModalOpen, setIsModalOpen] = useState(false)
  const [isAssignModalOpen, setIsAssignModalOpen] = useState(false)
  const [isCreateModalOpen, setIsCreateModalOpen] = useState(false)
  const [orderToAssign, setOrderToAssign] = useState<any>(null)
  
  // Dashboard Inline Filters
  const [searchQuery, setSearchQuery] = useState('')
  const [statusFilterDropdown, setStatusFilterDropdown] = useState('All Statuses')
  const [partnerFilterDropdown, setPartnerFilterDropdown] = useState('All Partners')
  const [cityFilterDropdown, setCityFilterDropdown] = useState('All Cities')
  const [dateFrom, setDateFrom] = useState('')
  const [dateTo, setDateTo] = useState('')

  // Create Order Form State
  const [createForm, setCreateForm] = useState({
    customer_name: '',
    phone: '',
    pickup_address: '',
    pickup_date: '',
    time_slot: '10:00 AM - 12:00 PM'
  })
  
  const queryClient = useQueryClient()

  // We fetch ALL active orders if filter is grouped, otherwise specific.
  // Actually, the backend 'filter' accepts exactly the status strings.
  // Wait, if filter is 'assigned', we want 'ongoing' orders (assigned, on_the_way, arrived).
  // The backend might not support ?status=ongoing directly, so we fetch all and filter locally,
  // OR we fetch status=filter. Let's fetch all and filter locally for ease of grouping.
  const { data: rawOrdersData, isLoading, error, refetch } = useQuery({
    queryKey: ['orders', 'all'],
    queryFn: () => ordersAPI.getOrders({}),
    refetchInterval: 10000,
  })

  const { data: partnersData } = useQuery({
    queryKey: ['partners'],
    queryFn: () => partnersAPI.getPartners(),
  })

  const assignMutation = useMutation({
    mutationFn: ({ orderId, partnerId }: { orderId: number; partnerId: number }) =>
      ordersAPI.assignPartner(orderId, partnerId),
    onSuccess: (data) => {
      queryClient.invalidateQueries({ queryKey: ['orders'] })
      alert(`✅ ${data.message || 'Partner assigned successfully!'}`)
    },
    onError: (err: any) => {
      alert(`❌ Failed: ${err?.response?.data?.error || 'Assignment failed'}`)
    }
  })
  
  const cancelMutation = useMutation({
    mutationFn: (id: number) => ordersAPI.cancelOrder(id),
    onSuccess: () => { queryClient.invalidateQueries({ queryKey: ['admin-orders'] }); alert("Order cancelled successfully") }
  })

  const approveMutation = useMutation({
    mutationFn: (id: number) => invoicesAPI.approveInvoice(id),
    onSuccess: () => { 
      queryClient.invalidateQueries({ queryKey: ['admin-orders'] }) 
      alert("✅ Invoice approved successfully!")
      setSelectedInvoice(null)
    },
    onError: (err: any) => {
      alert(`❌ ${err?.response?.data?.error || 'Approval failed'}`)
    },
  })

  const createMutation = useMutation({
    mutationFn: (data: any) => ordersAPI.createOrder(data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['orders'] })
      setIsCreateModalOpen(false)
      alert("✅ Order created successfully!")
      setCreateForm({ customer_name: '', phone: '', pickup_address: '', pickup_date: '', time_slot: '10:00 AM - 12:00 PM' })
    },
    onError: (err: any) => {
      alert(`❌ Failed to create order: ${err?.response?.data?.error || err.message}`)
    }
  })

  const rawOrders: any[] = rawOrdersData?.results || rawOrdersData || []
  const partners: any[] = partnersData?.results || partnersData || []

  // Derived filtered orders
  let orders = rawOrders
  let title = "All Orders"
  let description = "View and manage all pickup requests"

  if (filter === 'pending') {
    title = "New Orders Today"
    description = "Orders created today (including future pickups)"
    orders = rawOrders.filter(o => o.status === 'pending')
  } else if (filter === 'scheduled') {
    title = "Scheduled Orders"
    description = "Assigned orders with a future pickup date"
    const today = new Date().toISOString().split('T')[0]
    orders = rawOrders.filter(o => ['assigned', 'accepted'].includes(o.status) && o.pickup_date && o.pickup_date > today)
  } else if (filter === 'assigned' || filter === 'ongoing') {
    title = "Ongoing Orders Today"
    description = "Orders assigned and in progress today"
    const today = new Date().toISOString().split('T')[0]
    orders = rawOrders.filter(o => {
      if (['on_the_way', 'arrived', 'otp_verified', 'collecting', 'invoice_submitted', 'invoice_approved'].includes(o.status)) return true;
      if (['assigned', 'accepted'].includes(o.status)) {
        return !o.pickup_date || o.pickup_date <= today;
      }
      return false;
    })
  } else if (filter === 'completed') {
    title = "Completed Orders Today"
    description = "Orders completed in the last 24 hours"
    orders = rawOrders.filter(o => o.status === 'completed')
  } else if (filter === 'cancelled') {
    title = "Cancelled Orders"
    description = "Orders that were cancelled"
    orders = rawOrders.filter(o => o.status === 'cancelled')
  }

  if (filter === 'all') {
    if (searchQuery) {
      const sq = searchQuery.toLowerCase()
      orders = orders.filter(o => 
        String(o.order_id).includes(sq) || 
        o.customer_name?.toLowerCase().includes(sq) ||
        o.phone?.includes(sq)
      )
    }
    if (statusFilterDropdown !== 'All Statuses') {
      orders = orders.filter(o => o.status === statusFilterDropdown)
    }
    if (partnerFilterDropdown !== 'All Partners') {
      orders = orders.filter(o => String(o.partner_id) === partnerFilterDropdown)
    }
    if (dateFrom) {
      orders = orders.filter(o => new Date(o.created_at) >= new Date(dateFrom))
    }
    if (dateTo) {
      const end = new Date(dateTo)
      end.setHours(23, 59, 59, 999)
      orders = orders.filter(o => new Date(o.created_at) <= end)
    }
    if (cityFilterDropdown !== 'All Cities') {
      const city = cityFilterDropdown.toLowerCase()
      orders = orders.filter(o =>
        o.customer_address?.toLowerCase().includes(city) ||
        o.city?.toLowerCase().includes(city)
      )
    }
  }

  const openDetailsModal = (order: any) => {
    setSelectedOrder(order)
    setIsModalOpen(true)
  }

  const openInvoiceModal = (order: any) => {
    setSelectedInvoice(order)
  }

  const totalOrders = orders.length
  const completedOrdersCount = orders.filter(o => o.status === 'completed').length
  const cancelledOrdersCount = orders.filter(o => o.status === 'cancelled').length

  const pieData = [
    { name: 'Completed', value: completedOrdersCount, color: '#22c55e' },
    { name: 'Cancelled', value: cancelledOrdersCount, color: '#ef4444' }
  ]

  const revenueData = [
    { date: 'Mon', revenue: 2500, orders: 5 }, { date: 'Tue', revenue: 1500, orders: 3 }, { date: 'Wed', revenue: 10000, orders: 12 },
    { date: 'Thu', revenue: 4000, orders: 7 }, { date: 'Fri', revenue: 4500, orders: 8 }, { date: 'Sat', revenue: 3800, orders: 6 }, { date: 'Sun', revenue: 4200, orders: 6 },
  ]

  const exportCSV = () => {
    const rows = [
      ['Order ID', 'Customer', 'Status', 'Date'],
      ...orders.map(o => [`KM${String(o.order_id).padStart(5, '0')}`, o.customer_name, o.status, o.created_at])
    ]
    const csv = rows.map(r => r.join(',')).join('\n')
    const blob = new Blob([csv], { type: 'text/csv' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = `orders-export-${new Date().toISOString().split('T')[0]}.csv`
    a.click()
    URL.revokeObjectURL(url)
  }

  return (
    <div className="p-6 space-y-6 max-w-full bg-gray-50 min-h-screen">
      {/* Header */}
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 bg-white p-6 rounded-lg border shadow-sm">
        <div>
          <div className="flex items-center gap-2 text-sm text-gray-500 mb-2">
             <Link href="/" className="hover:text-green-600">Dashboard</Link>
             <span>›</span>
             <span className="font-medium text-gray-900">{title}</span>
          </div>
          <h1 className="text-2xl font-bold text-gray-900">{title}</h1>
          <p className="text-gray-500 text-sm mt-1">{description}</p>
        </div>
        <div className="flex items-center gap-3">
          {filter === 'all' && (
            <Button className="bg-green-600 hover:bg-green-700 text-white" onClick={exportCSV}>
              <Download className="h-4 w-4 mr-2" /> Export CSV
            </Button>
          )}
          {filter === 'pending' && (
            <Button className="bg-green-600 hover:bg-green-700" onClick={() => setIsCreateModalOpen(true)}>
              + Add Order
            </Button>
          )}
          <Button variant="outline" asChild>
            <Link href="/">− Back to Dashboard</Link>
          </Button>
        </div>
      </div>

      {filter === 'all' && (
        <div className="space-y-6">
          {/* KPI Cards */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            <div className="bg-white rounded-xl border p-6 flex items-center justify-between shadow-sm">
              <div>
                <p className="text-sm font-medium text-gray-500 mb-1">Total Orders</p>
                <p className="text-3xl font-bold text-gray-900">{totalOrders}</p>
              </div>
              <div className="h-12 w-12 rounded-full bg-green-50 flex items-center justify-center border border-green-100">
                <Package className="h-6 w-6 text-green-600" />
              </div>
            </div>
            <div className="bg-white rounded-xl border p-6 flex items-center justify-between shadow-sm">
              <div>
                <p className="text-sm font-medium text-gray-500 mb-1">Completed</p>
                <p className="text-3xl font-bold text-gray-900">{completedOrdersCount}</p>
              </div>
              <div className="h-12 w-12 rounded-full bg-green-50 flex items-center justify-center border border-green-100">
                <CheckCircle2 className="h-6 w-6 text-green-600" />
              </div>
            </div>
            <div className="bg-white rounded-xl border p-6 flex items-center justify-between shadow-sm bg-red-50/30">
              <div>
                <p className="text-sm font-medium text-gray-500 mb-1">Cancelled</p>
                <p className="text-3xl font-bold text-gray-900">{cancelledOrdersCount}</p>
              </div>
              <div className="h-12 w-12 rounded-full bg-red-50 flex items-center justify-center border border-red-100">
                <XCircle className="h-6 w-6 text-red-500" />
              </div>
            </div>
          </div>

          {/* Charts */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <div className="bg-white rounded-xl border shadow-sm p-6">
              <h3 className="text-lg font-bold text-gray-900 mb-6">Order Status Distribution (Completed vs Cancelled)</h3>
              <div className="h-64">
                <ResponsiveContainer width="100%" height="100%">
                  <RechartsPieChart>
                    <Pie
                      data={pieData}
                      cx="50%"
                      cy="50%"
                      innerRadius={60}
                      outerRadius={100}
                      paddingAngle={5}
                      dataKey="value"
                    >
                      {pieData.map((entry, index) => (
                        <Cell key={`cell-${index}`} fill={entry.color} />
                      ))}
                    </Pie>
                    <RechartsTooltip />
                  </RechartsPieChart>
                </ResponsiveContainer>
              </div>
              <div className="flex justify-center gap-6 mt-4">
                <div className="flex items-center gap-2"><div className="w-3 h-3 rounded-sm bg-green-500"></div><span className="text-sm font-medium">Completed</span></div>
                <div className="flex items-center gap-2"><div className="w-3 h-3 rounded-sm bg-red-500"></div><span className="text-sm font-medium">Cancelled</span></div>
              </div>
            </div>
            
            <div className="bg-white rounded-xl border shadow-sm p-6">
              <h3 className="text-lg font-bold text-gray-900 mb-6">Revenue Over Time</h3>
              <div className="h-64">
                <ResponsiveContainer width="100%" height="100%">
                  <LineChart data={revenueData}>
                    <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#E5E7EB" />
                    <XAxis dataKey="date" axisLine={false} tickLine={false} tick={{fill: '#6B7280', fontSize: 12}} dy={10} />
                    <YAxis yAxisId="left" axisLine={false} tickLine={false} tick={{fill: '#6B7280', fontSize: 12}} dx={-10} />
                    <YAxis yAxisId="right" orientation="right" hide />
                    <RechartsTooltip contentStyle={{ borderRadius: '8px', border: 'none', boxShadow: '0 4px 6px -1px rgb(0 0 0 / 0.1)' }} />
                    <Line yAxisId="left" type="monotone" dataKey="revenue" stroke="#22c55e" strokeWidth={2} dot={{r: 4, strokeWidth: 2}} activeDot={{r: 6}} name="revenue" />
                    <Line yAxisId="right" type="monotone" dataKey="orders" stroke="#3b82f6" strokeWidth={2} dot={{r: 4, strokeWidth: 2}} name="orders" />
                  </LineChart>
                </ResponsiveContainer>
              </div>
              <div className="flex justify-center gap-6 mt-4">
                <div className="flex items-center gap-2"><div className="w-3 h-3 rounded-full border-2 border-green-500"></div><span className="text-sm text-green-600 font-medium">revenue</span></div>
                <div className="flex items-center gap-2"><div className="w-3 h-3 rounded-full border-2 border-blue-500"></div><span className="text-sm text-blue-500 font-medium">orders</span></div>
              </div>
            </div>
          </div>

          {/* Filter Bar */}
          <div className="bg-white rounded-xl border shadow-sm p-4 flex flex-col md:flex-row gap-4 items-center">
            <div className="relative flex-1 w-full">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-gray-400" />
              <input 
                type="text" 
                placeholder="Search orders by ID, name, or phone..." 
                value={searchQuery}
                onChange={e => setSearchQuery(e.target.value)}
                className="w-full pl-10 pr-4 py-2 border rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-green-500 transition-shadow"
              />
            </div>
            <div className="flex gap-3 w-full md:w-auto overflow-x-auto items-center">
              <div className="flex items-center gap-2 border rounded-lg px-2 py-1 bg-gray-50 shrink-0">
                <input 
                  type="date" 
                  value={dateFrom}
                  onChange={e => setDateFrom(e.target.value)}
                  className="bg-transparent text-sm text-gray-600 focus:outline-none w-28"
                />
                <span className="text-gray-400">to</span>
                <input 
                  type="date" 
                  value={dateTo}
                  onChange={e => setDateTo(e.target.value)}
                  className="bg-transparent text-sm text-gray-600 focus:outline-none w-28"
                />
              </div>
              <select 
                value={statusFilterDropdown}
                onChange={e => setStatusFilterDropdown(e.target.value)}
                className="border rounded-lg px-3 py-2 text-sm text-gray-600 bg-white min-w-[120px] focus:outline-none focus:ring-2 focus:ring-green-500 shrink-0"
              >
                <option>All Statuses</option>
                <option value="pending">New</option>
                <option value="assigned">Assigned</option>
                <option value="on_the_way">On The Way</option>
                <option value="arrived">Arrived</option>
                <option value="invoice_submitted">Invoice Pending</option>
                <option value="completed">Completed</option>
                <option value="cancelled">Cancelled</option>
              </select>
              <select 
                value={cityFilterDropdown}
                onChange={e => setCityFilterDropdown(e.target.value)}
                className="border rounded-lg px-3 py-2 text-sm text-gray-600 bg-white min-w-[120px] focus:outline-none focus:ring-2 focus:ring-green-500 shrink-0"
              >
                <option>All Cities</option>
                <option>Belgaum</option>
                <option>Kolhapur</option>
                <option>Hubli</option>
                <option>Dharwad</option>
                <option>Bangalore</option>
              </select>
              <select 
                value={partnerFilterDropdown}
                onChange={e => setPartnerFilterDropdown(e.target.value)}
                className="border rounded-lg px-3 py-2 text-sm text-gray-600 bg-white min-w-[120px] focus:outline-none focus:ring-2 focus:ring-green-500 shrink-0"
              >
                <option>All Partners</option>
                {partners.map(p => (
                  <option key={p.id} value={String(p.id)}>{p.name}</option>
                ))}
              </select>
            </div>
          </div>
        </div>
      )}

      {/* Orders Table */}
      <h3 className="text-xl font-bold text-gray-900 mt-8 mb-4">{filter === 'all' ? 'Order History' : ''}</h3>
      {isLoading ? (
        <div className="flex items-center justify-center h-40 text-gray-500">
          <RefreshCw className="animate-spin h-6 w-6 mr-3" /> Loading orders...
        </div>
      ) : error ? (
        <div className="flex items-center gap-3 p-6 bg-red-50 rounded-xl text-red-600">
          <AlertCircle className="h-5 w-5" />
          <span>Failed to load orders. Is the backend running?</span>
        </div>
      ) : orders.length === 0 ? (
        <div className="flex flex-col items-center justify-center h-64 text-gray-400 bg-white rounded-xl border border-dashed">
          <Package className="h-12 w-12 mb-4 opacity-40" />
          <p className="text-lg font-medium">No orders found</p>
        </div>
      ) : (
        <div className="bg-white rounded-xl border shadow-sm overflow-x-auto">
          <table className="w-full text-sm text-left">
            <thead className="bg-gray-50 border-b text-gray-500">
              <tr>
                <th className="px-6 py-4 font-semibold text-xs tracking-wider">Order ID</th>
                <th className="px-6 py-4 font-semibold text-xs tracking-wider">Customer</th>
                {(filter === 'assigned' || filter === 'ongoing' || filter === 'completed' || filter === 'all') && <th className="px-6 py-4 font-semibold text-xs tracking-wider">Partner</th>}
                {(filter === 'pending' || filter === 'assigned' || filter === 'ongoing' || filter === 'all') && <th className="px-6 py-4 font-semibold text-xs tracking-wider">City / Area</th>}
                <th className="px-6 py-4 font-semibold text-xs tracking-wider">Scrap Category</th>
                {(filter === 'pending' || filter === 'all') && <th className="px-6 py-4 font-semibold text-xs tracking-wider">Created At</th>}
                {filter === 'all' && <th className="px-6 py-4 font-semibold text-xs tracking-wider">Assigned At</th>}
                {(filter === 'pending' || filter === 'all') && <th className="px-6 py-4 font-semibold text-xs tracking-wider">Pickup Date</th>}
                
                {filter === 'completed' && (
                  <th className="px-6 py-4 font-semibold text-xs tracking-wider text-right">Weight</th>
                )}
                {(filter === 'completed' || filter === 'all') && (
                  <>
                    <th className="px-6 py-4 font-semibold text-xs tracking-wider text-right">Customer Amt</th>
                    <th className="px-6 py-4 font-semibold text-xs tracking-wider text-right">Partner Amt</th>
                    <th className="px-6 py-4 font-semibold text-xs tracking-wider text-right">Commission</th>
                  </>
                )}
                {filter === 'all' && <th className="px-6 py-4 font-semibold text-xs tracking-wider">Payment</th>}
                
                {filter === 'assigned' || filter === 'ongoing' ? (
                  <>
                    <th className="px-6 py-4 font-semibold text-xs tracking-wider">Status</th>
                    <th className="px-6 py-4 font-semibold text-xs tracking-wider">OTP Status</th>
                    <th className="px-6 py-4 font-semibold text-xs tracking-wider">Invoice</th>
                  </>
                ) : filter !== 'completed' && filter !== 'all' ? (
                  <th className="px-6 py-4 font-semibold text-xs tracking-wider">Status</th>
                ) : filter === 'all' ? (
                  <th className="px-6 py-4 font-semibold text-xs tracking-wider">Status</th>
                ) : null}
                <th className="px-6 py-4 font-semibold text-xs tracking-wider text-center">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100 bg-white">
              {orders.map((order: any) => {
                const cfg = STATUS_CONFIG[order.status] || { label: order.status, color: '#888' }
                return (
                  <tr key={order.order_id} className="hover:bg-gray-50 transition-colors">
                    <td className="px-6 py-4 font-mono font-medium text-gray-700">
                      KM{String(order.order_id).padStart(5, '0')}
                    </td>
                    
                    <td className="px-6 py-4">
                      <div className="font-medium text-gray-900">{order.customer_name || 'N/A'}</div>
                      <div className="text-xs text-gray-500">{order.phone || 'N/A'}</div>
                    </td>

                    {(filter === 'assigned' || filter === 'ongoing' || filter === 'completed' || filter === 'all') && (
                      <td className="px-6 py-4">
                         <div className="font-medium text-gray-900">{order.partner_name || '-'}</div>
                      </td>
                    )}
                    
                    {(filter === 'pending' || filter === 'assigned' || filter === 'ongoing' || filter === 'all') && (
                      <td className="px-6 py-4">
                        <div className="font-medium text-gray-900">{order.city || 'Belagavi'}</div>
                        <div className="text-xs text-gray-500 truncate max-w-[150px]">{order.pickup_address}</div>
                      </td>
                    )}

                    <td className="px-6 py-4 whitespace-nowrap">
                      <span className="px-3 py-1 rounded-full text-xs bg-gray-100 text-gray-600 font-medium max-w-[200px] block truncate">
                        {order.scrap_types && order.scrap_types.length > 0 ? order.scrap_types.join(', ') : 'Mixed Household'}
                      </span>
                    </td>
                    
                    {(filter === 'pending' || filter === 'all') && (
                      <td className="px-6 py-4 text-gray-600 whitespace-nowrap text-xs">
                        {new Date(order.created_at).toLocaleDateString('en-IN', { month:'short', day:'numeric' })}, {new Date(order.created_at).toLocaleTimeString('en-IN', {hour:'2-digit', minute:'2-digit'})}
                      </td>
                    )}

                    {filter === 'all' && (
                      <td className="px-6 py-4 text-gray-600 whitespace-nowrap text-xs">
                        {order.assigned_at ? new Date(order.assigned_at).toLocaleDateString('en-IN', { month:'short', day:'numeric' }) : '-'}
                      </td>
                    )}
                    
                    {(filter === 'pending' || filter === 'all') && (
                      <td className="px-6 py-4 whitespace-nowrap">
                        <div className="font-medium text-gray-900">{order.pickup_date ? new Date(order.pickup_date).toLocaleDateString('en-IN', { month:'short', day:'numeric' }) : 'Anytime'}</div>
                        <div className="text-xs text-gray-500">{order.time_slot || '-'}</div>
                      </td>
                    )}

                    {filter === 'completed' && (
                      <td className="px-6 py-4 text-right font-medium text-gray-700">
                         {order.items?.reduce((sum: number, i: any) => sum + (parseFloat(i.weight) || 0), 0) || 0} kg
                      </td>
                    )}
                    {(filter === 'completed' || filter === 'all') && (
                      <>
                        <td className="px-6 py-4 text-right font-semibold text-gray-900">{order.customer_amount ? `₹${order.customer_amount}` : '-'}</td>
                        <td className="px-6 py-4 text-right font-semibold text-gray-900">{order.partner_amount ? `₹${order.partner_amount}` : '-'}</td>
                        <td className="px-6 py-4 text-right font-semibold text-green-600">{order.commission ? `₹${order.commission}` : '-'}</td>
                      </>
                    )}

                    {filter === 'all' && (
                      <td className="px-6 py-4 text-center">
                        <span className={`text-xs font-medium px-2 py-1 rounded-md ${order.status === 'completed' ? 'bg-green-100 text-green-700' : 'bg-gray-100 text-gray-500'}`}>
                          {order.status === 'completed' ? 'Paid' : 'Pending'}
                        </span>
                      </td>
                    )}

                    {filter === 'assigned' || filter === 'ongoing' ? (
                      <>
                        <td className="px-6 py-4 font-semibold text-xs" style={{ color: cfg.color }}>{cfg.label}</td>
                        <td className="px-6 py-4 text-xs font-semibold">
                          {order.otp_verified ? <span className="text-green-600">Verified</span> : order.arrival_otp ? <span className="text-blue-600">Generated: {order.arrival_otp}</span> : <span className="text-gray-400">Pending</span>}
                        </td>
                        <td className="px-6 py-4 text-xs font-semibold">
                          {order.status === 'invoice_submitted' ? <span className="text-orange-500">Submitted</span> : <span className="text-gray-400">Not Submitted</span>}
                        </td>
                      </>
                    ) : filter !== 'completed' && filter !== 'all' ? (
                      <td className="px-6 py-4">
                        <span className="font-semibold text-xs" style={{ color: cfg.color }}>
                          {cfg.label}
                        </span>
                      </td>
                    ) : filter === 'all' ? (
                      <td className="px-6 py-4">
                        <span className="font-semibold text-xs" style={{ color: cfg.color }}>
                          {cfg.label}
                        </span>
                      </td>
                    ) : null}

                    <td className="px-6 py-4 text-center">
                      <DropdownMenu>
                        <DropdownMenuTrigger asChild>
                          <Button variant="ghost" size="icon" className="h-8 w-8 hover:bg-gray-100 rounded-full">
                            <MoreHorizontal className="h-4 w-4 text-gray-500" />
                          </Button>
                        </DropdownMenuTrigger>
                        <DropdownMenuContent align="end" className="w-48">
                          {filter === 'completed' ? (
                            <>
                              <DropdownMenuItem onClick={() => openInvoiceModal(order)} className="cursor-pointer">
                                <FileText className="h-4 w-4 mr-2 text-gray-500" /> View Customer Invoice
                              </DropdownMenuItem>
                              <DropdownMenuItem onClick={() => openInvoiceModal(order)} className="cursor-pointer">
                                <IndianRupee className="h-4 w-4 mr-2 text-gray-500" /> View Partner Invoice
                              </DropdownMenuItem>
                            </>
                          ) : (
                            <>
                              <DropdownMenuItem onClick={() => openDetailsModal(order)} className="cursor-pointer">
                                <CheckCircle className="h-4 w-4 mr-2 text-gray-500" /> View Details
                              </DropdownMenuItem>
                              {order.status === 'pending' && (
                                <DropdownMenuItem onClick={() => {
                                  setOrderToAssign(order)
                                  setIsAssignModalOpen(true)
                                }} className="cursor-pointer">
                                  <User className="h-4 w-4 mr-2 text-blue-500" /> Assign Partner
                                </DropdownMenuItem>
                              )}
                              {['pending', 'assigned', 'on_the_way', 'arrived'].includes(order.status) && (
                                <DropdownMenuItem onClick={() => {
                                  if(confirm("Cancel this order?")) cancelMutation.mutate(order.order_id)
                                }} className="cursor-pointer text-red-600 focus:text-red-600 focus:bg-red-50">
                                  <AlertCircle className="h-4 w-4 mr-2" /> Cancel Order
                                </DropdownMenuItem>
                              )}
                            </>
                          )}
                        </DropdownMenuContent>
                      </DropdownMenu>
                    </td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        </div>
      )}

      {/* Invoice Modal */}
      {isModalOpen && selectedOrder && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 backdrop-blur-sm p-4">
          <div className="bg-white rounded-2xl shadow-xl w-full max-w-3xl overflow-hidden animate-in fade-in zoom-in duration-200">
            <div className="flex justify-between items-center p-6 border-b">
              <div className="flex items-center gap-3">
                <h2 className="text-xl font-bold text-gray-900">Order KM{String(selectedOrder.order_id).padStart(5, '0')}</h2>
                <span className="px-3 py-1 bg-green-50 text-green-700 text-xs font-bold rounded-full border border-green-200">
                  {STATUS_CONFIG[selectedOrder.status]?.label || selectedOrder.status}
                </span>
              </div>
              <button onClick={() => setIsModalOpen(false)} className="text-gray-400 hover:text-gray-700 p-2 rounded-full hover:bg-gray-100 transition-colors">
                ✕
              </button>
            </div>
            
            <div className="p-6 space-y-8 max-h-[70vh] overflow-y-auto">
              {/* Customer Details */}
              <div>
                <p className="text-xs font-bold tracking-wider text-gray-400 uppercase mb-4">Customer Details</p>
                <div className="grid grid-cols-2 gap-6 bg-gray-50 p-4 rounded-xl border border-gray-100">
                  <div className="flex gap-3">
                    <User className="h-5 w-5 text-green-600 mt-0.5" />
                    <div>
                      <p className="text-xs text-gray-500">Name</p>
                      <p className="font-semibold text-gray-900">{selectedOrder.customer_name}</p>
                    </div>
                  </div>
                  <div className="flex gap-3">
                    <Phone className="h-5 w-5 text-green-600 mt-0.5" />
                    <div>
                      <p className="text-xs text-gray-500">Phone</p>
                      <p className="font-semibold text-gray-900">{selectedOrder.phone}</p>
                    </div>
                  </div>
                  <div className="flex gap-3 col-span-2">
                    <MapPin className="h-5 w-5 text-green-600 mt-0.5" />
                    <div>
                      <p className="text-xs text-gray-500">Address</p>
                      <p className="font-semibold text-gray-900">{selectedOrder.pickup_address}</p>
                    </div>
                  </div>
                </div>
              </div>

              {/* Pickup Details */}
              <div>
                <p className="text-xs font-bold tracking-wider text-gray-400 uppercase mb-4">Pickup Details</p>
                <div className="grid grid-cols-2 gap-6 border-b pb-6">
                  <div className="flex gap-3">
                    <Calendar className="h-5 w-5 text-blue-500 mt-0.5" />
                    <div>
                      <p className="text-xs text-gray-500">Date</p>
                      <p className="font-semibold text-gray-900">{selectedOrder.pickup_date || 'N/A'}</p>
                    </div>
                  </div>
                  <div className="flex gap-3">
                    <Clock className="h-5 w-5 text-blue-500 mt-0.5" />
                    <div>
                      <p className="text-xs text-gray-500">Time Slot</p>
                      <p className="font-semibold text-gray-900">{selectedOrder.time_slot || '10:00 AM - 12:00 PM'}</p>
                    </div>
                  </div>
                  <div className="flex gap-3 col-span-2">
                    <Package className="h-5 w-5 text-blue-500 mt-0.5" />
                    <div>
                      <p className="text-xs text-gray-500">Scrap Categories</p>
                      <div className="flex flex-wrap gap-2 mt-1">
                        {selectedOrder.scrap_types && selectedOrder.scrap_types.length > 0 ? (
                          selectedOrder.scrap_types.map((type: string, idx: number) => (
                            <span key={idx} className="px-2 py-1 bg-blue-50 text-blue-700 text-xs font-medium rounded-md border border-blue-100">
                              {type}
                            </span>
                          ))
                        ) : (
                          <span className="px-2 py-1 bg-gray-100 text-gray-600 text-xs font-medium rounded-md border border-gray-200">
                            Mixed Household
                          </span>
                        )}
                      </div>
                    </div>
                  </div>
                </div>
              </div>

              {/* Assigned Partner */}
              <div>
                <p className="text-xs font-bold tracking-wider text-gray-400 uppercase mb-4">Assigned Partner</p>
                <div className="flex gap-3 items-center">
                  <div className="h-10 w-10 bg-green-100 rounded-full flex items-center justify-center">
                     <User className="h-5 w-5 text-green-600" />
                  </div>
                  <div>
                    <p className="font-semibold text-gray-900">{selectedOrder.partner_name || 'N/A'}</p>
                    <p className="text-xs text-gray-500">Partner ID: KM{String(selectedOrder.partner_id || '0').padStart(5, '0')}</p>
                  </div>
                </div>
              </div>

              {/* Uploaded Scrap Images */}
              {selectedOrder.image_url && (
                <div>
                  <p className="text-xs font-bold tracking-wider text-gray-400 uppercase mb-4">Uploaded Scrap Photo</p>
                  <div className="border border-gray-200 rounded-xl overflow-hidden max-w-sm">
                    <img 
                      src={selectedOrder.image_url} 
                      alt="Scrap item" 
                      className="w-full h-auto object-cover max-h-[300px]"
                    />
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Assign Partner Modal */}
      {isAssignModalOpen && orderToAssign && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 backdrop-blur-sm p-4">
          <div className="bg-white rounded-2xl shadow-xl w-full max-w-md overflow-hidden animate-in fade-in zoom-in duration-200">
            <div className="flex justify-between items-center p-6 border-b">
              <h2 className="text-xl font-bold text-gray-900">Assign Partner</h2>
              <button onClick={() => setIsAssignModalOpen(false)} className="text-gray-400 hover:text-gray-700 p-2 rounded-full hover:bg-gray-100 transition-colors">
                ✕
              </button>
            </div>
            <div className="p-6">
              <p className="text-sm text-gray-500 mb-4">
                Select an available partner to assign to Order <span className="font-semibold">KM{String(orderToAssign.order_id).padStart(5, '0')}</span>.
              </p>
              <div className="space-y-2 max-h-[40vh] overflow-y-auto pr-2">
                {partners.filter(p => p.is_available).length === 0 ? (
                  <p className="text-sm text-orange-600 bg-orange-50 p-4 rounded-lg">No live partners available.</p>
                ) : (
                  partners.filter(p => p.is_available).map(p => (
                    <div key={p.id} className="flex justify-between items-center p-3 border rounded-xl hover:border-green-500 hover:bg-green-50 transition-colors cursor-pointer"
                         onClick={() => {
                           assignMutation.mutate({ orderId: orderToAssign.order_id, partnerId: p.id })
                           setIsAssignModalOpen(false)
                         }}>
                      <div>
                        <p className="font-semibold text-gray-900">{p.name}</p>
                        <p className="text-xs text-gray-500">KM{String(p.id).padStart(5, '0')} • {p.phone}</p>
                      </div>
                      <Button size="sm" variant="outline" className="bg-white">Assign</Button>
                    </div>
                  ))
                )}
              </div>
              <div className="mt-6 pt-4 border-t text-right">
                <Button variant="ghost" onClick={() => setIsAssignModalOpen(false)}>Cancel</Button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Create Order Modal */}
      {isCreateModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 backdrop-blur-sm p-4">
          <div className="bg-white rounded-2xl shadow-xl w-full max-w-lg overflow-hidden animate-in fade-in zoom-in duration-200">
            <div className="flex justify-between items-center p-6 border-b">
              <h2 className="text-xl font-bold text-gray-900">Create New Order</h2>
              <button onClick={() => setIsCreateModalOpen(false)} className="text-gray-400 hover:text-gray-700 p-2 rounded-full hover:bg-gray-100 transition-colors">
                ✕
              </button>
            </div>
            <div className="p-6 space-y-4 max-h-[70vh] overflow-y-auto">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Customer Name</label>
                <input 
                  type="text" 
                  value={createForm.customer_name} 
                  onChange={e => setCreateForm({...createForm, customer_name: e.target.value})}
                  className="w-full border rounded-md px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-green-500" 
                  placeholder="e.g. Ramesh Kumar"
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Phone Number</label>
                <input 
                  type="text" 
                  value={createForm.phone} 
                  onChange={e => setCreateForm({...createForm, phone: e.target.value})}
                  className="w-full border rounded-md px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-green-500" 
                  placeholder="e.g. 9876543210"
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Pickup Address / Area</label>
                <textarea 
                  value={createForm.pickup_address} 
                  onChange={e => setCreateForm({...createForm, pickup_address: e.target.value})}
                  className="w-full border rounded-md px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-green-500" 
                  placeholder="Full address for pickup"
                  rows={3}
                />
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">Pickup Date</label>
                  <input 
                    type="date" 
                    value={createForm.pickup_date} 
                    onChange={e => setCreateForm({...createForm, pickup_date: e.target.value})}
                    className="w-full border rounded-md px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-green-500" 
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">Time Slot</label>
                  <select 
                    value={createForm.time_slot} 
                    onChange={e => setCreateForm({...createForm, time_slot: e.target.value})}
                    className="w-full border rounded-md px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-green-500"
                  >
                    <option>10:00 AM - 12:00 PM</option>
                    <option>12:00 PM - 02:00 PM</option>
                    <option>02:00 PM - 04:00 PM</option>
                    <option>04:00 PM - 06:00 PM</option>
                  </select>
                </div>
              </div>
            </div>
            <div className="p-6 border-t flex justify-end gap-3 bg-gray-50">
              <Button variant="outline" onClick={() => setIsCreateModalOpen(false)}>Cancel</Button>
              <Button 
                className="bg-green-600 hover:bg-green-700 text-white" 
                onClick={() => createMutation.mutate(createForm)}
                disabled={!createForm.customer_name || !createForm.phone || !createForm.pickup_address || createMutation.isPending}
              >
                {createMutation.isPending ? 'Creating...' : 'Create Order'}
              </Button>
            </div>
          </div>
        </div>
      )}

      {/* Invoice Details Modal */}
      {selectedInvoice && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 backdrop-blur-sm p-4">
          <div className="bg-white rounded-xl shadow-xl w-full max-w-2xl overflow-hidden animate-in fade-in zoom-in duration-200 flex flex-col max-h-[90vh]">
            
            {/* Modal Header */}
            <div className="flex justify-between items-center p-6 border-b shrink-0">
              <h2 className="text-xl font-bold text-gray-900">Invoice Details - INV{String(selectedInvoice.order_id).padStart(5, '0')}</h2>
              <button onClick={() => setSelectedInvoice(null)} className="text-gray-400 hover:text-gray-700 p-2 rounded-full hover:bg-gray-100 transition-colors">
                <X className="h-5 w-5" />
              </button>
            </div>
            
            {/* Modal Body (Scrollable) */}
            <div className="p-6 overflow-y-auto">
              {/* Info Grid */}
              <div className="grid grid-cols-2 gap-6 mb-8">
                <div>
                  <p className="text-sm text-gray-500 mb-1">Order ID</p>
                  <p className="font-medium text-gray-900">KM{String(selectedInvoice.order_id).padStart(5, '0')}</p>
                </div>
                <div>
                  <p className="text-sm text-gray-500 mb-1">Status</p>
                  <span className={`px-2 py-1 rounded-full text-xs font-medium ${selectedInvoice.status === 'completed' ? 'bg-green-100 text-green-700' : 'bg-yellow-100 text-yellow-700'}`}>
                    {selectedInvoice.status === 'completed' ? 'approved' : 'pending'}
                  </span>
                </div>
                <div>
                  <p className="text-sm text-gray-500 mb-1">Customer</p>
                  <p className="font-medium text-gray-900">{selectedInvoice.customer_name || 'N/A'}</p>
                </div>
                <div>
                  <p className="text-sm text-gray-500 mb-1">Partner</p>
                  <p className="font-medium text-gray-900">{selectedInvoice.partner_name || 'N/A'}</p>
                </div>
              </div>

              {/* Customer Invoice Table */}
              <div className="mb-8">
                <h3 className="font-bold text-gray-900 mb-4 border-b pb-2">Customer Invoice</h3>
                <table className="w-full text-sm">
                  <thead className="text-gray-500 border-b">
                    <tr>
                      <th className="py-2 font-medium text-left">Material</th>
                      <th className="py-2 font-medium text-right">Qty</th>
                      <th className="py-2 font-medium text-right">Rate</th>
                      <th className="py-2 font-medium text-right">Total</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-gray-100">
                    {selectedInvoice.items?.map((item: any, i: number) => (
                      <tr key={`cust-${i}`}>
                        <td className="py-3 text-gray-900">{item.scrap_type}</td>
                        <td className="py-3 text-gray-900 text-right">{item.weight} kg</td>
                        <td className="py-3 text-gray-900 text-right">₹{item.price_per_kg}</td>
                        <td className="py-3 text-gray-900 text-right font-medium">₹{item.total_price}</td>
                      </tr>
                    ))}
                    {(!selectedInvoice.items || selectedInvoice.items.length === 0) && (
                      <tr><td colSpan={4} className="py-3 text-center text-gray-500">No items recorded</td></tr>
                    )}
                  </tbody>
                  <tfoot>
                    <tr>
                      <td colSpan={3} className="py-4 font-bold text-gray-900">Total</td>
                      <td className="py-4 font-bold text-gray-900 text-right">₹{selectedInvoice.customer_amount || 0}</td>
                    </tr>
                  </tfoot>
                </table>
              </div>

              {/* Partner Invoice Table */}
              <div className="mb-6">
                <h3 className="font-bold text-gray-900 mb-4 border-b pb-2">Partner Invoice</h3>
                <table className="w-full text-sm">
                  <thead className="text-gray-500 border-b">
                    <tr>
                      <th className="py-2 font-medium text-left">Material</th>
                      <th className="py-2 font-medium text-right">Qty</th>
                      <th className="py-2 font-medium text-right">Rate (Est.)</th>
                      <th className="py-2 font-medium text-right">Total</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-gray-100">
                    {selectedInvoice.items?.map((item: any, i: number) => {
                      // We don't have separate partner rate in the DB structure currently, 
                      // so we approximate or use the exact total_price split evenly to match partner_amount
                      const itemRatio = (item.total_price || 0) / (selectedInvoice.customer_amount || 1)
                      const partnerEstTotal = (selectedInvoice.partner_amount || 0) * itemRatio
                      const partnerEstRate = partnerEstTotal / (item.weight || 1)
                      
                      return (
                        <tr key={`part-${i}`}>
                          <td className="py-3 text-gray-900">{item.scrap_type}</td>
                          <td className="py-3 text-gray-900 text-right">{item.weight} kg</td>
                          <td className="py-3 text-gray-900 text-right">₹{partnerEstRate.toFixed(1)}</td>
                          <td className="py-3 text-gray-900 text-right font-medium">₹{partnerEstTotal.toFixed(0)}</td>
                        </tr>
                      )
                    })}
                    {(!selectedInvoice.items || selectedInvoice.items.length === 0) && (
                      <tr><td colSpan={4} className="py-3 text-center text-gray-500">No items recorded</td></tr>
                    )}
                  </tbody>
                  <tfoot>
                    <tr>
                      <td colSpan={3} className="py-4 font-bold text-gray-900">Total</td>
                      <td className="py-4 font-bold text-gray-900 text-right">₹{selectedInvoice.partner_amount || 0}</td>
                    </tr>
                  </tfoot>
                </table>
              </div>
            </div>

            {/* Modal Footer */}
            <div className="p-6 bg-green-50 border-t shrink-0 flex justify-between items-center">
              <span className="font-bold text-green-800">Commission (Partner - Customer)</span>
              <span className="text-2xl font-bold text-green-600">₹{selectedInvoice.commission || 0}</span>
            </div>
            
            {/* Admin Actions */}
            {selectedInvoice.status === 'invoice_submitted' && (
              <div className="p-4 bg-white border-t flex justify-end gap-3 shrink-0">
                <Button variant="outline" onClick={() => setSelectedInvoice(null)}>Cancel</Button>
                <Button 
                  className="bg-green-600 hover:bg-green-700 text-white" 
                  onClick={() => approveMutation.mutate(selectedInvoice.order_id)}
                  disabled={approveMutation.isPending}
                >
                  {approveMutation.isPending ? 'Approving...' : 'Approve Invoice'}
                </Button>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  )
}
