import axios from 'axios'

const API_BASE_URL = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:8000/api/v1/admin'

export const api = axios.create({
  baseURL: API_BASE_URL,
  headers: {
    'Content-Type': 'application/json',
  },
})

// ── Intercept requests to always send stored token ───────────────────────────
api.interceptors.request.use((config) => {
  if (typeof window !== 'undefined') {
    const stored = localStorage.getItem('admin-auth')
    if (stored) {
      try {
        const parsed = JSON.parse(stored)
        const token = parsed?.state?.token
        if (token) {
          config.headers['Authorization'] = `Bearer ${token}`
        }
      } catch (e) {
        // ignore parse errors
      }
    }
  }
  return config
})

// ── Intercept 401 responses to clear auth ────────────────────────────────────
api.interceptors.response.use(
  (res) => res,
  (error) => {
    if (error.response?.status === 401 && typeof window !== 'undefined') {
      localStorage.removeItem('admin-auth')
      window.location.href = '/login'
    }
    return Promise.reject(error)
  }
)

// ── Auth API ─────────────────────────────────────────────────────────────────
export const authAPI = {
  /**
   * Login with Django admin credentials (staff/superuser).
   * POST /api/v1/admin/login/
   */
  login: async (credentials: { username: string; password: string }) => {
    const response = await api.post('/login/', credentials)
    return response.data
  },

  logout: async () => {
    return { success: true }
  },

  refreshToken: async (refresh: string) => {
    const response = await api.post('/token/refresh/', { refresh })
    return response.data
  },
}

// ── Dashboard / KPI API ──────────────────────────────────────────────────────
export const kpiAPI = {
  /**
   * GET /api/v1/admin/dashboard-stats/
   */
  getKPI: async (params?: any) => {
    try {
      const response = await api.get('/dashboard-stats/', { params })
      return response.data
    } catch (error) {
      console.warn('[KPI API] Dashboard stats unavailable, returning zeros')
      return {
        new_orders_today: 0,
        scheduled_orders_today: 0,
        ongoing_orders: 0,
        completed_orders: 0,
        cancelled_orders: 0,
        live_partners: 0,
        pending_invoice_approvals: 0,
        today_revenue: 0,
        total_revenue: 0,
        total_orders: 0,
        total_partners: 0,
        avg_order_value: 0,
      }
    }
  },

  // Aliases kept for compatibility with existing pages
  getDashboardKPIs: async () => kpiAPI.getKPI(),
  getOrderStats: async () => kpiAPI.getKPI(),
  getPartnerStats: async () => kpiAPI.getKPI(),
  getRevenueStats: async () => kpiAPI.getKPI(),
}

// ── Orders API ───────────────────────────────────────────────────────────────
export const ordersAPI = {
  /**
   * GET /api/v1/admin/orders/?status=pending&limit=50
   * Admin can see ALL orders, optionally filtered by status.
   */
  getOrders: async (params?: any) => {
    const response = await api.get('/orders/', { params })
    return response.data
  },

  getOrder: async (id: number) => {
    // Falls back to listing a single order by id for now
    const response = await api.get('/orders/', { params: { order_id: id } })
    const list = Array.isArray(response.data) ? response.data : []
    return list.find((o: any) => o.order_id === id) || null
  },

  /**
   * POST /api/v1/admin/orders/
   * Manually create an order.
   */
  createOrder: async (data: any) => {
    const response = await api.post('/orders/', data)
    return response.data
  },

  /**
   * POST /api/v1/admin/orders/<id>/assign/
   * Body: { partner_id }
   */
  assignPartner: async (orderId: number, partnerId: number) => {
    const response = await api.post(`/orders/${orderId}/assign/`, { partner_id: partnerId })
    return response.data
  },

  /**
   * POST /api/v1/admin/orders/<id>/reassign/
   * Body: { partner_id } or { reset_to_pending: true }
   */
  reassignOrder: async (orderId: number, data: { partner_id?: number; reset_to_pending?: boolean }) => {
    const response = await api.post(`/orders/${orderId}/reassign/`, data)
    return response.data
  },

  /**
   * POST /api/v1/admin/orders/<id>/approve-invoice/
   */
  approveInvoice: async (orderId: number) => {
    const response = await api.post(`/orders/${orderId}/approve-invoice/`)
    return response.data
  },

  /**
   * POST /api/v1/admin/orders/<id>/cancel/
   */
  cancelOrder: async (orderId: number) => {
    const response = await api.post(`/orders/${orderId}/cancel/`)
    return response.data
  },
}

