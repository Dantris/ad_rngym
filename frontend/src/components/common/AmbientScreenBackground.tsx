import React, { useEffect, useMemo, useRef } from 'react';
import { Animated, StyleSheet, View } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { useAppTheme, type AppTheme } from '../../theme/appTheme';

type Variant =
    | 'auth'
    | 'discover'
    | 'matches'
    | 'chats'
    | 'profile'
    | 'settings'
    | 'create'
    | 'detail';

type Props = {
    variant?: Variant;
};

const PRESETS: Record<
    Variant,
    {
        top: { top: number; right?: number; left?: number; size: number };
        bottom: { bottom: number; right?: number; left?: number; size: number };
    }
> = {
    auth: {
        top: { top: -80, right: -110, size: 330 },
        bottom: { bottom: 120, left: -120, size: 300 },
    },
    discover: {
        top: { top: -60, right: -80, size: 320 },
        bottom: { bottom: 90, left: -110, size: 280 },
    },
    matches: {
        top: { top: -90, right: -120, size: 300 },
        bottom: { bottom: 40, left: -100, size: 260 },
    },
    chats: {
        top: { top: -70, right: -70, size: 300 },
        bottom: { bottom: 120, left: -120, size: 280 },
    },
    profile: {
        top: { top: -90, right: -120, size: 340 },
        bottom: { bottom: -10, left: -90, size: 260 },
    },
    settings: {
        top: { top: -70, right: -110, size: 300 },
        bottom: { bottom: 40, left: -110, size: 240 },
    },
    create: {
        top: { top: -100, right: -120, size: 340 },
        bottom: { bottom: 120, left: -110, size: 260 },
    },
    detail: {
        top: { top: -80, right: -120, size: 320 },
        bottom: { bottom: 80, left: -110, size: 260 },
    },
};

export default function AmbientScreenBackground({
    variant = 'discover',
}: Props) {
    const theme = useAppTheme();
    const styles = useMemo(() => createStyles(theme), [theme]);
    const preset = PRESETS[variant];
    const topDrift = useRef(new Animated.Value(0)).current;
    const bottomDrift = useRef(new Animated.Value(0)).current;

    useEffect(() => {
        const topLoop = Animated.loop(
            Animated.sequence([
                Animated.timing(topDrift, {
                    toValue: 1,
                    duration: theme.mode === 'dark' ? 4200 : 5200,
                    useNativeDriver: true,
                }),
                Animated.timing(topDrift, {
                    toValue: 0,
                    duration: theme.mode === 'dark' ? 4200 : 5200,
                    useNativeDriver: true,
                }),
            ]),
        );

        const bottomLoop = Animated.loop(
            Animated.sequence([
                Animated.timing(bottomDrift, {
                    toValue: 1,
                    duration: theme.mode === 'dark' ? 5200 : 6200,
                    useNativeDriver: true,
                }),
                Animated.timing(bottomDrift, {
                    toValue: 0,
                    duration: theme.mode === 'dark' ? 5200 : 6200,
                    useNativeDriver: true,
                }),
            ]),
        );

        topLoop.start();
        bottomLoop.start();

        return () => {
            topLoop.stop();
            bottomLoop.stop();
        };
    }, [bottomDrift, theme.mode, topDrift]);

    const topTranslateY = topDrift.interpolate({
        inputRange: [0, 1],
        outputRange: [0, theme.mode === 'dark' ? 14 : 10],
    });

    const bottomTranslateY = bottomDrift.interpolate({
        inputRange: [0, 1],
        outputRange: [0, theme.mode === 'dark' ? -16 : -10],
    });

    return (
        <View pointerEvents="none" style={styles.fill}>
            <LinearGradient
                colors={
                    theme.mode === 'dark'
                        ? ['#030812', theme.colors.background, theme.colors.backgroundAlt]
                        : ['#FCFEFF', '#F3F8FF', '#EAF4FF']
                }
                start={{ x: 0.5, y: 0 }}
                end={{ x: 0.5, y: 1 }}
                style={styles.fill}
            />

            <LinearGradient
                colors={
                    theme.mode === 'dark'
                        ? ['rgba(47,198,243,0.22)', 'rgba(47,198,243,0)']
                        : ['rgba(46,103,255,0.12)', 'rgba(46,103,255,0.01)']
                }
                start={{ x: 0.1, y: 0 }}
                end={{ x: 0.8, y: 0.9 }}
                style={styles.topWash}
            />

            <LinearGradient
                colors={
                    theme.mode === 'dark'
                        ? ['rgba(46,103,255,0.06)', 'rgba(46,103,255,0)']
                        : ['rgba(47,198,243,0.10)', 'rgba(47,198,243,0)']
                }
                start={{ x: 0.2, y: 0.1 }}
                end={{ x: 0.9, y: 0.9 }}
                style={styles.bottomWash}
            />

            <Animated.View
                style={[
                    styles.orbPrimary,
                    {
                        width: preset.top.size,
                        height: preset.top.size,
                        borderRadius: preset.top.size / 2,
                        top: preset.top.top,
                        right: preset.top.right,
                        left: preset.top.left,
                        transform: [{ translateY: topTranslateY }],
                    },
                ]}
            />

            <Animated.View
                style={[
                    styles.orbSecondary,
                    {
                        width: preset.bottom.size,
                        height: preset.bottom.size,
                        borderRadius: preset.bottom.size / 2,
                        bottom: preset.bottom.bottom,
                        right: preset.bottom.right,
                        left: preset.bottom.left,
                        transform: [{ translateY: bottomTranslateY }],
                    },
                ]}
            />
        </View>
    );
}

const createStyles = (theme: AppTheme) =>
    StyleSheet.create({
        fill: {
            ...StyleSheet.absoluteFillObject,
        },
        topWash: {
            position: 'absolute',
            top: 0,
            left: 0,
            right: 0,
            height: 280,
        },
        bottomWash: {
            position: 'absolute',
            left: 0,
            right: 0,
            bottom: 0,
            height: 320,
        },
        orbPrimary: {
            position: 'absolute',
            backgroundColor:
                theme.mode === 'dark'
                    ? 'rgba(46,103,255,0.18)'
                    : 'rgba(46,103,255,0.10)',
        },
        orbSecondary: {
            position: 'absolute',
            backgroundColor:
                theme.mode === 'dark'
                    ? 'rgba(47,198,243,0.12)'
                    : 'rgba(47,198,243,0.10)',
        },
    });
