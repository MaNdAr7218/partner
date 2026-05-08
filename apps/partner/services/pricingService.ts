import { apiClient } from './apiClient';

// Fetch all pricing grouped by category
export const fetchPrices = async () => {
  try {
    const data = await apiClient('/api/pricing/partner/me/');
    return data;
  } catch (error) {
    console.error("Failed to fetch prices:", error);
    return [];
  }
};
export const requestPriceUpdate = async (itemId: number, requestedPrice: number) => {
  try {
    const data = await apiClient('/api/pricing/request-update/', {
      method: 'POST',
      body: JSON.stringify({
        item_id: itemId,
        requested_price: requestedPrice,
      }),
    });
    return data;
  } catch (error) {
    console.error("Failed to request price update:", error);
    throw error;
  }
};
