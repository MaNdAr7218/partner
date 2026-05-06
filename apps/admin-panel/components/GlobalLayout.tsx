'use client'

import React, { useEffect } from 'react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { cn } from '../lib/utils'
import Link from 'next/link'
import { usePathname, useRouter } from 'next/navigation'
import { useAuthStore } from '../lib/store'
import { kpiAPI, walletAPI } from '../lib/api'
import { useQuery } from '@tanstack/react-query'
import {
  LayoutDashboard,
  ListOrdered,
  FileText,
  Users,
  TrendingUp,
  UserRound,
  IndianRupee,
  Bell,
  Settings,
  Info,
  CircleUserRound,
  ChevronRight,
  LogOut,
  ExternalLink,
  ShieldCheck,
  Wallet,
} from 'lucide-react'

// Create a singleton QueryClient
const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 30 * 1000,
      retry: 1,
    },
  },
})

const navigation = [
  { name: 'Dashboard',       href: '/',              icon: LayoutDashboard },
  { name: 'View All Orders', href: '/orders',         icon: ListOrdered },
  { name: 'Invoices',        href: '/invoices',       icon: FileText },
  { name: 'Partners',        href: '/partners',       icon: Users },
  { name: 'KPI',             href: '/kpi',            icon: TrendingUp },
  { name: 'Customers',       href: '/customers',      icon: UserRound },
  { name: 'Pricing',         href: '/pricing',        icon: IndianRupee },
  { name: 'Notifications',   href: '/notifications',  icon: Bell },
  { name: 'Wallet Top-ups',  href: '/wallet',         icon: Wallet },
  { name: 'Settings',        href: '/settings',       icon: Settings },
  { name: 'Info',            href: '/info',           icon: Info },
]

// Pages that don't need authentication (public)
const PUBLIC_PATHS = ['/login']

function AuthGuard({ children }: { children: React.ReactNode }) {
  const { isAuthenticated } = useAuthStore()
  const pathname = usePathname()
  const router = useRouter()
  const [isClient, setIsClient] = React.useState(false)

  React.useEffect(() => {
    setIsClient(true)
  }, [])

  const currentPath = pathname?.replace(/\/$/, '') || '/'
  const isPublic = PUBLIC_PATHS.includes(currentPath)

  React.useEffect(() => {
    if (isClient && !isAuthenticated && !isPublic) {
      router.replace('/login')
    }
  }, [isClient, isAuthenticated, isPublic, router])

  // On server, or before hydration, just show a shell
  if (!isClient) return <div className="min-h-screen bg-kabadi-900" />

  if (isPublic) return <>{children}</>
  if (!isAuthenticated) return null

  return <>{children}</>
}

