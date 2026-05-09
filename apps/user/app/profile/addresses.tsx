import { Ionicons } from '@expo/vector-icons';
import * as Location from 'expo-location';
import { useRouter } from 'expo-router';
import React, { useEffect, useState } from 'react';
import {
    ActivityIndicator, Alert, KeyboardAvoidingView, Platform,
    ScrollView, StyleSheet, Text, TextInput, TouchableOpacity, View,
} from 'react-native';
import { orderService } from '../../services/orderService';
import { theme } from '../../utils/theme';

interface SavedAddress {
    id: number; address: string; city: string; landmark: string | null;
    pincode: string | null; latitude: number | null; longitude: number | null;
    is_default: boolean; tag?: string;
}

const ADDRESS_TAGS = [
    { key: 'home', label: 'Home', icon: 'home-outline' },
    { key: 'work', label: 'Work', icon: 'briefcase-outline' },
    { key: 'hotel', label: 'Hotel', icon: 'bed-outline' },
    { key: 'business', label: 'Business', icon: 'business-outline' },
    { key: 'other', label: 'Other', icon: 'location-outline' },
];

export default function AddressesScreen() {
    const router = useRouter();
    const [addresses, setAddresses] = useState<SavedAddress[]>([]);
    const [loading, setLoading] = useState(true);
    const [mode, setMode] = useState<'list' | 'choose' | 'form'>('list');
    const [editingId, setEditingId] = useState<number | null>(null);
    const [locating, setLocating] = useState(false);
    const [saving, setSaving] = useState(false);

    // Form
    const [flatNo, setFlatNo] = useState('');
    const [street, setStreet] = useState('');
    const [landmark, setLandmark] = useState('');
    const [city, setCity] = useState('');
    const [pincode, setPincode] = useState('');
    const [tag, setTag] = useState('home');
    const [lat, setLat] = useState<number | null>(null);
    const [lng, setLng] = useState<number | null>(null);
    const [gpsAddress, setGpsAddress] = useState('');

    useEffect(() => { loadAddresses(); }, []);

    const loadAddresses = async () => {
        try {
            const data = await orderService.getAddresses();
            if (Array.isArray(data)) setAddresses(data);
        } catch (e) { console.log('No addresses yet'); }
        finally { setLoading(false); }
    };

    const resetForm = () => {
        setMode('list'); setEditingId(null);
        setFlatNo(''); setStreet(''); setLandmark(''); setCity(''); setPincode('');
        setTag('home'); setLat(null); setLng(null); setGpsAddress('');
    };

    const handlePinLocation = async () => {
        setLocating(true);
        try {
            const { status } = await Location.requestForegroundPermissionsAsync();
            if (status !== 'granted') { Alert.alert('Permission Denied', 'Allow location access.'); setLocating(false); return; }
            const loc = await Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.High });
            setLat(loc.coords.latitude); setLng(loc.coords.longitude);
            const geocode = await Location.reverseGeocodeAsync({ latitude: loc.coords.latitude, longitude: loc.coords.longitude });
            if (geocode.length > 0) {
                const g = geocode[0];
                setGpsAddress([g.name, g.street, g.district, g.subregion].filter(Boolean).join(', '));
                setStreet(g.street || g.name || ''); setCity(g.city || g.subregion || ''); setPincode(g.postalCode || '');
            }
            setMode('form');
        } catch (e) { Alert.alert('Error', 'Could not get your location.'); }
        finally { setLocating(false); }
    };

    const handleEdit = (addr: SavedAddress) => {
        setEditingId(addr.id);
        setStreet(addr.address); setCity(addr.city); setLandmark(addr.landmark || '');
        setPincode(addr.pincode || ''); setTag(addr.tag || 'home');
        setLat(addr.latitude); setLng(addr.longitude); setGpsAddress('');
        setMode('form');
    };

    const handleSave = async () => {
        const fullAddress = gpsAddress || [flatNo, street, landmark, city, pincode].filter(Boolean).join(', ');
        if (!fullAddress || fullAddress.length < 5) { Alert.alert('Incomplete', 'Please enter a valid address.'); return; }

        const validCities = ['belagavi', 'belgaum', 'kolhapur'];
        const lowerCity = city.toLowerCase().trim();
        const isSupported = validCities.some(v => lowerCity.includes(v));

        if (!isSupported) {
            Alert.alert('Sorry', "We don't operate in this city yet. We currently serve Belagavi and Kolhapur.");
            return;
        }

        setSaving(true);
        try {
            if (editingId) {
                await orderService.updateAddress(editingId, {
                    full_address: fullAddress, landmark, pincode, city: city || 'Unknown',
                    latitude: lat, longitude: lng, tag,
                });
            } else {
                await orderService.saveAddress({
                    flat_no: flatNo, street: street || fullAddress, landmark, pincode,
                    city: city || 'Unknown', latitude: lat, longitude: lng, tag,
                });
            }
            Alert.alert('Saved!', editingId ? 'Address updated.' : 'Address saved.');
            resetForm(); loadAddresses();
        } catch (e) { Alert.alert('Error', 'Failed to save address.'); }
        finally { setSaving(false); }
    };

    const handleSetDefault = async (addr: SavedAddress) => {
        try { await orderService.updateAddress(addr.id, { is_default: true }); loadAddresses(); }
        catch (e) { Alert.alert('Error', 'Failed to update.'); }
    };

    const handleDelete = (addr: SavedAddress) => {
        Alert.alert('Delete Address', `Delete "${addr.address}"?`, [
            { text: 'Cancel', style: 'cancel' },
            { text: 'Delete', style: 'destructive', onPress: async () => {
                try { await orderService.deleteAddress(addr.id); loadAddresses(); }
                catch (e) { Alert.alert('Error', 'Failed to delete.'); }
            }},
        ]);
    };

    const getTagIcon = (t: string) => ADDRESS_TAGS.find(a => a.key === t)?.icon || 'location-outline';
    const getTagLabel = (t: string) => ADDRESS_TAGS.find(a => a.key === t)?.label || 'Other';

    return (
        <View style={st.screen}>
            <View style={st.header}>
                <TouchableOpacity onPress={() => mode === 'list' ? router.back() : resetForm()} style={st.backBtn}>
                    <Ionicons name="chevron-back" size={24} color="#111" />
                </TouchableOpacity>
                <Text style={st.headerTitle}>{mode === 'form' ? (editingId ? 'Edit Address' : 'New Address') : 'Addresses'}</Text>
                <View style={{ width: 40 }} />
            </View>

            <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={{ flex: 1 }}>
                <ScrollView contentContainerStyle={st.scroll} showsVerticalScrollIndicator={false}>

                    {/* ── Choose Mode: GPS or Manual ── */}
                    {mode === 'choose' && (
                        <View style={st.addSection}>
                            <TouchableOpacity style={st.addCard} onPress={handlePinLocation} disabled={locating} activeOpacity={0.7}>
                                <View style={[st.addIcon, { backgroundColor: '#E3F2FD' }]}>
                                    {locating ? <ActivityIndicator size="small" color="#2196F3" /> : <Ionicons name="navigate" size={22} color="#2196F3" />}
                                </View>
                                <View style={{ flex: 1 }}><Text style={st.addTitle}>Use Current Location</Text><Text style={st.addSub}>Auto-detect via GPS</Text></View>
                                <Ionicons name="chevron-forward" size={18} color="#CCC" />
                            </TouchableOpacity>
                            <TouchableOpacity style={st.addCard} onPress={() => setMode('form')} activeOpacity={0.7}>
                                <View style={[st.addIcon, { backgroundColor: '#E8F5E9' }]}><Ionicons name="create-outline" size={22} color={theme.colors.primary} /></View>
                                <View style={{ flex: 1 }}><Text style={st.addTitle}>Enter Manually</Text><Text style={st.addSub}>Type your full address</Text></View>
                                <Ionicons name="chevron-forward" size={18} color="#CCC" />
                            </TouchableOpacity>
                        </View>
                    )}

                    {/* ── Form ── */}
                    {mode === 'form' && (
                        <View style={st.formCard}>
                            <Text style={st.formTitle}>{gpsAddress ? '📍 Confirm location' : editingId ? '✏️ Edit address' : '✏️ Enter address'}</Text>
                            {gpsAddress ? <View style={st.gpsBox}><Ionicons name="location" size={16} color={theme.colors.primary} /><Text style={st.gpsText}>{gpsAddress}</Text></View> : null}

                            {/* Tag selector */}
                            <Text style={st.fieldLabel}>Address type</Text>
                            <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginBottom: 8 }}>
                                {ADDRESS_TAGS.map(t => (
                                    <TouchableOpacity key={t.key} style={[st.tagChip, tag === t.key && st.tagChipActive]} onPress={() => setTag(t.key)}>
                                        <Ionicons name={t.icon as any} size={16} color={tag === t.key ? '#FFF' : '#666'} />
                                        <Text style={[st.tagText, tag === t.key && st.tagTextActive]}>{t.label}</Text>
                                    </TouchableOpacity>
                                ))}
                            </ScrollView>

                            <Text style={st.fieldLabel}>Flat / House No.</Text>
                            <TextInput style={st.input} placeholder="e.g. 301, Block A" placeholderTextColor="#BBB" value={flatNo} onChangeText={setFlatNo} />
                            <Text style={st.fieldLabel}>Street / Area</Text>
                            <TextInput style={st.input} placeholder="e.g. MG Road" placeholderTextColor="#BBB" value={street} onChangeText={setStreet} />
                            <Text style={st.fieldLabel}>Landmark (optional)</Text>
                            <TextInput style={st.input} placeholder="e.g. Near City Mall" placeholderTextColor="#BBB" value={landmark} onChangeText={setLandmark} />
                            <View style={st.row}>
                                <View style={{ flex: 1 }}><Text style={st.fieldLabel}>City</Text><TextInput style={st.input} placeholder="e.g. Belagavi" placeholderTextColor="#BBB" value={city} onChangeText={setCity} /></View>
                                <View style={{ flex: 1 }}><Text style={st.fieldLabel}>Pincode</Text><TextInput style={st.input} placeholder="e.g. 590010" placeholderTextColor="#BBB" value={pincode} onChangeText={setPincode} keyboardType="number-pad" maxLength={6} /></View>
                            </View>
                            {lat && lng && <View style={st.coordRow}><Ionicons name="compass-outline" size={14} color="#999" /><Text style={st.coordText}>{lat.toFixed(5)}, {lng.toFixed(5)}</Text></View>}
                            <TouchableOpacity style={[st.saveBtn, saving && { opacity: 0.6 }]} onPress={handleSave} disabled={saving} activeOpacity={0.85}>
                                <Text style={st.saveBtnText}>{saving ? 'Saving...' : editingId ? 'Update Address' : 'Save Address'}</Text>
                            </TouchableOpacity>
                        </View>
                    )}

                    {/* ── Saved List ── */}
                    {mode === 'list' && (
                        <>
                            <TouchableOpacity style={st.addNewBtn} onPress={() => setMode('choose')} activeOpacity={0.7}>
                                <Ionicons name="add-circle" size={22} color={theme.colors.primary} />
                                <Text style={st.addNewText}>Add New Address</Text>
                            </TouchableOpacity>

                            {addresses.length > 0 && (
                                <View style={st.savedSection}>
                                    <Text style={st.savedTitle}>Saved Addresses</Text>
                                    {addresses.map(addr => (
                                        <View key={addr.id} style={[st.savedCard, addr.is_default && st.savedCardActive]}>
                                            <TouchableOpacity style={st.savedMain} onPress={() => handleSetDefault(addr)} activeOpacity={0.7}>
                                                <View style={[st.savedIcon, addr.is_default && st.savedIconActive]}>
                                                    <Ionicons name={getTagIcon(addr.tag || 'home') as any} size={18} color={addr.is_default ? '#FFF' : theme.colors.primary} />
                                                </View>
                                                <View style={st.savedInfo}>
                                                    <View style={st.savedTopRow}>
                                                        <Text style={st.savedTagLabel}>{getTagLabel(addr.tag || 'home')}</Text>
                                                        {addr.is_default && <View style={st.defaultBadge}><Text style={st.defaultText}>Default</Text></View>}
                                                    </View>
                                                    <Text style={st.savedAddr} numberOfLines={2}>{addr.address}</Text>
                                                    <Text style={st.savedMeta}>{[addr.city, addr.pincode].filter(Boolean).join(' • ')}</Text>
                                                </View>
                                            </TouchableOpacity>
                                            <View style={st.savedActions}>
                                                <TouchableOpacity style={st.editBtn} onPress={() => handleEdit(addr)}><Ionicons name="create-outline" size={16} color={theme.colors.primary} /></TouchableOpacity>
                                                <TouchableOpacity style={st.deleteBtn} onPress={() => handleDelete(addr)}><Ionicons name="trash-outline" size={16} color="#D32F2F" /></TouchableOpacity>
                                            </View>
                                        </View>
                                    ))}
                                </View>
                            )}

                            {!loading && addresses.length === 0 && (
                                <View style={st.empty}><Ionicons name="location-outline" size={48} color="#DDD" /><Text style={st.emptyTitle}>No addresses saved</Text><Text style={st.emptySub}>Add your first address to get started</Text></View>
                            )}
                            {loading && <ActivityIndicator size="large" color={theme.colors.primary} style={{ marginTop: 60 }} />}
                        </>
                    )}
                    <View style={{ height: 40 }} />
                </ScrollView>
            </KeyboardAvoidingView>
        </View>
    );
}

