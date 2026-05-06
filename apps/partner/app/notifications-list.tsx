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
    RefreshControl,
    Platform
} from 'react-native';
import { Theme } from '../constants/theme';
import { notificationService, Notification } from '../services/notificationService';

export default function NotificationsListScreen() {
    const router = useRouter();
    const [notifications, setNotifications] = useState<Notification[]>([]);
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

    const handleNotificationClick = async (item: Notification) => {
        if (!item.is_read) {
            await notificationService.markAsRead(item.id);
            setNotifications(prev => prev.map(n => n.id === item.id ? { ...n, is_read: true } : n));
        }
        
        // Navigation logic for partner
        if (item.title.includes('New Order') || item.body.includes('Order #')) {
            router.push('/(tabs)'); // Home shows new orders
        } else if (item.title.includes('Wallet')) {
            router.push('/(tabs)/wallet');
        }
    };

    const renderItem = ({ item }: { item: Notification }) => {
        const date = new Date(item.created_at);
        const timeStr = date.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
        const dateStr = date.toLocaleDateString([], { month: 'short', day: 'numeric' });

        return (
            <TouchableOpacity 
                style={[styles.notifCard, !item.is_read && styles.unreadCard]} 
                onPress={() => handleNotificationClick(item)}
            >
                <View style={[styles.iconBox, { backgroundColor: item.is_read ? '#F3F4F6' : Theme.primaryLight }]}>
                    <Ionicons 
                        name={item.title.includes('Order') ? 'cube-outline' : 'notifications-outline'} 
                        size={24} 
                        color={item.is_read ? '#9CA3AF' : Theme.primary} 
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
        <View style={styles.screen}>
            {/* Custom Header */}
            <View style={styles.header}>
                <TouchableOpacity onPress={() => router.back()} style={styles.backBtn}>
                    <Ionicons name="chevron-back" size={24} color="#111" />
                </TouchableOpacity>
                <Text style={styles.headerTitle}>Notifications</Text>
                <View style={{ width: 40 }} />
            </View>

            {loading ? (
                <View style={styles.centered}>
                    <ActivityIndicator size="large" color={Theme.primary} />
                </View>
            ) : notifications.length === 0 ? (
                <View style={styles.empty}>
                    <View style={styles.emptyIconCircle}>
                        <Ionicons name="notifications-off-outline" size={60} color="#CCC" />
                    </View>
                    <Text style={styles.emptyTitle}>No Notifications</Text>
                    <Text style={styles.emptyDesc}>We'll alert you here about new orders, wallet updates, and more!</Text>
                </View>
            ) : (
                <FlatList
                    data={notifications}
                    renderItem={renderItem}
                    keyExtractor={item => item.id.toString()}
                    contentContainerStyle={styles.list}
                    refreshControl={
                        <RefreshControl refreshing={refreshing} onRefresh={onRefresh} colors={[Theme.primary]} />
                    }
                />
            )}
        </View>
    );
}

const styles = StyleSheet.create({
    screen: {
        flex: 1,
        backgroundColor: '#F9FAFB',
    },
    header: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
        paddingTop: Platform.OS === 'ios' ? 60 : 20,
        paddingBottom: 15,
        paddingHorizontal: 16,
        backgroundColor: '#FFF',
        borderBottomWidth: 1,
        borderBottomColor: '#EEE',
    },
    backBtn: {
        width: 40,
        height: 40,
        alignItems: 'center',
        justifyContent: 'center',
    },
    headerTitle: {
        fontSize: 18,
        fontWeight: '700',
        color: '#111',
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
        backgroundColor: '#FFF',
        borderRadius: 16,
        padding: 16,
        marginBottom: 12,
        alignItems: 'center',
        borderWidth: 1,
        borderColor: '#F3F4F6',
        ...Platform.select({
            ios: {
                shadowColor: '#000',
                shadowOffset: { width: 0, height: 2 },
                shadowOpacity: 0.05,
                shadowRadius: 8,
            },
            android: {
                elevation: 2,
            },
        }),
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
        color: '#1C1C1C',
    },
    unreadTitle: {
        fontWeight: '800',
    },
    time: {
        fontSize: 11,
        color: '#6B7280',
    },
    body: {
        fontSize: 13,
        color: '#4B5563',
        lineHeight: 18,
    },
    date: {
        fontSize: 10,
        color: '#9CA3AF',
        marginTop: 6,
        fontWeight: '600',
    },
    unreadDot: {
        width: 8,
        height: 8,
        borderRadius: 4,
        backgroundColor: Theme.primary,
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
        backgroundColor: '#FFF',
        alignItems: 'center',
        justifyContent: 'center',
        marginBottom: 20,
        borderWidth: 1,
        borderColor: '#F3F4F6',
    },
    emptyTitle: {
        fontSize: 18,
        fontWeight: '700',
        color: '#111',
        marginBottom: 8,
    },
    emptyDesc: {
        fontSize: 14,
        color: '#6B7280',
        textAlign: 'center',
        lineHeight: 20,
    },
});
