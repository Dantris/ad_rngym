// src/screens/auth/OnboardingScreen.tsx
import React, { useState } from 'react';
import {
    View,
    Text,
    Button,
    StyleSheet,
    TouchableOpacity,
    Alert,
} from 'react-native';
import { useAuth } from '../../store/AuthProvider';

const API_URL =
    process.env.EXPO_PUBLIC_API_BASE_URL || 'http://localhost:3000';

const FITNESS_LEVELS = ['BEGINNER', 'INTERMEDIATE', 'ADVANCED'];

type Props = {
    onDone: () => void | Promise<void>;
};

export default function OnboardingScreen({ onDone }: Props) {
    const { token, refreshMe } = useAuth();
    const [selectedLevel, setSelectedLevel] = useState('BEGINNER');
    const [loading, setLoading] = useState(false);

    const handleContinue = async () => {
        if (!token) {
            Alert.alert('Not logged in', 'Please log in again.');
            return;
        }

        setLoading(true);
        try {
            const res = await fetch(`${API_URL}/api/users/me`, {
                method: 'PATCH',
                headers: {
                    'Content-Type': 'application/json',
                    Authorization: `Bearer ${token}`,
                },
                body: JSON.stringify({ fitnessLevel: selectedLevel }),
            });

            const data = await res.json();
            if (!res.ok) {
                throw new Error(data.error || 'Failed to save profile');
            }

            await refreshMe();
            await onDone(); // AuthNavigator handles marking onboarded + navigating
        } catch (e: any) {
            Alert.alert(
                'Error',
                e?.message || 'Could not save your info, please try again.',
            );
        } finally {
            setLoading(false);
        }
    };

    return (
        <View style={styles.container}>
            <Text style={styles.title}>Your training level</Text>
            <Text style={styles.subtitle}>
                This helps us match you with the right partners.
            </Text>

            <View style={styles.levelRow}>
                {FITNESS_LEVELS.map((lvl) => (
                    <TouchableOpacity
                        key={lvl}
                        style={[
                            styles.levelChip,
                            selectedLevel === lvl && styles.levelChipSelected,
                        ]}
                        onPress={() => setSelectedLevel(lvl)}
                    >
                        <Text
                            style={[
                                styles.levelText,
                                selectedLevel === lvl && styles.levelTextSelected,
                            ]}
                        >
                            {lvl}
                        </Text>
                    </TouchableOpacity>
                ))}
            </View>

            <Button
                title={loading ? 'Saving...' : 'Continue'}
                onPress={handleContinue}
                disabled={loading}
            />
        </View>
    );
}

const styles = StyleSheet.create({
    container: {
        flex: 1,
        padding: 24,
        justifyContent: 'center',
        backgroundColor: '#ffffff',
    },
    title: {
        fontSize: 24,
        fontWeight: '600',
        marginBottom: 8,
        textAlign: 'center',
    },
    subtitle: {
        fontSize: 14,
        color: '#666',
        marginBottom: 24,
        textAlign: 'center',
    },
    levelRow: {
        flexDirection: 'row',
        justifyContent: 'space-around',
        marginBottom: 32,
    },
    levelChip: {
        paddingHorizontal: 14,
        paddingVertical: 10,
        borderRadius: 999,
        borderWidth: 1,
        borderColor: '#ddd',
    },
    levelChipSelected: {
        backgroundColor: '#007AFF11',
        borderColor: '#007AFF',
    },
    levelText: {
        fontSize: 14,
        color: '#333',
    },
    levelTextSelected: {
        color: '#007AFF',
        fontWeight: '600',
    },
});
