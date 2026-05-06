'use client'

import React from 'react'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { Card, CardContent } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { MoreVertical, MapPin, Truck, Phone, RefreshCw, AlertCircle, Package } from 'lucide-react'
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from '@/components/ui/dropdown-menu'
import { ordersAPI } from '@/lib/api'
import Link from 'next/link'

const STATUS_CONFIG: Record<string, { label: string; color: string }> = {
  assigned:         { label: 'Assigned',        color: '#3b82f6' },
  on_the_way:       { label: 'On The Way',      color: '#06b6d4' },
  arrived:          { label: 'Arrived',         color: '#16a34a' },
  collecting:       { label: 'Collecting',      color: '#8b5cf6' },
  invoice_submitted:{ label: 'Invoice Pending', color: '#f59e0b' },
  invoice_approved: { label: 'Awaiting Payment', color: '#10b981' },
}

export default function OngoingOrdersPage() {
  const queryClient = useQueryClient()

  const { data: ordersData, isLoading, error, refetch } = useQuery({
    queryKey: ['ongoing-orders'],
    queryFn: () => ordersAPI.getOrders(),   // fetch all, filter client-side
    refetchInterval: 5000,
  })

  const cancelMutation = useMutation({
    mutationFn: (orderId: number) => ordersAPI.cancelOrder(orderId),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['ongoing-orders'] })
      alert('✅ Order cancelled!')
    },
    onError: (err: any) => alert(`❌ ${err?.response?.data?.error || 'Failed'}`),
  })

  const reassignMutation = useMutation({
    mutationFn: (orderId: number) => ordersAPI.reassignOrder(orderId, { reset_to_pending: true }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['ongoing-orders'] })
      alert('✅ Order reset to pending')
    },
    onError: (err: any) => alert(`❌ ${err?.response?.data?.error || 'Failed'}`),
  })

  const allOrders: any[] = ordersData?.results || ordersData || []
  const orders = allOrders.filter((o: any) =>
    ['assigned', 'on_the_way', 'arrived', 'collecting', 'invoice_submitted', 'invoice_approved'].includes(o.status)
  )

  return (
    <div className="space-y-6">
      <div className="flex justify-between items-center">
        <div>
          <h2 className="text-2xl font-bold tracking-tight text-gray-900">Ongoing Orders</h2>
          <p className="text-muted-foreground">Active orders in progress · {orders.length} orders</p>
        </div>
        <div className="flex space-x-2">
          <Link href="/"><Button variant="outline">← Dashboard</Button></Link>
          <Button variant="outline" onClick={() => refetch()} className="gap-2">
            <RefreshCw className="h-4 w-4" /> Refresh
          </Button>
        </div>
      </div>

      {isLoading ? (
        <div className="flex items-center justify-center h-40 text-gray-500">
          <RefreshCw className="animate-spin h-6 w-6 mr-3" /> Loading...
        </div>
      ) : error ? (
        <div className="flex items-center gap-3 p-6 bg-red-50 rounded-xl text-red-600">
          <AlertCircle className="h-5 w-5" /><span>Failed to load orders.</span>
        </div>
      ) : orders.length === 0 ? (
        <div className="flex flex-col items-center justify-center h-64 text-gray-400 bg-white rounded-xl border border-dashed">
          <Package className="h-12 w-12 mb-4 opacity-40" />
          <p className="text-lg font-medium">No ongoing orders</p>
        </div>
      ) : (
        <Card>
          <CardContent className="p-0">
            <div className="overflow-x-auto">
              <table className="w-full text-sm text-left">
                <thead className="bg-gray-50 border-b">
                  <tr>
                    <th className="px-5 py-3.5 font-semibold text-gray-700">Order ID</th>
                    <th className="px-5 py-3.5 font-semibold text-gray-700">Customer</th>
                    <th className="px-5 py-3.5 font-semibold text-gray-700">Address</th>
                    <th className="px-5 py-3.5 font-semibold text-gray-700">Partner</th>
                    <th className="px-5 py-3.5 font-semibold text-gray-700">Items</th>
                    <th className="px-5 py-3.5 font-semibold text-gray-700">Status</th>
                    <th className="px-5 py-3.5 text-right font-semibold text-gray-700">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-100">
                  {orders.map((order: any) => {
                    const cfg = STATUS_CONFIG[order.status] || { label: order.status, color: '#888' }
                    return (
                      <tr key={order.order_id} className="hover:bg-gray-50">
                        <td className="px-5 py-3.5 font-mono font-bold text-gray-700">#{order.order_id}</td>
                        <td className="px-5 py-3.5">
                          <div className="font-medium text-gray-900">{order.customer_name || '—'}</div>
                          <div className="text-xs text-gray-500 flex items-center gap-1"><Phone className="h-3 w-3"/>{order.phone || '—'}</div>
                        </td>
                        <td className="px-5 py-3.5 max-w-[160px]">
                          <div className="flex items-start gap-1">
                            <MapPin className="h-4 w-4 mt-0.5 text-gray-400 flex-shrink-0"/>
                            <span className="text-xs text-gray-600 line-clamp-2">{order.address_text || '—'}</span>
                          </div>
                        </td>
                        <td className="px-5 py-3.5">
                          {order.partner_name ? (
                            <div className="flex items-center gap-1 text-kabadi-700 font-medium">
                              <Truck className="h-4 w-4 flex-shrink-0"/>
                              {order.partner_name}
                            </div>
                          ) : <span className="text-gray-400">No partner</span>}
                        </td>
                        <td className="px-5 py-3.5 text-xs text-gray-600">
                          {order.scrap_types?.join(', ') || 'Mixed'}
                        </td>
                        <td className="px-5 py-3.5">
                          <span className="px-2.5 py-1 rounded-full text-xs font-semibold border"
                            style={{ color: cfg.color, borderColor: cfg.color + '40', backgroundColor: cfg.color + '15' }}>
                            {cfg.label}
                          </span>
                        </td>
                        <td className="px-5 py-3.5 text-right">
                          <DropdownMenu>
                            <DropdownMenuTrigger asChild>
                              <Button variant="ghost" className="h-8 w-8 p-0">
                                <MoreVertical className="h-4 w-4" />
                              </Button>
                            </DropdownMenuTrigger>
                            <DropdownMenuContent align="end">
                              <DropdownMenuItem onClick={() => {
                                if (confirm('Reset this order back to pending?')) {
                                  reassignMutation.mutate(order.order_id)
                                }
                              }}>
                                Reset to Pending
                              </DropdownMenuItem>
                              <DropdownMenuItem className="text-red-600" onClick={() => {
                                if (confirm('Cancel this order?')) cancelMutation.mutate(order.order_id)
                              }}>
                                Cancel Order
                              </DropdownMenuItem>
                            </DropdownMenuContent>
                          </DropdownMenu>
                        </td>
                      </tr>
                    )
                  })}
                </tbody>
              </table>
            </div>
          </CardContent>
        </Card>
      )}
    </div>
  )
}
