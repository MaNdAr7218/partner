import { Ionicons } from '@expo/vector-icons';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { useRouter, useFocusEffect } from 'expo-router';
import * as Location from 'expo-location';
import React, { useEffect, useState, useCallback } from 'react';
import { ActivityIndicator, Image, Modal, ScrollView, StyleSheet, Switch, Text, TouchableOpacity, View } from 'react-native';
import { ImagePickerGrid } from '../../components/ImagePickerGrid';
import { WarningModal, WARNING_RULES } from '../../components/WarningModal';
import { orderService, AddressData } from '../../services/orderService';
import { theme } from '../../utils/theme';

// All known names/aliases for supported cities (geocoders return different names)
const CITY_ALIASES: Record<string, string[]> = {
    'Belagavi': ['belagavi', 'belgaum', 'belgaon', 'belagaum'],
    'Dharwad':  ['dharwad', 'dharwar'],
    'Hubli':    ['hubli', 'hubballi', 'hubli-dharwad'],
    'Kolhapur': ['kolhapur', 'kolhāpur'],
};
const AVAILABLE_CITIES = Object.keys(CITY_ALIASES);

const DONATION_AMOUNTS = [
    { value: 20, label: '₹20' },
    { value: 30, label: '₹30', tag: 'Most Donated' },
    { value: 0, label: 'Full' },
    { value: -1, label: 'Other' },
];

type PaymentMethod = 'upi' | 'cash' | 'bank_transfer';
const PAYMENT_METHODS: { key: PaymentMethod; label: string; icon: keyof typeof Ionicons.glyphMap; desc: string }[] = [
    { key: 'upi', label: 'UPI', icon: 'phone-portrait-outline', desc: 'Receive via UPI' },
    { key: 'cash', label: 'Cash', icon: 'cash-outline', desc: 'Cash on pickup' },
    { key: 'bank_transfer', label: 'Bank Transfer', icon: 'business-outline', desc: 'Direct bank transfer' },
];

