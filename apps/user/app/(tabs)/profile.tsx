import { Ionicons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import { useRouter } from 'expo-router';
import React, { useState } from 'react';
import { Image, Modal, Platform, ScrollView, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { SupportedLanguage, useAppStore } from '../../store';
import { theme } from '../../utils/theme';
import { orderService, AddressData } from '../../services/orderService';

export default function ProfileScreen() {
    const router = useRouter();
    const { user, logout, language, setLanguage } = useAppStore();
    const { i18n } = useTranslation();
    const [showLangModal, setShowLangModal] = useState(false);

    const LANGUAGES: { code: SupportedLanguage; label: string }[] = [
        { code: 'en', label: 'English' },
        { code: 'kn', label: 'ಕನ್ನಡ' },
        { code: 'hi', label: 'हिंदी' },
        { code: 'mr', label: 'मराठी' },
    ];

    const handleLanguageChange = (lang: SupportedLanguage) => {
        setLanguage(lang);
        i18n.changeLanguage(lang);
        setShowLangModal(false);
    };

    const currentLangLabel = LANGUAGES.find(l => l.code === language)?.label || 'English';

    const firstName = user?.name || 'User';
    const phone = user?.phoneNumber || '+91 XXXX XXXX';
    const initial = firstName.charAt(0).toUpperCase();
    const completion = user?.completionPercentage || 40;

    const handleLogout = () => {
        logout();
        if (Platform.OS === 'web') {
            window.location.href = '/(auth)';
        } else {
            router.replace('/(auth)' as any);
        }
    };

    const renderRow = (icon: string, label: string, onPress?: () => void, rightContent?: React.ReactNode, isLast = false) => (
        <TouchableOpacity
            key={label}
            style={[styles.row, !isLast && styles.rowBorder]}
            onPress={onPress}
            activeOpacity={0.6}
        >
            <Ionicons name={icon as any} size={20} color="#444" style={styles.rowIcon} />
            <Text style={styles.rowLabel}>{label}</Text>
            <View style={{ flex: 1 }} />
            {rightContent}
            <Ionicons name="chevron-forward" size={18} color="#CCC" />
        </TouchableOpacity>
    );

    return (
        <View style={styles.screen}>
            {/* Language Modal */}
            <Modal visible={showLangModal} transparent animationType="fade" onRequestClose={() => setShowLangModal(false)}>
                <TouchableOpacity style={styles.modalOverlay} activeOpacity={1} onPress={() => setShowLangModal(false)}>
                    <View style={styles.langModal}>
                        <Text style={styles.langModalTitle}>Select Language</Text>
                        {LANGUAGES.map(l => {
                            const active = language === l.code;
                            return (
                                <TouchableOpacity key={l.code} style={[styles.langOption, active && styles.langOptionActive]} onPress={() => handleLanguageChange(l.code)}>
                                    <Text style={[styles.langOptionText, active && styles.langOptionTextActive]}>{l.label}</Text>
                                    {active && <Ionicons name="checkmark-circle" size={20} color={theme.colors.primary} />}
                                </TouchableOpacity>
                            );
                        })}
                    </View>
                </TouchableOpacity>
            </Modal>
            <ScrollView contentContainerStyle={styles.scrollContent} showsVerticalScrollIndicator={false}>
                {/* ── Green Header ── */}
                <LinearGradient colors={['#1A5C16', '#2E7D28']} style={styles.header}>
                    {/* Decorative pattern dots */}
                    <View style={styles.headerPattern}>
                        {Array.from({ length: 30 }).map((_, i) => (
                            <Text key={i} style={styles.patternDot}>+</Text>
                        ))}
                    </View>
                    <View style={styles.headerContent}>
                        <View style={styles.avatar}>
                            <Text style={styles.avatarText}>{initial}</Text>
                        </View>
                        <View style={styles.userInfo}>
                            <Text style={styles.userName}>{firstName}</Text>
                            <Text style={styles.userPhone}>{phone}</Text>
                        </View>
                    </View>
                </LinearGradient>

                {/* ── Quick Actions Grid ── */}
                <View style={styles.quickGrid}>
                    {[
                        { icon: 'cube-outline', label: 'Pickup requests', route: '/profile/pickup-requests' },
                        { icon: 'people-outline', label: 'Refer and earn', route: '/profile/refer-earn' },
                        { icon: 'wallet-outline', label: 'Payment methods', route: '/profile/payment' },
                        { icon: 'location-outline', label: 'Addresses', route: '/profile/addresses' },
                    ].map((item, i) => (
                        <TouchableOpacity
                            key={i}
                            style={styles.quickCard}
                            onPress={() => router.push(item.route as any)}
                            activeOpacity={0.7}
                        >
                            <Ionicons name={item.icon as any} size={22} color="#333" />
                            <Text style={styles.quickLabel}>{item.label}</Text>
                        </TouchableOpacity>
                    ))}
                </View>

                {/* ── Donate Banner ── */}
                <TouchableOpacity style={styles.donateBanner} activeOpacity={0.85} onPress={() => router.push('/profile/donate-kabad' as any)}>
                    <Image source={require('../../assets/images/donate_your_kabad.png')} style={{ width: '100%', height: 180 }} resizeMode="cover" />
                </TouchableOpacity>

                {/* ── Your Rating ── */}
                <TouchableOpacity style={styles.ratingCard} onPress={() => router.push('/profile/ratings' as any)} activeOpacity={0.7}>
                    <Ionicons name="star" size={22} color="#FFC107" />
                    <Text style={styles.ratingLabel}>Your Rating</Text>
                    <View style={{ flex: 1 }} />
                    <Text style={styles.ratingValue}>- -</Text>
                    <Ionicons name="chevron-forward" size={18} color="#CCC" />
                </TouchableOpacity>

                {/* ── ACCOUNT SETTINGS ── */}
                <Text style={styles.sectionHeader}>ACCOUNT SETTINGS</Text>
                <View style={styles.card}>
                    {renderRow('person-outline', 'Profile details', () => router.push('/profile/edit' as any),
                        <View style={styles.completionBadge}>
                            <Text style={styles.completionText}>{completion}% Completed</Text>
                        </View>
                    )}
                    {renderRow('globe-outline', 'Language', () => setShowLangModal(true),
                        <Text style={styles.langValue}>{currentLangLabel}</Text>,
                        true
                    )}
                </View>

                {/* ── OTHER SERVICES ── */}
                <Text style={styles.sectionHeader}>OTHER SERVICES</Text>
                <View style={styles.card}>
                    {renderRow('cube-outline', 'Bulk scrap', () => router.push('/profile/bulk-scrap' as any))}
                    {renderRow('car-sport-outline', 'Scrap vehicle', () => router.push('/profile/scrap-vehicle' as any), undefined, true)}
                </View>

                {/* ── HELP & SUPPORT ── */}
                <Text style={styles.sectionHeader}>HELP & SUPPORT</Text>
                <View style={styles.card}>
                    {renderRow('thumbs-up-outline', 'Give us a feedback', () => router.push('/profile/feedback' as any))}
                    {renderRow('help-circle-outline', 'Help & support', () => router.push('/profile/support' as any), undefined, true)}
                </View>

                {/* ── MORE ── */}
                <Text style={styles.sectionHeader}>MORE</Text>
                <View style={styles.card}>
                    {renderRow('shield-checkmark-outline', 'Privacy policy', () => router.push('/profile/privacy' as any))}
                    {renderRow('document-text-outline', 'Content policy')}
                    {renderRow('reader-outline', 'Terms & conditions', () => router.push('/profile/terms' as any), undefined, true)}
                </View>

                {/* ── Logout ── */}
                <View style={styles.card}>
                    <TouchableOpacity style={styles.logoutRow} onPress={handleLogout} activeOpacity={0.6}>
                        <Ionicons name="log-out-outline" size={20} color="#D32F2F" style={styles.rowIcon} />
                        <Text style={styles.logoutText}>Logout</Text>
                        <View style={{ flex: 1 }} />
                        <Ionicons name="chevron-forward" size={18} color="#CCC" />
                    </TouchableOpacity>
                </View>

                {/* ── App Version ── */}
                <View style={styles.versionSection}>
                    <Text style={styles.versionLabel}>App Version</Text>
                    <Text style={styles.versionValue}>v1.0.0 (1)</Text>
                </View>

                <View style={{ height: theme.layout.tabBarHeight + theme.layout.tabBarMargin + 20 }} />
            </ScrollView>
        </View>
    );
}

const styles = StyleSheet.create({
    screen: { flex: 1, backgroundColor: '#F5F5F5' },
    scrollContent: { paddingBottom: 20 },

    // Header
    header: { paddingTop: Platform.OS === 'ios' ? 60 : 48, paddingBottom: 28, paddingHorizontal: 20, overflow: 'hidden' },
    headerPattern: { position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, flexDirection: 'row', flexWrap: 'wrap', opacity: 0.08, padding: 10, gap: 18 },
    patternDot: { fontSize: 14, color: '#FFF', fontWeight: '300' },
    headerContent: { flexDirection: 'row', alignItems: 'center', gap: 14 },
    avatar: { width: 56, height: 56, borderRadius: 28, backgroundColor: '#FFC107', alignItems: 'center', justifyContent: 'center' },
    avatarText: { fontSize: 24, fontWeight: '800', color: '#FFF' },
    userInfo: {},
    userName: { fontSize: 20, fontWeight: '700', color: '#FFF' },
    userPhone: { fontSize: 14, color: 'rgba(255,255,255,0.75)', marginTop: 3 },

    // Quick Actions
    quickGrid: { flexDirection: 'row', flexWrap: 'wrap', paddingHorizontal: 16, gap: 10, marginTop: -10, marginBottom: 14 },
    quickCard: { width: '48%', flexDirection: 'row', alignItems: 'center', backgroundColor: '#FFF', borderRadius: 12, paddingVertical: 16, paddingHorizontal: 14, gap: 10, borderWidth: 1, borderColor: '#F0F0F0' },
    quickLabel: { fontSize: 13, fontWeight: '600', color: '#333' },

    // Donate
    donateBanner: { marginHorizontal: 16, borderRadius: 14, overflow: 'hidden', marginBottom: 14 },
    donateGradient: { flexDirection: 'row', alignItems: 'center' },
    donateLeft: { flex: 1, padding: 16 },
    donateTitle: { fontSize: 18, fontWeight: '800', color: '#FFF' },
    donateSub: { fontSize: 11, color: 'rgba(255,255,255,0.85)', marginTop: 6, lineHeight: 16 },
    donateImage: { width: 120, height: 110 },

    // Rating
    ratingCard: { flexDirection: 'row', alignItems: 'center', backgroundColor: '#FFF', marginHorizontal: 16, borderRadius: 12, padding: 16, gap: 10, borderWidth: 1, borderColor: '#F0F0F0', marginBottom: 6 },
    ratingLabel: { fontSize: 15, fontWeight: '600', color: '#111' },
    ratingValue: { fontSize: 14, color: '#999', fontWeight: '500', marginRight: 4 },

    // Sections
    sectionHeader: { fontSize: 11, fontWeight: '700', color: '#999', letterSpacing: 1.2, paddingHorizontal: 20, marginTop: 20, marginBottom: 8 },
    card: { backgroundColor: '#FFF', marginHorizontal: 16, borderRadius: 12, borderWidth: 1, borderColor: '#F0F0F0', marginBottom: 2 },

    // Rows
    row: { flexDirection: 'row', alignItems: 'center', paddingVertical: 16, paddingHorizontal: 16 },
    rowBorder: { borderBottomWidth: 1, borderBottomColor: '#F5F5F5' },
    rowIcon: { marginRight: 14 },
    rowLabel: { fontSize: 15, fontWeight: '500', color: '#222' },

    // Completion badge
    completionBadge: { backgroundColor: '#FFF8E1', borderRadius: 12, paddingHorizontal: 10, paddingVertical: 4, marginRight: 8 },
    completionText: { fontSize: 11, fontWeight: '700', color: '#E8A020' },

    // Language
    langValue: { fontSize: 13, color: '#999', fontWeight: '500', marginRight: 8 },

    // Logout
    logoutRow: { flexDirection: 'row', alignItems: 'center', paddingVertical: 16, paddingHorizontal: 16 },
    logoutText: { fontSize: 15, fontWeight: '600', color: '#D32F2F' },

    // Version
    versionSection: { alignItems: 'center', marginTop: 24 },
    versionLabel: { fontSize: 12, color: '#BBB' },
    versionValue: { fontSize: 12, color: '#CCC', marginTop: 2 },

    // Language modal
    modalOverlay: { flex: 1, backgroundColor: 'rgba(0,0,0,0.5)', justifyContent: 'center', alignItems: 'center' },
    langModal: { backgroundColor: '#FFF', borderRadius: 20, padding: 24, width: '80%' },
    langModalTitle: { fontSize: 18, fontWeight: '700', color: '#111', marginBottom: 16 },
    langOption: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingVertical: 14, paddingHorizontal: 12, borderRadius: 12, marginBottom: 4 },
    langOptionActive: { backgroundColor: theme.colors.primaryLight },
    langOptionText: { fontSize: 16, fontWeight: '500', color: '#333' },
    langOptionTextActive: { color: theme.colors.primaryDark, fontWeight: '700' },
});