// ── Partners API ─────────────────────────────────────────────────────────────
export const partnersAPI = {
  /**
   * GET /api/v1/admin/partners/?status=approved
   */
  getPartners: async (params?: any) => {
    const response = await api.get('/partners/', { params })
    return response.data
  },

  getPartner: async (id: number) => {
    // Get all and find by id
    const response = await api.get('/partners/')
    const list = Array.isArray(response.data) ? response.data : []
    return list.find((p: any) => p.id === id) || null
  },

  /**
   * POST /api/v1/admin/partners/<id>/approve/
   */
  approvePartner: async (id: number) => {
    const response = await api.post(`/partners/${id}/approve/`)
    return response.data
  },

  /**
   * POST /api/v1/admin/partners/<id>/reject/
   */
  rejectPartner: async (id: number) => {
    const response = await api.post(`/partners/${id}/reject/`)
    return response.data
  },

  /**
   * POST /api/v1/admin/partners/<id>/toggle/
   */
  togglePartner: async (id: number) => {
    const response = await api.post(`/partners/${id}/toggle/`)
    return response.data
  },
}

// ── Pricing API ───────────────────────────────────────────────────────────────
export const pricingAPI = {
  /**
   * GET /api/v1/admin/pricing/
   */
  getPricing: async (params?: any) => {
    const response = await api.get('/pricing/', { params })
    return response.data
  },

  /**
   * PATCH /api/v1/admin/pricing/<id>/
   */
  updatePricing: async (itemId: number, data: any) => {
    const response = await api.post(`/pricing/${itemId}/`, data)
    return response.data
  },
  
  getPriceRequests: async () => {
    const response = await api.get('/pricing/requests/')
    return response.data
  },
  
  approvePriceRequest: async (requestId: number, action: 'approve' | 'reject') => {
    const response = await api.post(`/pricing/requests/${requestId}/approve/`, { action })
    return response.data
  },
}

// ── Invoices API (mapped to orders in invoice_submitted state) ────────────────
export const invoicesAPI = {
  /**
   * GET /api/v1/admin/orders/?status=invoice_submitted
   */
  getInvoices: async (params?: any) => {
    let status = params?.status === 'pending_approval' ? 'invoice_submitted' : params?.status
    if (status === 'all' || !status) status = undefined
    
    // Create new params object dropping undefined values
    const queryParams = { ...params }
    if (status) queryParams.status = status
    else delete queryParams.status

    const response = await api.get('/orders/', { params: queryParams })
    return response.data
  },

  /**
   * POST /api/v1/admin/orders/<id>/approve-invoice/
   */
  approveInvoice: async (id: number, _data?: any) => {
    const response = await api.post(`/orders/${id}/approve-invoice/`)
    return response.data
  },
}

// ── Customers API ─────────────────────────────────────────────────────────────
export const usersAPI = {
  /**
   * GET /api/v1/admin/customers/
   */
  getUsers: async (params?: any) => {
    const response = await api.get('/customers/', { params })
    return response.data
  },

  getUser: async (id: number) => {
    const response = await api.get('/customers/')
    const list = Array.isArray(response.data) ? response.data : []
    return list.find((u: any) => u.id === id) || null
  },
}

// ── Notifications API ─────────────────────────────────────────────────────────
export const notificationsAPI = {
  /**
   * GET /api/v1/admin/notifications/
   */
  getNotifications: async (params?: any) => {
    try {
      const response = await api.get('/notifications/', { params })
      return response.data
    } catch {
      return []
    }
  },

  /**
   * POST /api/v1/admin/notifications/
   * Send to specific user/partner
   */
  sendNotification: async (data: { recipient_type: string; recipient_id?: number; title: string; message: string; channel: string }) => {
    const response = await api.post('/notifications/', data)
    return response.data
  },

  /**
   * POST /api/v1/admin/notifications/broadcast/
   * Send to everyone
   */
  broadcastNotification: async (data: { target: string; title: string; message: string; channel: string }) => {
    const response = await api.post('/notifications/broadcast/', data)
    return response.data
  },
}

// ── Wallet API ──────────────────────────────────────────────────────────────
export const walletAPI = {
  /**
   * GET /api/v1/admin/wallet/topups/
   */
  getTopups: async (params?: any) => {
    const response = await api.get('/wallet/topups/', { params })
    return response.data
  },

  /**
   * PATCH /api/v1/admin/wallet/topups/<id>/
   * Body: { status: 'accepted' | 'declined' }
   */
  updateTopupStatus: async (id: number, status: string) => {
    const response = await api.patch(`/wallet/topups/${id}/`, { status })
    return response.data
  },
}
