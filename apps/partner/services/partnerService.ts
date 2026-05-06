import { apiClient } from './apiClient';

export const partnerService = {

  // Get available (pending) orders for partner to accept
  async getOrders() {
    try {
      const data = await apiClient('/api/orders/');
      return data;
    } catch (error) {
      console.error("ERROR fetching orders:", error);
      return [];
    }
  },
   
  // Accept an order
  async acceptOrder(orderId: number) {
    try {
      return await apiClient(`/api/orders/${orderId}/assign/`, {
        method: "POST",
      });
    } catch (error) {
      console.error("ERROR accepting order:", error);
    }
  },

  // Reject an order
  async rejectOrder(orderId: number) {
    try {
      return await apiClient(`/api/orders/${orderId}/reject/`, {
        method: "POST",
      });
    } catch (error) {
      console.error("ERROR rejecting order:", error);
    }
  },

  // Get assigned (active) orders for current partner
  async getMyOrders() {
    try {
      const data = await apiClient('/api/orders/assigned/');
      return data;
    } catch (error) {
      console.error("ERROR fetching my orders:", error);
      return [];
    }
  },

  // Get order history (completed or cancelled)
  async getOrderHistory(status: 'completed' | 'cancelled') {
    try {
      const data = await apiClient(`/api/orders/history/?status=${status}`);
      return data;
    } catch (error) {
      console.error("ERROR fetching order history:", error);
      return [];
    }
  },

  // Get partner profile
  async getProfile() {
    try {
      const data = await apiClient('/api/partners/profile/');
      return data;
    } catch (error) {
      console.error("ERROR fetching profile:", error);
      return null;
    }
  },

  // Update partner profile
  async updateProfile(data: any) {
    try {
      const isFormData = data instanceof FormData;
      return await apiClient('/api/partners/profile/', {
        method: 'PUT',
        body: isFormData ? data : JSON.stringify(data),
      });
    } catch (error) {
      console.error("ERROR updating profile:", error);
      throw error;
    }
  },

  // Update vehicle details
  async updateVehicle(data: any) {
    try {
      const isFormData = data instanceof FormData;
      return await apiClient('/api/partners/vehicle/', {
        method: 'PUT',
        body: isFormData ? data : JSON.stringify(data),
      });
    } catch (error) {
      console.error("ERROR updating vehicle:", error);
      throw error;
    }
  },

  // Upload documents
  async uploadDocuments(formData: FormData) {
    try {
      return await apiClient('/api/partners/documents/upload/', {
        method: 'POST',
        body: formData,
      });
    } catch (error) {
      console.error("ERROR uploading documents:", error);
      throw error;
    }
  },

  // Final submit docs
  async submitDocs(formData: FormData) {
    try {
      return await apiClient('/api/partners/submit-docs/', {
        method: 'POST',
        body: formData,
      });
    } catch (error) {
      console.error("ERROR submitting docs:", error);
      throw error;
    }
  },

  // Toggle online/offline
  async toggleAvailability(partnerId: number = 0) {
    try {
      return await apiClient(`/api/partners/${partnerId}/toggle/`, {
        method: 'POST',
      });
    } catch (error) {
      console.error("ERROR toggling availability:", error);
      throw error;
    }
  },
};