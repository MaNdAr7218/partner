import { Ionicons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import { useRouter } from 'expo-router';
import React, { useEffect, useRef, useState } from 'react';
import { ActivityIndicator, Animated, Image, StyleSheet, Text, TextInput, TouchableOpacity, View, ScrollView } from 'react-native';
import { sendOtp } from '../services/authService';

export default function LoginScreen() {
    const router = useRouter();
    const [phone, setPhone] = useState('');
    const [error, setError] = useState('');
    const [isLoading, setIsLoading] = useState(false);
    const fadeIn = useRef(new Animated.Value(0)).current;

    useEffect(() => {
        Animated.timing(fadeIn, { toValue: 1, duration: 500, useNativeDriver: true }).start();
    }, [fadeIn]);

    const handleLogin = async () => {
        const cleaned = phone.replace(/\D/g, '');
        if (cleaned.length !== 10) {
            setError('Enter a valid 10-digit mobile number');
            return;
        }
        setError('');
        setIsLoading(true);

        try {
            // Call the backend to send OTP via MSG91 (or dev fallback)
            const res = await sendOtp(cleaned);

            if (!res.success) {
                setError(res.error || 'Failed to send OTP');
                return;
            }

            // Navigate to OTP screen with phone number
            router.push({ pathname: "/otp", params: { phone: cleaned } });
        } catch (err) {
            setError('Something went wrong. Please try again.');
        } finally {
            setIsLoading(false);
        }
    };

    return (
        <ScrollView style={styles.container} contentContainerStyle={{ flexGrow: 1 }} bounces={false}>
            <LinearGradient
                colors={['#10b981', '#059669']}
                start={{ x: 0, y: 0 }}
                end={{ x: 1, y: 1 }}
                style={styles.header}
            >
                <View style={styles.decor1} />
                <View style={styles.decor2} />
                <Image
                    source={require('../assets/images/kabadi_man_logo_dark.png')}
                    style={styles.logo}
                    resizeMode="contain"
                />
                <Text style={styles.brandTitle}>KABADI MAN</Text>
                <Text style={styles.tagline}>PARTNER APP</Text>
            </LinearGradient>

            <Animated.View style={[styles.formCard, { opacity: fadeIn }]}>
                <Text style={styles.formTitle}>LOGIN</Text>
                <Text style={styles.formSubtitle}>Enter your mobile number to continue</Text>

                <View style={styles.inputWrapper}>
                    <View style={styles.prefix}>
                        <Text style={styles.flag}>🇮🇳</Text>
                        <Text style={styles.prefixText}>+91</Text>
                    </View>
                    <TextInput
                        style={styles.input}
                        placeholder="Mobile Number"
                        keyboardType="phone-pad"
                        maxLength={10}
                        value={phone}
                        onChangeText={(text) => { setPhone(text); setError(''); }}
                        placeholderTextColor="#9ca3af"
                        editable={!isLoading}
                    />
                </View>

                {!!error && (
                    <View style={styles.errorRow}>
                        <Ionicons name="alert-circle" size={14} color="#ef4444" />
                        <Text style={styles.errorText}>{error}</Text>
                    </View>
                )}

                <TouchableOpacity 
                    style={[styles.button, isLoading && { opacity: 0.7 }]} 
                    onPress={handleLogin}
                    disabled={isLoading}
                >
                    <Text style={styles.buttonText}>
                        {isLoading ? 'SENDING OTP...' : 'GET OTP →'}
                    </Text>
                </TouchableOpacity>

                {isLoading && (
                    <ActivityIndicator size="small" color="#10b981" style={{ marginTop: 12 }} />
                )}
            </Animated.View>
        </ScrollView>
    );
}

const styles = StyleSheet.create({
    container: {
        flex: 1,
        backgroundColor: '#f3f4f6',
    },
    header: {
        paddingTop: 80,
        paddingBottom: 60,
        paddingHorizontal: 24,
        alignItems: 'center',
        overflow: 'hidden',
    },
    decor1: {
        position: 'absolute',
        width: 180,
        height: 180,
        borderRadius: 90,
        backgroundColor: 'rgba(255,255,255,0.06)',
        top: -40,
        right: -40,
    },
    decor2: {
        position: 'absolute',
        width: 100,
        height: 100,
        borderRadius: 50,
        backgroundColor: 'rgba(255,255,255,0.04)',
        bottom: 20,
        left: -20,
    },
    logo: {
        width: 80,
        height: 80,
        borderRadius: 20,
        marginBottom: 20,
    },
    brandTitle: {
        fontSize: 24,
        fontWeight: '800',
        color: '#ffffff',
        letterSpacing: 3,
        textTransform: 'uppercase',
    },
    tagline: {
        fontSize: 14,
        color: 'rgba(255,255,255,0.85)',
        marginTop: 4,
        letterSpacing: 1.5,
        fontWeight: '600',
        textTransform: 'uppercase',
    },
    formCard: {
        flex: 1,
        backgroundColor: '#ffffff',
        borderTopLeftRadius: 20,
        borderTopRightRadius: 20,
        padding: 24,
        paddingTop: 40,
        marginTop: -20,
        shadowColor: '#000',
        shadowOffset: { width: 0, height: -4 },
        shadowOpacity: 0.1,
        shadowRadius: 10,
        elevation: 10,
    },
    formTitle: {
        fontSize: 20,
        fontWeight: '700',
        color: '#111827',
        marginBottom: 4,
        textTransform: 'uppercase',
        letterSpacing: 1,
    },
    formSubtitle: {
        fontSize: 14,
        color: '#6b7280',
        marginBottom: 24,
    },
    inputWrapper: {
        flexDirection: 'row',
        alignItems: 'center',
        borderWidth: 1.5,
        borderColor: '#e5e7eb',
        borderRadius: 12,
        backgroundColor: '#ffffff',
        overflow: 'hidden',
    },
    prefix: {
        flexDirection: 'row',
        alignItems: 'center',
        paddingHorizontal: 16,
        borderRightWidth: 1,
        borderRightColor: '#e5e7eb',
        height: 54,
        gap: 6,
    },
    flag: {
        fontSize: 18,
    },
    prefixText: {
        fontSize: 16,
        fontWeight: '600',
        color: '#111827',
    },
    input: {
        flex: 1,
        height: 54,
        paddingHorizontal: 20,
        fontSize: 18,
        fontWeight: '600',
        color: '#111827',
        letterSpacing: 1,
    },
    errorRow: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 6,
        marginTop: 8,
    },
    errorText: {
        fontSize: 14,
        color: '#ef4444',
        fontWeight: '500',
    },
    button: {
        backgroundColor: '#10b981',
        paddingVertical: 16,
        borderRadius: 12,
        alignItems: 'center',
        marginTop: 24,
    },
    buttonText: {
        color: '#ffffff',
        fontSize: 16,
        fontWeight: '700',
        letterSpacing: 1,
    },
});
