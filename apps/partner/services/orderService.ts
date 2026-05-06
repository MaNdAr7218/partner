import { apiClient } from "./apiClient";

// Fetch a single order by ID
export const getPartnerOrderById = async (orderId: number | string) => {
  try {
    const response = await apiClient(`/api/orders/${orderId}/`);
    return response;
  } catch (error) {
    console.error("Failed to fetch order:", error);
    throw error;
  }
};

// Update partner location for an order
export const updateLocation = async (orderId: number, latitude: number, longitude: number) => {
  try {
    const response = await apiClient(`/api/orders/${orderId}/update-location/`, {
      method: "POST",
      body: JSON.stringify({ latitude, longitude }),
    });
    return response;
  } catch (error) {
    console.error("Failed to update location:", error);
    throw error;
  }
};

// Submit invoice for an order
export const submitInvoice = async (orderId: number | string, items: any[]) => {
  try {
    const response = await apiClient(`/api/orders/${orderId}/invoice/`, {
      method: 'POST',
      body: JSON.stringify({ items }),
    });
    return response;
  } catch (error) {
    console.error("Failed to submit invoice:", error);
    throw error;
  }
};

// Mark order as "on the way"
export const markOnTheWay = async (orderId: number | string) => {
  try {
    return await apiClient(`/api/orders/${orderId}/on-the-way/`, {
      method: 'POST',
    });
  } catch (error) {
    console.error("Failed to mark on the way:", error);
    throw error;
  }
};

// Mark order as "arrived"
export const markArrived = async (orderId: number | string) => {
  try {
    return await apiClient(`/api/orders/${orderId}/arrived/`, {
      method: 'POST',
    });
  } catch (error) {
    console.error("Failed to mark arrived:", error);
    throw error;
  }
};

// Start collection
export const startCollection = async (orderId: number | string) => {
  try {
    return await apiClient(`/api/orders/${orderId}/collect/`, {
      method: 'POST',
    });
  } catch (error) {
    console.error("Failed to start collection:", error);
    throw error;
  }
};

// Verify OTP
export const verifyOtp = async (orderId: number | string, otp: string) => {
  try {
    return await apiClient(`/api/orders/${orderId}/verify-otp/`, {
      method: 'POST',
      body: JSON.stringify({ otp }),
    });
  } catch (error) {
    console.error("Failed to verify OTP:", error);
    throw error;
  }
};

// Confirm payment and complete order
export const confirmPayment = async (orderId: number | string) => {
  try {
    return await apiClient(`/api/orders/${orderId}/confirm-payment/`, {
      method: 'POST',
    });
  } catch (error) {
    console.error("Failed to confirm payment:", error);
    throw error;
  }
};
