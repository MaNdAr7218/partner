import { Slot, useRouter } from "expo-router";
import { SafeAreaProvider, SafeAreaView } from "react-native-safe-area-context";
import { StatusBar } from "expo-status-bar";
import { useEffect, useState } from "react";
import { authStorage } from "../services/authStorage";
import { getBaseUrl } from "../services/baseUrl";
import { View, ActivityIndicator } from "react-native";


export default function RootLayout() {
  const router = useRouter();
  const [isChecking, setIsChecking] = useState(true);

  useEffect(() => {
    const checkAuth = async () => {
      const token = await authStorage.getAccessToken();
      if (!token) {
        setTimeout(() => {
           router.replace('/login');
        }, 100);
        setIsChecking(false);
        return;
      }

      // We have a token. Let's check partner verification status.
      try {
        const BASE_URL = getBaseUrl();
        const res = await fetch(`${BASE_URL}/api/partners/profile/`, {
          headers: { 'Authorization': `Bearer ${token}` }
        });
        
        if (res.ok) {
          const profile = await res.json();
          const status = profile.status;
          
          if (status === 'unverified') {
            router.replace('/onboarding' as any);
          } else if (status === 'pending') {
            router.replace('/waiting' as any);
          }
          // if approved, they can stay on the current route (usually /(tabs))
        } else {
          // Token might be invalid or expired
          await authStorage.clearTokens();
          router.replace('/login' as any);
        }
      } catch (error) {
        console.error("Failed to fetch profile on load", error);
      } finally {
        setIsChecking(false);
      }
    };
    
    checkAuth();
  }, []);

  if (isChecking) {
    return (
        <View style={{ flex: 1, justifyContent: 'center', alignItems: 'center' }}>
            <ActivityIndicator size="large" color="#000" />
        </View>
    );
  }

  return (
    <SafeAreaProvider>
      <SafeAreaView style={{ flex: 1 }} edges={["top", "left", "right"]}>
        <StatusBar style="dark" />
        <Slot />
      </SafeAreaView>
    </SafeAreaProvider>
  );
}
