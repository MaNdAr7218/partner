import { useRouter } from 'expo-router';
import React, { useEffect, useRef } from 'react';
import { Animated, Image, StyleSheet, Text, View } from 'react-native';
import { theme } from '../utils/theme';

export const SplashAnimation = () => {
    const router = useRouter();
    const fadeIn = useRef(new Animated.Value(0)).current;
    const scaleAnim = useRef(new Animated.Value(0.8)).current;

    useEffect(() => {
        Animated.parallel([
            Animated.timing(fadeIn, { toValue: 1, duration: 500, useNativeDriver: true }),
            Animated.spring(scaleAnim, { toValue: 1, useNativeDriver: true, ...theme.animation.springBouncy }),
        ]).start();

        const timer = setTimeout(() => {
            // @ts-ignore
            router.replace('/(auth)');
        }, 2000);

        return () => clearTimeout(timer);
    }, [fadeIn, scaleAnim, router]);

    return (
        <View style={styles.container}>
            <Animated.View style={[styles.content, { opacity: fadeIn, transform: [{ scale: scaleAnim }] }]}>
                <Image
                    source={require('../assets/animations/pickup-truck.gif')}
                    style={styles.gif}
                    resizeMode="contain"
                />
                <Text style={styles.brand}>KABADI MAN</Text>
                <Text style={styles.tagline}>USER APP</Text>
            </Animated.View>
        </View>
    );
};

const styles = StyleSheet.create({
    container: {
        flex: 1,
        backgroundColor: theme.colors.white,
        justifyContent: 'center',
        alignItems: 'center',
    },
    content: {
        alignItems: 'center',
    },
    gif: {
        width: 220,
        height: 220,
        marginBottom: theme.spacing.xl,
    },
    brand: {
        fontSize: theme.typography.sizes.xxl,
        fontWeight: '800',
        color: theme.colors.primary,
        letterSpacing: 2,
        marginBottom: theme.spacing.xs,
        textTransform: 'uppercase',
    },
    tagline: {
        fontSize: theme.typography.sizes.sm,
        color: theme.colors.textSecondary,
        fontWeight: '600',
        letterSpacing: 1.5,
        textTransform: 'uppercase',
    },
});
