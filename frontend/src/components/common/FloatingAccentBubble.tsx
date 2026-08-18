import React, { useEffect, useMemo, useRef } from 'react';
import {
    Animated,
    StyleSheet,
    Text,
    View,
    type StyleProp,
    type ViewStyle,
} from 'react-native';
import { Feather } from '@expo/vector-icons';
import { useAppTheme, type AppTheme } from '../../theme/appTheme';

type Props = {
    label: string;
    icon: React.ComponentProps<typeof Feather>['name'];
    style?: StyleProp<ViewStyle>;
};

export default function FloatingAccentBubble({ label, icon, style }: Props) {
    const theme = useAppTheme();
    const styles = useMemo(() => createStyles(theme), [theme]);
    const drift = useRef(new Animated.Value(0)).current;

    useEffect(() => {
        const animation = Animated.loop(
            Animated.sequence([
                Animated.timing(drift, {
                    toValue: 1,
                    duration: 2600,
                    useNativeDriver: true,
                }),
                Animated.timing(drift, {
                    toValue: 0,
                    duration: 2600,
                    useNativeDriver: true,
                }),
            ]),
        );

        animation.start();
        return () => animation.stop();
    }, [drift]);

    const translateY = drift.interpolate({
        inputRange: [0, 1],
        outputRange: [0, -5],
    });

    const scale = drift.interpolate({
        inputRange: [0, 1],
        outputRange: [1, 1.02],
    });

    return (
        <Animated.View
            style={[
                styles.wrap,
                style,
                {
                    transform: [{ translateY }, { scale }],
                },
            ]}
        >
            <View style={styles.orb} />
            <View style={styles.pill}>
                <Feather
                    name={icon}
                    size={12}
                    color={styles.pillText.color as string}
                />
                <Text style={styles.pillText}>{label}</Text>
            </View>
        </Animated.View>
    );
}

const createStyles = (theme: AppTheme) =>
    StyleSheet.create({
        wrap: {
            position: 'relative',
            alignSelf: 'flex-start',
        },
        orb: {
            position: 'absolute',
            width: 18,
            height: 18,
            borderRadius: 999,
            right: -6,
            top: -6,
            backgroundColor:
                theme.mode === 'dark'
                    ? 'rgba(47,198,243,0.22)'
                    : 'rgba(46,103,255,0.16)',
            borderWidth: 1,
            borderColor:
                theme.mode === 'dark'
                    ? 'rgba(103,232,249,0.28)'
                    : 'rgba(46,103,255,0.24)',
        },
        pill: {
            flexDirection: 'row',
            alignItems: 'center',
            gap: 6,
            paddingHorizontal: 14,
            paddingVertical: 10,
            borderRadius: 999,
            backgroundColor:
                theme.mode === 'dark'
                    ? 'rgba(255,255,255,0.12)'
                    : 'rgba(255,255,255,0.64)',
            borderWidth: 1,
            borderColor:
                theme.mode === 'dark'
                    ? 'rgba(255,255,255,0.16)'
                    : 'rgba(255,255,255,0.9)',
        },
        pillText: {
            color:
                theme.mode === 'dark'
                    ? theme.colors.white
                    : theme.colors.primary,
            fontSize: 12,
            fontWeight: '800',
        },
    });
