'use client'

import React, { useState } from 'react'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { invoicesAPI } from '@/lib/api'
import { Button } from '@/components/ui/button'
import {
  RefreshCw, AlertCircle, FileText, CheckCircle2,
  XCircle, Search, Calendar, Eye, Download, IndianRupee, X
} from 'lucide-react'
import Link from 'next/link'

import { useSearchParams } from 'next/navigation'

export default function InvoicesPage() {
  const searchParams = useSearchParams()
  const [searchQuery, setSearchQuery] = useState(searchParams?.get('search') || '')
  const [statusFilter, setStatusFilter] = useState('All Statuses')
  const [customerFilter, setCustomerFilter] = useState('All Customers')
  const [dateFrom, setDateFrom] = useState('')
  const [dateTo, setDateTo] = useState('')
  
  const [selectedInvoice, setSelectedInvoice] = useState<any>(null)
  const qc = useQueryClient()

  const { data: rawInvoices, isLoading, error } = useQuery({
    queryKey: ['admin-invoices'],
    queryFn: () => invoicesAPI.getInvoices({}),
    refetchInterval: 10000,
  })

  const approveMutation = useMutation({
    mutationFn: (id: number) => invoicesAPI.approveInvoice(id),
    onSuccess: () => { 
      qc.invalidateQueries({ queryKey: ['admin-invoices'] }) 
      alert("✅ Invoice approved successfully!")
      setSelectedInvoice(null)
    },
    onError: (err: any) => {
      alert(`❌ ${err?.response?.data?.error || 'Approval failed'}`)
    },
  })

  let invoices: any[] = Array.isArray(rawInvoices) ? rawInvoices : []
  
  // Base filtering (only show orders that reached invoice stage)
  invoices = invoices.filter(i => ['invoice_submitted', 'invoice_approved', 'completed'].includes(i.status) || (i.status === 'cancelled' && i.customer_amount > 0))

  const approvedCount = invoices.filter((i) => i.status === 'completed' || i.status === 'invoice_approved').length
  const totalCommission = invoices.filter((i) => i.status === 'completed' || i.status === 'invoice_approved').reduce((sum, i) => sum + (parseFloat(i.commission) || 0), 0)

  // Apply dashboard filters
  if (searchQuery) {
    const sq = searchQuery.toLowerCase().replace(/^(km|inv)0*/, '') // Strip KM or INV prefix and leading zeros
    invoices = invoices.filter(i => 
      String(i.order_id).includes(sq) || 
      i.customer_name?.toLowerCase().includes(searchQuery.toLowerCase()) ||
      i.partner_name?.toLowerCase().includes(searchQuery.toLowerCase())
    )
  }
  if (statusFilter !== 'All Statuses') {
    invoices = invoices.filter(i => i.status === statusFilter)
  }
  if (customerFilter !== 'All Customers') {
    invoices = invoices.filter(i => i.customer_name === customerFilter)
  }
  if (dateFrom) {
    invoices = invoices.filter(i => new Date(i.created_at) >= new Date(dateFrom))
  }
  if (dateTo) {
    const end = new Date(dateTo)
    end.setHours(23, 59, 59, 999)
    invoices = invoices.filter(i => new Date(i.created_at) <= end)
  }

  // Unique customers for dropdown
  const uniqueCustomers = Array.from(new Set((Array.isArray(rawInvoices) ? rawInvoices : []).map(i => i.customer_name).filter(Boolean)))

  const exportCSV = () => {
    const rows = [
      ['Invoice ID', 'Order ID', 'Customer', 'Partner', 'Customer Total', 'Partner Total', 'Commission', 'Status', 'Processed At'],
      ...invoices.map(i => [
        `INV${String(i.order_id).padStart(5, '0')}`,
        `KM${String(i.order_id).padStart(5, '0')}`, 
        i.customer_name, 
        i.partner_name,
        i.customer_amount || 0,
        i.partner_amount || 0,
        i.commission || 0,
        i.status, 
        i.updated_at
      ])
    ]
    const csv = rows.map(r => r.join(',')).join('\n')
    const blob = new Blob([csv], { type: 'text/csv' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = `invoices-export-${new Date().toISOString().split('T')[0]}.csv`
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
             <span className="font-medium text-gray-900">Invoices</span>
          </div>
          <h1 className="text-2xl font-bold text-gray-900">Invoices</h1>
          <p className="text-gray-500 text-sm mt-1">All approved and pending invoices</p>
        </div>
        <Button className="bg-green-600 hover:bg-green-700 text-white" onClick={exportCSV}>
          <Download className="h-4 w-4 mr-2" /> Export CSV
        </Button>
      </div>

      {/* KPI Cards */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        <div className="bg-white rounded-xl border p-6 flex items-center justify-start gap-4 shadow-sm">
          <div className="h-12 w-12 rounded-full bg-green-50 flex items-center justify-center border border-green-100">
            <CheckCircle2 className="h-6 w-6 text-green-600" />
          </div>
          <div>
            <p className="text-2xl font-bold text-gray-900">{approvedCount}</p>
            <p className="text-sm font-medium text-gray-500">Approved Invoices</p>
          </div>
        </div>
        <div className="bg-white rounded-xl border p-6 flex items-center justify-start gap-4 shadow-sm">
          <div className="h-12 w-12 rounded-full bg-red-50 flex items-center justify-center border border-red-100">
            <XCircle className="h-6 w-6 text-red-500" />
          </div>
          <div>
            <p className="text-2xl font-bold text-gray-900">0</p>
            <p className="text-sm font-medium text-gray-500">Rejected Invoices</p>
          </div>
        </div>
        <div className="bg-white rounded-xl border p-6 flex items-center justify-start gap-4 shadow-sm">
          <div className="h-12 w-12 rounded-full bg-green-50 flex items-center justify-center border border-green-100">
            <FileText className="h-6 w-6 text-green-600" />
          </div>
          <div>
            <p className="text-2xl font-bold text-gray-900">₹{totalCommission.toFixed(0)}</p>
            <p className="text-sm font-medium text-gray-500">Total Commission</p>
          </div>
        </div>
      </div>

      {/* Filter Bar */}
      <div className="bg-white rounded-xl border shadow-sm p-4 flex flex-col md:flex-row gap-4 items-center">
        <div className="relative flex-1 w-full">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-gray-400" />
          <input 
            type="text" 
            placeholder="Search invoices..." 
            value={searchQuery}
            onChange={e => setSearchQuery(e.target.value)}
            className="w-full pl-10 pr-4 py-2 border rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-green-500 transition-shadow"
          />
        </div>
        <div className="flex gap-3 w-full md:w-auto overflow-x-auto items-center">
          <div className="flex items-center gap-2 border rounded-lg px-2 py-1 bg-gray-50 shrink-0">
            <input type="date" value={dateFrom} onChange={e => setDateFrom(e.target.value)} className="bg-transparent text-sm text-gray-600 focus:outline-none w-28" />
            <span className="text-gray-400">to</span>
            <input type="date" value={dateTo} onChange={e => setDateTo(e.target.value)} className="bg-transparent text-sm text-gray-600 focus:outline-none w-28" />
          </div>
          <select 
            value={statusFilter}
            onChange={e => setStatusFilter(e.target.value)}
            className="border rounded-lg px-3 py-2 text-sm text-gray-600 bg-white min-w-[120px] focus:outline-none focus:ring-2 focus:ring-green-500 shrink-0"
          >
            <option>All Statuses</option>
            <option value="completed">Completed</option>
            <option value="invoice_approved">Approved (Awaiting Payout)</option>
            <option value="invoice_submitted">Pending Admin Approval</option>
            <option value="cancelled">Cancelled</option>
          </select>
          <select 
            value={customerFilter}
            onChange={e => setCustomerFilter(e.target.value)}
            className="border rounded-lg px-3 py-2 text-sm text-gray-600 bg-white min-w-[120px] focus:outline-none focus:ring-2 focus:ring-green-500 shrink-0"
          >
            <option>All Customers</option>
            {uniqueCustomers.map((c: any) => <option key={c} value={c}>{c}</option>)}
          </select>
        </div>
      </div>

      {/* Pending Approvals Section */}
      {invoices.some(i => i.status === 'invoice_submitted') && (
        <div className="mb-10">
          <div className="flex items-center gap-2 mb-4">
            <div className="h-2 w-2 rounded-full bg-yellow-500 animate-pulse" />
            <h3 className="text-xl font-bold text-gray-900">Pending Approvals</h3>
          </div>
          <div className="bg-white rounded-2xl border-2 border-yellow-100 shadow-sm overflow-x-auto">
            <table className="w-full text-sm text-left">
              <thead className="bg-yellow-50/50 border-b text-gray-500">
                <tr>
                  <th className="px-6 py-4 font-semibold text-xs tracking-wider">Order ID</th>
                  <th className="px-6 py-4 font-semibold text-xs tracking-wider">Customer</th>
                  <th className="px-6 py-4 font-semibold text-xs tracking-wider text-right">Customer Total</th>
                  <th className="px-6 py-4 font-semibold text-xs tracking-wider text-right">Partner Total</th>
                  <th className="px-6 py-4 font-semibold text-xs tracking-wider">Status</th>
                  <th className="px-6 py-4 font-semibold text-xs tracking-wider text-center">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100 bg-white">
                {invoices.filter(i => i.status === 'invoice_submitted').map((inv: any) => (
                  <tr key={inv.order_id} className="hover:bg-yellow-50/30 transition-colors">
                    <td className="px-6 py-4 font-mono font-bold text-gray-900">KM{String(inv.order_id).padStart(5, '0')}</td>
                    <td className="px-6 py-4">
                      <div className="font-medium text-gray-900">{inv.customer_name}</div>
                      <div className="text-xs text-gray-500">{inv.partner_name}</div>
                    </td>
                    <td className="px-6 py-4 font-bold text-gray-900 text-right">₹{inv.customer_amount}</td>
                    <td className="px-6 py-4 font-bold text-gray-900 text-right">₹{inv.partner_amount}</td>
                    <td className="px-6 py-4">
                      <span className="px-2 py-1 bg-yellow-100 text-yellow-700 rounded-full text-[10px] font-bold uppercase tracking-wider">
                        Waiting for Approval
                      </span>
                    </td>
                    <td className="px-6 py-4 text-center">
                      <Button 
                        size="sm" 
                        className="bg-yellow-500 hover:bg-yellow-600 text-white font-bold px-4 h-8"
                        onClick={() => setSelectedInvoice(inv)}
                      >
                        Review & Approve
                      </Button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Invoices Table */}
      <h3 className="text-xl font-bold text-gray-900 mb-4">Invoice History</h3>
      
      {isLoading ? (
        <div className="flex items-center justify-center h-48 text-gray-500">
          <RefreshCw className="animate-spin h-6 w-6 mr-3" /> Loading invoices…
        </div>
      ) : error ? (
        <div className="flex items-center gap-3 p-6 bg-red-50 rounded-xl text-red-600">
          <AlertCircle className="h-5 w-5" />
          <span>Failed to load invoices. Is the backend running?</span>
        </div>
      ) : invoices.filter(i => i.status !== 'invoice_submitted').length === 0 ? (
        <div className="flex flex-col items-center justify-center h-48 text-gray-400 bg-white rounded-xl border border-dashed">
          <FileText className="h-10 w-10 mb-3 opacity-30" />
          <p>No processed invoices found</p>
        </div>
      ) : (
        <div className="bg-white rounded-xl border shadow-sm overflow-x-auto">
          <table className="w-full text-sm text-left">
            <thead className="bg-gray-50 border-b text-gray-500">
              <tr>
                <th className="px-6 py-4 font-semibold text-xs tracking-wider">Invoice ID</th>
                <th className="px-6 py-4 font-semibold text-xs tracking-wider">Order ID</th>
                <th className="px-6 py-4 font-semibold text-xs tracking-wider">Customer</th>
                <th className="px-6 py-4 font-semibold text-xs tracking-wider">Partner</th>
                <th className="px-6 py-4 font-semibold text-xs tracking-wider text-right">Customer Total</th>
                <th className="px-6 py-4 font-semibold text-xs tracking-wider text-right">Partner Total</th>
                <th className="px-6 py-4 font-semibold text-xs tracking-wider text-right">Commission</th>
                <th className="px-6 py-4 font-semibold text-xs tracking-wider">Status</th>
                <th className="px-6 py-4 font-semibold text-xs tracking-wider">Processed At</th>
                <th className="px-6 py-4 font-semibold text-xs tracking-wider text-center">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100 bg-white">
              {invoices.filter(i => i.status !== 'invoice_submitted').map((inv: any) => (
                <tr key={inv.order_id} className="hover:bg-gray-50 transition-colors">
                  <td className="px-6 py-4 font-mono font-medium text-gray-700">INV{String(inv.order_id).padStart(5, '0')}</td>
                  <td className="px-6 py-4 font-mono font-medium text-gray-700">KM{String(inv.order_id).padStart(5, '0')}</td>
                  <td className="px-6 py-4 font-medium text-gray-900">{inv.customer_name || 'N/A'}</td>
                  <td className="px-6 py-4 font-medium text-gray-900">{inv.partner_name || 'N/A'}</td>
                  <td className="px-6 py-4 font-semibold text-gray-900 text-right">₹{inv.customer_amount || 0}</td>
                  <td className="px-6 py-4 font-semibold text-gray-900 text-right">₹{inv.partner_amount || 0}</td>
                  <td className="px-6 py-4 font-semibold text-green-600 text-right">₹{inv.commission || 0}</td>
                  <td className="px-6 py-4">
                    <span className={`px-2 py-1 rounded-full text-xs font-medium whitespace-nowrap ${
                      inv.status === 'completed' ? 'bg-green-100 text-green-700' : 
                      inv.status === 'invoice_approved' ? 'bg-blue-100 text-blue-700' :
                      inv.status === 'cancelled' ? 'bg-red-100 text-red-700' :
                      'bg-yellow-100 text-yellow-700'
                    }`}>
                      {inv.status === 'completed' ? 'completed' : 
                       inv.status === 'invoice_approved' ? 'approved (unpaid)' :
                       inv.status === 'cancelled' ? 'cancelled' : 
                       'pending'}
                    </span>
                  </td>
                  <td className="px-6 py-4 text-gray-600 text-xs whitespace-nowrap">
                    {new Date(inv.updated_at || inv.created_at).toLocaleDateString('en-IN', { month:'short', day:'2-digit' })}, {new Date(inv.updated_at || inv.created_at).toLocaleTimeString('en-IN', {hour:'2-digit', minute:'2-digit'})}
                  </td>
                  <td className="px-6 py-4 text-center">
                    <div className="flex items-center justify-center gap-3">
                      <button onClick={() => setSelectedInvoice(inv)} className="text-gray-400 hover:text-green-600 transition-colors" title="View Details">
                        <Eye className="h-4 w-4" />
                      </button>
                      <button 
                        onClick={() => {
                          const rows = [['Field', 'Value'], ['Invoice ID', `INV${String(inv.order_id).padStart(5,'0')}`], ['Order ID', `KM${String(inv.order_id).padStart(5,'0')}`], ['Customer', inv.customer_name || ''], ['Partner', inv.partner_name || ''], ['Customer Total', inv.customer_amount || 0], ['Partner Total', inv.partner_amount || 0], ['Commission', inv.commission || 0], ['Status', inv.status]]
                          const csv = rows.map(r => r.join(',')).join('\n')
                          const blob = new Blob([csv], { type: 'text/csv' })
                          const url = URL.createObjectURL(blob)
                          const a = document.createElement('a')
                          a.href = url
                          a.download = `invoice-KM${String(inv.order_id).padStart(5,'0')}.csv`
                          a.click()
                          URL.revokeObjectURL(url)
                        }}
                        className="text-gray-400 hover:text-blue-600 transition-colors" title="Download Invoice"
                      >
                        <Download className="h-4 w-4" />
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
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
                  <span className={`px-2 py-1 rounded-full text-xs font-medium whitespace-nowrap ${
                    selectedInvoice.status === 'completed' ? 'bg-green-100 text-green-700' : 
                    selectedInvoice.status === 'invoice_approved' ? 'bg-blue-100 text-blue-700' :
                    selectedInvoice.status === 'cancelled' ? 'bg-red-100 text-red-700' :
                    'bg-yellow-100 text-yellow-700'
                  }`}>
                    {selectedInvoice.status === 'completed' ? 'completed' : 
                     selectedInvoice.status === 'invoice_approved' ? 'approved (unpaid)' :
                     selectedInvoice.status === 'cancelled' ? 'cancelled' : 
                     'pending'}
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
