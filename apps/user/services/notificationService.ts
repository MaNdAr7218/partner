import { apiClient } from './apiClient';

export interface NotificationData {
    id: number;
    title: string;
    body: string;
    notification_type: string;
    is_read: boolean;
    created_at: string;
}

export const notificationService = {
    getNotifications: async (): Promise<NotificationData[]> => {
        try {
            return await apiClient('/api/notifications/');
        } catch (error) {
            console.error('Failed to fetch notifications:', error);
            return [];
        }
    },

    markAsRead: async (id: number): Promise<void> => {
        try {
            await apiClient(`/api/notifications/${id}/read/`, {
                method: 'POST',
            });
        } catch (error) {
            console.error(`Failed to mark notification ${id} as read:`, error);
        }
    }
};
