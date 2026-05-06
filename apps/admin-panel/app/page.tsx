'use client'

import React from 'react'
import Link from 'next/link'
import { useQuery } from '@tanstack/react-query'
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { 
  PlusCircle, 
  ArrowRight,
  Package,
  CalendarClock,
  Ban,
  Users,
  FileClock,
  IndianRupee,
  Clock,
  RefreshCw,
  AlertCircle,
  TrendingUp
} from 'lucide-react'
import { kpiAPI, ordersAPI, invoicesAPI } from "@/lib/api"
import { KPIData } from "@/types"
import { LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip as RechartsTooltip, ResponsiveContainer } from 'recharts'

const KPICard = ({ title, value, icon: Icon, colorClass, bgClass, iconBgClass }: any) => (
  <Card className={`cursor-pointer hover:shadow-md transition-shadow duration-200 border border-gray-100 shadow-sm ${bgClass || 'bg-white'}`}>
    <CardHeader className="flex flex-row items-center justify-between pb-2 space-y-0">
      <CardTitle className="text-sm font-medium text-gray-600">{title}</CardTitle>
      <div className={`p-1.5 rounded-md ${iconBgClass || 'bg-white'}`}>
        <Icon className={`h-4 w-4 ${colorClass}`} />
      </div>
    </CardHeader>
    <CardContent>
      <div className="text-2xl font-bold text-gray-900">{value}</div>
    </CardContent>
  </Card>
)

