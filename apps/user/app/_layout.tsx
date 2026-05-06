import { Stack, useRouter } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import '../i18n/translations'; // Initialize i18n
import { useAppStore } from '../store';
import { authStorage } from '../services/authStorage';
import { View, ActivityIndicator } from 'react-native';

export default function RootLayout() {
    const { language, user, logout } = useAppStore();
    const { i18n } = useTranslation();
    const router = useRouter();
    const [isChecking, setIsChecking] = useState(true);

    useEffect(() => {
        if (i18n.language !== language) {
             i18n.changeLanguage(language);
        }
    }, [language, i18n]);

    useEffect(() => {
        authStorage.getAccessToken().then(token => {
            if (!token) {
                if (user) {
                    logout();
                }
                // Short timeout to allow router to mount
                setTimeout(() => {
                    router.replace('/(auth)');
                }, 100);
            } else {
                // Token exists → go directly to home
                setTimeout(() => {
                    router.replace('/(tabs)/home');
                }, 100);
            }
            setIsChecking(false);
        });
    }, []);

    if (isChecking) {
        return (
            <View style={{ flex: 1, justifyContent: 'center', alignItems: 'center', backgroundColor: '#FFFFFF' }}>
                <ActivityIndicator size="large" color="#25671E" />
            </View>
        );
    }

    return (
        <>
            <StatusBar style="dark" />
            <Stack screenOptions={{ headerShown: false }}>
                <Stack.Screen name="(auth)" />
                <Stack.Screen name="(tabs)" />
                <Stack.Screen name="pickup/create" options={{ animation: 'slide_from_right' }} />
                <Stack.Screen name="pickup/confirmation" options={{ animation: 'slide_from_right' }} />
                <Stack.Screen name="pickup/waiting" options={{ animation: 'slide_from_right' }} />
                <Stack.Screen name="my-orders" options={{ animation: 'slide_from_right' }} />
                <Stack.Screen name="profile/edit" options={{ animation: 'slide_from_right' }} />
                <Stack.Screen name="profile/payment" options={{ animation: 'slide_from_right' }} />
                <Stack.Screen name="profile/addresses" options={{ animation: 'slide_from_right' }} />
                <Stack.Screen name="profile/pickup-requests" options={{ animation: 'slide_from_right' }} />
                <Stack.Screen name="profile/refer-earn" options={{ animation: 'slide_from_right' }} />
                <Stack.Screen name="profile/ratings" options={{ animation: 'slide_from_right' }} />
                <Stack.Screen name="profile/bulk-scrap" options={{ animation: 'slide_from_right' }} />
                <Stack.Screen name="profile/scrap-vehicle" options={{ animation: 'slide_from_right' }} />
                <Stack.Screen name="profile/feedback" options={{ animation: 'slide_from_right' }} />
                <Stack.Screen name="profile/support" options={{ animation: 'slide_from_right' }} />
                <Stack.Screen name="profile/total-earned" options={{ animation: 'slide_from_right' }} />
            </Stack>
        </>
    );
}
