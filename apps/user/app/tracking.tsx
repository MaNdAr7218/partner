import { Ionicons } from '@expo/vector-icons';
import { useLocalSearchParams, useRouter } from 'expo-router';
import React, { useEffect, useRef, useState } from 'react';
import {
    ActivityIndicator,
    StyleSheet,
    Text,
    TouchableOpacity,
    View,
    Linking,
    Platform,
} from 'react-native';
import { orderService, TrackingData } from '../services/orderService';
import { theme } from '../utils/theme';
import NativeMap from '../components/NativeMap';

const POLL_INTERVAL_MS = 5000; // 5 seconds
const POLL_INTERVAL_FAST_MS = 3000; // 3 seconds for on_the_way status
const POLL_INTERVAL_SLOW_MS = 10000; // 10 seconds for other statuses

/*
 * WEBSOCKET TODO (for future implementation):
 * 
 * Instead of polling, use WebSocket for real-time updates:
 * 
 * 1. Backend: Add Django Channels with Redis
 *    - Consumer: OrderTrackingConsumer
 *    - Channel: order_{order_id}_tracking
 * 
 * 2. Frontend: Use expo-websocket or native WebSocket
 *    - Connect on screen mount
 *    - Listen for: { type: 'location_update', data: {...} }
 *    - Listen for: { type: 'status_change', data: { status: 'on_the_way' } }
 * 
 * 3. Partner App: Emit location updates via WebSocket
 *    - onLocationUpdate -> send WebSocket message
 *    - Backend broadcasts to subscribed user
 * 
 * 4. Stop polling entirely when WebSocket is active
 */

