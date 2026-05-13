import { Ionicons } from '@expo/vector-icons';
import { useLocalSearchParams, useRouter } from 'expo-router';
import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Animated, StyleSheet, Text, TextInput, TouchableOpacity, View, ScrollView } from 'react-native';
import { verifyOtp, resendOtp, maskPhoneNumber } from '../services/authService';
import { getBaseUrl } from '../services/baseUrl';

const OTP_LENGTH = 4;
const RESEND_COOLDOWN = 30; // seconds

export default function VerifyOtp() {
    const router = useRouter();
    const { phone } = useLocalSearchParams();
    const [otp, setOtp] = useState<string[]>(Array(OTP_LENGTH).fill(''));
    const [error, setError] = useState('');
    const [isLoading, setIsLoading] = useState(false);
    const [resendTimer, setResendTimer] = useState(RESEND_COOLDOWN);
    const [isResending, setIsResending] = useState(false);
    const refs = useRef<(TextInput | null)[]>([]);
    const fadeIn = useRef(new Animated.Value(0)).current;

    useEffect(() => {
        Animated.timing(fadeIn, { toValue: 1, duration: 500, useNativeDriver: true }).start();
        setTimeout(() => refs.current[0]?.focus(), 300);
    }, [fadeIn]);

    // Countdown timer for resend
    useEffect(() => {
        if (resendTimer <= 0) return;
        const interval = setInterval(() => {
            setResendTimer((prev) => prev - 1);
        }, 1000);
        return () => clearInterval(interval);
    }, [resendTimer]);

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
        if (isLoading) return; // Prevent duplicate API calls
        if (!phone) {
            setError("Phone number is missing");
            return;
        }
        const cleanOtp = otp.join('');
        if (cleanOtp.length !== 4) {
            setError("OTP must be 4 digits");
            return;
        }

        setIsLoading(true);
        setError('');

        try {
            const res = await verifyOtp(phone as string, cleanOtp);
            if (!res.success) {
                setError(res.error || "Verification failed");
                return;
            }

            console.log("Checking partner profile completion...");
            try {
                const profileRes = await fetch(`${getBaseUrl()}/api/partners/profile/`, {
                    headers: {
                        'Authorization': `Bearer ${res.access_token}`
                    }
                });

                if (profileRes.status === 404 || !profileRes.ok) {
                    console.log("Profile incomplete or not found, redirecting to Onboarding.");
                    router.replace("/onboarding");
                    return;
                }

                const profileData = await profileRes.json();
                console.log("Profile data:", profileData);

                if (profileData.status !== "approved" || profileData.is_incomplete) {
                    console.log("Partner status is not approved or incomplete. Routing to Onboarding/Waiting.");
                    if (profileData.status === "unverified" || profileData.status === "pending") {
                        router.replace(profileData.status === "pending" ? "/waiting" : "/onboarding");
                    } else {
                        router.replace("/onboarding");
                    }
                } else {
                    console.log("Profile complete and approved! Navigating to Dashboard.");
                    router.replace("/(tabs)"); // Navigate to PartnerDashboard
                }
            } catch (profileErr) {
                console.error("Error fetching partner profile. Safely routing to onboarding:", profileErr);
                router.replace("/onboarding");
            }
        } finally {
            setIsLoading(false);
        }
    };

    const handleResendOtp = useCallback(async () => {
        if (resendTimer > 0 || isResending || !phone) return;

        setIsResending(true);
        setError('');

        try {
            const res = await resendOtp(phone as string);
            if (res.success) {
                setResendTimer(RESEND_COOLDOWN); // Reset countdown
            } else {
                setError(res.error || 'Failed to resend OTP');
            }
        } catch (err) {
            setError('Failed to resend OTP');
        } finally {
            setIsResending(false);
        }
    }, [resendTimer, isResending, phone]);

    return (
        <ScrollView style={styles.container} contentContainerStyle={{ flexGrow: 1, justifyContent: 'center' }} bounces={false}>
            <View style={styles.header}>
                <TouchableOpacity onPress={() => router.back()} style={styles.backButton}>
                    <Ionicons name="arrow-back" size={24} color="#111827" />
                </TouchableOpacity>
                <Text style={styles.headerTitle}>Verify OTP</Text>
                <View style={{ width: 40 }} />
            </View>

            <View style={styles.innerContainer}>
                <Animated.View style={[styles.content, { opacity: fadeIn }]}>
                    <Text style={styles.title}>We sent a code to</Text>
                    <Text style={styles.phone}>+91 {maskPhoneNumber(phone as string || '')}</Text>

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
                            <Ionicons name="alert-circle" size={14} color="#ef4444" />
                            <Text style={styles.errorText}>{error}</Text>
                        </View>
                    )}

                    <TouchableOpacity 
                        style={[styles.verifyBtn, isLoading && { opacity: 0.7 }]} 
                        onPress={handleVerify}
                        disabled={isLoading}
                    >
                        <Text style={styles.verifyBtnText}>
                            {isLoading ? "Verifying..." : "Verify & Continue"}
                        </Text>
                        {!isLoading && <Ionicons name="checkmark-circle" size={20} color="#fff" style={{ marginLeft: 8 }} />}
                    </TouchableOpacity>

                    <TouchableOpacity 
                        style={styles.resendRow} 
                        onPress={handleResendOtp}
                        disabled={resendTimer > 0 || isResending}
                    >
                        <Text style={styles.resendText}>Didn't receive? </Text>
                        {resendTimer > 0 ? (
                            <Text style={styles.resendTimerText}>Resend in {resendTimer}s</Text>
                        ) : (
                            <Text style={[styles.resendLink, isResending && { opacity: 0.5 }]}>
                                {isResending ? 'Sending...' : 'Resend OTP'}
                            </Text>
                        )}
                    </TouchableOpacity>
                </Animated.View>
            </View>
        </ScrollView>
    );
}