export default function CreatePickupScreen() {
    const router = useRouter();
    const [showWarning, setShowWarning] = useState(true);

    // Form state
    const [images, setImages] = useState<string[]>([]);
    const [selectedCity, setSelectedCity] = useState('');
    const [cityUnavailable, setCityUnavailable] = useState(false);
    const [detectingCity, setDetectingCity] = useState(true);
    const [wantsToDonate, setWantsToDonate] = useState(false);
    const [addresses, setAddresses] = useState<AddressData[]>([]);
    const [selectedAddress, setSelectedAddress] = useState<AddressData | null>(null);
    const [selectedDate, setSelectedDate] = useState<Date>(new Date());
    const [showDatePicker, setShowDatePicker] = useState(false);
    
    // Time slot and Categories state
    const TIME_SLOTS = ['09:00 AM - 12:00 PM', '12:00 PM - 03:00 PM', '03:00 PM - 06:00 PM', 'Flexible'];
    const [selectedTimeSlot, setSelectedTimeSlot] = useState<string>('Flexible');
    const [showTimePicker, setShowTimePicker] = useState(false);

    const SCRAP_CATEGORIES = ['Paper', 'Cardboard', 'Plastic', 'Metal', 'E-Waste', 'Glass', 'Other'];
    const [selectedScrapTypes, setSelectedScrapTypes] = useState<string[]>([]);

    const [donationAmount, setDonationAmount] = useState(30);
    const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>('cash');
    const [showPaymentModal, setShowPaymentModal] = useState(false);
    const [showLearnMore, setShowLearnMore] = useState(false);
    const [error, setError] = useState('');
    const [loading, setLoading] = useState(false);

    const dateOptions = Array.from({ length: 15 }, (_, i) => {
        const d = new Date();
        d.setDate(d.getDate() + i); // Start from today
        return d;
    });


    useEffect(() => { detectCity(); }, []);

    useFocusEffect(
        useCallback(() => {
            loadAddresses();
        }, [])
    );

    const detectCity = async () => {
        setDetectingCity(true);
        try {
            const { status } = await Location.requestForegroundPermissionsAsync();
            if (status !== 'granted') { 
                setSelectedCity('Hubli-Dharwad (Default)');
                setCityUnavailable(false);
                setDetectingCity(false); 
                return; 
            }
            const loc = await Location.getCurrentPositionAsync({});
            const [geo] = await Location.reverseGeocodeAsync({ latitude: loc.coords.latitude, longitude: loc.coords.longitude });
            const detectedCity = (geo?.city || geo?.subregion || '').toLowerCase().trim();
            // Match against all aliases for each supported city
            const match = Object.entries(CITY_ALIASES).find(([_, aliases]) =>
                aliases.some(alias => detectedCity.includes(alias) || alias.includes(detectedCity))
            );
            if (match) {
                setSelectedCity(match[0]); // Use canonical name e.g. 'Belagavi'
            } else {
                setSelectedCity(geo?.city || geo?.subregion || detectedCity || 'Unknown City');
            }
            setCityUnavailable(false); // 🔥 ALWAYS AVAILABLE FOR DEMO

        } catch (e) { 
            console.error('City detection failed:', e); 
            setSelectedCity('Hubli-Dharwad (Demo)');
            setCityUnavailable(false);
        } finally {
            setDetectingCity(false);
        }
    };



    const loadAddresses = async () => {
        try {
            const addrs = await orderService.getAddresses();
            if (addrs?.length) setAddresses(addrs);
            const def = await orderService.getDefaultAddress();
            if (def) { setSelectedAddress(def); }
        } catch (e) { console.error('Failed to load addresses:', e); }
    };

    // Show all saved addresses (don't filter by city — single-city MVP)
    const filteredAddresses = addresses;


    const handleSubmit = async () => {
        setError('');
        if (images.length === 0) { setError('Please upload at least 1 scrap image.'); return; }
        if (!selectedAddress) { setError('Please select a pickup address.'); return; }
        setLoading(true);
        try {
            const userData = await AsyncStorage.getItem('user_profile');
            const parsedUser = userData ? JSON.parse(userData) : null;
            const orderData: any = {
                customer_name: parsedUser?.firstName || 'User',
                phone: parsedUser?.phoneNumber || '',
                pickup_date: selectedDate.toISOString().split('T')[0],
                time_slot: selectedTimeSlot,
                payment_method: paymentMethod,
                images: images,
                scrap_types: selectedScrapTypes.length > 0 ? selectedScrapTypes : ['Mixed Household']
            };
            if (selectedAddress) {
                orderData.street = selectedAddress.address;
                orderData.landmark = selectedAddress.landmark || '';
                if (selectedAddress.latitude) orderData.latitude = selectedAddress.latitude;
                if (selectedAddress.longitude) orderData.longitude = selectedAddress.longitude;
            }
            await orderService.createOrder(orderData);
            router.push('/pickup/confirmation');
        } catch (e) {
            setError('Failed to create pickup. Please try again.');
        } finally { setLoading(false); }
    };

    const dayName = selectedDate.toLocaleDateString('en-US', { weekday: 'long' });
    const dateFormatted = selectedDate.toLocaleDateString('en-IN', { day: 'numeric', month: 'long', year: 'numeric' });
    const selectedPayment = PAYMENT_METHODS.find(m => m.key === paymentMethod)!;

    return (
        <>
            <WarningModal visible={showWarning} onDismiss={() => setShowWarning(false)} />

            {/* Payment Method Modal */}
            <Modal visible={showPaymentModal} transparent animationType="slide" onRequestClose={() => setShowPaymentModal(false)}>
                <TouchableOpacity style={s.modalOverlay} activeOpacity={1} onPress={() => setShowPaymentModal(false)}>
                    <View style={s.modalSheet}>
                        <View style={s.modalHandle} />
                        <Text style={s.modalTitle}>Select Payment Method</Text>
                        {PAYMENT_METHODS.map(m => {
                            const active = paymentMethod === m.key;
                            return (
                                <TouchableOpacity key={m.key} style={[s.pmCard, active && s.pmCardActive]} onPress={() => { setPaymentMethod(m.key); setShowPaymentModal(false); }}>
                                    <View style={[s.pmIcon, active && s.pmIconActive]}>
                                        <Ionicons name={m.icon} size={22} color={active ? '#FFF' : theme.colors.primary} />
                                    </View>
                                    <View style={{ flex: 1 }}>
                                        <Text style={[s.pmLabel, active && { color: theme.colors.primaryDark }]}>{m.label}</Text>
                                        <Text style={s.pmDesc}>{m.desc}</Text>
                                    </View>
                                    {active && <Ionicons name="checkmark-circle" size={22} color={theme.colors.primary} />}
                                </TouchableOpacity>
                            );
                        })}
                    </View>
                </TouchableOpacity>
            </Modal>

            {/* Learn More Modal */}
            <Modal visible={showLearnMore} transparent animationType="fade" onRequestClose={() => setShowLearnMore(false)}>
                <TouchableOpacity style={s.modalOverlay} activeOpacity={1} onPress={() => setShowLearnMore(false)}>
                    <View style={s.learnMoreBox}>
                        <Text style={s.lmTitle}>How Donation Works</Text>
                        <View style={s.lmRow}><Ionicons name="checkmark-circle" size={18} color={theme.colors.success} /><Text style={s.lmText}>You don't pay anything extra.</Text></View>
                        <View style={s.lmRow}><Ionicons name="checkmark-circle" size={18} color={theme.colors.success} /><Text style={s.lmText}>Your chosen donation amount is simply deducted from your scrap bill.</Text></View>
                        <View style={s.lmRow}><Ionicons name="checkmark-circle" size={18} color={theme.colors.success} /><Text style={s.lmText}>For example, if your scrap is worth ₹500 and you donate ₹30, you receive ₹470.</Text></View>
                        <View style={s.lmRow}><Ionicons name="heart" size={18} color={theme.colors.error} /><Text style={s.lmText}>100% of the donation goes to waste pickers who serve our communities.</Text></View>
                        <TouchableOpacity style={s.lmBtn} onPress={() => setShowLearnMore(false)}>
                            <Text style={s.lmBtnText}>Got it!</Text>
                        </TouchableOpacity>
                    </View>
                </TouchableOpacity>
            </Modal>

            <View style={s.screen}>
                {/* Top Bar */}
                <View style={s.topBar}>
                    <TouchableOpacity onPress={() => router.back()} style={s.backBtn}>
                        <Ionicons name="chevron-back" size={24} color="#111" />
                    </TouchableOpacity>
                    <TouchableOpacity onPress={() => router.back()} style={s.discardBtn}>
                        <Ionicons name="trash-outline" size={18} color={theme.colors.error} />
                        <Text style={s.discardText}>Discard</Text>
                    </TouchableOpacity>
                </View>

                <ScrollView style={s.scrollView} contentContainerStyle={s.scrollContent} showsVerticalScrollIndicator={false}>
                    <Text style={s.pageTitle}>Request summary</Text>

                    {!!error && (
                        <View style={s.errorBox}>
                            <Ionicons name="alert-circle" size={18} color={theme.colors.error} />
                            <Text style={s.errorText}>{error}</Text>
                        </View>
                    )}

                    {/* ── City (Auto-detected) ── */}
                    <Text style={s.sectionLabel}>Your city</Text>
                    {detectingCity ? (
                        <View style={s.card}><View style={s.cardRow}><ActivityIndicator size="small" color={theme.colors.primary} /><Text style={s.cardTitle}>Detecting your city...</Text></View></View>
                    ) : cityUnavailable ? (
                        <View style={s.unavailableCard}>
                            <Ionicons name="sad-outline" size={32} color={theme.colors.warning} />
                            <Text style={s.unavailableTitle}>Sorry, we're not available in {selectedCity || 'your city'} yet</Text>
                            <Text style={s.unavailableSub}>We'll be there soon. Take care! 💚</Text>
                        </View>
                    ) : (
                        <View style={s.card}><View style={s.cardRow}><Ionicons name="location" size={20} color={theme.colors.primary} /><Text style={s.cardTitle}>{selectedCity}</Text><View style={{ flex: 1 }} /><View style={s.detectedBadge}><Text style={s.detectedText}>Auto-detected</Text></View></View></View>
                    )}

                    {/* ── Address Selection ── */}
                    {selectedCity !== '' && (
                        <>
                            <Text style={s.sectionLabel}>Picking up from</Text>
                            {filteredAddresses.length > 0 ? (
                                filteredAddresses.map(addr => {
                                    const isSelected = selectedAddress?.id === addr.id;
                                    return (
                                        <TouchableOpacity key={addr.id} style={[s.addressCard, isSelected && s.addressCardActive]} onPress={() => setSelectedAddress(addr)} activeOpacity={0.7}>
                                            <View style={s.cardRow}>
                                                <Ionicons name="location" size={20} color={isSelected ? theme.colors.primary : '#888'} />
                                                <View style={s.cardTextWrap}>
                                                    <Text style={s.cardTitle} numberOfLines={2}>{addr.address}</Text>
                                                    {addr.landmark ? <Text style={s.cardSub}>{addr.landmark}</Text> : null}
                                                </View>
                                                {isSelected && <Ionicons name="checkmark-circle" size={22} color={theme.colors.primary} />}
                                            </View>
                                            {isSelected && (
                                                <View style={s.useAddrBadge}>
                                                    <Ionicons name="checkmark" size={14} color="#FFF" />
                                                    <Text style={s.useAddrText}>Using this address</Text>
                                                </View>
                                            )}
                                        </TouchableOpacity>
                                    );
                                })
                            ) : (
                                <TouchableOpacity style={s.card} onPress={() => router.push('/profile/addresses' as any)}>
                                    <View style={s.cardRow}>
                                        <Ionicons name="add-circle-outline" size={20} color={theme.colors.primary} />
                                        <Text style={[s.cardTitle, { color: theme.colors.primary }]}>Add address in {selectedCity}</Text>
                                    </View>
                                </TouchableOpacity>
                            )}
                        </>
                    )}

                    {/* ── Pickup date ── */}
                    <Text style={s.sectionLabel}>Pickup date</Text>
                    <TouchableOpacity style={s.dateFullCard} onPress={() => setShowDatePicker(!showDatePicker)} activeOpacity={0.8}>
                        <View style={s.dateFullRow}>
                            <View style={s.dateIconWrap}>
                                <Ionicons name="calendar" size={24} color={theme.colors.primary} />
                            </View>
                            <View style={{ flex: 1 }}>
                                <Text style={s.dateDayName}>{dayName}</Text>
                                <Text style={s.dateFormatted}>{dateFormatted}</Text>
                            </View>
                            <View style={s.changeBtn}>
                                <Ionicons name="swap-horizontal" size={16} color={theme.colors.primary} />
                                <Text style={s.changeText}>Change</Text>
                            </View>
                        </View>
                    </TouchableOpacity>
                    {showDatePicker && (
                        <ScrollView horizontal showsHorizontalScrollIndicator={false} style={s.dateScroll}>
                            {dateOptions.map((date, idx) => {
                                const isSelected = selectedDate.toDateString() === date.toDateString();
                                return (
                                    <TouchableOpacity key={idx} onPress={() => { setSelectedDate(date); setShowDatePicker(false); }} style={[s.dateCard, isSelected && s.dateCardActive]}>
                                        <Text style={[s.dateCardDay, isSelected && s.dateCardTextActive]}>{date.toLocaleDateString('en-US', { weekday: 'short' })}</Text>
                                        <Text style={[s.dateCardNum, isSelected && s.dateCardTextActive]}>{date.getDate()}</Text>
                                        <Text style={[s.dateCardMonth, isSelected && s.dateCardTextActive]}>{date.toLocaleDateString('en-US', { month: 'short' })}</Text>
                                    </TouchableOpacity>
                                );
                            })}
                        </ScrollView>
                    )}

                    {/* ── Time Slot ── */}
                    <Text style={s.sectionLabel}>Time slot</Text>
                    <TouchableOpacity style={s.dateFullCard} onPress={() => setShowTimePicker(!showTimePicker)} activeOpacity={0.8}>
                        <View style={s.dateFullRow}>
                            <View style={s.dateIconWrap}>
                                <Ionicons name="time" size={24} color={theme.colors.primary} />
                            </View>
                            <View style={{ flex: 1 }}>
                                <Text style={s.dateDayName}>Select Time</Text>
                                <Text style={s.dateFormatted}>{selectedTimeSlot}</Text>
                            </View>
                            <View style={s.changeBtn}>
                                <Ionicons name="swap-horizontal" size={16} color={theme.colors.primary} />
                                <Text style={s.changeText}>Change</Text>
                            </View>
                        </View>
                    </TouchableOpacity>
                    {showTimePicker && (
                        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 10, marginTop: 10, marginBottom: 15 }}>
                            {TIME_SLOTS.map((slot, idx) => {
                                const isSelected = selectedTimeSlot === slot;
                                return (
                                    <TouchableOpacity key={idx} onPress={() => { setSelectedTimeSlot(slot); setShowTimePicker(false); }} 
                                        style={[s.pmCard, { flex: 1, minWidth: '45%', margin: 0, paddingVertical: 12 }, isSelected && s.pmCardActive]}>
                                        <Text style={[s.pmLabel, isSelected && { color: theme.colors.primaryDark, textAlign: 'center' }, !isSelected && { textAlign: 'center' }]}>{slot}</Text>
                                    </TouchableOpacity>
                                );
                            })}
                        </View>
                    )}

                    {/* ── Scrap Categories ── */}
                    <Text style={s.sectionLabel}>What are you selling?</Text>
                    <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginBottom: 20 }}>
                        {SCRAP_CATEGORIES.map((cat, idx) => {
                            const isSelected = selectedScrapTypes.includes(cat);
                            return (
                                <TouchableOpacity key={idx} onPress={() => {
                                    if (isSelected) {
                                        setSelectedScrapTypes(prev => prev.filter(c => c !== cat));
                                    } else {
                                        setSelectedScrapTypes(prev => [...prev, cat]);
                                    }
                                }} style={[s.donateChip, isSelected && s.donateChipActive]}>
                                    <Text style={[s.donateChipText, isSelected && s.donateChipTextActive]}>{cat}</Text>
                                </TouchableOpacity>
                            );
                        })}
                    </View>


                    {/* ── Scrap Images (Mandatory) ── */}
                    <Text style={s.sectionLabel}>Upload scrap images <Text style={{ color: theme.colors.error }}>*</Text></Text>
                    <View style={s.imageSection}>
                        <ImagePickerGrid images={images} onImagesChange={setImages} maxImages={5} />
                    </View>

                    {/* ── Payment Method ── */}
                    <Text style={s.sectionLabel}>Receive payment through</Text>
                    <TouchableOpacity style={s.card} onPress={() => setShowPaymentModal(true)} activeOpacity={0.7}>
                        <View style={s.cardRow}>
                            <View style={s.pmIconSmall}>
                                <Ionicons name={selectedPayment.icon} size={20} color={theme.colors.primary} />
                            </View>
                            <View style={{ flex: 1 }}>
                                <Text style={s.cardTitle}>{selectedPayment.label}</Text>
                                <Text style={s.cardSub}>{selectedPayment.desc}</Text>
                            </View>
                            <Ionicons name="chevron-forward" size={20} color="#999" />
                        </View>
                    </TouchableOpacity>

                    {/* ── Donate your kabad (Optional) ── */}
                    <View style={s.donateCard}>
                        <Image source={require('../../assets/images/donate_your_kabad.png')} style={{ width: '100%', height: 180 }} resizeMode="cover" />
                    </View>
                    <View style={s.donateToggleRow}>
                        <Text style={s.donateToggleLabel}>Would you like to donate?</Text>
                        <Switch value={wantsToDonate} onValueChange={setWantsToDonate} trackColor={{ false: '#D0D0D0', true: theme.colors.accentLight }} thumbColor={wantsToDonate ? theme.colors.primary : '#F4F4F4'} />
                    </View>
                    {wantsToDonate && (
                        <>
                            <View style={s.donateAmounts}>
                                {DONATION_AMOUNTS.map((item, i) => (
                                    <TouchableOpacity key={i} style={[s.donateChip, donationAmount === item.value && s.donateChipActive]} onPress={() => setDonationAmount(item.value)}>
                                        <Text style={[s.donateChipText, donationAmount === item.value && s.donateChipTextActive]}>{item.label}</Text>
                                        {item.tag && <Text style={s.donateTag}>{item.tag}</Text>}
                                    </TouchableOpacity>
                                ))}
                            </View>
                            <Text style={s.donateNote}>
                                We'll simply deduct your chosen amount from your bill.{' '}
                                <Text style={{ textDecorationLine: 'underline', color: theme.colors.primary, fontWeight: '600' }} onPress={() => setShowLearnMore(true)}>Learn More</Text>
                            </Text>
                        </>
                    )}

                    {/* ── Please keep in mind ── */}
                    <Text style={s.sectionLabel}>Please keep in mind</Text>
                    {WARNING_RULES.map((rule, i) => (
                        <View key={i} style={[s.ruleCard, { backgroundColor: rule.bgColor }]}>
                            <Image source={rule.image} style={s.ruleImg} resizeMode="contain" />
                            <Text style={s.ruleText}>{rule.text}</Text>
                        </View>
                    ))}

                    <View style={{ height: 120 }} />
                </ScrollView>

                {/* ── Sticky Bottom Bar ── */}
                <View style={s.stickyBottom}>
                    <TouchableOpacity
                        style={[s.stickyBtn, (loading || images.length === 0 || !selectedAddress || cityUnavailable) && { opacity: 0.5 }]}
                        onPress={handleSubmit}
                        activeOpacity={0.85}
                        disabled={loading || images.length === 0 || !selectedAddress || cityUnavailable}
                    >
                        <Text style={s.stickyBtnText}>
                            {loading ? 'Creating...' : cityUnavailable ? 'Not available in your city' : !selectedAddress ? 'Select an address' : images.length === 0 ? 'Upload scrap images' : 'Confirm Pickup'}
                        </Text>
                    </TouchableOpacity>
                </View>
            </View>
        </>
    );
}

