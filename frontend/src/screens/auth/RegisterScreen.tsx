// src/screens/auth/RegisterScreen.tsx
import React, { useState } from 'react';
import {
    View,
    Text,
    TextInput,
    Button,
    StyleSheet,
    Alert,
    ScrollView,
} from 'react-native';
import { NativeStackScreenProps } from '@react-navigation/native-stack';
import { AuthStackParamList } from '../../navigation/AuthNavigator';
import { useAuth } from '../../store/AuthProvider';

type Props = NativeStackScreenProps<AuthStackParamList, 'Register'>;

export default function RegisterScreen({ navigation }: Props) {
    const { register } = useAuth();

    const [email, setEmail] = useState('');
    const [password, setPassword] = useState('');
    const [firstName, setFirstName] = useState('');
    const [lastName, setLastName] = useState('');
    const [dateOfBirth, setDateOfBirth] = useState('1995-01-01'); // simple text for now
    const [gender, setGender] = useState('OTHER');
    const [loading, setLoading] = useState(false);

    const onSubmit = async () => {
        if (!email || !password || !firstName || !lastName) {
            Alert.alert('Missing fields', 'Please fill in all required fields.');
            return;
        }

        setLoading(true);
        try {
            await register({
                email,
                password,
                firstName,
                lastName,
                dateOfBirth,
                gender,
            });

            Alert.alert(
                'Account created',
                'We sent a verification link to your email. You can start using the app now.',
            );

            // Let AuthNavigator switch based on context; we can nudge them to onboarding:
            navigation.replace('Onboarding');
        } catch (e: any) {
            Alert.alert(
                'Registration failed',
                e?.message || 'Please check your details and try again.',
            );
        } finally {
            setLoading(false);
        }
    };

    return (
        <ScrollView contentContainerStyle={styles.container}>
            <Text style={styles.title}>Create your FitPartner account</Text>

            <TextInput
                style={styles.input}
                placeholder="First name"
                autoCapitalize="words"
                value={firstName}
                onChangeText={setFirstName}
            />
            <TextInput
                style={styles.input}
                placeholder="Last name"
                autoCapitalize="words"
                value={lastName}
                onChangeText={setLastName}
            />
            <TextInput
                style={styles.input}
                placeholder="Email"
                autoCapitalize="none"
                keyboardType="email-address"
                value={email}
                onChangeText={setEmail}
            />
            <TextInput
                style={styles.input}
                placeholder="Password"
                secureTextEntry
                value={password}
                onChangeText={setPassword}
            />
            <TextInput
                style={styles.input}
                placeholder="Date of birth (YYYY-MM-DD)"
                autoCapitalize="none"
                value={dateOfBirth}
                onChangeText={setDateOfBirth}
            />
            <TextInput
                style={styles.input}
                placeholder="Gender (FEMALE/MALE/OTHER)"
                autoCapitalize="characters"
                value={gender}
                onChangeText={setGender}
            />

            <Button title={loading ? 'Creating...' : 'Create account'} onPress={onSubmit} disabled={loading} />

            <View style={styles.footerRow}>
                <Text>Already have an account? </Text>
                <Text
                    style={styles.link}
                    onPress={() => navigation.replace('Login')}
                >
                    Log in
                </Text>
            </View>
        </ScrollView>
    );
}

const styles = StyleSheet.create({
    container: {
        flexGrow: 1,
        padding: 24,
        justifyContent: 'center',
        backgroundColor: '#ffffff',
    },
    title: {
        fontSize: 24,
        fontWeight: '600',
        marginBottom: 24,
        textAlign: 'center',
    },
    input: {
        borderWidth: 1,
        borderColor: '#ddd',
        borderRadius: 10,
        paddingHorizontal: 12,
        paddingVertical: 10,
        marginBottom: 12,
    },
    footerRow: {
        marginTop: 16,
        flexDirection: 'row',
        justifyContent: 'center',
    },
    link: {
        color: '#007AFF',
        fontWeight: '500',
    },
});
