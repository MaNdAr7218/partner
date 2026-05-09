import AsyncStorage from '@react-native-async-storage/async-storage';
import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';
import { authStorage } from '../services/authStorage';

export type SupportedCity = 'Belagavi' | 'Kolhapur';
export type SupportedLanguage = 'en' | 'hi' | 'kn' | 'mr';

interface UserProfile {
    name?: string;
    phoneNumber: string;
    completionPercentage: number;
    isProfileComplete?: boolean;
}

interface AppState {
    user: UserProfile | null;
    selectedCity: SupportedCity | string | null;
    language: SupportedLanguage;
    activePickup: any | null;
    setLanguage: (lang: SupportedLanguage) => void;
    setUser: (user: UserProfile) => void;
    setSelectedCity: (city: string) => void;
    setActivePickup: (pickup: any) => void;
    logout: () => void;
}

export const useAppStore = create<AppState>()(
    persist(
        (set) => ({
            user: null,
            selectedCity: null,
            language: 'en',
            activePickup: null,
            setLanguage: (lang) => set({ language: lang }),
            setUser: (user) => set({ user }),
            setSelectedCity: (city) => set({ selectedCity: city }),
            setActivePickup: (pickup) => set({ activePickup: pickup }),
            logout: () => {
                authStorage.clearTokens();
                set({ user: null, selectedCity: null, activePickup: null });
            },
        }),
        {
            name: 'kabadi-man-storage',
            storage: createJSONStorage(() => AsyncStorage),
        }
    )
);