export default function TrackingScreen() {
    const { orderId } = useLocalSearchParams<{ orderId: string }>();
    const router = useRouter();
    const [trackingData, setTrackingData] = useState<TrackingData | null>(null);
    const [errorMsg, setErrorMsg] = useState<string | null>(null);
    const [isLoading, setIsLoading] = useState(true);
    const [orderStatus, setOrderStatus] = useState<string | null>(null);
    const isMounted = useRef(true);

    useEffect(() => {
        isMounted.current = true;
        return () => { isMounted.current = false; };
    }, []);

    // Poll tracking API - optimized polling intervals based on status
    useEffect(() => {
        let intervalId: any;

        const fetchTracking = async () => {
            try {
                if (!orderId) {
                    const orders = await orderService.getOrders();
                    const latest = Array.isArray(orders) ? orders[0] : orders;
                    if (!latest) {
                        if (isMounted.current) {
                            setErrorMsg('No active order found.');
                            setIsLoading(false);
                        }
                        return;
                    }
                    const tracking = await orderService.getTracking(latest.order_id || latest.id);
                    if (isMounted.current && tracking) {
                        setTrackingData(tracking);
                        setOrderStatus(tracking.status);
                    }
                } else {
                    const tracking = await orderService.getTracking(orderId);
                    if (isMounted.current && tracking) {
                        setTrackingData(tracking);
                        setOrderStatus(tracking.status);
                    } else if (isMounted.current) {
                        setErrorMsg('Could not fetch tracking data.');
                    }
                }
            } catch (error) {
                console.error("Tracking fetch error:", error);
                if (isMounted.current) {
                    setErrorMsg('Could not fetch tracking data.');
                }
            } finally {
                if (isMounted.current) {
                    setIsLoading(false);
                }
            }
        };

        fetchTracking();

        // Dynamic polling interval based on current order status
        // Faster polling when partner is on the way
        const getPollInterval = () => {
            if (orderStatus === 'on_the_way') return POLL_INTERVAL_FAST_MS;
            if (orderStatus === 'arrived' || orderStatus === 'assigned') return POLL_INTERVAL_MS;
            return POLL_INTERVAL_SLOW_MS; // Slow polling for other statuses
        };

        intervalId = setInterval(fetchTracking, POLL_INTERVAL_MS);

        return () => {
            if (intervalId) clearInterval(intervalId);
        };
    }, [orderId, orderStatus]);

    const isTrackable = orderStatus === 'on_the_way' || orderStatus === 'arrived';
    const hasPartnerLocation = trackingData?.partner_latitude != null && trackingData?.partner_longitude != null;
    const hasUserLocation = trackingData?.user_latitude != null && trackingData?.user_longitude != null;

    const handleCallPartner = () => {
        // In future: fetch partner phone from order and call
        // For now, placeholder
    };

    const getStatusMessage = () => {
        switch (orderStatus) {
            case 'pending':
                return { title: 'Looking for a partner...', sub: "We'll notify you once a partner is assigned", icon: 'time-outline' as const };
            case 'assigned':
                return { title: 'Partner assigned!', sub: 'They will begin the journey shortly', icon: 'person-outline' as const };
            case 'on_the_way':
                return { title: 'Partner is on the way!', sub: 'They will arrive at your address shortly', icon: 'bicycle-outline' as const };
            case 'arrived':
                return { title: 'Partner has arrived!', sub: 'They are at your location now', icon: 'location-outline' as const };
            case 'collecting':
                return { title: 'Collection in progress', sub: 'Partner is collecting your scrap', icon: 'cube-outline' as const };
            case 'invoice_submitted':
                return { title: 'Awaiting Admin Approval', sub: "The bill is being verified by our team", icon: 'time-outline' as const };
            case 'invoice_approved':
                return { title: 'Partner is paying you!', sub: 'Wait for the partner to pay you in cash', icon: 'cash-outline' as const };
            case 'completed':
                return { title: 'Order completed!', sub: 'Thank you for recycling!', icon: 'checkmark-circle-outline' as const };
            case 'cancelled':
                return { title: 'Order cancelled', sub: 'This order has been cancelled', icon: 'close-circle-outline' as const };
            default:
                return { title: 'Tracking', sub: 'Checking order status...', icon: 'map-outline' as const };
        }
    };

    const statusInfo = getStatusMessage();

    return (
        <View style={styles.container}>
            {/* Header */}
            <View style={styles.header}>
                <TouchableOpacity
                    style={styles.backButton}
                    onPress={() => router.back()}
                >
                    <Ionicons name="arrow-back" size={24} color={theme.colors.text} />
                </TouchableOpacity>
                <View style={styles.headerTitleContainer}>
                    <Text style={styles.headerTitle}>Live Tracking</Text>
                </View>
                <View style={{ width: 40 }} />
            </View>

            {/* Loading */}
            {isLoading && (
                <View style={styles.loadingOverlay}>
                    <ActivityIndicator size="large" color={theme.colors.primary} />
                    <Text style={styles.loadingText}>Fetching location…</Text>
                </View>
            )}

            {/* Main Content */}
            {!isLoading && (
                <View style={styles.mainContent}>
                    {/* Status Icon + Message */}
                    <View style={styles.statusArea}>
                        <View style={styles.iconCircle}>
                            <Ionicons name={statusInfo.icon} size={48} color={theme.colors.primary} />
                        </View>
                        <Text style={styles.statusTitle}>{statusInfo.title}</Text>
                        <Text style={styles.statusSub}>{statusInfo.sub}</Text>

                        {/* Live indicator for trackable statuses */}
                        {isTrackable && hasPartnerLocation && (
                            <View style={styles.liveBadge}>
                                <View style={styles.liveDot} />
                                <Text style={styles.liveText}>Live Tracking Active</Text>
                            </View>
                        )}

                        {/* ETA Box */}
                        {orderStatus === 'on_the_way' && (
                            <View style={styles.etaBox}>
                                <Ionicons name="time" size={20} color={theme.colors.primaryDark} />
                                <Text style={styles.etaText}>Estimated arrival: 15-20 mins</Text>
                            </View>
                        )}

                        {/* Coordinates Info (for trackable orders) */}
                        {isTrackable && hasPartnerLocation && hasUserLocation && (
                            <View style={styles.coordCard}>
                                <View style={styles.coordRow}>
                                    <View style={styles.coordDot}>
                                        <Ionicons name="home" size={14} color="#fff" />
                                    </View>
                                    <View>
                                        <Text style={styles.coordLabel}>Your Location</Text>
                                        <Text style={styles.coordValue}>
                                            {trackingData!.user_latitude!.toFixed(4)}, {trackingData!.user_longitude!.toFixed(4)}
                                        </Text>
                                    </View>
                                </View>
                                <View style={styles.coordDivider} />
                                <View style={styles.coordRow}>
                                    <View style={[styles.coordDot, { backgroundColor: theme.colors.success }]}>
                                        <Ionicons name="bicycle" size={14} color="#fff" />
                                    </View>
                                    <View>
                                        <Text style={styles.coordLabel}>Partner Location</Text>
                                        <Text style={styles.coordValue}>
                                            {trackingData!.partner_latitude!.toFixed(4)}, {trackingData!.partner_longitude!.toFixed(4)}
                                        </Text>
                                    </View>
                                </View>
                            </View>
                        )}

                        {/* Waiting for partner location */}
                        {isTrackable && !hasPartnerLocation && (
                            <View style={styles.waitingCard}>
                                <ActivityIndicator size="small" color={theme.colors.primary} />
                                <Text style={styles.waitingText}>Waiting for partner's location...</Text>
                            </View>
                        )}

                        {/* MAP */}
                        {isTrackable && hasPartnerLocation && hasUserLocation && NativeMap && (
                            <View style={styles.mapContainer}>
                                <NativeMap
                                    userLat={trackingData!.user_latitude!}
                                    userLng={trackingData!.user_longitude!}
                                    partnerLat={trackingData!.partner_latitude!}
                                    partnerLng={trackingData!.partner_longitude!}
                                />
                            </View>
                        )}
                    </View>
                </View>
            )}

            {/* Bottom Status Card */}
            {!isLoading && isTrackable && (
                <View style={styles.statusCard}>
                    {errorMsg ? (
                        <View style={styles.errorContainer}>
                            <Ionicons name="warning" size={24} color={theme.colors.error} />
                            <Text style={styles.errorText}>{errorMsg}</Text>
                        </View>
                    ) : (
                        <>
                            <View style={styles.partnerInfo}>
                                <View style={styles.avatarPlaceholder}>
                                    <Ionicons
                                        name="person"
                                        size={24}
                                        color={theme.colors.white}
                                    />
                                </View>
                                <View style={styles.partnerDetails}>
                                    <Text style={styles.partnerName}>
                                        {orderStatus === 'arrived' ? 'Partner has arrived' : 'Partner is on the way'}
                                    </Text>
                                    <Text style={styles.partnerSub}>
                                        {orderStatus === 'arrived' ? 'At your location' : 'Arriving shortly'}
                                    </Text>
                                </View>
                            </View>
                            <View style={styles.contactActions}>
                                <TouchableOpacity style={styles.actionBtn} onPress={handleCallPartner}>
                                    <Ionicons
                                        name="call"
                                        size={20}
                                        color={theme.colors.white}
                                    />
                                </TouchableOpacity>
                            </View>
                        </>
                    )}
                </View>
            )}
        </View>
    );
}

