import { Ionicons } from '@expo/vector-icons';
import { useLocalSearchParams, useRouter } from 'expo-router';
import React, { useEffect, useState } from 'react';
import { ActivityIndicator, StyleSheet, Text, View, Image } from 'react-native';
import { AppButton } from '../../components/AppButton';
import { AppHeader } from '../../components/AppHeader';
import { ScreenContainer } from '../../components/ScreenContainer';
import { Chip } from '../../components/ui/Chip';
import { OTPDisplay } from '../../components/ui/OTPDisplay';
import { Order, orderService } from '../../services/orderService';
import { theme } from '../../utils/theme';

export default function OrderDetailsScreen() {
    const { id } = useLocalSearchParams<{ id: string }>();
    const router = useRouter();
    const [order, setOrder] = useState<Order | null>(null);
    const [isLoading, setIsLoading] = useState(true);

    useEffect(() => {
        if (id) {
            orderService
                .getOrderById(id)
                .then((data) => setOrder(data))
                .catch((err) => console.error('Failed to load order:', err))
                .finally(() => setIsLoading(false));
        } else {
            setIsLoading(false);
        }
    }, [id]);

    if (isLoading) {
        return (
            <>
                <AppHeader title="Order Details" showBack />
                <ScreenContainer contentContainerStyle={styles.center}>
                    <ActivityIndicator size="large" color={theme.colors.primary} />
                    <Text style={styles.loadingText}>Loading order…</Text>
                </ScreenContainer>
            </>
        );
    }

    if (!order) {
        return (
            <>
                <AppHeader title="Order Details" showBack />
                <ScreenContainer contentContainerStyle={styles.center}>
                    <Ionicons name="alert-circle-outline" size={48} color={theme.colors.textTertiary} />
                    <Text style={styles.emptyTitle}>Order not found</Text>
                    <AppButton title="Go Back" variant="outline" onPress={() => router.back()} style={{ marginTop: theme.spacing.lg }} />
                </ScreenContainer>
            </>
        );
    }

    const scrapTypes = order.scrapTypes || order.scrap_types || [];
    const orderId = order.order_id || order.id;
    const formattedDate = order.date
        ? new Date(order.date).toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric', year: 'numeric' })
        : 'TBD';
    const timeSlot = order.timeSlot || order.time_slot || 'Anytime';

    const getStatusConfig = (status: string) => {
        switch (String(status).toLowerCase()) {
            case 'completed': return { color: theme.colors.success, bg: theme.colors.successLight, icon: 'checkmark-circle' as const, label: 'Completed' };
            case 'cancelled': return { color: theme.colors.error, bg: theme.colors.errorLight, icon: 'close-circle' as const, label: 'Cancelled' };
            case 'assigned': return { color: theme.colors.primary, bg: theme.colors.primaryLight, icon: 'bicycle' as const, label: 'Assigned' };
            case 'on_the_way': return { color: theme.colors.primary, bg: theme.colors.primaryLight, icon: 'bicycle' as const, label: 'On The Way' };
            case 'arrived': return { color: theme.colors.primary, bg: theme.colors.primaryLight, icon: 'location' as const, label: 'Arrived' };
            case 'collecting': return { color: theme.colors.primary, bg: theme.colors.primaryLight, icon: 'cube' as const, label: 'Collecting' };
            case 'invoice_submitted': return { color: theme.colors.primary, bg: theme.colors.primaryLight, icon: 'receipt' as const, label: 'Invoice Submitted' };
            case 'invoice_approved': return { color: theme.colors.primary, bg: theme.colors.primaryLight, icon: 'checkmark-circle' as const, label: 'Invoice Approved' };
            default: return { color: theme.colors.primary, bg: theme.colors.primaryLight, icon: 'time' as const, label: 'Pending' };
        }
    };

    const statusConfig = getStatusConfig(order.status);

    return (
        <>
            <AppHeader title="Order Details" showBack />
            <ScreenContainer scrollable contentContainerStyle={styles.container}>
                {/* Order Card */}
                <View style={styles.card}>
                    {/* Header */}
                    <View style={styles.cardHeader}>
                        <Text style={styles.orderIdText}>Order #{String(orderId)}</Text>
                        <View style={[styles.statusBadge, { backgroundColor: statusConfig.bg }]}>
                            <Ionicons name={statusConfig.icon} size={14} color={statusConfig.color} />
                            <Text style={[styles.statusText, { color: statusConfig.color }]}>{statusConfig.label}</Text>
                        </View>
                    </View>

                    <View style={styles.divider} />

                    {/* Details */}
                    <View style={styles.detailRow}>
                        <Ionicons name="calendar-outline" size={18} color={theme.colors.textSecondary} />
                        <Text style={styles.detailLabel}>Date</Text>
                        <Text style={styles.detailValue}>{formattedDate}</Text>
                    </View>

                    <View style={styles.detailRow}>
                        <Ionicons name="time-outline" size={18} color={theme.colors.textSecondary} />
                        <Text style={styles.detailLabel}>Time Slot</Text>
                        <Text style={styles.detailValue}>{timeSlot}</Text>
                    </View>

                    <View style={styles.detailRow}>
                        <Ionicons name="home-outline" size={18} color={theme.colors.textSecondary} />
                        <Text style={styles.detailLabel}>Address</Text>
                        <Text style={styles.detailValue} numberOfLines={2}>
                            {order.address_text || [order.flat_no, order.street, order.landmark].filter(Boolean).join(', ') || 'Address not provided'}
                        </Text>
                    </View>

                    {/* Scrap Types */}
                    {scrapTypes.length > 0 && (
                        <>
                            <View style={styles.divider} />
                            <Text style={styles.sectionLabel}>Scrap Categories</Text>
                            <View style={styles.chipRow}>
                                {scrapTypes.map((type: any, index: number) => (
                                    <Chip
                                        key={`${type}-${index}`}
                                        label={String(type).charAt(0).toUpperCase() + String(type).slice(1)}
                                        color={theme.colors.primary}
                                        selected
                                    />
                                ))}
                            </View>
                        </>
                    )}

                    {/* Uploaded Image */}
                    {order.image && (
                        <>
                            <View style={styles.divider} />
                            <Text style={styles.sectionLabel}>Uploaded Scrap Photo</Text>
                            <Image 
                                source={{ uri: order.image }} 
                                style={{ width: '100%', height: 200, borderRadius: theme.borderRadius.md, marginTop: theme.spacing.sm }} 
                                resizeMode="cover" 
                            />
                        </>
                    )}
                </View>

                {/* OTP Section */}
                {order.otp && !['completed', 'cancelled', 'invoice_submitted', 'invoice_approved'].includes(String(order.status).toLowerCase()) && (
                    <View style={styles.otpCard}>
                        <Text style={styles.otpCardTitle}>Verification PIN</Text>
                        <Text style={styles.otpCardSub}>
                            Share this PIN with the partner when they arrive to start the collection.
                        </Text>
                        <OTPDisplay otp={order.otp} />
                    </View>
                )}

                {/* Action Buttons */}
                <View style={styles.actions}>
                    {['completed', 'invoice_submitted', 'invoice_approved'].includes(String(order.status).toLowerCase()) && (
                        <AppButton
                            title="View Invoice"
                            onPress={() => router.push(`/orders/${id}/invoice` as any)}
                            variant="outline"
                            icon="receipt-outline"
                            fullWidth
                            style={styles.actionBtn}
                        />
                    )}
                </View>
            </ScreenContainer>
        </>
    );
}