function SidebarAndHeader({ children }: { children: React.ReactNode }) {
  const pathname = usePathname()
  const router = useRouter()
  const { user, logout } = useAuthStore()

  // Dynamic counts for notification bell
  const { data: kpiData } = useQuery({
    queryKey: ['kpi-dashboard'],
    queryFn: () => kpiAPI.getKPI(),
    refetchInterval: 15000,
  })

  const { data: topupsData } = useQuery({
    queryKey: ['wallet-topups-count'],
    queryFn: () => walletAPI.getTopups({ status: 'pending' }),
    refetchInterval: 30000,
  })

  const pendingOrders = kpiData?.new_orders_today || 0
  const pendingInvoices = kpiData?.pending_invoice_approvals || 0
  const pendingTopups = Array.isArray(topupsData) ? topupsData.filter((t:any) => t.status === 'pending').length : 0
  const totalAlerts = pendingOrders + pendingInvoices + pendingTopups

  const handleLogout = () => {
    logout()
    router.replace('/login')
  }

  // Generate dynamic breadcrumbs based on pathname
  const generateBreadcrumbs = () => {
    if (!pathname || pathname === '/') return [{ name: 'Dashboard', href: '/' }]

    const paths = pathname.split('/').filter(Boolean)
    const breadcrumbs = [{ name: 'Dashboard', href: '/' }]

    let currentPath = ''
    paths.forEach((path) => {
      currentPath += `/${path}`
      const formattedName =
        path === 'new'       && paths[0] === 'orders'   ? 'New Orders Today'
        : path === 'scheduled' && paths[0] === 'orders' ? 'Scheduled Orders'
        : path === 'ongoing'   && paths[0] === 'orders' ? 'Ongoing Orders'
        : path === 'completed' && paths[0] === 'orders' ? 'Completed Orders'
        : path === 'cancelled' && paths[0] === 'orders' ? 'Cancelled Orders'
        : path === 'live'      && paths[0] === 'partners' ? 'Live Partners'
        : path === 'pending'   && paths[0] === 'invoices' ? 'Pending Invoices'
        : path.charAt(0).toUpperCase() + path.slice(1)

      breadcrumbs.push({ name: formattedName, href: currentPath })
    })

    return breadcrumbs
  }

  const breadcrumbs = generateBreadcrumbs()
  const DJANGO_ADMIN_URL = process.env.NEXT_PUBLIC_DJANGO_ADMIN_URL || 'http://localhost:8000/admin'

  return (
    <div className="min-h-screen bg-gray-50 flex">
      {/* Fixed Sidebar */}
      <div className="w-64 bg-kabadi-900 min-h-screen fixed left-0 top-0 flex flex-col z-50">
        <div className="p-6 border-b border-kabadi-800 flex items-center space-x-3">
          <div className="h-8 w-8 bg-kabadi-600 rounded-lg flex items-center justify-center flex-shrink-0">
            <span className="text-white font-bold text-sm">KM</span>
          </div>
          <h1 className="text-white font-semibold whitespace-nowrap overflow-hidden">Kabadi Man Admin</h1>
        </div>

        <nav className="flex-1 overflow-y-auto py-6 px-4 space-y-1">
          {navigation.map((item) => {
            const isActive = pathname === item.href || (pathname.startsWith(item.href) && item.href !== '/')
            return (
              <Link
                key={item.name}
                href={item.href}
                className={cn(
                  'flex items-center px-4 py-2.5 text-sm font-medium rounded-md transition-colors',
                  isActive
                    ? 'bg-kabadi-600 text-white'
                    : 'text-kabadi-100 hover:bg-kabadi-800'
                )}
              >
                <item.icon className={cn('mr-3 h-5 w-5', isActive ? 'text-white' : 'text-kabadi-100')} />
                {item.name}
              </Link>
            )
          })}

          {/* Divider */}
          <div className="border-t border-kabadi-800 my-3" />

          {/* Django Admin Link */}
          <a
            href={DJANGO_ADMIN_URL}
            target="_blank"
            rel="noopener noreferrer"
            className="flex items-center px-4 py-2.5 text-sm font-medium rounded-md text-kabadi-100 hover:bg-kabadi-800 transition-colors"
          >
            <ShieldCheck className="mr-3 h-5 w-5 text-kabadi-100" />
            Django Admin
            <ExternalLink className="ml-auto h-3.5 w-3.5 text-kabadi-300" />
          </a>
        </nav>

        <div className="p-4 border-t border-kabadi-800 bg-kabadi-900">
          <button
            onClick={handleLogout}
            className="w-full flex items-center gap-2 px-3 py-2 text-sm text-kabadi-100 hover:text-white hover:bg-kabadi-800 rounded-md transition-colors"
          >
            <LogOut className="h-4 w-4" />
            Sign Out
          </button>
          <p className="text-xs text-kabadi-300 text-center mt-2">© 2024 Kabadi Man v1.0.0</p>
        </div>
      </div>

      {/* Main Content Wrapper */}
      <div className="flex-1 ml-64 flex flex-col min-h-screen">
        {/* Top Navbar */}
        <header className="sticky top-0 z-40 bg-white border-b border-gray-200 px-6 py-4 shadow-sm flex items-center justify-between">
          <div className="flex items-center text-sm font-medium text-gray-500">
            {breadcrumbs.map((crumb, index) => (
              <React.Fragment key={crumb.href}>
                <Link
                  href={crumb.href}
                  className={index === breadcrumbs.length - 1 ? 'text-gray-900 font-semibold' : 'hover:text-kabadi-600'}
                >
                  {crumb.name}
                </Link>
                {index < breadcrumbs.length - 1 && (
                  <ChevronRight className="h-4 w-4 mx-2 text-gray-400" />
                )}
              </React.Fragment>
            ))}
          </div>

          <div className="flex items-center gap-4">
            {/* Notification Bell */}
            <div className="relative group">
              <button className="p-2 rounded-full hover:bg-gray-100 transition-colors relative">
                <Bell className="h-5 w-5 text-gray-600" />
                {totalAlerts > 0 && (
                  <span className="absolute top-1.5 right-1.5 h-4 w-4 bg-red-500 rounded-full border-2 border-white flex items-center justify-center text-[10px] font-bold text-white">
                    {totalAlerts}
                  </span>
                )}
              </button>
              
              {/* Dropdown */}
              <div className="absolute right-0 top-full pt-2 w-80 z-[100] hidden group-hover:block animate-in fade-in slide-in-from-top-2 duration-200">
                <div className="bg-white rounded-xl shadow-2xl border border-gray-100 py-2">
                  <div className="px-4 py-2 border-b flex justify-between items-center">
                  <div>
                    <h3 className="font-bold text-gray-900">Task Alerts</h3>
                    <p className="text-[10px] text-gray-500">Pending actions required</p>
                  </div>
                  <span className="text-[10px] font-bold bg-red-50 text-red-600 px-1.5 py-0.5 rounded">
                    {totalAlerts} Total
                  </span>
                </div>
                <div className="max-h-80 overflow-y-auto">
                  <Link href="/orders?filter=pending" className="block px-4 py-3 hover:bg-gray-50 border-b last:border-0 group/item">
                    <div className="flex gap-3">
                      <div className="h-8 w-8 rounded-full bg-blue-50 flex items-center justify-center shrink-0 group-hover/item:bg-blue-100 transition-colors">
                        <ListOrdered className="h-4 w-4 text-blue-600" />
                      </div>
                      <div className="flex-1">
                        <div className="flex justify-between items-center">
                          <p className="text-xs font-bold text-gray-900">New Pickup Requests</p>
                          <span className={`text-[10px] font-bold ${pendingOrders > 0 ? 'text-blue-600' : 'text-gray-400'}`}>{pendingOrders}</span>
                        </div>
                        <p className="text-[10px] text-gray-500 mt-0.5">Orders awaiting assignment or review</p>
                      </div>
                    </div>
                  </Link>
                  <Link href="/invoices" className="block px-4 py-3 hover:bg-gray-50 border-b last:border-0 group/item">
                    <div className="flex gap-3">
                      <div className="h-8 w-8 rounded-full bg-amber-50 flex items-center justify-center shrink-0 group-hover/item:bg-amber-100 transition-colors">
                        <FileText className="h-4 w-4 text-amber-600" />
                      </div>
                      <div className="flex-1">
                        <div className="flex justify-between items-center">
                          <p className="text-xs font-bold text-gray-900">Pending Invoices</p>
                          <span className={`text-[10px] font-bold ${pendingInvoices > 0 ? 'text-amber-600' : 'text-gray-400'}`}>{pendingInvoices}</span>
                        </div>
                        <p className="text-[10px] text-gray-500 mt-0.5">Partner invoices awaiting approval</p>
                      </div>
                    </div>
                  </Link>
                  <Link href="/wallet" className="block px-4 py-3 hover:bg-gray-50 border-b last:border-0 group/item">
                    <div className="flex gap-3">
                      <div className="h-8 w-8 rounded-full bg-green-50 flex items-center justify-center shrink-0 group-hover/item:bg-green-100 transition-colors">
                        <Wallet className="h-4 w-4 text-green-600" />
                      </div>
                      <div className="flex-1">
                        <div className="flex justify-between items-center">
                          <p className="text-xs font-bold text-gray-900">Wallet Top-up Requests</p>
                          <span className={`text-[10px] font-bold ${pendingTopups > 0 ? 'text-green-600' : 'text-gray-400'}`}>{pendingTopups}</span>
                        </div>
                        <p className="text-[10px] text-gray-500 mt-0.5">Payment verifications pending action</p>
                      </div>
                    </div>
                  </Link>
                </div>
                <div className="px-4 py-2 bg-gray-50 text-center">
                  <Link href="/notifications" className="text-[11px] font-bold text-kabadi-600 hover:underline">
                    View All System Notifications
                  </Link>
                </div>
                </div>
              </div>
            </div>

            <div className="flex items-center space-x-2 border rounded-full px-3 py-1.5 bg-gray-50">
              <CircleUserRound className="h-5 w-5 text-kabadi-600" />
              <span className="text-sm font-medium text-gray-700">
                {user?.username || 'Admin'}
              </span>
              {user?.is_superuser && (
                <span className="text-xs bg-kabadi-100 text-kabadi-700 px-1.5 py-0.5 rounded-full font-semibold">
                  Super
                </span>
              )}
            </div>
          </div>
        </header>

        {/* Page Content */}
        <main className="flex-1 p-6 relative">
          {children}
        </main>
      </div>
    </div>
  )
}

export default function GlobalLayout({ children }: { children: React.ReactNode }) {
  const pathname = usePathname()
  const [mounted, setMounted] = React.useState(false)

  React.useEffect(() => {
    setMounted(true)
  }, [])

  const currentPath = pathname?.replace(/\/$/, '') || '/'
  const isPublicPath = PUBLIC_PATHS.includes(currentPath)

  // If not mounted yet, show a completely transparent shell to avoid hydration mismatch
  if (!mounted) return <div className="opacity-0" />

  if (isPublicPath) {
    return (
      <QueryClientProvider client={queryClient}>
        <div className="relative z-[9999] pointer-events-auto">
          {children}
        </div>
      </QueryClientProvider>
    )
  }

  return (
    <QueryClientProvider client={queryClient}>
      <AuthGuard>
        <SidebarAndHeader>{children}</SidebarAndHeader>
      </AuthGuard>
    </QueryClientProvider>
  )
}
