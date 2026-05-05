import React, { useEffect, useRef } from 'react';
import { View, Text, TouchableOpacity, StyleSheet, Platform, Animated, Dimensions } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import { BottomTabBarProps } from '@react-navigation/bottom-tabs';
import { theme } from '../utils/theme';

const TAB_ICONS: Record<string, { active: string; inactive: string }> = {
    home: { active: 'home', inactive: 'home-outline' },
    ratelist: { active: 'pricetags', inactive: 'pricetags-outline' },
    explore: { active: 'compass', inactive: 'compass-outline' },
    profile: { active: 'person', inactive: 'person-outline' },
};

const TAB_LABELS: Record<string, string> = {
    home: 'Home',
    ratelist: 'Rate List',
    explore: 'Explore',
    profile: 'Profile',
};

export function FloatingTabBar({ state, descriptors, navigation }: BottomTabBarProps) {
    const slideUp = useRef(new Animated.Value(30)).current;
    const fadeIn = useRef(new Animated.Value(0)).current;

    useEffect(() => {
        Animated.parallel([
            Animated.spring(slideUp, {
                toValue: 0,
                useNativeDriver: true,
                damping: 18,
                stiffness: 180,
            }),
            Animated.timing(fadeIn, {
                toValue: 1,
                duration: 400,
                useNativeDriver: true,
            }),
        ]).start();
    }, []);

    // Filter out hidden tabs (like 'index')
    const visibleRoutes = state.routes.filter(route => {
        if (route.name === 'index') return false;
        const { options } = descriptors[route.key];
        return (options as any).href !== null;
    });

    return (
        <Animated.View
            style={[
                styles.container,
                {
                    transform: [{ translateY: slideUp }],
                    opacity: fadeIn,
                },
            ]}
        >
            <View style={styles.tabBar}>
                {visibleRoutes.map((route, index) => {
                    const actualIndex = state.routes.findIndex(r => r.key === route.key);
                    const isFocused = state.index === actualIndex;
                    const routeName = route.name;
                    const iconSet = TAB_ICONS[routeName] || TAB_ICONS.home;
                    const label = TAB_LABELS[routeName] || routeName;

                    const onPress = () => {
                        const event = navigation.emit({
                            type: 'tabPress',
                            target: route.key,
                            canPreventDefault: true,
                        });

                        if (!isFocused && !event.defaultPrevented) {
                            navigation.navigate(route.name);
                        }
                    };

                    return (
                        <TouchableOpacity
                            key={route.key}
                            onPress={onPress}
                            activeOpacity={0.7}
                            style={styles.tabItem}
                        >
                            {isFocused ? (
                                <LinearGradient
                                    colors={theme.gradients.tabActive as any}
                                    start={{ x: 0, y: 0 }}
                                    end={{ x: 1, y: 1 }}
                                    style={styles.activeTab}
                                >
                                    <Ionicons
                                        name={iconSet.active as any}
                                        size={20}
                                        color={theme.colors.white}
                                    />
                                    <Text style={styles.activeLabel}>{label}</Text>
                                </LinearGradient>
                            ) : (
                                <View style={styles.inactiveTab}>
                                    <Ionicons
                                        name={iconSet.inactive as any}
                                        size={22}
                                        color={theme.colors.tabBarInactive}
                                    />
                                    <Text style={styles.inactiveLabel}>{label}</Text>
                                </View>
                            )}
                        </TouchableOpacity>
                    );
                })}
            </View>
        </Animated.View>
    );
}

const styles = StyleSheet.create({
    container: {
        position: 'absolute',
        bottom: Platform.OS === 'ios' ? 24 : 12,
        left: theme.layout.tabBarMargin,
        right: theme.layout.tabBarMargin,
    },
    tabBar: {
        flexDirection: 'row',
        backgroundColor: theme.colors.tabBarBg,
        borderRadius: 28,
        paddingVertical: 8,
        paddingHorizontal: 6,
        alignItems: 'center',
        justifyContent: 'space-around',
        ...(theme.shadows.lg as any),
        borderWidth: 1,
        borderColor: 'rgba(0,0,0,0.04)',
    },
    tabItem: {
        flex: 1,
        alignItems: 'center',
    },
    activeTab: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'center',
        paddingHorizontal: 14,
        paddingVertical: 10,
        borderRadius: 20,
        gap: 6,
    },
    inactiveTab: {
        alignItems: 'center',
        justifyContent: 'center',
        paddingVertical: 6,
        gap: 3,
    },
    activeLabel: {
        fontSize: 12,
        fontWeight: '700',
        color: theme.colors.white,
        letterSpacing: 0.2,
    },
    inactiveLabel: {
        fontSize: 10,
        fontWeight: '600',
        color: theme.colors.tabBarInactive,
    },
});
