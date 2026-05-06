import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import React, { useEffect, useState } from 'react';
import { 
    ActivityIndicator, 
    FlatList, 
    StyleSheet, 
    Text, 
    TouchableOpacity, 
    View, 
    RefreshControl 
} from 'react-native';
import { AppHeader } from '../components/AppHeader';
import { ScreenContainer } from '../components/ScreenContainer';
import { notificationService, NotificationData } from '../services/notificationService';
import { theme } from '../utils/theme';

export default function NotificationsListScreen() {
    const router = useRouter();
    const [notifications, setNotifications] = useState<NotificationData[]>([]);
    const [loading, setLoading] = useState(true);
    const [refreshing, setRefreshing] = useState(false);

    const loadNotifications = async () => {
        const data = await notificationService.getNotifications();
        setNotifications(data);
        setLoading(false);
    };

    useEffect(() => {
        loadNotifications();
    }, []);

    const onRefresh = async () => {
        setRefreshing(true);
        await loadNotifications();
        setRefreshing(false);
    };

    const handleNotificationClick = async (item: NotificationData) => {
        if (!item.is_read) {
            await notificationService.markAsRead(item.id);
            // Optimistic update
            setNotifications(prev => prev.map(n => n.id === item.id ? { ...n, is_read: true } : n));
        }
        
        // Navigate based on type if needed
        if (item.title.includes('Assigned') || item.body.includes('Order #')) {
            router.push('/my-orders');
        }
    };

    const renderItem = ({ item }: { item: NotificationData }) => {
        const date = new Date(item.created_at);
        const timeStr = date.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
        const dateStr = date.toLocaleDateString([], { month: 'short', day: 'numeric' });

        return (
            <TouchableOpacity 
                style={[styles.notifCard, !item.is_read && styles.unreadCard]} 
                onPress={() => handleNotificationClick(item)}
            >
                <View style={[styles.iconBox, { backgroundColor: item.is_read ? '#F3F4F6' : theme.colors.primaryLight }]}>
                    <Ionicons 
                        name={item.title.includes('Assigned') ? 'truck-outline' : 'notifications-outline'} 
                        size={24} 
                        color={item.is_read ? '#9CA3AF' : theme.colors.primary} 
                    />
                </View>
                <View style={styles.content}>
                    <View style={styles.titleRow}>
                        <Text style={[styles.title, !item.is_read && styles.unreadTitle]}>{item.title}</Text>
                        <Text style={styles.time}>{timeStr}</Text>
                    </View>
                    <Text style={styles.body} numberOfLines={2}>{item.body}</Text>
                    <Text style={styles.date}>{dateStr}</Text>
                </View>
                {!item.is_read && <View style={styles.unreadDot} />}
            </TouchableOpacity>
        );
    };

    return (
        <>
            <AppHeader title="Notifications" showBack />
            <ScreenContainer scrollable={false} contentContainerStyle={styles.container}>
                {loading ? (
                    <View style={styles.centered}>
                        <ActivityIndicator size="large" color={theme.colors.primary} />
                    </View>
                ) : notifications.length === 0 ? (
                    <View style={styles.empty}>
                        <View style={styles.emptyIconCircle}>
                            <Ionicons name="notifications-off-outline" size={60} color={theme.colors.textTertiary} />
                        </View>
                        <Text style={styles.emptyTitle}>No Notifications Yet</Text>
                        <Text style={styles.emptyDesc}>We'll notify you when your order status changes or there are new offers!</Text>
                    </View>
                ) : (
                    <FlatList
                        data={notifications}
                        renderItem={renderItem}
                        keyExtractor={item => item.id.toString()}
                        contentContainerStyle={styles.list}
                        refreshControl={
                            <RefreshControl refreshing={refreshing} onRefresh={onRefresh} colors={[theme.colors.primary]} />
                        }
                    />
                )}
            </ScreenContainer>
        </>
    );
}

const styles = StyleSheet.create({
    container: {
        flex: 1,
        padding: 0,
    },
    centered: {
        flex: 1,
        justifyContent: 'center',
        alignItems: 'center',
    },
    list: {
        padding: 16,
    },
    notifCard: {
        flexDirection: 'row',
        backgroundColor: theme.colors.surface,
        borderRadius: 16,
        padding: 16,
        marginBottom: 12,
        alignItems: 'center',
        borderWidth: 1,
        borderColor: '#F3F4F6',
    },
    unreadCard: {
        backgroundColor: '#F0F9FF',
        borderColor: '#BAE6FD',
    },
    iconBox: {
        width: 48,
        height: 48,
        borderRadius: 24,
        alignItems: 'center',
        justifyContent: 'center',
    },
    content: {
        flex: 1,
        marginLeft: 12,
    },
    titleRow: {
        flexDirection: 'row',
        justifyContent: 'space-between',
        alignItems: 'center',
        marginBottom: 4,
    },
    title: {
        fontSize: 15,
        fontWeight: '600',
        color: theme.colors.text,
    },
    unreadTitle: {
        fontWeight: '800',
    },
    time: {
        fontSize: 11,
        color: theme.colors.textTertiary,
    },
    body: {
        fontSize: 13,
        color: theme.colors.textSecondary,
        lineHeight: 18,
    },
    date: {
        fontSize: 10,
        color: theme.colors.textTertiary,
        marginTop: 6,
        fontWeight: '600',
    },
    unreadDot: {
        width: 8,
        height: 8,
        borderRadius: 4,
        backgroundColor: theme.colors.primary,
        marginLeft: 8,
    },
    empty: {
        flex: 1,
        justifyContent: 'center',
        alignItems: 'center',
        padding: 40,
    },
    emptyIconCircle: {
        width: 120,
        height: 120,
        borderRadius: 60,
        backgroundColor: theme.colors.card,
        alignItems: 'center',
        justifyContent: 'center',
        marginBottom: 20,
    },
    emptyTitle: {
        fontSize: 18,
        fontWeight: '700',
        color: theme.colors.text,
        marginBottom: 8,
    },
    emptyDesc: {
        fontSize: 14,
        color: theme.colors.textSecondary,
        textAlign: 'center',
        lineHeight: 20,
    },
});