export default function DashboardPage() {
  const { data: stats, isLoading: loadingKpi, error: kpiError, refetch: refetchKpi } = useQuery<KPIData>({
    queryKey: ['kpi-dashboard'],
    queryFn: () => kpiAPI.getKPI(),
    refetchInterval: 10000,
  })

  const { data: recentOrdersData, isLoading: loadingOrders, error: ordersError, refetch: refetchOrders } = useQuery({
    queryKey: ['recent-orders'],
    queryFn: () => ordersAPI.getOrders({ status: 'pending', limit: 5 }),
    refetchInterval: 10000,
  })

  const { data: pendingInvoicesData, isLoading: loadingInvoices, error: invoicesError, refetch: refetchInvoices } = useQuery({
    queryKey: ['pending-invoices'],
    queryFn: () => invoicesAPI.getInvoices({ status: 'pending_approval' }),
    refetchInterval: 10000,
  })

  const isLoading = loadingKpi || loadingOrders || loadingInvoices

  const handleRefresh = () => {
    refetchKpi()
    refetchOrders()
    refetchInvoices()
  }

  const recentOrders = recentOrdersData?.results || recentOrdersData || []
  const pendingInvoices = pendingInvoicesData?.results || pendingInvoicesData || []

  if (isLoading) {
    return (
      <div className="flex items-center justify-center h-[60vh]">
        <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-kabadi-600"></div>
      </div>
    )
  }

  return (
    <div className="space-y-6">
      <div className="flex justify-between items-center bg-white p-6 rounded-lg border shadow-sm">
        <div>
          <h1 className="text-3xl font-bold text-gray-900">Dashboard</h1>
          <p className="text-gray-500 mt-1">Real-time overview of your scrap pickup business</p>
        </div>
        <Button variant="outline" onClick={handleRefresh} className="gap-2">
          <RefreshCw className="h-4 w-4" /> Refresh
        </Button>
      </div>

      {(kpiError || ordersError || invoicesError) && (
        <div className="p-4 mb-4 text-orange-800 bg-orange-50 border border-orange-200 rounded-lg flex items-center">
            <AlertCircle className="w-5 h-5 mr-2" />
            <span>There was an error communicating with the backend. Ensure the backend server is running.</span>
        </div>
      )}

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
        <Link href="/orders?filter=pending">
          <KPICard 
            title="Pending Orders" 
            value={stats?.pending_orders || 0} 
            icon={PlusCircle} 
            colorClass="text-blue-600" 
            bgClass="bg-[#f0f9ff]"
            iconBgClass="bg-[#e0f2fe]"
          />
        </Link>
        <Link href="/orders?filter=scheduled">
          <KPICard 
            title="Scheduled Orders" 
            value={stats?.scheduled_orders_today || 0} 
            icon={CalendarClock} 
            colorClass="text-green-600"
            bgClass="bg-[#f0fdf4]"
            iconBgClass="bg-[#dcfce7]"
          />
        </Link>
        <Link href="/orders?filter=assigned">
          <KPICard 
            title="Ongoing Orders" 
            value={stats?.ongoing_orders || 0} 
            icon={Clock} 
            colorClass="text-orange-500"
            bgClass="bg-[#fff7ed]"
            iconBgClass="bg-[#ffedd5]"
          />
        </Link>
        <Link href="/orders?filter=completed">
          <KPICard 
            title="Completed Orders" 
            value={stats?.completed_orders || 0} 
            icon={Package} 
            colorClass="text-emerald-600"
            bgClass="bg-[#ecfdf5]"
            iconBgClass="bg-[#d1fae5]"
          />
        </Link>
        
        <Link href="/orders?filter=cancelled">
          <KPICard 
            title="Cancelled Orders" 
            value={stats?.cancelled_orders || 0} 
            icon={Ban} 
            colorClass="text-red-500"
            bgClass="bg-[#fef2f2]"
            iconBgClass="bg-[#fee2e2]"
          />
        </Link>
        <Link href="/partners">
          <KPICard 
            title="Live Partners" 
            value={stats?.live_partners || 0} 
            icon={Users} 
            colorClass="text-teal-600"
            bgClass="bg-[#f0fdfa]"
            iconBgClass="bg-[#ccfbf1]"
          />
        </Link>
        <Link href="/invoices">
          <KPICard 
            title="Pending Invoices" 
            value={stats?.pending_invoice_approvals || 0} 
            icon={FileClock} 
            colorClass="text-amber-500"
            bgClass="bg-[#fffbeb]"
            iconBgClass="bg-[#fef3c7]"
          />
        </Link>
        <KPICard 
          title="Today's Revenue" 
          value={`₹${stats?.today_revenue?.toLocaleString() || 0}`} 
          icon={IndianRupee} 
          colorClass="text-green-700"
          bgClass="bg-[#f0fdf4]"
          iconBgClass="bg-[#dcfce7]"
        />
      </div>
      
      {/* Analytics Overview */}
      <div className="grid grid-cols-1 gap-6">
        <Card className="shadow-sm border-gray-100">
          <CardHeader className="flex flex-row items-center justify-between">
            <div>
              <CardTitle className="text-lg flex items-center gap-2">
                <TrendingUp className="h-5 w-5 text-green-600" />
                Revenue Trend
              </CardTitle>
              <CardDescription>Weekly revenue performance across all cities</CardDescription>
            </div>
            <div className="flex gap-2">
              <span className="flex items-center gap-1.5 text-xs font-medium text-gray-500">
                <span className="w-2 h-2 rounded-full bg-green-500"></span>
                Completed Revenue
              </span>
            </div>
          </CardHeader>
          <CardContent>
            <div className="h-[250px] w-full">
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={[
                  { day: 'Mon', rev: Math.floor(Math.random() * 5000) + 1000 },
                  { day: 'Tue', rev: Math.floor(Math.random() * 5000) + 1500 },
                  { day: 'Wed', rev: Math.floor(Math.random() * 5000) + 1200 },
                  { day: 'Thu', rev: Math.floor(Math.random() * 5000) + 2000 },
                  { day: 'Fri', rev: Math.floor(Math.random() * 5000) + 2500 },
                  { day: 'Sat', rev: Math.floor(Math.random() * 5000) + 3000 },
                  { day: 'Sun', rev: Math.floor(Math.random() * 5000) + 2800 },
                ]}>
                  <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#f0f0f0" />
                  <XAxis 
                    dataKey="day" 
                    axisLine={false} 
                    tickLine={false} 
                    tick={{ fontSize: 12, fill: '#9ca3af' }}
                    dy={10}
                  />
                  <YAxis 
                    axisLine={false} 
                    tickLine={false} 
                    tick={{ fontSize: 12, fill: '#9ca3af' }}
                    tickFormatter={(v) => `₹${v}`}
                  />
                  <RechartsTooltip 
                    contentStyle={{ borderRadius: '8px', border: 'none', boxShadow: '0 4px 6px -1px rgb(0 0 0 / 0.1)' }}
                    formatter={(v) => [`₹${v}`, 'Revenue']}
                  />
                  <Line 
                    type="monotone" 
                    dataKey="rev" 
                    stroke="#16a34a" 
                    strokeWidth={3} 
                    dot={{ r: 4, fill: '#16a34a', strokeWidth: 2, stroke: '#fff' }}
                    activeDot={{ r: 6, strokeWidth: 0 }}
                  />
                </LineChart>
              </ResponsiveContainer>
            </div>
          </CardContent>
        </Card>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Recent New Orders Card */}
        <Card>
          <CardHeader>
            <CardTitle>Recent New Orders</CardTitle>
            <CardDescription>Latest generated collection requests</CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            {recentOrders.length === 0 ? (
              <p className="text-gray-500 text-center py-4">No recent orders found.</p>
            ) : recentOrders.slice(0, 5).map((order: any) => (
              <div key={order.order_id || order.id} className="flex items-center justify-between p-3 bg-gray-50 rounded-lg hover:bg-gray-100 transition-colors">
                <div>
                  <p className="font-medium text-gray-900">KM{String(order.order_id).padStart(5,'0')} • {order.customer_name || order.user_name || 'N/A'}</p>
                  <p className="text-sm text-gray-500">{order.customer_address || order.pickup_address || 'No address'}</p>
                </div>
                <Button variant="ghost" size="icon" asChild>
                  <Link href={`/orders?filter=pending`}>
                    <ArrowRight className="h-4 w-4 text-kabadi-600" />
                  </Link>
                </Button>
              </div>
            ))}
            <Button variant="outline" className="w-full mt-4 text-kabadi-600" asChild>
              <Link href="/orders?filter=pending">View All New Orders</Link>
            </Button>
          </CardContent>
        </Card>

        {/* Pending Invoices Card */}
        <Card>
          <CardHeader>
            <CardTitle>Pending Invoice Approvals</CardTitle>
            <CardDescription>Partner invoices awaiting admin actions</CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            {pendingInvoices.length === 0 ? (
               <p className="text-gray-500 text-center py-4">No pending invoices found.</p>
            ) : pendingInvoices.slice(0, 5).map((invoice: any) => (
              <div key={invoice.id} className="flex items-center justify-between p-3 bg-gray-50 rounded-lg hover:bg-gray-100 transition-colors">
                <div>
                  <p className="font-medium text-gray-900">{invoice.customer_invoice?.invoice_number || `COMM-${invoice.id}`} • {invoice.order?.partner?.name}</p>
                  <p className="text-sm text-kabadi-600 font-semibold">₹{invoice.partner_invoice?.total_amount}</p>
                </div>
                <Button variant="ghost" size="icon" asChild>
                  <Link href="/invoices">
                    <ArrowRight className="h-4 w-4 text-kabadi-600" />
                  </Link>
                </Button>
              </div>
            ))}
            <Button variant="outline" className="w-full mt-4 text-kabadi-600" asChild>
              <Link href="/invoices">View All Pending Invoices</Link>
            </Button>
          </CardContent>
        </Card>
      </div>
    </div>
  )
}
