'use client'

import React, { useState } from 'react'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { partnersAPI } from '@/lib/api'
import { Button } from '@/components/ui/button'
import Link from 'next/link'
import {
  Search, Download, Plus, MoreHorizontal, Eye, Edit, Bell, Power, Trash2, Star, RefreshCw, AlertCircle, UserCheck, CheckCircle2, XCircle, X
} from 'lucide-react'
import {
  DropdownMenu, DropdownMenuContent,
  DropdownMenuItem, DropdownMenuSeparator, DropdownMenuTrigger
} from '@/components/ui/dropdown-menu'
import { PieChart, Pie, Cell, ResponsiveContainer, Tooltip as RechartsTooltip } from 'recharts'

const STATUS_BADGE: Record<string, string> = {
  approved:   'bg-green-50  text-green-700  border-green-200',
  pending:    'bg-gray-100 text-gray-700 border-gray-200',
  unverified: 'bg-red-50    text-red-700    border-red-200',
}

const mockCompletedData = [
  { name: 'Suresh', value: 92, color: '#22c55e' },
  { name: 'Ramesh', value: 65, color: '#0ea5e9' },
  { name: 'Anil', value: 60, color: '#eab308' },
  { name: 'Vijay', value: 0, color: '#ef4444' },
]

const mockCancelledData = [
  { name: 'Suresh', value: 2, color: '#22c55e' },
  { name: 'Ramesh', value: 6, color: '#0ea5e9' },
  { name: 'Anil', value: 7, color: '#eab308' },
  { name: 'Vijay', value: 0, color: '#ef4444' },
]

