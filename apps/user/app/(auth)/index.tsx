import { Ionicons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import { useRouter } from 'expo-router';
import React, { useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { ActivityIndicator, Animated, Image, StyleSheet, Text, TextInput, TouchableOpacity, View } from 'react-native';
import { AppButton } from '../../components/AppButton';
import { ScreenContainer } from '../../components/ScreenContainer';
import { useAppStore } from '../../store';
import { sendOtp } from '../../services/authService';
import { theme } from '../../utils/theme';

export default function LoginScreen() {
    const { t } = useTranslation();
    const router = useRouter();
    const { setUser } = useAppStore();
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

            // Save phone to store and navigate to OTP screen
            setUser({ phoneNumber: cleaned, name: '', completionPercentage: 20 });
            router.push('/(auth)/otp');
        } catch (err) {
            setError('Something went wrong. Please try again.');
        } finally {
            setIsLoading(false);
        }
    };

    return (
        <ScreenContainer scrollable={false} contentContainerStyle={styles.container}>
            <LinearGradient
                colors={theme.gradients.hero as any}
                start={{ x: 0, y: 0 }}
                end={{ x: 1, y: 1 }}
                style={styles.header}
            >
                <View style={styles.decor1} />
                <View style={styles.decor2} />
                <Image
                    source={require('../../assets/images/kabadi_man_logo.jpg')}
                    style={styles.logo}
                    resizeMode="contain"
                />
                <Text style={styles.brandTitle}>KABADI MAN</Text>
                <Text style={styles.tagline}>USER APP</Text>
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
                        placeholderTextColor={theme.colors.textTertiary}
                        editable={!isLoading}
                    />
                </View>

                {!!error && (
                    <View style={styles.errorRow}>
                        <Ionicons name="alert-circle" size={14} color={theme.colors.error} />
                        <Text style={styles.errorText}>{error}</Text>
                    </View>
                )}

                <AppButton
                    title={isLoading ? "Sending OTP..." : "GET OTP →"}
                    onPress={handleLogin}
                    size="lg"
                    fullWidth
                    style={styles.cta}
                    disabled={isLoading}
                />

                {isLoading && (
                    <ActivityIndicator size="small" color={theme.colors.primary} style={{ marginTop: 12 }} />
                )}
            </Animated.View>
        </ScreenContainer>
    );
}

const styles = StyleSheet.create({
    container: {
        padding: 0,
    },
    header: {
        paddingTop: theme.spacing.xxxxl,
        paddingBottom: theme.spacing.xxxl,
        paddingHorizontal: theme.layout.screenPadding,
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
        marginBottom: theme.spacing.lg,
    },
    brandTitle: {
        fontSize: theme.typography.sizes.xxl,
        fontWeight: '800',
        color: theme.colors.white,
        letterSpacing: 3,
        textTransform: 'uppercase',
    },
    tagline: {
        fontSize: theme.typography.sizes.sm,
        color: 'rgba(255,255,255,0.85)',
        marginTop: theme.spacing.xs,
        letterSpacing: 1.5,
        fontWeight: '600',
        textTransform: 'uppercase',
    },
    formCard: {
        flex: 1,
        backgroundColor: theme.colors.surface,
        borderTopLeftRadius: 20,
        borderTopRightRadius: 20,
        padding: theme.layout.screenPadding,
        paddingTop: theme.spacing.xxl,
        marginTop: -theme.spacing.lg,
        ...(theme.shadows.lg as any),
    },
    formTitle: {
        fontSize: theme.typography.sizes.xl,
        fontWeight: '700',
        color: theme.colors.text,
        marginBottom: theme.spacing.xs,
        textTransform: 'uppercase',
        letterSpacing: 1,
    },
    formSubtitle: {
        fontSize: theme.typography.sizes.sm,
        color: theme.colors.textSecondary,
        marginBottom: theme.layout.sectionGap,
    },
    inputWrapper: {
        flexDirection: 'row',
        alignItems: 'center',
        borderWidth: 1.5,
        borderColor: theme.colors.border,
        borderRadius: theme.borderRadius.lg,
        backgroundColor: theme.colors.card,
        overflow: 'hidden',
    },
    prefix: {
        flexDirection: 'row',
        alignItems: 'center',
        paddingHorizontal: theme.spacing.md,
        borderRightWidth: 1,
        borderRightColor: theme.colors.border,
        height: 54,
        gap: 6,
    },
    flag: {
        fontSize: 18,
    },
    prefixText: {
        fontSize: theme.typography.sizes.md,
        fontWeight: '600',
        color: theme.colors.text,
    },
    input: {
        flex: 1,
        height: 54,
        paddingHorizontal: theme.spacing.lg,
        fontSize: theme.typography.sizes.lg,
        fontWeight: '600',
        color: theme.colors.text,
        letterSpacing: 1,
    },
    errorRow: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 6,
        marginTop: theme.spacing.sm,
    },
    errorText: {
        fontSize: theme.typography.sizes.sm,
        color: theme.colors.error,
        fontWeight: '500',
    },
    cta: {
        marginTop: theme.layout.sectionGap,
    },
});