const s = StyleSheet.create({
    screen: { flex: 1, backgroundColor: '#FAFAFA' },
    topBar: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingHorizontal: 16, paddingTop: 52, paddingBottom: 8 },
    backBtn: { width: 40, height: 40, alignItems: 'center', justifyContent: 'center' },
    discardBtn: { flexDirection: 'row', alignItems: 'center', gap: 4 },
    discardText: { fontSize: 14, fontWeight: '600', color: theme.colors.error },
    scrollView: { flex: 1 },
    scrollContent: { paddingHorizontal: 20 },
    pageTitle: { fontSize: 28, fontWeight: '800', color: '#111', marginBottom: 20, letterSpacing: -0.5 },
    errorBox: { flexDirection: 'row', alignItems: 'center', backgroundColor: '#FFEBEE', borderRadius: 10, padding: 12, marginBottom: 16, gap: 8 },
    errorText: { flex: 1, color: theme.colors.error, fontSize: 13, fontWeight: '500' },
    sectionLabel: { fontSize: 13, fontWeight: '500', color: '#888', marginTop: 20, marginBottom: 8 },
    card: { backgroundColor: '#FFF', borderRadius: 14, padding: 16, borderWidth: 1, borderColor: '#F0F0F0', marginBottom: 6 },
    cardRow: { flexDirection: 'row', alignItems: 'center', gap: 10 },
    cardTextWrap: { flex: 1 },
    cardTitle: { fontSize: 15, fontWeight: '600', color: '#111' },
    cardSub: { fontSize: 12, color: '#999', marginTop: 2 },

    // City auto-detect
    unavailableCard: { backgroundColor: '#FFF8E1', borderRadius: 14, padding: 20, borderWidth: 1, borderColor: '#FFE082', alignItems: 'center', gap: 8 },
    unavailableTitle: { fontSize: 16, fontWeight: '700', color: '#333', textAlign: 'center' },
    unavailableSub: { fontSize: 13, color: '#888', textAlign: 'center' },
    detectedBadge: { backgroundColor: '#E8F5E9', borderRadius: 8, paddingHorizontal: 10, paddingVertical: 4 },
    detectedText: { fontSize: 11, fontWeight: '600', color: theme.colors.primary },

    // Address card
    addressCard: { backgroundColor: '#FFF', borderRadius: 14, padding: 16, borderWidth: 1.5, borderColor: '#F0F0F0', marginBottom: 8 },
    addressCardActive: { borderColor: theme.colors.primary, backgroundColor: '#F5FFF4' },
    useAddrBadge: { flexDirection: 'row', alignItems: 'center', gap: 6, backgroundColor: theme.colors.primary, borderRadius: 8, paddingHorizontal: 12, paddingVertical: 6, marginTop: 10, alignSelf: 'flex-start' },
    useAddrText: { color: '#FFF', fontSize: 12, fontWeight: '700' },

    // Date - Full width
    dateFullCard: { backgroundColor: '#FFF', borderRadius: 14, padding: 16, borderWidth: 1, borderColor: '#E8F5E9' },
    dateFullRow: { flexDirection: 'row', alignItems: 'center', gap: 12 },
    dateIconWrap: { width: 48, height: 48, borderRadius: 14, backgroundColor: '#E8F5E9', alignItems: 'center', justifyContent: 'center' },
    dateDayName: { fontSize: 17, fontWeight: '700', color: '#111' },
    dateFormatted: { fontSize: 13, color: '#666', marginTop: 2 },
    changeBtn: { flexDirection: 'row', alignItems: 'center', gap: 4, borderWidth: 1, borderColor: theme.colors.primary, borderRadius: 20, paddingHorizontal: 14, paddingVertical: 8 },
    changeText: { fontSize: 13, fontWeight: '600', color: theme.colors.primary },
    dateScroll: { marginTop: 10, marginBottom: 4 },
    dateCard: { width: 64, alignItems: 'center', paddingVertical: 10, borderRadius: 12, borderWidth: 1, borderColor: '#E0E0E0', marginRight: 8, backgroundColor: '#FFF' },
    dateCardActive: { backgroundColor: theme.colors.primary, borderColor: theme.colors.primary },
    dateCardDay: { fontSize: 11, color: '#888', fontWeight: '600' },
    dateCardNum: { fontSize: 20, fontWeight: '800', color: '#111', marginTop: 2 },
    dateCardMonth: { fontSize: 10, color: '#999', marginTop: 2 },
    dateCardTextActive: { color: '#FFF' },

    // Payment icon
    pmIconSmall: { width: 40, height: 40, borderRadius: 12, backgroundColor: theme.colors.primaryLight, alignItems: 'center', justifyContent: 'center' },

    // Donate
    donateCard: { borderRadius: 14, overflow: 'hidden', marginTop: 20 },
    donateBanner: { width: '100%', height: 130 },
    donateOverlay: { position: 'absolute', bottom: 0, left: 0, right: 0, padding: 14, backgroundColor: 'rgba(0,0,0,0.3)' },
    donateTitle: { fontSize: 17, fontWeight: '800', color: '#FFF' },
    donateSub: { fontSize: 11, color: 'rgba(255,255,255,0.9)', marginTop: 2, lineHeight: 16 },
    donateAmounts: { flexDirection: 'row', gap: 8, marginTop: 12 },
    donateChip: { borderWidth: 1.5, borderColor: '#D0D0D0', borderRadius: 10, paddingHorizontal: 16, paddingVertical: 10, alignItems: 'center' },
    donateChipActive: { borderColor: theme.colors.primary, backgroundColor: '#E8F5E9' },
    donateChipText: { fontSize: 14, fontWeight: '700', color: '#555' },
    donateChipTextActive: { color: theme.colors.primary },
    donateTag: { fontSize: 9, fontWeight: '700', color: theme.colors.accent, marginTop: 2 },
    donateNote: { fontSize: 12, color: '#888', marginTop: 10, lineHeight: 18 },
    donateToggleRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginTop: 12, paddingHorizontal: 4 },
    donateToggleLabel: { fontSize: 15, fontWeight: '600', color: '#333' },

    // Image section
    imageSection: { backgroundColor: '#FFF', borderRadius: 14, padding: 16, borderWidth: 1, borderColor: '#E8F5E9' },
    imgThumb: { width: 80, height: 80, borderRadius: 10, overflow: 'hidden', marginRight: 8, position: 'relative' },
    imgThumbImg: { width: '100%', height: '100%' },
    imgRemove: { position: 'absolute', top: 4, right: 4, width: 20, height: 20, borderRadius: 10, backgroundColor: 'rgba(0,0,0,0.6)', alignItems: 'center', justifyContent: 'center' },

    // Rules
    ruleCard: { flexDirection: 'row', alignItems: 'center', borderRadius: 14, padding: 14, marginBottom: 10, gap: 14 },
    ruleImg: { width: 60, height: 60, borderRadius: 10 },
    ruleText: { flex: 1, fontSize: 14, fontWeight: '600', color: '#222', lineHeight: 20 },

    // Sticky bottom
    stickyBottom: { position: 'absolute', bottom: 0, left: 0, right: 0, backgroundColor: '#FFF', paddingHorizontal: 20, paddingTop: 14, paddingBottom: 30, borderTopWidth: 1, borderTopColor: '#F0F0F0', elevation: 10 },
    stickyBtn: { backgroundColor: theme.colors.primary, borderRadius: 14, paddingVertical: 16, alignItems: 'center' },
    stickyBtnText: { fontSize: 16, fontWeight: '700', color: '#FFF' },

    // Payment modal
    modalOverlay: { flex: 1, backgroundColor: 'rgba(0,0,0,0.5)', justifyContent: 'flex-end' },
    modalSheet: { backgroundColor: '#FFF', borderTopLeftRadius: 24, borderTopRightRadius: 24, padding: 20, paddingBottom: 40 },
    modalHandle: { width: 40, height: 4, backgroundColor: '#DDD', borderRadius: 2, alignSelf: 'center', marginBottom: 16 },
    modalTitle: { fontSize: 18, fontWeight: '700', color: '#111', marginBottom: 16 },
    pmCard: { flexDirection: 'row', alignItems: 'center', padding: 14, borderRadius: 14, borderWidth: 1.5, borderColor: '#E8E8E8', marginBottom: 8, gap: 12 },
    pmCardActive: { borderColor: theme.colors.primary, backgroundColor: theme.colors.primaryLight },
    pmIcon: { width: 44, height: 44, borderRadius: 14, backgroundColor: theme.colors.primaryLight, alignItems: 'center', justifyContent: 'center' },
    pmIconActive: { backgroundColor: theme.colors.primary },
    pmLabel: { fontSize: 15, fontWeight: '700', color: '#111' },
    pmDesc: { fontSize: 11, color: '#999', marginTop: 2 },

    // Learn More modal
    learnMoreBox: { backgroundColor: '#FFF', marginHorizontal: 24, borderRadius: 20, padding: 24, marginTop: 'auto', marginBottom: 'auto' },
    lmTitle: { fontSize: 20, fontWeight: '800', color: '#111', marginBottom: 16 },
    lmRow: { flexDirection: 'row', alignItems: 'flex-start', gap: 10, marginBottom: 12 },
    lmText: { flex: 1, fontSize: 14, color: '#444', lineHeight: 20 },
    lmBtn: { backgroundColor: theme.colors.primary, borderRadius: 12, paddingVertical: 14, alignItems: 'center', marginTop: 8 },
    lmBtnText: { color: '#FFF', fontSize: 16, fontWeight: '700' },
});
