'use client'

import React, { useState } from 'react'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { partnersAPI, ordersAPI } from '@/lib/api'
import { Button } from '@/components/ui/button'
import { Switch } from "@/components/ui/switch"
import Link from 'next/link'
import {
  ArrowLeft, Bell, Edit, Download, Phone, Mail, MapPin, Truck, Warehouse,
  Star, RefreshCw, AlertCircle, Package, CheckCircle2, XCircle, Wallet
} from 'lucide-react'
import { PieChart, Pie, Cell, ResponsiveContainer, Tooltip as RechartsTooltip } from 'recharts'

type Tab = 'Order History' | 'Documents' | 'Scrap Summary'

export default function PartnerProfilePage({ params }: { params: Promise<{ id: string }> }) {
  const unwrappedParams = React.use(params)
  const partnerId = parseInt(unwrappedParams.id)
  const [activeTab, setActiveTab] = useState<Tab>('Order History')
  const qc = useQueryClient()

  // Data fetching
  const { data: rawPartners, isLoading: loadingPartner, error: partnerError } = useQuery({
    queryKey: ['admin-partners'],
    queryFn: () => partnersAPI.getPartners(),
    refetchInterval: 15000,
  })

  const { data: allOrdersData, isLoading: loadingOrders } = useQuery({
    queryKey: ['orders', 'all'],
    queryFn: () => ordersAPI.getOrders(),
    staleTime: 30000,
  })

  const allPartners: any[] = Array.isArray(rawPartners) ? rawPartners : []
  const partner = allPartners.find((p) => p.id === partnerId) || null

  const allOrders: any[] = allOrdersData?.results || allOrdersData || []
  const partnerOrders = allOrders.filter((o: any) => o.partner_id === partnerId || o.partner_name === partner?.name)

  const toggleMutation = useMutation({
    mutationFn: () => partnersAPI.togglePartner(partnerId),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['admin-partners'] }),
  })

  const approveMutation = useMutation({
    mutationFn: () => partnersAPI.approvePartner(partnerId),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['admin-partners'] })
      alert("Partner approved successfully!")
    },
  })

  const rejectMutation = useMutation({
    mutationFn: () => partnersAPI.rejectPartner(partnerId),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['admin-partners'] })
      alert("Partner application rejected.")
    },
  })

  if (loadingPartner) {
    return (
      <div className="flex items-center justify-center h-64 text-gray-500 bg-gray-50 min-h-screen">
        <RefreshCw className="animate-spin h-6 w-6 mr-3" /> Loading partner profile...
      </div>
    )
  }

  if (partnerError || !partner) {
    return (
      <div className="p-6 bg-gray-50 min-h-screen">
        <div className="flex items-center gap-3 p-6 bg-red-50 rounded-xl text-red-600 mb-4">
          <AlertCircle className="h-5 w-5" />
          <span>Partner not found.</span>
        </div>
        <Button variant="outline" asChild>
          <Link href="/partners"><ArrowLeft className="h-4 w-4 mr-2" /> Back to Partners</Link>
        </Button>
      </div>
    )
  }

  // Derived stats
  const completedOrders = partnerOrders.filter((o: any) => o.status === 'completed').length
  const cancelledOrders = partnerOrders.filter((o: any) => o.status === 'cancelled').length
  
  const chartData = [
    { name: 'This Partner', value: partnerOrders.length || 1, color: '#22c55e' },
    { name: 'Others', value: Math.max(allOrders.length - partnerOrders.length, 0), color: '#0ea5e9' },
  ]

  // Mock specific data to match screenshot vibe if backend fields are missing
  const initial = partner.name?.charAt(0).toUpperCase() || 'P'
  let bg = 'bg-gray-100 text-gray-600'
  if (['S', 'V'].includes(initial)) bg = 'bg-green-100 text-green-700'
  else if (['R', 'A'].includes(initial)) bg = 'bg-blue-100 text-blue-700'

  const exportCSV = () => {
    const rows = [
      ['Order ID', 'Pickup Date', 'Customer', 'Area', 'Customer Amt', 'Partner Amt', 'Commission', 'Status', 'Completed At'],
      ...partnerOrders.map(o => [
        `KM${String(o.order_id).padStart(5, '0')}`,
        o.pickup_date,
        o.customer_name,
        o.customer_address?.split(',')[0] || '-',
        o.customer_amount || 0,
        o.partner_amount || 0,
        o.commission || 0,
        o.status,
        o.status === 'completed' ? o.updated_at : '-'
      ])
    ]
    const csv = rows.map(r => r.join(',')).join('\n')
    const blob = new Blob([csv], { type: 'text/csv' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = `${partner.name.replace(/\s+/g, '-')}-orders.csv`
    a.click()
    URL.revokeObjectURL(url)
  }

  return (
    <div className="p-6 space-y-6 max-w-full bg-gray-50 min-h-screen">
      {/* Header & Breadcrumbs */}
      <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4 bg-white p-6 rounded-lg border shadow-sm">
        <div>
          <div className="flex items-center gap-2 text-sm text-gray-500 mb-2">
             <Link href="/" className="hover:text-green-600">Dashboard</Link>
             <span>›</span>
             <Link href="/partners" className="hover:text-green-600">Partners</Link>
             <span>›</span>
             <span className="font-medium text-gray-900">{partner.name || 'Unnamed Partner'}</span>
          </div>
          <h1 className="text-2xl font-bold text-gray-900">{partner.name || 'Unnamed Partner'}</h1>
          <p className="text-gray-500 text-sm mt-1">Partner ID: KM{String(partner.id).padStart(6, '0')}</p>
        </div>
        <div className="flex items-center gap-3 overflow-x-auto w-full md:w-auto pb-2 md:pb-0">
          <Button variant="outline" className="bg-white shrink-0" asChild>
            <Link href="/partners"><ArrowLeft className="h-4 w-4 mr-2" /> Back to Partners</Link>
          </Button>
          <Button variant="outline" className="bg-white shrink-0">
            <Bell className="h-4 w-4 mr-2" /> Send Notification
          </Button>
          <Button variant="outline" className="bg-white shrink-0">
            <Edit className="h-4 w-4 mr-2" /> Edit
          </Button>
          <Button variant="outline" className="bg-white shrink-0" onClick={exportCSV}>
            <Download className="h-4 w-4 mr-2" /> Export CSV
          </Button>
          {partner.status !== 'approved' && (
            <>
              <Button 
                className="bg-green-600 hover:bg-green-700 text-white shrink-0"
                onClick={() => { if(confirm("Approve this partner?")) approveMutation.mutate() }}
                disabled={approveMutation.isPending}
              >
                <CheckCircle2 className="h-4 w-4 mr-2" /> Approve Partner
              </Button>
              <Button 
                variant="destructive" 
                className="shrink-0"
                onClick={() => { if(confirm("Reject this partner application?")) rejectMutation.mutate() }}
                disabled={rejectMutation.isPending}
              >
                <XCircle className="h-4 w-4 mr-2" /> Reject
              </Button>
            </>
          )}
        </div>
      </div>

      {/* Profile Info Card */}
      <div className="bg-white rounded-xl border shadow-sm p-6 flex flex-col md:flex-row gap-6 items-start md:items-center relative">
        <div className={`w-20 h-20 shrink-0 rounded-xl flex items-center justify-center text-3xl font-bold ${bg}`}>
          {initial}
        </div>
        
        <div className="flex-1 space-y-3">
          <div className="flex items-center gap-3">
            <h2 className="text-xl font-bold text-gray-900">{partner.name}</h2>
            {partner.is_available && <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-green-500 text-white uppercase">Live</span>}
            <span className={`px-2 py-0.5 rounded text-[10px] font-bold border uppercase ${partner.status === 'approved' ? 'bg-green-50 text-green-700 border-green-200' : 'bg-yellow-50 text-yellow-700 border-yellow-200'}`}>
              {partner.status}
            </span>
          </div>
          
          <div className="flex flex-wrap gap-x-6 gap-y-2 text-sm text-gray-600">
            <div className="flex items-center gap-2"><Phone className="h-4 w-4 text-gray-400" /> {partner.phone}</div>
            {partner.email && <div className="flex items-center gap-2"><Mail className="h-4 w-4 text-gray-400" /> {partner.email}</div>}
            <div className="flex items-center gap-2"><MapPin className="h-4 w-4 text-gray-400" /> {partner.city || partner.address || 'Location not set'}</div>
          </div>
          
          <div className="flex flex-wrap gap-x-6 gap-y-2 text-sm text-gray-600">
            <div className="flex items-center gap-2"><Truck className="h-4 w-4 text-gray-400" /> Vehicle: <span className="font-medium text-gray-900">{partner.vehicle_number || 'KA-01-AB-1234'} ({partner.vehicle_type || 'Pickup Truck'})</span></div>
            <div className="flex items-center gap-2"><Warehouse className="h-4 w-4 text-gray-400" /> Godown: <span className="font-medium text-gray-900">Yes</span></div>
          </div>

          <div className="flex items-center gap-1 text-sm font-semibold text-gray-700 pt-1">
            <Star className="h-4 w-4 text-amber-400 fill-amber-400" /> 4.7 rating
          </div>
        </div>

        <div className="absolute top-6 right-6 flex items-center gap-3">
          <span className="text-sm font-medium text-gray-600">Active</span>
          <Switch 
            checked={partner.is_available} 
            onCheckedChange={() => toggleMutation.mutate()}
            disabled={toggleMutation.isPending}
            className="data-[state=checked]:bg-green-500"
          />
        </div>
      </div>

      {/* KPIs */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white rounded-xl border p-4 flex items-center gap-4 shadow-sm">
          <div className="p-3 rounded-lg bg-gray-50 border border-gray-100"><Package className="h-5 w-5 text-gray-600" /></div>
          <div>
            <p className="text-2xl font-bold text-gray-900">{partnerOrders.length}</p>
            <p className="text-xs font-medium text-gray-500">Total Orders</p>
          </div>
        </div>
        <div className="bg-white rounded-xl border p-4 flex items-center gap-4 shadow-sm">
          <div className="p-3 rounded-lg bg-green-50 border border-green-100"><CheckCircle2 className="h-5 w-5 text-green-600" /></div>
          <div>
            <p className="text-2xl font-bold text-gray-900">{completedOrders}</p>
            <p className="text-xs font-medium text-gray-500">Completed</p>
          </div>
        </div>
        <div className="bg-white rounded-xl border p-4 flex items-center gap-4 shadow-sm">
          <div className="p-3 rounded-lg bg-red-50 border border-red-100"><XCircle className="h-5 w-5 text-red-500" /></div>
          <div>
            <p className="text-2xl font-bold text-gray-900">{cancelledOrders}</p>
            <p className="text-xs font-medium text-gray-500">Cancelled</p>
          </div>
        </div>
        <div className="bg-white rounded-xl border p-4 flex items-center gap-4 shadow-sm">
          <div className="p-3 rounded-lg bg-blue-50 border border-blue-100"><Wallet className="h-5 w-5 text-blue-600" /></div>
          <div>
            <p className="text-2xl font-bold text-gray-900">₹{partner.wallet_balance || '5,420'}</p>
            <p className="text-xs font-medium text-gray-500">Wallet Balance</p>
          </div>
        </div>
      </div>

      {/* Donut Chart */}
      <div className="bg-white rounded-xl border shadow-sm p-6 relative">
        <h3 className="text-lg font-bold text-gray-900 mb-2 flex items-center gap-2">
          Partner Contribution to Company
        </h3>
        <div className="h-64">
          <ResponsiveContainer width="100%" height="100%">
            <PieChart>
              <Pie
                data={chartData}
                cx="50%"
                cy="50%"
                innerRadius={70}
                outerRadius={100}
                paddingAngle={2}
                dataKey="value"
              >
                {chartData.map((entry, index) => (
                  <Cell key={`cell-${index}`} fill={entry.color} />
                ))}
              </Pie>
              <RechartsTooltip />
            </PieChart>
          </ResponsiveContainer>
        </div>
        <div className="flex justify-center gap-4 mt-2">
          {chartData.map(d => (
            <div key={d.name} className="flex items-center gap-2"><div className="w-3 h-3 rounded-sm" style={{backgroundColor: d.color}}></div><span className="text-xs font-medium text-gray-600">{d.name}</span></div>
          ))}
        </div>
      </div>

      {/* Tabs Section */}
      <div className="bg-white rounded-xl border shadow-sm overflow-hidden">
        <div className="flex border-b overflow-x-auto">
          {(['Order History', 'Documents', 'Scrap Summary'] as Tab[]).map((tab) => (
            <button
              key={tab}
              onClick={() => setActiveTab(tab)}
              className={`px-6 py-4 text-sm font-semibold whitespace-nowrap transition-colors ${
                activeTab === tab
                  ? 'border-b-2 border-green-600 text-green-700'
                  : 'text-gray-500 hover:text-gray-700 hover:bg-gray-50'
              }`}
            >
              {tab}
            </button>
          ))}
        </div>

        <div className="p-0">
          {activeTab === 'Order History' && (
            <div className="overflow-x-auto">
              <table className="w-full text-sm text-left">
                <thead className="bg-gray-50 border-b text-gray-500">
                  <tr>
                    <th className="px-6 py-4 font-semibold text-xs tracking-wider">Order ID</th>
                    <th className="px-6 py-4 font-semibold text-xs tracking-wider">Pickup Date</th>
                    <th className="px-6 py-4 font-semibold text-xs tracking-wider">Customer</th>
                    <th className="px-6 py-4 font-semibold text-xs tracking-wider">Area</th>
                    <th className="px-6 py-4 font-semibold text-xs tracking-wider">Scrap Category</th>
                    <th className="px-6 py-4 font-semibold text-xs tracking-wider">Weight</th>
                    <th className="px-6 py-4 font-semibold text-xs tracking-wider text-right">Customer Amt</th>
                    <th className="px-6 py-4 font-semibold text-xs tracking-wider text-right">Partner Amt</th>
                    <th className="px-6 py-4 font-semibold text-xs tracking-wider text-right">Commission</th>
                    <th className="px-6 py-4 font-semibold text-xs tracking-wider">Status</th>
                    <th className="px-6 py-4 font-semibold text-xs tracking-wider">Completed At</th>
                  </tr>
                </thead>
                {loadingOrders ? (
                  <tbody><tr><td colSpan={11} className="py-12 text-center text-gray-500">Loading orders...</td></tr></tbody>
                ) : partnerOrders.length === 0 ? (
                  <tbody><tr><td colSpan={11} className="py-12 text-center text-gray-500">No orders found for this partner.</td></tr></tbody>
                ) : (
                  <tbody className="divide-y divide-gray-100 bg-white">
                    {partnerOrders.map((o: any) => (
                      <tr key={o.order_id} className="hover:bg-gray-50 transition-colors">
                        <td className="px-6 py-4 font-mono font-medium text-gray-700">KM{String(o.order_id).padStart(5, '0')}</td>
                        <td className="px-6 py-4 text-gray-600">{new Date(o.pickup_date).toLocaleDateString('en-IN', { month:'short', day:'2-digit', year:'numeric'})}</td>
                        <td className="px-6 py-4 font-medium text-gray-900">{o.customer_name || 'N/A'}</td>
                        <td className="px-6 py-4 text-gray-600 truncate max-w-[150px]">{o.address_text || o.pickup_address || o.city || 'Unknown'}</td>
                        <td className="px-6 py-4">
                          <span className="px-2 py-1 rounded-full text-[10px] font-medium bg-gray-100 text-gray-600 border border-gray-200 max-w-[150px] block truncate">
                            {o.scrap_types && o.scrap_types.length > 0 ? o.scrap_types.join(', ') : 'Mixed Household'}
                          </span>
                        </td>
                        <td className="px-6 py-4 text-gray-600">{o.items?.reduce((acc: number, i: any) => acc + (parseFloat(i.weight) || 0), 0) || '-'} kg</td>
                        <td className="px-6 py-4 font-semibold text-gray-900 text-right">₹{o.customer_amount || 0}</td>
                        <td className="px-6 py-4 font-semibold text-gray-900 text-right">₹{o.partner_amount || 0}</td>
                        <td className="px-6 py-4 font-semibold text-green-600 text-right">₹{o.commission || 0}</td>
                        <td className="px-6 py-4">
                          <span className={`px-2 py-1 rounded-full text-[10px] font-medium uppercase tracking-wide ${o.status === 'completed' ? 'bg-green-100 text-green-700' : 'bg-yellow-100 text-yellow-700'}`}>
                            {o.status}
                          </span>
                        </td>
                        <td className="px-6 py-4 text-gray-600 whitespace-nowrap">
                          {o.status === 'completed' && o.created_at ? new Date(o.created_at).toLocaleDateString('en-IN', { month:'short', day:'2-digit', hour:'2-digit', minute:'2-digit'}) : '-'}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                )}
              </table>
            </div>
          )}

          {activeTab === 'Documents' && (
            <div className="p-12 text-center text-gray-500 bg-gray-50/50">
              <p>No documents uploaded yet.</p>
            </div>
          )}

          {activeTab === 'Scrap Summary' && (
            <div className="p-12 text-center text-gray-500 bg-gray-50/50">
              <p>Scrap summary module in development.</p>
            </div>
          )}
        </div>
      </div>
    </div>
  )
}