export default function PartnersPage() {
  const [search, setSearch] = useState('')
  const [cityFilter, setCityFilter] = useState('All Cities')
  const [isAddModalOpen, setIsAddModalOpen] = useState(false)
  const [newPartnerName, setNewPartnerName] = useState('')
  const [newPartnerPhone, setNewPartnerPhone] = useState('')
  const qc = useQueryClient()

  const { data: rawPartners, isLoading, error } = useQuery({
    queryKey: ['admin-partners'],
    queryFn: () => partnersAPI.getPartners(),
    refetchInterval: 15000,
  })

  const partners: any[] = Array.isArray(rawPartners) ? rawPartners : []

  const toggleMutation = useMutation({
    mutationFn: (id: number) => partnersAPI.togglePartner(id),
    onSuccess: () => { qc.invalidateQueries({ queryKey: ['admin-partners'] }) },
  })

  // Basic mock mutation for deleting (rejecting) a partner
  const deleteMutation = useMutation({
    mutationFn: (id: number) => partnersAPI.rejectPartner(id),
    onSuccess: () => { 
      qc.invalidateQueries({ queryKey: ['admin-partners'] })
      alert("Partner successfully deleted/rejected!")
    },
  })

  const approveMutation = useMutation({
    mutationFn: (id: number) => partnersAPI.approvePartner(id),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['admin-partners'] })
      alert("Partner approved successfully!")
    },
  })

  // Mock add partner submission
  const handleAddPartner = (e: React.FormEvent) => {
    e.preventDefault()
    alert(`Successfully created partner: ${newPartnerName} (${newPartnerPhone})`)
    setIsAddModalOpen(false)
    setNewPartnerName('')
    setNewPartnerPhone('')
  }

  const filtered = partners.filter((p) => {
    const matchesSearch = !search || p.name?.toLowerCase().includes(search.toLowerCase()) || p.phone?.includes(search) || String(p.id).includes(search)
    const matchesCity = cityFilter === 'All Cities' || p.city?.toLowerCase() === cityFilter.toLowerCase() || p.address?.toLowerCase().includes(cityFilter.toLowerCase())
    return matchesSearch && matchesCity
  })

  const exportCSV = () => {
    const rows = [
      ['Partner ID', 'Name', 'Phone', 'Status', 'Availability'],
      ...filtered.map(p => [`KM${String(p.id).padStart(5, '0')}`, p.name, p.phone, p.status, p.is_available ? 'Live' : 'Offline'])
    ]
    const csv = rows.map(r => r.join(',')).join('\n')
    const blob = new Blob([csv], { type: 'text/csv' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = `partners-export-${new Date().toISOString().split('T')[0]}.csv`
    a.click()
    URL.revokeObjectURL(url)
  }

  const getInitialsInfo = (name: string) => {
    const letter = (name || '?').charAt(0).toUpperCase()
    let bg = 'bg-gray-100 text-gray-600'
    if (['S', 'V'].includes(letter)) bg = 'bg-green-100 text-green-700'
    else if (['R', 'A'].includes(letter)) bg = 'bg-blue-100 text-blue-700'
    return { letter, bg }
  }

  const getMockData = (name: string) => {
    if (name?.includes('Suresh')) return { rating: 4.7, orders: 92 }
    if (name?.includes('Ramesh')) return { rating: 4.5, orders: 65 }
    if (name?.includes('Anil')) return { rating: 4.2, orders: 60 }
    if (name?.includes('Vijay')) return { rating: 0, orders: 0 }
    return { rating: 4.0, orders: 12 }
  }

  return (
    <div className="p-6 space-y-6 max-w-full bg-gray-50 min-h-screen">
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 bg-white p-6 rounded-lg border shadow-sm">
        <div>
          <div className="flex items-center gap-2 text-sm text-gray-500 mb-2">
             <Link href="/" className="hover:text-green-600">Dashboard</Link>
             <span>›</span>
             <span className="font-medium text-gray-900">Partners</span>
          </div>
          <h1 className="text-2xl font-bold text-gray-900">Partners</h1>
          <p className="text-gray-500 text-sm mt-1">Manage pickup partners</p>
        </div>
        <div className="flex items-center gap-3">
          <Button variant="outline" className="bg-white" onClick={exportCSV}>
            <Download className="h-4 w-4 mr-2" /> Export CSV
          </Button>
          <Button className="bg-green-600 hover:bg-green-700 text-white" onClick={() => setIsAddModalOpen(true)}>
            <Plus className="h-4 w-4 mr-2" /> Add Partner
          </Button>
        </div>
      </div>

      {/* Add Partner Modal */}
      {isAddModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-sm">
          <div className="bg-white rounded-xl shadow-xl w-full max-w-md mx-4 overflow-hidden animate-in fade-in zoom-in-95 duration-200">
            <div className="flex justify-between items-center p-5 border-b">
              <h2 className="text-xl font-bold text-gray-900">Add New Partner</h2>
              <button onClick={() => setIsAddModalOpen(false)} className="text-gray-400 hover:text-gray-600">
                <X className="h-5 w-5" />
              </button>
            </div>
            <form onSubmit={handleAddPartner} className="p-5 space-y-4">
              <div className="space-y-1.5">
                <label className="text-sm font-semibold text-gray-700">Full Name</label>
                <input 
                  type="text" required
                  value={newPartnerName} onChange={e => setNewPartnerName(e.target.value)}
                  className="w-full px-3 py-2 border rounded-lg focus:outline-none focus:ring-2 focus:ring-green-500" 
                  placeholder="e.g. Ramesh Kumar"
                />
              </div>
              <div className="space-y-1.5">
                <label className="text-sm font-semibold text-gray-700">Phone Number</label>
                <input 
                  type="tel" required
                  value={newPartnerPhone} onChange={e => setNewPartnerPhone(e.target.value)}
                  className="w-full px-3 py-2 border rounded-lg focus:outline-none focus:ring-2 focus:ring-green-500" 
                  placeholder="e.g. 9876543210"
                />
              </div>
              <div className="pt-4 flex gap-3 justify-end">
                <Button type="button" variant="outline" onClick={() => setIsAddModalOpen(false)}>Cancel</Button>
                <Button type="submit" className="bg-green-600 hover:bg-green-700 text-white">Save Partner</Button>
              </div>
            </form>
          </div>
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="bg-white rounded-xl border shadow-sm p-6 relative">
          <h3 className="text-lg font-bold text-gray-900 mb-6 flex items-center gap-2">
            <CheckCircle2 className="h-5 w-5 text-green-500" />
            Partner Completed Orders Comparison
          </h3>
          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie
                  data={mockCompletedData}
                  cx="50%"
                  cy="50%"
                  innerRadius={60}
                  outerRadius={100}
                  paddingAngle={2}
                  dataKey="value"
                  label={({ name, value }) => `${name}: ${value}`}
                  labelLine={true}
                >
                  {mockCompletedData.map((entry, index) => (
                    <Cell key={`cell-${index}`} fill={entry.color} />
                  ))}
                </Pie>
                <RechartsTooltip />
              </PieChart>
            </ResponsiveContainer>
          </div>
          <div className="flex justify-center gap-4 mt-4 flex-wrap">
            {mockCompletedData.map(d => (
              <div key={d.name} className="flex items-center gap-2"><div className="w-3 h-3 rounded-sm" style={{backgroundColor: d.color}}></div><span className="text-xs font-medium text-gray-600">{d.name}</span></div>
            ))}
          </div>
        </div>
        
        <div className="bg-white rounded-xl border shadow-sm p-6 relative">
          <h3 className="text-lg font-bold text-gray-900 mb-6 flex items-center gap-2">
            <XCircle className="h-5 w-5 text-red-500" />
            Partner Cancelled Orders Comparison
          </h3>
          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie
                  data={mockCancelledData}
                  cx="50%"
                  cy="50%"
                  innerRadius={60}
                  outerRadius={100}
                  paddingAngle={2}
                  dataKey="value"
                  label={({ name, value }) => `${name}: ${value}`}
                  labelLine={true}
                >
                  {mockCancelledData.map((entry, index) => (
                    <Cell key={`cell-${index}`} fill={entry.color} />
                  ))}
                </Pie>
                <RechartsTooltip />
              </PieChart>
            </ResponsiveContainer>
          </div>
          <div className="flex justify-center gap-4 mt-4 flex-wrap">
            {mockCancelledData.map(d => (
              <div key={d.name} className="flex items-center gap-2"><div className="w-3 h-3 rounded-sm" style={{backgroundColor: d.color}}></div><span className="text-xs font-medium text-gray-600">{d.name}</span></div>
            ))}
          </div>
        </div>
      </div>

      <div className="bg-white rounded-xl border shadow-sm p-4 flex flex-col sm:flex-row gap-4">
        <div className="relative flex-1 max-w-md">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-gray-400" />
          <input 
            type="text" 
            placeholder="Search by name, phone, ID, or area..." 
            value={search}
            onChange={e => setSearch(e.target.value)}
            className="w-full pl-10 pr-4 py-2 border rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-green-500 transition-shadow"
          />
        </div>
        <select 
          className="px-3 py-2 border rounded-lg focus:outline-none focus:ring-2 focus:ring-green-500 text-sm bg-white"
          value={cityFilter}
          onChange={(e) => setCityFilter(e.target.value)}
        >
          <option value="All Cities">All Cities</option>
          <option value="Belgaum">Belgaum</option>
          <option value="Kolhapur">Kolhapur</option>
          <option value="Hubli">Hubli</option>
          <option value="Dharwad">Dharwad</option>
          <option value="Bangalore">Bangalore</option>
        </select>
      </div>

      {isLoading ? (
        <div className="flex items-center justify-center h-40 text-gray-500">
          <RefreshCw className="animate-spin h-6 w-6 mr-3" /> Loading partners...
        </div>
      ) : error ? (
        <div className="flex items-center gap-3 p-6 bg-red-50 rounded-xl text-red-600">
          <AlertCircle className="h-5 w-5" />
          <span>Failed to load partners.</span>
        </div>
      ) : filtered.length === 0 ? (
        <div className="flex flex-col items-center justify-center h-64 text-gray-400 bg-white rounded-xl border border-dashed">
          <UserCheck className="h-12 w-12 mb-4 opacity-40" />
          <p className="text-lg font-medium">No partners found</p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-6">
          {filtered.map((p: any) => {
            const { letter, bg } = getInitialsInfo(p.name)
            const { rating, orders } = getMockData(p.name)
            
            return (
              <div key={p.id} className="bg-white rounded-xl border shadow-sm hover:shadow-md transition-shadow relative overflow-hidden flex flex-col">
                <div className="p-5 flex-1">
                  <div className="flex justify-between items-start mb-4">
                    <div className={`w-12 h-12 rounded-xl flex items-center justify-center text-xl font-bold ${bg}`}>
                      {letter}
                    </div>
                    <DropdownMenu>
                      <DropdownMenuTrigger asChild>
                        <button className="text-gray-400 hover:text-gray-700 p-1 rounded-md hover:bg-gray-100 transition-colors">
                          <MoreHorizontal className="h-5 w-5" />
                        </button>
                      </DropdownMenuTrigger>
                      <DropdownMenuContent align="end" className="w-48 z-50">
                        <DropdownMenuItem className="cursor-pointer gap-2 p-0">
                          <Link href={`/partners/${p.id}`} className="flex items-center w-full px-2 py-1.5">
                            <Eye className="h-4 w-4 text-gray-500 mr-2" /> View Profile
                          </Link>
                        </DropdownMenuItem>
                        <DropdownMenuItem className="cursor-pointer gap-2" onClick={() => alert("Edit Modal: Feature coming soon")}><Edit className="h-4 w-4 text-gray-500" /> Edit</DropdownMenuItem>
                        <DropdownMenuItem className="cursor-pointer gap-2" onClick={() => alert("Notification Modal: Feature coming soon")}><Bell className="h-4 w-4 text-gray-500" /> Send Notification</DropdownMenuItem>
                        {p.status !== 'approved' && (
                          <DropdownMenuItem 
                            className="cursor-pointer gap-2 text-green-600 focus:text-green-600 font-semibold" 
                            onClick={() => { if(confirm(`Approve ${p.name}?`)) approveMutation.mutate(p.id) }}
                          >
                            <CheckCircle2 className="h-4 w-4" /> Approve Partner
                          </DropdownMenuItem>
                        )}
                        <DropdownMenuSeparator />
                        <DropdownMenuItem 
                          className="cursor-pointer gap-2" 
                          onClick={() => {
                            if(confirm(`Disable partner ${p.name}?`)) toggleMutation.mutate(p.id)
                          }}
                        >
                          <Power className="h-4 w-4 text-gray-500" /> Disable
                        </DropdownMenuItem>
                        <DropdownMenuItem 
                          className="cursor-pointer gap-2 text-red-600 focus:text-red-600"
                          onClick={() => {
                            if(confirm(`Are you sure you want to completely delete ${p.name}? This action cannot be undone.`)) {
                              deleteMutation.mutate(p.id)
                            }
                          }}
                        >
                          <Trash2 className="h-4 w-4" /> Delete
                        </DropdownMenuItem>
                      </DropdownMenuContent>
                    </DropdownMenu>
                  </div>
                  
                  <div className="mb-4">
                    <h3 className="font-bold text-gray-900 flex items-center gap-2">
                      <Link href={`/partners/${p.id}`} className="hover:text-green-600 hover:underline transition-colors">
                        {p.name || 'Unknown'}
                      </Link>
                      {p.is_available && <div className="w-2 h-2 rounded-full bg-green-500" title="Live Now"></div>}
                    </h3>
                    <p className="text-xs text-gray-400 font-mono mt-0.5">KM{String(p.id).padStart(5, '0')}</p>
                    <p className="text-sm text-gray-600 mt-1">{p.phone}</p>
                    <p className="text-xs text-gray-500 mt-1 truncate">Bangalore — Koramangala, HSR Layout +1</p>
                  </div>
                </div>
                
                <div className="p-4 border-t bg-gray-50 flex items-center justify-between mt-auto">
                  <div className="flex items-center gap-1 text-sm font-semibold text-gray-700">
                    <Star className="h-4 w-4 text-amber-400 fill-amber-400" />
                    {rating}
                  </div>
                  <div className="flex items-center gap-3">
                    <span className="text-xs text-gray-500">{orders} orders</span>
                    <span className={`px-2 py-1 rounded-full text-[10px] font-semibold tracking-wide uppercase ${STATUS_BADGE[p.status] || STATUS_BADGE['pending']}`}>
                      {p.status}
                    </span>
                  </div>
                </div>
              </div>
            )
          })}
        </div>
      )}
    </div>
  )
}
