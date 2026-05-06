import { apiClient } from './apiClient';

export interface Notification {
  id: number;
  title: string;
  body: string;
  notification_type: string;
  is_read: boolean;
  created_at: string;
}

export const notificationService = {
  getNotifications: async (): Promise<Notification[]> => {
    try {
      const response = await apiClient('/api/notifications/');
      return response || [];
    } catch (error) {
      console.error('Error fetching notifications:', error);
      return [];
    }
  },

  markAsRead: async (id: number): Promise<void> => {
    try {
      await apiClient(`/api/notifications/${id}/read/`, { method: 'POST' });
    } catch (error) {
      console.error('Error marking notification as read:', error);
    }
  }

};