const styles = StyleSheet.create({
    container: {
        flex: 1,
        backgroundColor: theme.colors.background,
    },
    header: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
        paddingHorizontal: theme.spacing.md,
        paddingTop: Platform.OS === 'web' ? 20 : 60,
        paddingBottom: theme.spacing.md,
        backgroundColor: theme.colors.background,
        zIndex: 10,
    },
    backButton: {
        width: 40,
        height: 40,
        borderRadius: 20,
        backgroundColor: theme.colors.surface,
        alignItems: 'center',
        justifyContent: 'center',
        shadowColor: '#000',
        shadowOffset: { width: 0, height: 2 },
        shadowOpacity: 0.1,
        shadowRadius: 4,
        elevation: 3,
    },
    headerTitleContainer: {
        backgroundColor: theme.colors.surface,
        paddingHorizontal: 16,
        paddingVertical: 8,
        borderRadius: 20,
        shadowColor: '#000',
        shadowOffset: { width: 0, height: 2 },
        shadowOpacity: 0.1,
        shadowRadius: 4,
        elevation: 3,
    },
    headerTitle: {
        fontSize: theme.typography.sizes.md,
        fontWeight: '700',
        color: theme.colors.text,
    },
    loadingOverlay: {
        flex: 1,
        alignItems: 'center',
        justifyContent: 'center',
        backgroundColor: theme.colors.background,
    },
    loadingText: {
        marginTop: theme.spacing.md,
        fontSize: theme.typography.sizes.md,
        color: theme.colors.textSecondary,
    },
    mainContent: {
        flex: 1,
        justifyContent: 'center',
        alignItems: 'center',
        paddingHorizontal: theme.spacing.xl,
    },
    statusArea: {
        alignItems: 'center',
        width: '100%',
    },
    iconCircle: {
        width: 100,
        height: 100,
        borderRadius: 50,
        backgroundColor: theme.colors.primaryLight,
        alignItems: 'center',
        justifyContent: 'center',
        marginBottom: theme.spacing.lg,
    },
    statusTitle: {
        fontSize: theme.typography.sizes.lg,
        fontWeight: '700',
        color: theme.colors.text,
        textAlign: 'center',
        marginBottom: theme.spacing.xs,
    },
    statusSub: {
        fontSize: theme.typography.sizes.sm,
        color: theme.colors.textSecondary,
        textAlign: 'center',
        marginBottom: theme.spacing.md,
    },
    liveBadge: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 6,
        backgroundColor: '#ECFDF5',
        paddingHorizontal: 14,
        paddingVertical: 6,
        borderRadius: 20,
        marginBottom: theme.spacing.md,
    },
    liveDot: {
        width: 8,
        height: 8,
        borderRadius: 4,
        backgroundColor: '#10B981',
    },
    liveText: {
        fontSize: 12,
        fontWeight: '700',
        color: '#059669',
    },
    etaBox: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 8,
        marginTop: 8,
        backgroundColor: theme.colors.primaryLight,
        paddingHorizontal: 16,
        paddingVertical: 10,
        borderRadius: 20,
        marginBottom: theme.spacing.lg,
    },
    etaText: {
        fontSize: theme.typography.sizes.md,
        fontWeight: '600',
        color: theme.colors.primaryDark,
    },
    coordCard: {
        width: '100%',
        backgroundColor: theme.colors.surface,
        borderRadius: 16,
        padding: 16,
        marginTop: theme.spacing.md,
        shadowColor: '#000',
        shadowOffset: { width: 0, height: 2 },
        shadowOpacity: 0.08,
        shadowRadius: 8,
        elevation: 3,
    },
    coordRow: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 12,
    },
    coordDot: {
        width: 30,
        height: 30,
        borderRadius: 15,
        backgroundColor: theme.colors.primary,
        alignItems: 'center',
        justifyContent: 'center',
    },
    coordLabel: {
        fontSize: 12,
        color: theme.colors.textSecondary,
        fontWeight: '500',
    },
    coordValue: {
        fontSize: 14,
        color: theme.colors.text,
        fontWeight: '600',
    },
    coordDivider: {
        height: 1,
        backgroundColor: theme.colors.divider || '#F3F4F6',
        marginVertical: 12,
        marginLeft: 42,
    },
    waitingCard: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 10,
        backgroundColor: theme.colors.surface,
        borderRadius: 12,
        padding: 14,
        marginTop: theme.spacing.md,
    },
    waitingText: {
        fontSize: theme.typography.sizes.sm,
        color: theme.colors.textSecondary,
        fontWeight: '500',
    },
    mapContainer: {
        width: '100%',
        height: 250,
        borderRadius: 16,
        overflow: 'hidden',
        marginTop: theme.spacing.lg,
        backgroundColor: '#eee',
        justifyContent: 'center',
        alignItems: 'center',
    },
    statusCard: {
        position: 'absolute',
        bottom: 40,
        left: 20,
        right: 20,
        backgroundColor: theme.colors.surface,
        borderRadius: theme.borderRadius.xl,
        padding: theme.spacing.lg,
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
        shadowColor: '#000',
        shadowOffset: { width: 0, height: 4 },
        shadowOpacity: 0.15,
        shadowRadius: 12,
        elevation: 8,
    },
    partnerInfo: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: theme.spacing.md,
    },
    avatarPlaceholder: {
        width: 48,
        height: 48,
        borderRadius: 24,
        backgroundColor: theme.colors.primary,
        alignItems: 'center',
        justifyContent: 'center',
    },
    partnerDetails: {
        justifyContent: 'center',
    },
    partnerName: {
        fontSize: theme.typography.sizes.md,
        fontWeight: '700',
        color: theme.colors.text,
        marginBottom: 2,
    },
    partnerSub: {
        fontSize: theme.typography.sizes.sm,
        color: theme.colors.textSecondary,
    },
    contactActions: {
        flexDirection: 'row',
        gap: theme.spacing.sm,
    },
    actionBtn: {
        width: 44,
        height: 44,
        borderRadius: 22,
        backgroundColor: theme.colors.success,
        alignItems: 'center',
        justifyContent: 'center',
    },
    errorContainer: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: theme.spacing.md,
    },
    errorText: {
        color: theme.colors.error,
        fontSize: theme.typography.sizes.sm,
        flex: 1,
    },
});
