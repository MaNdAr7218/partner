'use client'

import React, { useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { usersAPI } from '@/lib/api'
import { Card, CardContent } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { Button } from '@/components/ui/button'
import { RefreshCw, AlertCircle, UserRound, Search, Phone, Package } from 'lucide-react'

export default function CustomersPage() {
  const [search, setSearch] = useState('')
  const [cityFilter, setCityFilter] = useState('All Cities')

  const { data: rawCustomers, isLoading, error, refetch } = useQuery({
    queryKey: ['admin-customers'],
    queryFn: () => usersAPI.getUsers(),
    refetchInterval: 30000,
  })

  // Mocking dummy data to populate the table alongside real API data
  const DUMMY_CUSTOMERS = [
    { id: '101', name: 'Rahul Sharma', phone: '9876543211', city: 'Belgaum', total_orders: 4, joined_date: '2026-04-12' },
    { id: '102', name: 'Anjali Desai', phone: '9876543212', city: 'Hubli', total_orders: 12, joined_date: '2026-03-25' },
    { id: '103', name: 'Karan Patil', phone: '9876543213', city: 'Dharwad', total_orders: 1, joined_date: '2026-05-01' },
    { id: '104', name: 'Priya Kulkarni', phone: '9876543214', city: 'Kolhapur', total_orders: 7, joined_date: '2026-02-18' },
    { id: '105', name: 'Amit Singh', phone: '9876543215', city: 'Bangalore', total_orders: 0, joined_date: '2026-05-05' },
  ]

  let customers: any[] = Array.isArray(rawCustomers) ? rawCustomers : []
  
  // Merge dummy customers if they aren't already there (just for demonstration)
  if (customers.length < 10) {
    customers = [...customers, ...DUMMY_CUSTOMERS]
  }

  const filtered = customers.filter(
    (c) => {
      const matchesSearch = !search || c.name?.toLowerCase().includes(search.toLowerCase()) || c.phone?.includes(search)
      const matchesCity = cityFilter === 'All Cities' || c.city?.toLowerCase() === cityFilter.toLowerCase() || c.address?.toLowerCase().includes(cityFilter.toLowerCase())
      return matchesSearch && matchesCity
    }
  )

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex justify-between items-center bg-white p-6 rounded-lg border shadow-sm">
        <div>
          <h2 className="text-2xl font-bold text-gray-900">Customers</h2>
          <p className="text-sm text-gray-500 mt-1">
            All registered customers · {customers.length} total
          </p>
        </div>
        <Button variant="outline" size="sm" onClick={() => refetch()} className="gap-2">
          <RefreshCw className="h-4 w-4" /> Refresh
        </Button>
      </div>

      {/* Filters */}
      <div className="flex flex-col sm:flex-row gap-4">
        <div className="relative max-w-xs flex-1">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-gray-400" />
          <Input
            placeholder="Search name or phone…"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="pl-9"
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
        <div className="flex items-center justify-center h-48 text-gray-500">
          <RefreshCw className="animate-spin h-6 w-6 mr-3" /> Loading customers…
        </div>
      ) : error ? (
        <div className="flex items-center gap-3 p-6 bg-red-50 rounded-xl text-red-600">
          <AlertCircle className="h-5 w-5" />
          <span>Failed to load customers. Is the backend running?</span>
        </div>
      ) : filtered.length === 0 ? (
        <div className="flex flex-col items-center justify-center h-48 text-gray-400 bg-white rounded-xl border border-dashed">
          <UserRound className="h-10 w-10 mb-3 opacity-30" />
          <p>No customers found</p>
        </div>
      ) : (
        <div className="bg-white rounded-xl border shadow-sm overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-sm text-left">
              <thead className="bg-gray-50 border-b text-gray-500">
                <tr>
                  <th className="px-6 py-4 font-semibold text-xs tracking-wider uppercase">Customer ID</th>
                  <th className="px-6 py-4 font-semibold text-xs tracking-wider uppercase">Name</th>
                  <th className="px-6 py-4 font-semibold text-xs tracking-wider uppercase">Phone</th>
                  <th className="px-6 py-4 font-semibold text-xs tracking-wider uppercase">City / Area</th>
                  <th className="px-6 py-4 font-semibold text-xs tracking-wider uppercase text-center">Total Orders</th>
                  <th className="px-6 py-4 font-semibold text-xs tracking-wider uppercase">Joined At</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100 bg-white">
                {filtered.map((customer) => (
                  <tr key={customer.id} className="hover:bg-gray-50 transition-colors">
                    <td className="px-6 py-4 font-mono font-medium text-gray-700">CUST-{String(customer.id).padStart(4, '0')}</td>
                    <td className="px-6 py-4">
                      <div className="flex items-center gap-3">
                        <div className="h-8 w-8 rounded-full bg-blue-100 flex items-center justify-center text-blue-700 font-bold text-xs shrink-0">
                          {customer.name?.charAt(0)?.toUpperCase() || 'C'}
                        </div>
                        <span className="font-medium text-gray-900">{customer.name || 'Unknown'}</span>
                      </div>
                    </td>
                    <td className="px-6 py-4 text-gray-600">
                      <div className="flex items-center gap-2">
                        <Phone className="h-3.5 w-3.5 text-gray-400" />
                        {customer.phone}
                      </div>
                    </td>
                    <td className="px-6 py-4 text-gray-600">{customer.city || customer.address || 'Not specified'}</td>
                    <td className="px-6 py-4 text-center">
                      <span className="px-2.5 py-1 rounded-full text-xs font-semibold bg-gray-100 text-gray-700 border">
                        {customer.total_orders ?? 0}
                      </span>
                    </td>
                    <td className="px-6 py-4 text-gray-600">
                      {customer.joined_date || customer.created_at ? new Date(customer.joined_date || customer.created_at).toLocaleDateString('en-IN', { month: 'short', day: 'numeric', year: 'numeric' }) : '-'}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  )
}
