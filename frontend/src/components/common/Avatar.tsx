import React from 'react';
import { Image, StyleSheet, Text, View } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { useAppTheme, type AppTheme } from '../../theme/appTheme';
import { getInitials } from '../../utils/profilePhoto';

type Props = {
    uri?: string | null;
    name?: string | null;
    size?: number;
};

export default function Avatar({ uri, name, size = 56 }: Props) {
    const theme = useAppTheme();
    const styles = createStyles(theme);
    const initials = getInitials(name);
    const fontSize = Math.max(16, Math.round(size * 0.28));
    const innerSize = size - 6;

    return (
        <LinearGradient
            colors={theme.gradients.badge}
            style={[
                styles.ring,
                {
                    width: size,
                    height: size,
                    borderRadius: size / 2,
                },
            ]}
        >
            <View
                style={[
                    styles.inner,
                    {
                        borderRadius: size / 2,
                    },
                ]}
            >
                {uri ? (
                    <Image
                        source={{ uri }}
                        style={{
                            width: innerSize,
                            height: innerSize,
                            borderRadius: innerSize / 2,
                        }}
                    />
                ) : (
                    <LinearGradient
                        colors={
                            theme.mode === 'dark'
                                ? ['#13233A', '#0D1526']
                                : ['#FFFFFF', '#EEF4FF']
                        }
                        style={[
                            styles.fallbackFill,
                            {
                                width: innerSize,
                                height: innerSize,
                                borderRadius: innerSize / 2,
                            },
                        ]}
                    >
                        <Text style={[styles.initials, { fontSize }]}>
                            {initials}
                        </Text>
                    </LinearGradient>
                )}
            </View>
        </LinearGradient>
    );
}

const createStyles = (theme: AppTheme) => StyleSheet.create({
    ring: {
        alignItems: 'center',
        justifyContent: 'center',
        padding: 3,
    },
    inner: {
        flex: 1,
        width: '100%',
        backgroundColor: theme.colors.primarySoft,
        alignItems: 'center',
        justifyContent: 'center',
        overflow: 'hidden',
    },
    fallbackFill: {
        alignItems: 'center',
        justifyContent: 'center',
    },
    initials: {
        fontWeight: '900',
        color: theme.colors.primaryDark,
        letterSpacing: 0.6,
    },
});
