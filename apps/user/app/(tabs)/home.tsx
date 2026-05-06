import { Ionicons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import { useFocusEffect, useRouter } from 'expo-router';
import React, { useCallback, useRef, useState } from 'react';
import { Animated, Dimensions, Image, StyleSheet, Text, TouchableOpacity, View, Alert } from 'react-native';
import { AnimatedPressable } from '../../components/AnimatedPressable';
import { GradientCard } from '../../components/GradientCard';
import { ScreenContainer } from '../../components/ScreenContainer';
import { Order, orderService, AddressData } from '../../services/orderService';
import { useAppStore } from '../../store';
import { theme } from '../../utils/theme';

const SCRAP_CATEGORIES = [
    { key: 'paper', label: 'PAPER', image: require('../../assets/images/scrap/paper.png'), bg: '#FFF3E0' },
    { key: 'plastic', label: 'PLASTIC', image: require('../../assets/images/scrap/plastic.png'), bg: '#E3F2FD' },
    { key: 'metal', label: 'METAL', image: require('../../assets/images/scrap/metal.png'), bg: '#FFF8E1' },
    { key: 'ewaste', label: 'E-WASTE', image: require('../../assets/images/scrap/ewaste_kg.png'), bg: '#F3E5F5' },
    { key: 'other', label: 'OTHER', image: require('../../assets/images/scrap/ewaste_piece.png'), bg: '#E8F5E9' },
];

const SCREEN_WIDTH = Dimensions.get('window').width;
const CARD_GAP = 10;
const CARD_WIDTH = (SCREEN_WIDTH - 40 - CARD_GAP) / 2;

import { notificationService } from '../../services/notificationService';

export default function HomeScreen() {
    const router = useRouter();
    const { user } = useAppStore();
    const [ongoingOrders, setOngoingOrders] = useState<Order[]>([]);
    const [unreadCount, setUnreadCount] = useState(0);
    const [defaultAddress, setDefaultAddress] = useState<AddressData | null>(null);
    const [loadError, setLoadError] = useState(false);
    const fadeIn = useRef(new Animated.Value(0)).current;
    const slideUp = useRef(new Animated.Value(30)).current;

    const loadData = async () => {
        try {
            setLoadError(false);
            const [orders, addr, notifs] = await Promise.all([
                orderService.getOrders().catch(() => []),
                orderService.getDefaultAddress().catch(() => null),
                notificationService.getNotifications().catch(() => []),
            ]);
            if (Array.isArray(orders)) {
                setOngoingOrders(orders.filter((o: any) => !['completed', 'cancelled'].includes(o.status)));
            }
            if (addr) setDefaultAddress(addr);
            if (Array.isArray(notifs)) {
                setUnreadCount(notifs.filter(n => !n.is_read).length);
            }
        } catch (e) {
            console.error('Failed to load home data:', e);
            setLoadError(true);
        }
    };


    useFocusEffect(
        useCallback(() => {
            loadData();
            Animated.parallel([
                Animated.timing(fadeIn, { toValue: 1, duration: 500, useNativeDriver: true }),
                Animated.spring(slideUp, { toValue: 0, useNativeDriver: true, damping: 20, stiffness: 150 }),
            ]).start();
        }, [])
    );

    const firstName = user?.name ? user.name.split(' ')[0] : 'User';
    const addressText = defaultAddress?.address || 'Set your location';

    const handleNotificationPress = () => {
        router.push('/notifications-list' as any);
    };


    return (
        <ScreenContainer scrollable contentContainerStyle={styles.container}>
            {/* ── Top Bar: Address + Notification ── */}
            <View style={styles.topBar}>
                <TouchableOpacity style={styles.headerAddress} onPress={() => router.push('/profile/addresses' as any)} activeOpacity={0.7}>
                    <View style={styles.addressIconWrap}>
                        <Ionicons name="location" size={16} color={theme.colors.primary} />
                    </View>
                    <View style={styles.headerAddressTextWrap}>
                        <Text style={styles.headerAddressLabel}>Your Location</Text>
                        <View style={styles.addressChange}>
                            <Text style={styles.addressText} numberOfLines={1}>{addressText}</Text>
                            <Ionicons name="chevron-down" size={14} color={theme.colors.primary} />
                        </View>
                    </View>
                </TouchableOpacity>
                <TouchableOpacity style={styles.notifBtn} onPress={handleNotificationPress} activeOpacity={0.7}>
                    <Ionicons name="notifications-outline" size={24} color={theme.colors.primary} />
                    {unreadCount > 0 && (
                        <View style={styles.premiumBadge}>
                            <Text style={styles.premiumBadgeText}>NEW</Text>
                        </View>
                    )}
                </TouchableOpacity>


            </View>

            {/* ── Greeting ── */}
            <Animated.View style={[styles.greetingSection, { opacity: fadeIn }]}>
                <Text style={styles.greetingSmall}>Welcome back,</Text>
                <Text style={styles.greetingName}>{firstName} 👋</Text>
            </Animated.View>

            {/* ── Main CTA Cards ── */}
            <Animated.View style={[styles.ctaSection, { opacity: fadeIn, transform: [{ translateY: slideUp }] }]}>
                <GradientCard onPress={() => router.push('/pickup/create' as any)} colors={theme.gradients.hero as any} style={styles.createPickupCard}>
                    <View style={styles.ctaContent}>
                        <View style={styles.ctaTextWrap}>
                            <Text style={styles.ctaTitle}>Create Pickup</Text>
                            <Text style={styles.ctaSubtitle}>Schedule a scrap pickup at your doorstep</Text>
                        </View>
                        <Ionicons name="add-circle" size={48} color="rgba(255,255,255,0.3)" />
                    </View>
                    <View style={styles.ctaArrow}>
                        <Ionicons name="arrow-forward" size={20} color="#FFF" />
                    </View>
                </GradientCard>

                <AnimatedPressable onPress={() => router.push('/my-orders' as any)} style={styles.myOrdersCard}>
                    <View style={styles.myOrdersLeft}>
                        <LinearGradient colors={theme.gradients.accent as any} style={styles.myOrdersIcon}>
                            <Ionicons name="receipt-outline" size={22} color="#FFF" />
                        </LinearGradient>
                        <View>
                            <Text style={styles.myOrdersTitle}>My Orders</Text>
                            <Text style={styles.myOrdersCount}>{ongoingOrders.length > 0 ? `${ongoingOrders.length} ongoing` : 'View all orders'}</Text>
                        </View>
                    </View>
                    <Ionicons name="chevron-forward" size={20} color="#CCC" />
                </AnimatedPressable>
            </Animated.View>

            {/* ── Active Pickup ── */}
            {ongoingOrders.length > 0 && (
                <Animated.View style={[styles.section, { opacity: fadeIn }]}>
                    <Text style={styles.sectionTitle}>Active Pickup</Text>
                    <AnimatedPressable onPress={() => router.push(`/orders/${ongoingOrders[0].order_id || ongoingOrders[0].id}` as any)} style={styles.ongoingCard}>
                        <LinearGradient colors={['#E8F5E9', '#C8E6C9']} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={styles.ongoingGradient}>
                            <View style={styles.ongoingTop}>
                                <View style={styles.statusBadge}>
                                    <View style={styles.statusDot} />
                                    <Text style={styles.statusText}>{ongoingOrders[0].status?.replace(/_/g, ' ').toUpperCase()}</Text>
                                </View>
                                <Text style={styles.ongoingId}>#{ongoingOrders[0].order_id || ongoingOrders[0].id}</Text>
                            </View>
                            <View style={styles.ongoingDetail}>
                                <Ionicons name="calendar-outline" size={14} color={theme.colors.primary} />
                                <Text style={styles.ongoingDetailText}>{ongoingOrders[0].pickup_date || 'TBD'}</Text>
                            </View>
                        </LinearGradient>
                    </AnimatedPressable>
                </Animated.View>
            )}

            {/* ══════════ NEW CONTENT SECTIONS ══════════ */}

            {/* ── Vehicle Scrapping ── */}
            <Animated.View style={[styles.section, { opacity: fadeIn }]}>
                <Text style={styles.sectionTitle}>Want to scrap your vehicle?</Text>
                <Text style={styles.sectionSub}>Scrap your vehicle in less time with Kabadiman. We offer best rates and compliance with transparency.</Text>

                <View style={styles.tagRow}>
                    {['BEST RATES', 'COMPLIANCE', 'TRANSPARENCY'].map((tag, i) => (
                        <View key={i} style={styles.tag}>
                            <Ionicons name={i === 0 ? 'pricetag-outline' : i === 1 ? 'shield-checkmark-outline' : 'eye-outline'} size={12} color="#555" />
                            <Text style={styles.tagText}>{tag}</Text>
                        </View>
                    ))}
                </View>

                <AnimatedPressable onPress={() => router.push('/profile/scrap-vehicle' as any)} style={styles.vehicleCard}>
                    <Image source={require('../../assets/images/vehicle_scrap.png')} style={styles.vehicleBanner} resizeMode="cover" />
                </AnimatedPressable>
            </Animated.View>

            {/* ── Refer & Earn ── */}
            <Animated.View style={[styles.section, { opacity: fadeIn }]}>
                <Text style={styles.sectionTitle}>Refer your friends & Earn</Text>
                <Text style={styles.sectionSub}>Earn ₹30 on each successful referral.</Text>

                <AnimatedPressable onPress={() => router.push('/profile/refer-earn' as any)} style={styles.referCard}>
                    <LinearGradient colors={['#E8F5E9', '#C8E6C9']} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={styles.referGradient}>
                        <View style={styles.referLeft}>
                            <View style={styles.referBrandRow}>
                                <Image source={require('../../assets/images/kabadi_man_logo.jpg')} style={styles.referLogo} resizeMode="contain" />
                                <Text style={styles.referBrand}>kabadiman</Text>
                            </View>
                            <Text style={styles.referTitle}>Refer & Earn</Text>
                            <Text style={styles.referAmount}>₹30</Text>
                            <View style={styles.referBtn}>
                                <Text style={styles.referBtnText}>Refer Now →</Text>
                            </View>
                        </View>
                        <Image source={require('../../assets/images/refer_earn.png')} style={styles.referImage} resizeMode="contain" />
                    </LinearGradient>
                </AnimatedPressable>
            </Animated.View>

            {/* ── Know More About Kabad ── */}
            <Animated.View style={[styles.section, { opacity: fadeIn }]}>
                <Text style={styles.sectionTitle}>Know more about Kabad</Text>
                <Text style={styles.sectionSub}>Learn more about kabad and their categories.</Text>

                <View style={styles.kabadGrid}>
                    {SCRAP_CATEGORIES.map((cat, i) => (
                        <AnimatedPressable key={cat.key} onPress={() => router.push(`/scrap/${cat.key}` as any)} style={[styles.kabadCard, { backgroundColor: cat.bg }]}>
                            <Text style={styles.kabadLabel} numberOfLines={1}>{cat.label}</Text>
                            <Image source={cat.image} style={styles.kabadImage} resizeMode="contain" />
                        </AnimatedPressable>
                    ))}
                </View>
            </Animated.View>

            {/* ── Bottom Branding ── */}
            <View style={styles.brandingSection}>
                <Image source={require('../../assets/images/kabadi_man_logo.jpg')} style={styles.brandingLogo} resizeMode="contain" />
                <View style={styles.brandingRight}>
                    <Text style={styles.brandingTitle}>India's No. 1 Scrap{'\n'}Collection App</Text>
                    <Text style={styles.brandingName}>kabadiman<Text style={styles.brandingDot}>®</Text></Text>
                </View>
            </View>

            <View style={{ height: theme.layout.tabBarHeight + theme.layout.tabBarMargin + 20 }} />
        </ScreenContainer>
    );
}

const styles = StyleSheet.create({
    container: { padding: 0, backgroundColor: '#FAFAFA' },

    // Top Bar
    topBar: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingHorizontal: 20, paddingTop: 52, paddingBottom: 16 },
    notifBtn: { width: 42, height: 42, borderRadius: 14, backgroundColor: '#E8F5E9', alignItems: 'center', justifyContent: 'center', marginLeft: 12 },
    premiumBadge: {
        position: 'absolute',
        top: -4,
        right: -4,
        backgroundColor: '#FF3B30',
        paddingHorizontal: 4,
        paddingVertical: 1,
        borderRadius: 6,
        borderWidth: 1.5,
        borderColor: '#FFF',
        minWidth: 26,
        alignItems: 'center',
        justifyContent: 'center',
    },
    premiumBadgeText: {
        color: '#FFF',
        fontSize: 7,
        fontWeight: '900',
        letterSpacing: 0.2,
    },

    // Address bar (Header)
    headerAddress: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: 10 },
    addressIconWrap: { width: 36, height: 36, borderRadius: 10, backgroundColor: '#E8F5E9', alignItems: 'center', justifyContent: 'center' },
    headerAddressTextWrap: { flex: 1, justifyContent: 'center' },
    headerAddressLabel: { fontSize: 11, color: '#888', fontWeight: '500', marginBottom: 2 },
    addressChange: { flexDirection: 'row', alignItems: 'center', gap: 4 },
    addressText: { fontSize: 14, color: '#111', fontWeight: '700', flexShrink: 1 },

    // Greeting
    greetingSection: { paddingHorizontal: 20, marginBottom: 20 },
    greetingSmall: { fontSize: 13, color: '#888' },
    greetingName: { fontSize: 28, fontWeight: '800', color: '#111', letterSpacing: -0.3, marginTop: 2 },

    // CTA
    ctaSection: { paddingHorizontal: 20, gap: 12 },
    createPickupCard: { paddingVertical: 20, paddingHorizontal: 20 },
    ctaContent: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
    ctaTextWrap: { flex: 1 },
    ctaTitle: { fontSize: 22, fontWeight: '800', color: '#FFF', letterSpacing: -0.3 },
    ctaSubtitle: { fontSize: 13, color: 'rgba(255,255,255,0.8)', marginTop: 4, maxWidth: 200 },
    ctaArrow: { alignSelf: 'flex-start', backgroundColor: 'rgba(255,255,255,0.2)', borderRadius: 12, paddingHorizontal: 14, paddingVertical: 8, marginTop: 12 },
    myOrdersCard: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', backgroundColor: '#FFF', borderRadius: 20, padding: 16, borderWidth: 1, borderColor: '#F0F0F0' },
    myOrdersLeft: { flexDirection: 'row', alignItems: 'center', gap: 12 },
    myOrdersIcon: { width: 44, height: 44, borderRadius: 14, alignItems: 'center', justifyContent: 'center' },
    myOrdersTitle: { fontSize: 15, fontWeight: '700', color: '#111' },
    myOrdersCount: { fontSize: 11, color: '#999', marginTop: 2 },

    // Sections
    section: { paddingHorizontal: 20, marginTop: 28 },
    sectionTitle: { fontSize: 18, fontWeight: '800', color: '#111', letterSpacing: -0.2 },
    sectionSub: { fontSize: 13, color: '#888', marginTop: 4, lineHeight: 19 },

    // Active Pickup
    ongoingCard: { borderRadius: 16, overflow: 'hidden', marginTop: 12 },
    ongoingGradient: { padding: 16, borderRadius: 16 },
    ongoingTop: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 10 },
    statusBadge: { flexDirection: 'row', alignItems: 'center', backgroundColor: theme.colors.primary, paddingHorizontal: 12, paddingVertical: 5, borderRadius: 20, gap: 6 },
    statusDot: { width: 6, height: 6, borderRadius: 3, backgroundColor: '#7CFC00' },
    statusText: { fontSize: 10, fontWeight: '700', color: '#FFF', letterSpacing: 0.5 },
    ongoingId: { fontSize: 13, fontWeight: '700', color: '#1B5E20' },
    ongoingDetail: { flexDirection: 'row', alignItems: 'center', gap: 6 },
    ongoingDetailText: { fontSize: 13, color: '#1B5E20', fontWeight: '500' },

    // Vehicle Scrapping
    tagRow: { flexDirection: 'row', gap: 8, marginTop: 12, flexWrap: 'wrap' },
    tag: { flexDirection: 'row', alignItems: 'center', gap: 4, borderWidth: 1, borderColor: '#D0D0D0', borderRadius: 20, paddingHorizontal: 12, paddingVertical: 6 },
    tagText: { fontSize: 11, fontWeight: '600', color: '#555' },
    vehicleCard: { borderRadius: 16, overflow: 'hidden', marginTop: 14, height: 200 },
    vehicleBanner: { width: '100%', height: '100%' },
    vehicleOverlay: { position: 'absolute', bottom: 0, left: 0, right: 0, padding: 18, paddingTop: 40 },
    vehicleTitle: { fontSize: 20, fontWeight: '800', color: '#FFF', lineHeight: 26 },
    vehicleSub: { fontSize: 12, color: 'rgba(255,255,255,0.8)', marginTop: 4, lineHeight: 17 },
    vehicleCta: { flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: 10 },
    vehicleCtaText: { fontSize: 13, fontWeight: '700', color: '#FFF' },

    // Refer & Earn
    referCard: { borderRadius: 16, overflow: 'hidden', marginTop: 14 },
    referGradient: { flexDirection: 'row', padding: 20, alignItems: 'center' },
    referLeft: { flex: 1 },
    referBrandRow: { flexDirection: 'row', alignItems: 'center', gap: 6, marginBottom: 8 },
    referLogo: { width: 22, height: 22, borderRadius: 6 },
    referBrand: { fontSize: 12, fontWeight: '600', color: '#555' },
    referTitle: { fontSize: 16, fontWeight: '700', color: '#1B5E20' },
    referAmount: { fontSize: 38, fontWeight: '800', color: '#111', letterSpacing: -1, marginVertical: 4 },
    referBtn: { backgroundColor: '#111', borderRadius: 8, paddingHorizontal: 14, paddingVertical: 8, alignSelf: 'flex-start' },
    referBtnText: { fontSize: 12, fontWeight: '700', color: '#FFF' },
    referImage: { width: 120, height: 120 },

    // Know more about Kabad
    kabadGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 10, marginTop: 14 },
    kabadCard: { width: CARD_WIDTH, borderRadius: 14, padding: 14, height: 120, justifyContent: 'space-between' },
    kabadLabel: { fontSize: 13, fontWeight: '800', color: '#333', letterSpacing: 0.5 },
    kabadImage: { width: 70, height: 70, alignSelf: 'flex-end', marginTop: -10 },

    // Branding
    brandingSection: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', paddingHorizontal: 20, marginTop: 32, marginBottom: 10, gap: 16 },
    brandingRight: { flex: 1 },
    brandingTitle: { fontSize: 30, fontWeight: '800', color: '#111', lineHeight: 38, letterSpacing: -0.5 },
    brandingName: { fontSize: 24, fontWeight: '800', color: theme.colors.primary, marginTop: 8 },
    brandingDot: { fontSize: 16 },
    brandingLogo: { width: 80, height: 80, borderRadius: 20 },
});
