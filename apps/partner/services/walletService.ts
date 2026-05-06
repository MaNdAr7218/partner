import { apiClient } from './apiClient';

export interface WalletData {
  balance: number;
  transactions: WalletTransaction[];
}

export interface WalletTransaction {
  id: number;
  type: 'credit' | 'debit';
  amount: number;
  payment_method: string | null;
  status: string;
  description: string;
  created_at: string | null;
}

export const walletService = {
  // Get wallet balance + transactions
  async getWallet(): Promise<WalletData> {
    try {
      const data = await apiClient('/api/wallet/');
      return data;
    } catch (error) {
      console.error('Failed to fetch wallet:', error);
      return { balance: 0, transactions: [] };
    }
  },

  // Request top-up (UPI or Cash) — pending admin approval
  async requestTopup(amount: number, method: 'upi' | 'cash', screenshot?: string): Promise<any> {
    try {
      if (method === 'upi' && screenshot) {
        const formData = new FormData();
        formData.append('amount', String(amount));
        formData.append('method', 'upi');
        formData.append('screenshot', {
          uri: screenshot,
          name: 'screenshot.jpg',
          type: 'image/jpeg',
        } as any);
        return await apiClient('/api/wallet/topup-request/', { method: 'POST', body: formData });
      } else {
        return await apiClient('/api/wallet/topup-request/', {
          method: 'POST',
          body: JSON.stringify({ amount, method }),
        });
      }
    } catch (error) {
      console.error('Failed to request topup:', error);
      throw error;
    }
  },

  // Demo top-up — instantly credits wallet (no admin approval, for MVP demo)
  async demoTopup(amount: number): Promise<any> {
    try {
      return await apiClient('/api/wallet/demo-topup/', {
        method: 'POST',
        body: JSON.stringify({ amount }),
      });
    } catch (error) {
      console.error('Failed demo topup:', error);
      throw error;
    }
  },
};
