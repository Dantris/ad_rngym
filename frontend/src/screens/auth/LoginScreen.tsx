// src/screens/auth/LoginScreen.tsx
import React, { useState } from 'react';
import {
    View,
    Text,
    TextInput,
    Button,
    StyleSheet,
    Alert,
    TouchableOpacity,
} from 'react-native';
import { NativeStackScreenProps } from '@react-navigation/native-stack';
import { useAuth } from '../../store/AuthProvider';
import type { AuthStackParamList } from '../../navigation/AuthNavigator';

type Props = NativeStackScreenProps<AuthStackParamList, 'Login'>;

export default function LoginScreen({ navigation }: Props) {
    const { login } = useAuth();
    const [email, setEmail] = useState('riley+dev2@example.com');
    const [password, setPassword] = useState('Password123!');
    const [submitting, setSubmitting] = useState(false);

    const onSubmit = async () => {
        if (!email || !password) {
            Alert.alert('Missing info', 'Enter your email and password.');
            return;
        }

        setSubmitting(true);
        try {
            await login(email.trim(), password);
            // No manual navigation needed:
            // AppNavigator reads auth context and switches to MainNavigator.
        } catch (e: any) {
            Alert.alert(
                'Login failed',
                e?.message || 'Check your credentials and try again.',
            );
        } finally {
            setSubmitting(false);
        }
    };

    return (
        <View style={styles.container}>
            <Text style={styles.title}>FitPartner</Text>

            <TextInput
                style={styles.input}
                value={email}
                onChangeText={setEmail}
                autoCapitalize="none"
                keyboardType="email-address"
                placeholder="Email"
            />

            <TextInput
                style={styles.input}
                value={password}
                onChangeText={setPassword}
                secureTextEntry
                placeholder="Password"
            />

            <Button
                title={submitting ? 'Signing in...' : 'Sign in'}
                onPress={onSubmit}
                disabled={submitting}
            />

            <View style={styles.footer}>
                <Text>New here? </Text>
                <TouchableOpacity onPress={() => navigation.navigate('Register')}>
                    <Text style={styles.link}>Create an account</Text>
                </TouchableOpacity>
            </View>
        </View>
    );
}

const styles = StyleSheet.create({
    container: {
        flex: 1,
        paddingHorizontal: 24,
        justifyContent: 'center',
        backgroundColor: '#fff',
    },
    title: {
        fontSize: 28,
        fontWeight: '600',
        marginBottom: 24,
        textAlign: 'center',
    },
    input: {
        borderWidth: 1,
        borderRadius: 8,
        borderColor: '#ddd',
        paddingHorizontal: 12,
        paddingVertical: 10,
        marginBottom: 12,
    },
    footer: {
        marginTop: 16,
        flexDirection: 'row',
        justifyContent: 'center',
    },
    link: {
        color: '#007AFF',
        fontWeight: '500',
    },
});
