import React, { useEffect, useMemo, useRef } from 'react';
import {
    Animated,
    SafeAreaView,
    StyleSheet,
    Text,
    View,
} from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { Feather } from '@expo/vector-icons';
import { useI18n } from '../../i18n/LanguageProvider';
import { softShadow, useAppTheme, type AppTheme } from '../../theme/appTheme';

export default function LaunchSplashScreen() {
    const theme = useAppTheme();
    const styles = useMemo(() => createStyles(theme), [theme]);
    const { t } = useI18n();
    const pulse = useRef(new Animated.Value(0)).current;

    useEffect(() => {
        const animation = Animated.loop(
            Animated.sequence([
                Animated.timing(pulse, {
                    toValue: 1,
                    duration: 2200,
                    useNativeDriver: true,
                }),
                Animated.timing(pulse, {
                    toValue: 0,
                    duration: 2200,
                    useNativeDriver: true,
                }),
            ]),
        );

        animation.start();
        return () => animation.stop();
    }, [pulse]);

    const brandScale = pulse.interpolate({
        inputRange: [0, 1],
        outputRange: [1, 1.03],
    });

    const brandTranslateY = pulse.interpolate({
        inputRange: [0, 1],
        outputRange: [0, -6],
    });

    const bubbleOneY = pulse.interpolate({
        inputRange: [0, 1],
        outputRange: [0, -10],
    });
    const bubbleTwoY = pulse.interpolate({
        inputRange: [0, 1],
        outputRange: [0, -6],
    });
    const bubbleThreeY = pulse.interpolate({
        inputRange: [0, 1],
        outputRange: [0, -14],
    });
    const bubbleFourY = pulse.interpolate({
        inputRange: [0, 1],
        outputRange: [0, -8],
    });

    return (
        <SafeAreaView style={styles.safe}>
            <LinearGradient
                colors={
                    theme.mode === 'dark'
                        ? ['#030812', '#071425', '#0B1B31']
                        : ['#FCFEFF', '#F2F8FF', '#E4F2FF']
                }
                start={{ x: 0.5, y: 0 }}
                end={{ x: 0.5, y: 1 }}
                style={StyleSheet.absoluteFill}
            />
            <View style={styles.topGlow} />
            <View style={styles.bottomGlow} />
            <View style={styles.bottomOrb} />

            <Animated.View
                style={[
                    styles.floatBubble,
                    styles.floatBubbleLarge,
                    {
                        top: 116,
                        right: 42,
                        transform: [{ translateY: bubbleOneY }],
                    },
                ]}
            >
                <View style={styles.floatBubbleInner}>
                    <Feather
                        name="zap"
                        size={14}
                        color={
                            theme.mode === 'dark'
                                ? theme.colors.white
                                : theme.colors.primary
                        }
                    />
                    <Text style={styles.floatBubbleText}>{t('Ready')}</Text>
                </View>
            </Animated.View>
            <Animated.View
                style={[
                    styles.floatBubble,
                    styles.floatBubbleSmall,
                    {
                        top: 176,
                        left: 42,
                        transform: [{ translateY: bubbleTwoY }],
                    },
                ]}
            />
            <Animated.View
                style={[
                    styles.floatBubble,
                    styles.floatBubbleXLarge,
                    {
                        bottom: 172,
                        right: 26,
                        transform: [{ translateY: bubbleThreeY }],
                    },
                ]}
            >
                <View style={styles.floatBubbleInner}>
                    <Feather
                        name="map-pin"
                        size={14}
                        color={
                            theme.mode === 'dark'
                                ? theme.colors.white
                                : theme.colors.primary
                        }
                    />
                </View>
            </Animated.View>
            <Animated.View
                style={[
                    styles.floatBubble,
                    styles.floatBubbleTiny,
                    {
                        bottom: 238,
                        left: 58,
                        transform: [{ translateY: bubbleFourY }],
                    },
                ]}
            />

            <View style={styles.centerWrap}>
                <Animated.View
                    style={[
                        styles.brandCard,
                        {
                            transform: [
                                { scale: brandScale },
                                { translateY: brandTranslateY },
                            ],
                        },
                    ]}
                >
                    <View style={styles.logoHalo}>
                        <View style={styles.logoCore}>
                            <Feather
                                name="users"
                                size={24}
                                color={theme.colors.white}
                            />
                        </View>
                    </View>
                    <Text style={styles.brandEyebrow}>FITPARTNER</Text>
                    <Text style={styles.brandTitle}>{t('Find your next workout partner nearby')}</Text>
                    <Text style={styles.brandBody}>
                        {t('Discovery, matches, chats, and real plans in one calm flow.')}
                    </Text>
                </Animated.View>
            </View>
        </SafeAreaView>
    );
}