const styles = StyleSheet.create({
    container: {
        flex: 1,
        backgroundColor: '#f3f4f6',
    },
    header: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
        paddingHorizontal: 20,
        paddingTop: 60,
        paddingBottom: 20,
        backgroundColor: '#f3f4f6',
    },
    backButton: {
        width: 40,
        height: 40,
        borderRadius: 20,
        backgroundColor: '#e5e7eb',
        alignItems: 'center',
        justifyContent: 'center',
    },
    headerTitle: {
        fontSize: 18,
        fontWeight: '700',
        color: '#111827',
    },
    innerContainer: {
        flex: 1,
        justifyContent: 'center',
        paddingHorizontal: 24,
    },
    content: {
        alignItems: 'center',
        backgroundColor: '#ffffff',
        padding: 32,
        borderRadius: 24,
        shadowColor: '#000',
        shadowOffset: { width: 0, height: 4 },
        shadowOpacity: 0.05,
        shadowRadius: 10,
        elevation: 5,
    },
    title: {
        fontSize: 16,
        color: '#6b7280',
        marginBottom: 8,
    },
    phone: {
        fontSize: 24,
        fontWeight: '800',
        color: '#111827',
        letterSpacing: 1,
        marginBottom: 32,
    },
    otpRow: {
        flexDirection: 'row',
        gap: 12,
        marginBottom: 24,
    },
    otpBox: {
        width: 56,
        height: 64,
        borderWidth: 1.5,
        borderColor: '#e5e7eb',
        borderRadius: 12,
        backgroundColor: '#ffffff',
        textAlign: 'center',
        fontSize: 24,
        fontWeight: '700',
        color: '#111827',
    },
    otpBoxFilled: {
        borderColor: '#10b981',
        backgroundColor: '#ecfdf5',
    },
    otpBoxError: {
        borderColor: '#ef4444',
    },
    errorRow: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 6,
        marginBottom: 16,
    },
    errorText: {
        fontSize: 14,
        color: '#ef4444',
        fontWeight: '500',
    },
    verifyBtn: {
        flexDirection: 'row',
        backgroundColor: '#10b981',
        paddingVertical: 16,
        paddingHorizontal: 32,
        borderRadius: 12,
        alignItems: 'center',
        justifyContent: 'center',
        width: '100%',
        marginBottom: 24,
    },
    verifyBtnText: {
        color: '#ffffff',
        fontSize: 16,
        fontWeight: '700',
        letterSpacing: 1,
    },
    resendRow: {
        flexDirection: 'row',
        marginBottom: 32,
    },
    resendText: {
        fontSize: 14,
        color: '#6b7280',
    },
    resendLink: {
        fontSize: 14,
        color: '#10b981',
        fontWeight: '700',
    },
    resendTimerText: {
        fontSize: 14,
        color: '#9ca3af',
        fontWeight: '600',
    },
});
