import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import React, { useEffect, useRef, useState } from 'react';
import { Animated, StyleSheet, Text, TextInput, TouchableOpacity, View } from 'react-native';
import { AppButton } from '../../components/AppButton';
import { AppHeader } from '../../components/AppHeader';
import { ScreenContainer } from '../../components/ScreenContainer';
import { useAppStore } from '../../store';
import { theme } from '../../utils/theme';
import { authStorage } from '../../services/authStorage';
import { getBaseUrl } from '../../services/baseUrl';

const OTP_LENGTH = 4;
const BASE_URL = getBaseUrl();


export default function OTPScreen() {
    const router = useRouter();
    const { user, setUser } = useAppStore();
    const [otp, setOtp] = useState<string[]>(Array(OTP_LENGTH).fill(''));
    const [error, setError] = useState('');
    const [isLoading, setIsLoading] = useState(false);
    const refs = useRef<(TextInput | null)[]>([]);
    const fadeIn = useRef(new Animated.Value(0)).current;

    useEffect(() => {
        Animated.timing(fadeIn, { toValue: 1, duration: 500, useNativeDriver: true }).start();
        setTimeout(() => refs.current[0]?.focus(), 300);
    }, [fadeIn]);

    const handleChange = (text: string, index: number) => {
        const digit = text.replace(/\D/g, '').slice(-1);
        const newOtp = [...otp];
        newOtp[index] = digit;
        setOtp(newOtp);
        setError('');

        if (digit && index < OTP_LENGTH - 1) {
            refs.current[index + 1]?.focus();
        }
    };

    const handleKeyPress = (e: any, index: number) => {
        if (e.nativeEvent.key === 'Backspace' && !otp[index] && index > 0) {
            refs.current[index - 1]?.focus();
        }
    };

    const handleVerify = async () => {
        if (isLoading) return; // Prevent duplicate requests
        
        const code = otp.join('');
        if (code.length < OTP_LENGTH) {
            setError('Please enter the full OTP');
            return;
        }

        setIsLoading(true);
        setError('');

        try {
            console.log("Sending OTP verification request for phone:", user?.phoneNumber);
            const payload = { phone: user?.phoneNumber, otp: code, role: 'customer' };
            console.log("Payload:", payload);
            
            const res = await fetch(`${BASE_URL}/api/auth/verify-otp/`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(payload)
            });
            const data = await res.json();
            
            console.log("OTP verification response status:", res.status);
            console.log("OTP verification response data:", data);

            if (res.ok && data.access_token) {
                console.log("Verification successful. Saving tokens...");
                await authStorage.setTokens(data.access_token, data.refresh_token);
                setUser({
                    phoneNumber: user?.phoneNumber || '',
                    name: data.name || user?.name || '',
                    completionPercentage: data.is_profile_complete ? 100 : 30,
                    isProfileComplete: data.is_profile_complete || false,
                });

                // Navigate directly to Home screen (no onboarding)
                console.log("Navigating to Home screen.");
                router.replace('/(tabs)/home');
            } else {
                console.warn("Verification failed:", data.error || 'Invalid OTP');
                setError(data.error || 'Invalid OTP. Try 1234');
            }
        } catch (err) {
            console.error("Network or parsing error during OTP verification:", err);
            setError('Network error verifying OTP');
        } finally {
            setIsLoading(false);
        }
    };

    return (
        <>
            <AppHeader title="Verify OTP" showBack />
            <ScreenContainer scrollable={false} contentContainerStyle={styles.container}>
                <Animated.View style={[styles.content, { opacity: fadeIn }]}>
                    <Text style={styles.title}>We sent a code to</Text>
                    <Text style={styles.phone}>+91 {user?.phoneNumber || ''}</Text>

                    <View style={styles.otpRow}>
                        {otp.map((digit, index) => (
                            <TextInput
                                key={index}
                                ref={(r) => { refs.current[index] = r; }}
                                style={[
                                    styles.otpBox,
                                    digit ? styles.otpBoxFilled : {},
                                    error ? styles.otpBoxError : {},
                                ]}
                                keyboardType="number-pad"
                                maxLength={1}
                                value={digit}
                                onChangeText={(t) => handleChange(t, index)}
                                onKeyPress={(e) => handleKeyPress(e, index)}
                                selectTextOnFocus
                            />
                        ))}
                    </View>

                    {!!error && (
                        <View style={styles.errorRow}>
                            <Ionicons name="alert-circle" size={14} color={theme.colors.error} />
                            <Text style={styles.errorText}>{error}</Text>
                        </View>
                    )}

                    <AppButton
                        title={isLoading ? "Verifying..." : "Verify"}
                        onPress={handleVerify}
                        size="lg"
                        icon={isLoading ? undefined : "checkmark-circle"}
                        iconPosition="right"
                        fullWidth
                        style={styles.verifyBtn}
                        disabled={isLoading}
                    />

                    <TouchableOpacity style={styles.resendRow}>
                        <Text style={styles.resendText}>Didn't receive? </Text>
                        <Text style={styles.resendLink}>Resend OTP</Text>
                    </TouchableOpacity>

                    <View style={styles.hintBox}>
                        <Ionicons name="information-circle" size={16} color={theme.colors.primary} />
                        <Text style={styles.hintText}>Demo PIN: 1234</Text>
                    </View>
                </Animated.View>
            </ScreenContainer>
        </>
    );
}

const styles = StyleSheet.create({
    container: {
        justifyContent: 'center',
    },
    content: {
        alignItems: 'center',
    },
    title: {
        fontSize: theme.typography.sizes.md,
        color: theme.colors.textSecondary,
        marginBottom: theme.spacing.xs,
    },
    phone: {
        fontSize: theme.typography.sizes.xl,
        fontWeight: '800',
        color: theme.colors.text,
        letterSpacing: 1,
        marginBottom: theme.spacing.xxl,
    },
    otpRow: {
        flexDirection: 'row',
        gap: theme.spacing.md,
        marginBottom: theme.spacing.xl,
    },
    otpBox: {
        width: 60,
        height: 68,
        borderWidth: 1.5,
        borderColor: theme.colors.border,
        borderRadius: theme.borderRadius.lg,
        backgroundColor: theme.colors.surface,
        textAlign: 'center',
        fontSize: theme.typography.sizes.xxl,
        fontWeight: '700',
        color: theme.colors.text,
        ...(theme.shadows.sm as any),
    },
    otpBoxFilled: {
        borderColor: theme.colors.primary,
        backgroundColor: theme.colors.primaryLight,
    },
    otpBoxError: {
        borderColor: theme.colors.error,
    },
    errorRow: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 6,
        marginBottom: theme.spacing.md,
    },
    errorText: {
        fontSize: theme.typography.sizes.sm,
        color: theme.colors.error,
        fontWeight: '500',
    },
    verifyBtn: {
        marginBottom: theme.spacing.xl,
    },
    resendRow: {
        flexDirection: 'row',
        marginBottom: theme.spacing.xxl,
    },
    resendText: {
        fontSize: theme.typography.sizes.sm,
        color: theme.colors.textSecondary,
    },
    resendLink: {
        fontSize: theme.typography.sizes.sm,
        color: theme.colors.primary,
        fontWeight: '700',
    },
    hintBox: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 8,
        paddingHorizontal: theme.layout.cardPadding,
        paddingVertical: theme.spacing.sm,
        borderRadius: theme.borderRadius.md,
        backgroundColor: theme.colors.primaryLight,
    },
    hintText: {
        fontSize: theme.typography.sizes.sm,
        color: theme.colors.primaryDark,
        fontWeight: '600',
    },
});