const styles = StyleSheet.create({
    container: {
        padding: theme.spacing.lg,
    },
    center: {
        flex: 1,
        alignItems: 'center',
        justifyContent: 'center',
        padding: theme.spacing.xl,
    },
    loadingText: {
        marginTop: theme.spacing.md,
        fontSize: theme.typography.sizes.md,
        color: theme.colors.textSecondary,
    },
    emptyTitle: {
        fontSize: theme.typography.sizes.lg,
        fontWeight: '700',
        color: theme.colors.text,
        marginTop: theme.spacing.md,
    },
    card: {
        backgroundColor: theme.colors.surface,
        borderRadius: theme.borderRadius.lg,
        padding: theme.spacing.lg,
        borderWidth: 1,
        borderColor: theme.colors.border,
        ...(theme.shadows.md as any),
    },
    cardHeader: {
        flexDirection: 'row',
        justifyContent: 'space-between',
        alignItems: 'center',
    },
    orderIdText: {
        fontSize: theme.typography.sizes.lg,
        fontWeight: '800',
        color: theme.colors.text,
    },
    statusBadge: {
        flexDirection: 'row',
        alignItems: 'center',
        paddingHorizontal: 12,
        paddingVertical: 6,
        borderRadius: theme.borderRadius.full,
        gap: 4,
    },
    statusText: {
        fontSize: theme.typography.sizes.xs,
        fontWeight: '700',
    },
    divider: {
        height: 1,
        backgroundColor: theme.colors.divider,
        marginVertical: theme.spacing.md,
    },
    detailRow: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 8,
        marginBottom: theme.spacing.sm,
    },
    detailLabel: {
        fontSize: theme.typography.sizes.sm,
        color: theme.colors.textSecondary,
        width: 80,
    },
    detailValue: {
        fontSize: theme.typography.sizes.sm,
        fontWeight: '600',
        color: theme.colors.text,
        flex: 1,
    },
    sectionLabel: {
        fontSize: theme.typography.sizes.sm,
        fontWeight: '700',
        color: theme.colors.text,
        marginBottom: theme.spacing.sm,
    },
    chipRow: {
        flexDirection: 'row',
        flexWrap: 'wrap',
        gap: theme.spacing.sm,
    },
    actions: {
        marginTop: theme.spacing.xl,
        gap: theme.spacing.md,
    },
    actionBtn: {},
    otpCard: {
        backgroundColor: theme.colors.surface,
        borderRadius: theme.borderRadius.lg,
        padding: theme.spacing.lg,
        marginTop: theme.spacing.lg,
        borderWidth: 1,
        borderColor: theme.colors.primaryLight,
        alignItems: 'center',
    },
    otpCardTitle: {
        fontSize: theme.typography.sizes.md,
        fontWeight: '700',
        color: theme.colors.text,
    },
    otpCardSub: {
        fontSize: theme.typography.sizes.sm,
        color: theme.colors.textSecondary,
        textAlign: 'center',
        marginTop: 4,
        marginBottom: 8,
    },
});