const st = StyleSheet.create({
    screen: { flex: 1, backgroundColor: '#FAFAFA' },
    header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingTop: Platform.OS === 'ios' ? 56 : 44, paddingBottom: 12, paddingHorizontal: 16, backgroundColor: '#FFF', borderBottomWidth: 1, borderBottomColor: '#F0F0F0' },
    backBtn: { width: 40, height: 40, alignItems: 'center', justifyContent: 'center' },
    headerTitle: { fontSize: 18, fontWeight: '700', color: '#111' },
    scroll: { padding: 20 },

    // Add new button
    addNewBtn: { flexDirection: 'row', alignItems: 'center', gap: 10, backgroundColor: '#FFF', borderRadius: 14, padding: 16, borderWidth: 1.5, borderColor: theme.colors.primary, borderStyle: 'dashed', marginBottom: 20 },
    addNewText: { fontSize: 15, fontWeight: '700', color: theme.colors.primary },

    // Choose mode
    addSection: { gap: 10, marginBottom: 24 },
    addCard: { flexDirection: 'row', alignItems: 'center', backgroundColor: '#FFF', borderRadius: 16, padding: 16, gap: 14, borderWidth: 1, borderColor: '#F0F0F0' },
    addIcon: { width: 48, height: 48, borderRadius: 14, alignItems: 'center', justifyContent: 'center' },
    addTitle: { fontSize: 15, fontWeight: '700', color: '#111' },
    addSub: { fontSize: 12, color: '#999', marginTop: 2 },

    // Form
    formCard: { backgroundColor: '#FFF', borderRadius: 16, padding: 20, borderWidth: 1, borderColor: '#F0F0F0', marginBottom: 24 },
    formTitle: { fontSize: 17, fontWeight: '700', color: '#111', marginBottom: 12 },
    gpsBox: { flexDirection: 'row', alignItems: 'center', gap: 8, backgroundColor: '#E8F5E9', borderRadius: 10, padding: 12, marginBottom: 12 },
    gpsText: { flex: 1, fontSize: 13, color: '#1B5E20', fontWeight: '500', lineHeight: 19 },
    fieldLabel: { fontSize: 12, fontWeight: '600', color: '#555', marginBottom: 6, marginTop: 14 },
    input: { backgroundColor: '#F8F8F8', borderRadius: 12, paddingHorizontal: 14, paddingVertical: 14, fontSize: 15, color: '#111', borderWidth: 1, borderColor: '#ECECEC' },
    row: { flexDirection: 'row', gap: 12 },
    coordRow: { flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: 12 },
    coordText: { fontSize: 11, color: '#999' },
    saveBtn: { backgroundColor: theme.colors.primary, borderRadius: 14, paddingVertical: 16, alignItems: 'center', marginTop: 20 },
    saveBtnText: { fontSize: 16, fontWeight: '700', color: '#FFF' },

    // Tag chips
    tagChip: { flexDirection: 'row', alignItems: 'center', gap: 6, paddingHorizontal: 14, paddingVertical: 8, borderRadius: 20, borderWidth: 1.5, borderColor: '#E0E0E0', marginRight: 8, backgroundColor: '#FFF' },
    tagChipActive: { backgroundColor: theme.colors.primary, borderColor: theme.colors.primary },
    tagText: { fontSize: 13, fontWeight: '600', color: '#666' },
    tagTextActive: { color: '#FFF' },

    // Saved
    savedSection: { marginTop: 4 },
    savedTitle: { fontSize: 16, fontWeight: '800', color: '#111', marginBottom: 12 },
    savedCard: { backgroundColor: '#FFF', borderRadius: 14, padding: 14, marginBottom: 10, borderWidth: 1.5, borderColor: '#F0F0F0' },
    savedCardActive: { borderColor: theme.colors.primary, backgroundColor: '#F5FFF4' },
    savedMain: { flexDirection: 'row', alignItems: 'center', gap: 12 },
    savedIcon: { width: 40, height: 40, borderRadius: 12, backgroundColor: '#E8F5E9', alignItems: 'center', justifyContent: 'center' },
    savedIconActive: { backgroundColor: theme.colors.primary },
    savedInfo: { flex: 1 },
    savedTopRow: { flexDirection: 'row', alignItems: 'center', gap: 8, marginBottom: 2 },
    savedTagLabel: { fontSize: 13, fontWeight: '700', color: '#333' },
    defaultBadge: { backgroundColor: '#E8F5E9', paddingHorizontal: 8, paddingVertical: 2, borderRadius: 8 },
    defaultText: { fontSize: 9, fontWeight: '700', color: theme.colors.primary },
    savedAddr: { fontSize: 13, fontWeight: '500', color: '#444', lineHeight: 18 },
    savedMeta: { fontSize: 11, color: '#999', marginTop: 2 },
    savedActions: { flexDirection: 'row', gap: 8, marginTop: 10, justifyContent: 'flex-end' },
    editBtn: { width: 34, height: 34, borderRadius: 10, backgroundColor: '#E8F5E9', alignItems: 'center', justifyContent: 'center' },
    deleteBtn: { width: 34, height: 34, borderRadius: 10, backgroundColor: '#FFEBEE', alignItems: 'center', justifyContent: 'center' },

    // Empty
    empty: { alignItems: 'center', marginTop: 60 },
    emptyTitle: { fontSize: 16, fontWeight: '700', color: '#999', marginTop: 12 },
    emptySub: { fontSize: 13, color: '#BBB', marginTop: 4 },
});
