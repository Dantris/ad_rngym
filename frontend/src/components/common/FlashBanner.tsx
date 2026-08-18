import React from 'react';
import { View, Text, StyleSheet, Pressable } from 'react-native';
import { Feather } from '@expo/vector-icons';
import { useAppTheme, type AppTheme } from '../../theme/appTheme';

type Props = {
    title?: string;
    message: string;
    tone?: 'info' | 'success';
    onDismiss?: () => void;
};

export default function FlashBanner({
    title,
    message,
    tone = 'info',
    onDismiss,
}: Props) {
    const theme = useAppTheme();
    const styles = createStyles(theme);
    const isSuccess = tone === 'success';

    return (
        <View
            style={[
                styles.container,
                isSuccess ? styles.successContainer : styles.infoContainer,
            ]}
        >
            <View style={styles.content}>
                <View
                    style={[
                        styles.iconWrap,
                        isSuccess ? styles.successIconWrap : styles.infoIconWrap,
                    ]}
                >
                    <Feather
                        name={isSuccess ? 'check-circle' : 'star'}
                        size={16}
                        color={isSuccess ? theme.colors.success : theme.colors.primary}
                    />
                </View>
                <View style={styles.textWrap}>
                    {title ? <Text style={styles.title}>{title}</Text> : null}
                    <Text style={styles.message}>{message}</Text>
                </View>
            </View>
            {onDismiss ? (
                <Pressable
                    accessibilityRole="button"
                    style={styles.closeBtn}
                    onPress={onDismiss}
                >
                    <Feather name="x" size={16} color={theme.colors.textSoft} />
                </Pressable>
            ) : null}
        </View>
    );
}

const createStyles = (theme: AppTheme) => StyleSheet.create({
    container: {
        flexDirection: 'row',
        alignItems: 'flex-start',
        justifyContent: 'space-between',
        gap: 12,
        borderRadius: 18,
        borderWidth: 1,
        padding: 14,
        marginBottom: 14,
    },
    infoContainer: {
        backgroundColor: theme.colors.surface,
        borderColor: theme.colors.border,
    },
    successContainer: {
        backgroundColor: theme.colors.successSoft,
        borderColor: '#BFE9D7',
    },
    content: {
        flex: 1,
        flexDirection: 'row',
        gap: 12,
    },
    iconWrap: {
        width: 30,
        height: 30,
        borderRadius: 15,
        alignItems: 'center',
        justifyContent: 'center',
    },
    infoIconWrap: {
        backgroundColor: theme.colors.primarySoft,
    },
    successIconWrap: {
        backgroundColor: '#DDF6EC',
    },
    textWrap: {
        flex: 1,
    },
    title: {
        color: theme.colors.text,
        fontWeight: '900',
        marginBottom: 4,
    },
    message: {
        color: theme.colors.textMuted,
        lineHeight: 20,
    },
    closeBtn: {
        padding: 2,
    },
});
