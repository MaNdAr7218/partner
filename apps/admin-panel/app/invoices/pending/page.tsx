'use client'

import React from 'react'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { Card, CardContent } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { ArrowLeft, ArrowRight, IndianRupee, Banknote, RefreshCw, AlertCircle, CheckCircle } from 'lucide-react'
import { invoicesAPI } from '@/lib/api'
import Link from 'next/link'

export default function PendingInvoicesPage() {
  const queryClient = useQueryClient()

  // Fetch orders with status invoice_submitted
  const { data: rawInvoices, isLoading, error, refetch } = useQuery({
    queryKey: ['pending-invoices'],
    queryFn: () => invoicesAPI.getInvoices({ status: 'pending_approval' }),
    refetchInterval: 10000,
  })

  const invoices: any[] = Array.isArray(rawInvoices) ? rawInvoices : []

  const approveMutation = useMutation({
    mutationFn: (id: number) => invoicesAPI.approveInvoice(id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['pending-invoices'] })
      queryClient.invalidateQueries({ queryKey: ['admin-invoices'] })
      alert('✅ Invoice approved. Waiting for partner to confirm payment and complete order.')
    },
    onError: (err: any) => {
      alert(`❌ ${err?.response?.data?.error || 'Approval failed'}`)
    },
  })

  return (
    <div className="max-w-4xl mx-auto space-y-6">
      <div className="flex justify-between items-center bg-white p-6 rounded-lg border shadow-sm">
        <div>
          <h2 className="text-2xl font-bold tracking-tight text-gray-900">Pending Invoice Approvals</h2>
          <p className="text-muted-foreground">Invoices waiting for admin review before partner payment confirmation</p>
        </div>
        <div className="flex space-x-3">
          <Button variant="outline" className="text-kabadi-600 border-kabadi-600" asChild>
            <Link href="/">
              <ArrowLeft className="mr-2 h-4 w-4" /> Back to Dashboard
            </Link>
          </Button>
          <Button variant="outline" onClick={() => refetch()}>
            <RefreshCw className="h-4 w-4" />
          </Button>
        </div>
      </div>

      {isLoading ? (
        <div className="flex items-center justify-center p-12 text-gray-500">
          <RefreshCw className="animate-spin h-6 w-6 mr-3" /> Loading pending invoices...
        </div>
      ) : error ? (
        <div className="flex items-center gap-3 p-6 bg-red-50 rounded-xl text-red-600">
          <AlertCircle className="h-5 w-5" />
          <span>Failed to load invoices.</span>
        </div>
      ) : invoices.length === 0 ? (
        <div className="text-center py-12 bg-white rounded-lg border shadow-sm">
          <Banknote className="mx-auto h-12 w-12 text-gray-300" />
          <h3 className="mt-4 text-lg font-medium text-gray-900">No pending invoices</h3>
          <p className="mt-2 text-sm text-gray-500">You're all caught up! There are no invoices waiting for approval.</p>
        </div>
      ) : (
        <div className="space-y-4">
          {invoices.map((invoice) => (
            <Card key={invoice.order_id} className="transition-all hover:border-kabadi-500 hover:shadow-md cursor-pointer group">
              <CardContent className="p-6">
                <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
                  <div className="flex items-center space-x-4">
                    <div className="h-12 w-12 bg-orange-50 rounded-full flex items-center justify-center border border-orange-200 flex-shrink-0">
                      <Banknote className="h-6 w-6 text-orange-600" />
                    </div>
                    <div>
                      <div className="flex items-center space-x-2">
                         <h3 className="text-lg font-bold text-gray-900">#{invoice.order_id}</h3>
                         <span className="px-2 py-0.5 bg-gray-100 text-gray-600 rounded text-xs border uppercase tracking-wider">Partner Invoice</span>
                      </div>
                      <p className="text-sm text-gray-500 mt-1">
                         {invoice.customer_name || 'Customer'} → <span className="font-medium text-kabadi-600">{invoice.partner_name || 'Partner'}</span>
                      </p>
                      {invoice.items && invoice.items.length > 0 && (
                        <div className="mt-2 flex flex-wrap gap-2">
                           {invoice.items.map((item: any, idx: number) => (
                              <span key={idx} className="text-xs text-gray-500 bg-gray-100 px-2 py-0.5 rounded">
                                 {item.scrap_type} ({item.weight}kg): ₹{item.total_price}
                              </span>
                           ))}
                        </div>
                      )}
                    </div>
                  </div>

                  <div className="flex items-center space-x-6 justify-between md:justify-end">
                    <div className="text-right">
                      <div className="text-xs text-gray-500 uppercase tracking-wider font-semibold">Partner Amount</div>
                      <div className="text-xl font-bold text-gray-900 flex items-center justify-end">
                        <IndianRupee className="h-4 w-4 mr-0.5 text-gray-400" /> {invoice.partner_amount ?? '—'}
                      </div>
                    </div>
                    
                    <Button 
                      onClick={(e) => {
                        e.stopPropagation()
                        if (confirm(`Approve invoice for Order #${invoice.order_id}?`)) {
                          approveMutation.mutate(invoice.order_id)
                        }
                      }}
                      disabled={approveMutation.isPending}
                      className="bg-kabadi-600 hover:bg-kabadi-700 text-white"
                    >
                      <CheckCircle className="mr-2 h-4 w-4" />
                      {approveMutation.isPending ? 'Approving...' : 'Approve'}
                    </Button>
                  </div>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      )}
    </div>
  )
}
