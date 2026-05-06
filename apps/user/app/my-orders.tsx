import { Ionicons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import { useRouter } from 'expo-router';
import React, { useEffect, useRef, useState } from 'react';
import { Animated, StyleSheet, Text, TouchableOpacity, View, ActivityIndicator, Alert } from 'react-native';
import { AnimatedPressable } from '../components/AnimatedPressable';
import { AppHeader } from '../components/AppHeader';
import { ScreenContainer } from '../components/ScreenContainer';
import { Order, orderService } from '../services/orderService';
import { theme } from '../utils/theme';

type TabType = 'ongoing' | 'completed' | 'cancelled';

const STATUS_COLORS: Record<string, string> = {
    pending: '#FF9800',
    assigned: '#2196F3',
    on_the_way: '#9C27B0',
    arrived: '#00BCD4',
    collecting: '#FF5722',
    invoice_submitted: '#795548',
    invoice_approved: '#10B981',
    completed: '#4CAF50',
    cancelled: '#F44336',
};

export default function MyOrdersScreen() {
    const router = useRouter();
    const [activeTab, setActiveTab] = useState<TabType>('ongoing');
    const [orders, setOrders] = useState<Order[]>([]);
    const [loading, setLoading] = useState(true);
    const fadeIn = useRef(new Animated.Value(0)).current;
    const tabIndicator = useRef(new Animated.Value(0)).current;

    useEffect(() => {
        loadOrders();
    }, [activeTab]);

    const loadOrders = async () => {
        setLoading(true);
        fadeIn.setValue(0);
        try {
            const data = await orderService.getOrders();
            if (Array.isArray(data)) {
                let filtered: Order[];
                if (activeTab === 'ongoing') {
                    filtered = data.filter((o: any) => !['completed', 'cancelled'].includes(o.status));
                } else if (activeTab === 'completed') {
                    filtered = data.filter((o: any) => o.status === 'completed');
                } else {
                    filtered = data.filter((o: any) => o.status === 'cancelled');
                }
                setOrders(filtered);
            }
        } catch (e) {
            console.error('Failed to load orders:', e);
        } finally {
            setLoading(false);
            Animated.timing(fadeIn, {
                toValue: 1,
                duration: 400,
                useNativeDriver: true,
            }).start();
        }
    };

    const handleCancelOrder = (orderId: string | number) => {
        Alert.alert(
            'Cancel Order',
            'Are you sure you want to cancel this order? This cannot be undone.',
            [
                { text: 'No, Keep It', style: 'cancel' },
                {
                    text: 'Yes, Cancel',
                    style: 'destructive',
                    onPress: async () => {
                        try {
                            await orderService.cancelOrder(orderId);
                            Alert.alert('Cancelled', 'Your order has been cancelled.');
                            loadOrders();
                        } catch (e: any) {
                            Alert.alert('Error', e?.message || 'Could not cancel order. It may already be in progress.');
                        }
                    },
                },
            ]
        );
    };


    const switchTab = (tab: TabType, index: number) => {
        setActiveTab(tab);
        Animated.spring(tabIndicator, {
            toValue: index,
            useNativeDriver: true,
            damping: 20,
            stiffness: 200,
        }).start();
    };

    const tabs: { key: TabType; label: string }[] = [
        { key: 'ongoing', label: 'Ongoing' },
        { key: 'completed', label: 'Completed' },
        { key: 'cancelled', label: 'Cancelled' },
    ];

    const formatStatus = (status: string) => {
        if (status === 'invoice_submitted') return 'Awaiting Approval';
        if (status === 'invoice_approved') return 'Payment Pending';
        return status.replace(/_/g, ' ').replace(/\b\w/g, c => c.toUpperCase());
    };

    return (
        <>
            <AppHeader title="My Orders" showBack />
            <ScreenContainer scrollable contentContainerStyle={styles.container}>
                {/* Tab Switcher */}
                <View style={styles.tabContainer}>
                    {tabs.map((tab, index) => {
                        const isActive = activeTab === tab.key;
                        return (
                            <TouchableOpacity
                                key={tab.key}
                                onPress={() => switchTab(tab.key, index)}
                                style={styles.tabWrapper}
                                activeOpacity={0.7}
                            >
                                {isActive ? (
                                    <LinearGradient
                                        colors={theme.gradients.primary as any}
                                        start={{ x: 0, y: 0 }}
                                        end={{ x: 1, y: 1 }}
                                        style={styles.tabActive}
                                    >
                                        <Text style={styles.tabLabelActive}>{tab.label}</Text>
                                    </LinearGradient>
                                ) : (
                                    <View style={styles.tabInactive}>
                                        <Text style={styles.tabLabelInactive}>{tab.label}</Text>
                                    </View>
                                )}
                            </TouchableOpacity>
                        );
                    })}
                </View>

                {/* Orders List */}
                {loading ? (
                    <ActivityIndicator size="large" color={theme.colors.primary} style={{ marginTop: 40 }} />
                ) : orders.length === 0 ? (
                    <View style={styles.emptyState}>
                        <View style={styles.emptyIcon}>
                            <Ionicons
                                name={
                                    activeTab === 'ongoing' ? 'cube-outline' :
                                    activeTab === 'completed' ? 'checkmark-circle-outline' :
                                    'close-circle-outline'
                                }
                                size={40}
                                color={theme.colors.textTertiary}
                            />
                        </View>
                        <Text style={styles.emptyTitle}>
                            No {activeTab} orders
                        </Text>
                        <Text style={styles.emptySub}>
                            {activeTab === 'ongoing'
                                ? 'Create a pickup to get started!'
                                : `Your ${activeTab} orders will appear here`}
                        </Text>
                    </View>
                ) : (
                    <Animated.View style={{ opacity: fadeIn }}>
                        {orders.map((order, index) => {
                            const orderId = order.order_id || order.id;
                            const statusColor = STATUS_COLORS[order.status] || theme.colors.primary;

                            return (
                                <AnimatedPressable
                                    key={orderId}
                                    onPress={() => router.push(`/orders/${orderId}` as any)}
                                    style={styles.orderCard}
                                >
                                    <View style={styles.orderHeader}>
                                        <Text style={styles.orderId}>#{orderId}</Text>
                                        <View style={[styles.statusBadge, { backgroundColor: statusColor + '18' }]}>
                                            <View style={[styles.statusDot, { backgroundColor: statusColor }]} />
                                            <Text style={[styles.statusLabel, { color: statusColor }]}>
                                                {formatStatus(order.status)}
                                            </Text>
                                        </View>
                                    </View>

                                    <View style={styles.orderDetails}>
                                        {order.pickup_date && (
                                            <View style={styles.detailRow}>
                                                <Ionicons name="calendar-outline" size={14} color={theme.colors.textSecondary} />
                                                <Text style={styles.detailText}>{order.pickup_date}</Text>
                                            </View>
                                        )}
                                        {(order as any).address_text && (
                                            <View style={styles.detailRow}>
                                                <Ionicons name="location-outline" size={14} color={theme.colors.textSecondary} />
                                                <Text style={styles.detailText} numberOfLines={1}>
                                                    {(order as any).address_text}
                                                </Text>
                                            </View>
                                        )}
                                        {order.scrap_types && order.scrap_types.length > 0 && (
                                            <View style={styles.chipRow}>
                                                {order.scrap_types.slice(0, 3).map((type, i) => (
                                                    <View key={i} style={styles.chip}>
                                                        <Text style={styles.chipText}>{type}</Text>
                                                    </View>
                                                ))}
                                                {order.scrap_types.length > 3 && (
                                                    <Text style={styles.moreText}>
                                                        +{order.scrap_types.length - 3} more
                                                    </Text>
                                                )}
                                            </View>
                                        )}
                                    </View>

                                    <View style={styles.orderFooter}>
                                        {activeTab === 'ongoing' && ['pending', 'assigned'].includes(order.status) && (
                                            <TouchableOpacity
                                                onPress={(e) => { e.stopPropagation?.(); handleCancelOrder(orderId); }}
                                                style={styles.cancelBtn}
                                                hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
                                            >
                                                <Ionicons name="trash-outline" size={14} color="#EF4444" />
                                                <Text style={styles.cancelBtnText}>Cancel</Text>
                                            </TouchableOpacity>
                                        )}
                                        <View style={{ flex: 1 }} />
                                        <Text style={styles.viewDetails}>View Details</Text>
                                        <Ionicons name="chevron-forward" size={16} color={theme.colors.primary} />
                                    </View>
                                </AnimatedPressable>
                            );
                        })}
                    </Animated.View>
                )}

                <View style={{ height: 40 }} />
            </ScreenContainer>
        </>
    );
}

const styles = StyleSheet.create({
    container: {
        padding: theme.layout.screenPadding,
    },
    tabContainer: {
        flexDirection: 'row',
        backgroundColor: theme.colors.card,
        borderRadius: theme.borderRadius.lg,
        padding: 4,
        marginBottom: theme.layout.sectionGap,
        gap: 4,
    },
    tabWrapper: {
        flex: 1,
    },
    tabActive: {
        borderRadius: theme.borderRadius.md,
        paddingVertical: 10,
        alignItems: 'center',
    },
    tabInactive: {
        borderRadius: theme.borderRadius.md,
        paddingVertical: 10,
        alignItems: 'center',
    },
    tabLabelActive: {
        fontSize: theme.typography.sizes.sm,
        fontWeight: '700',
        color: theme.colors.white,
    },
    tabLabelInactive: {
        fontSize: theme.typography.sizes.sm,
        fontWeight: '600',
        color: theme.colors.textSecondary,
    },
    emptyState: {
        alignItems: 'center',
        paddingVertical: 60,
    },
    emptyIcon: {
        width: 80,
        height: 80,
        borderRadius: 40,
        backgroundColor: theme.colors.card,
        alignItems: 'center',
        justifyContent: 'center',
        marginBottom: theme.spacing.lg,
    },
    emptyTitle: {
        fontSize: theme.typography.sizes.lg,
        fontWeight: '700',
        color: theme.colors.text,
        marginBottom: 4,
    },
    emptySub: {
        fontSize: theme.typography.sizes.sm,
        color: theme.colors.textSecondary,
        textAlign: 'center',
        maxWidth: 250,
    },
    orderCard: {
        backgroundColor: theme.colors.surface,
        borderRadius: theme.borderRadius.lg,
        padding: theme.layout.cardPadding,
        marginBottom: theme.spacing.md,
        ...(theme.shadows.sm as any),
    },
    orderHeader: {
        flexDirection: 'row',
        justifyContent: 'space-between',
        alignItems: 'center',
        marginBottom: theme.spacing.md,
    },
    orderId: {
        fontSize: theme.typography.sizes.md,
        fontWeight: '800',
        color: theme.colors.text,
    },
    statusBadge: {
        flexDirection: 'row',
        alignItems: 'center',
        paddingHorizontal: 10,
        paddingVertical: 4,
        borderRadius: theme.borderRadius.full,
        gap: 5,
    },
    statusDot: {
        width: 6,
        height: 6,
        borderRadius: 3,
    },
    statusLabel: {
        fontSize: 10,
        fontWeight: '700',
        letterSpacing: 0.3,
    },
    orderDetails: {
        gap: 8,
        marginBottom: theme.spacing.md,
    },
    detailRow: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 6,
    },
    detailText: {
        fontSize: theme.typography.sizes.sm,
        color: theme.colors.textSecondary,
        fontWeight: '500',
        flex: 1,
    },
    chipRow: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 6,
        flexWrap: 'wrap',
        marginTop: 4,
    },
    chip: {
        backgroundColor: theme.colors.primaryLight,
        paddingHorizontal: 10,
        paddingVertical: 4,
        borderRadius: theme.borderRadius.full,
    },
    chipText: {
        fontSize: theme.typography.sizes.xs,
        fontWeight: '600',
        color: theme.colors.primary,
    },
    moreText: {
        fontSize: theme.typography.sizes.xs,
        color: theme.colors.textTertiary,
        fontWeight: '500',
    },
    orderFooter: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'flex-end',
        borderTopWidth: 1,
        borderTopColor: theme.colors.divider,
        paddingTop: theme.spacing.md,
        gap: 4,
    },
    viewDetails: {
        fontSize: theme.typography.sizes.sm,
        fontWeight: '700',
        color: theme.colors.primary,
    },
    cancelBtn: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 4,
        paddingVertical: 4,
        paddingHorizontal: 8,
        borderRadius: 8,
        backgroundColor: '#FEF2F2',
    },
    cancelBtnText: {
        fontSize: 12,
        fontWeight: '700',
        color: '#EF4444',
    },
});