const createStyles = (theme: AppTheme) =>
    StyleSheet.create({
        safe: {
            flex: 1,
            backgroundColor:
                theme.mode === 'dark' ? '#030812' : '#F6FBFF',
        },
        topGlow: {
            position: 'absolute',
            top: -140,
            left: -40,
            width: 340,
            height: 340,
            borderRadius: 170,
            backgroundColor:
                theme.mode === 'dark'
                    ? 'rgba(47,198,243,0.14)'
                    : 'rgba(47,198,243,0.12)',
        },
        bottomGlow: {
            position: 'absolute',
            bottom: -80,
            left: -80,
            width: 300,
            height: 300,
            borderRadius: 150,
            backgroundColor:
                theme.mode === 'dark'
                    ? 'rgba(47,198,243,0.18)'
                    : 'rgba(47,198,243,0.12)',
        },
        bottomOrb: {
            position: 'absolute',
            top: 0,
            right: -110,
            width: 320,
            height: 320,
            borderRadius: 160,
            backgroundColor:
                theme.mode === 'dark'
                    ? 'rgba(46,103,255,0.18)'
                    : 'rgba(46,103,255,0.12)',
        },
        centerWrap: {
            flex: 1,
            alignItems: 'center',
            justifyContent: 'center',
            paddingHorizontal: 28,
        },
        brandCard: {
            width: '100%',
            maxWidth: 340,
            paddingHorizontal: 24,
            paddingVertical: 28,
            borderRadius: 32,
            alignItems: 'center',
            backgroundColor:
                theme.mode === 'dark'
                    ? 'rgba(9,18,34,0.54)'
                    : 'rgba(255,255,255,0.64)',
            borderWidth: 1,
            borderColor:
                theme.mode === 'dark'
                    ? 'rgba(255,255,255,0.12)'
                    : 'rgba(255,255,255,0.92)',
            ...softShadow,
        },
        logoHalo: {
            width: 84,
            height: 84,
            borderRadius: 42,
            alignItems: 'center',
            justifyContent: 'center',
            backgroundColor:
                theme.mode === 'dark'
                    ? 'rgba(47,198,243,0.14)'
                    : 'rgba(47,198,243,0.12)',
            borderWidth: 1,
            borderColor:
                theme.mode === 'dark'
                    ? 'rgba(103,232,249,0.28)'
                    : 'rgba(46,103,255,0.2)',
            marginBottom: 18,
        },
        logoCore: {
            width: 60,
            height: 60,
            borderRadius: 30,
            alignItems: 'center',
            justifyContent: 'center',
            backgroundColor: theme.colors.primary,
        },
        brandEyebrow: {
            color:
                theme.mode === 'dark'
                    ? 'rgba(197,211,229,0.86)'
                    : theme.colors.textSoft,
            fontSize: 12,
            fontWeight: '800',
            letterSpacing: 1.4,
            marginBottom: 10,
        },
        brandTitle: {
            color:
                theme.mode === 'dark'
                    ? theme.colors.white
                    : theme.colors.text,
            fontSize: 28,
            fontWeight: '900',
            lineHeight: 34,
            textAlign: 'center',
        },
        brandBody: {
            color:
                theme.mode === 'dark'
                    ? 'rgba(197,211,229,0.84)'
                    : theme.colors.textMuted,
            fontSize: 15,
            lineHeight: 22,
            textAlign: 'center',
            marginTop: 12,
            maxWidth: 280,
        },
        floatBubble: {
            position: 'absolute',
            alignItems: 'center',
            justifyContent: 'center',
            backgroundColor:
                theme.mode === 'dark'
                    ? 'rgba(255,255,255,0.08)'
                    : 'rgba(255,255,255,0.5)',
            borderWidth: 1,
            borderColor:
                theme.mode === 'dark'
                    ? 'rgba(255,255,255,0.12)'
                    : 'rgba(255,255,255,0.86)',
        },
        floatBubbleLarge: {
            width: 82,
            height: 82,
            borderRadius: 41,
        },
        floatBubbleXLarge: {
            width: 104,
            height: 104,
            borderRadius: 52,
        },
        floatBubbleSmall: {
            width: 56,
            height: 56,
            borderRadius: 28,
        },
        floatBubbleTiny: {
            width: 44,
            height: 44,
            borderRadius: 22,
        },
        floatBubbleInner: {
            alignItems: 'center',
            justifyContent: 'center',
            gap: 6,
            paddingHorizontal: 8,
        },
        floatBubbleText: {
            color:
                theme.mode === 'dark'
                    ? theme.colors.white
                    : theme.colors.primary,
            fontSize: 11,
            fontWeight: '800',
            textAlign: 'center',
        },
    });
