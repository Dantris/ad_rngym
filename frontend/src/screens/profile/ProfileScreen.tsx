import React from 'react';
import { SafeAreaView, View, Text, StyleSheet, Pressable } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { Feather } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

export default function ProfileScreen() {
    const insets = useSafeAreaInsets();

    return (
        <SafeAreaView style={{ flex: 1, backgroundColor: '#000' }}>
            <View style={{ padding: 16, paddingTop: (insets.top || 8) + 6 }}>
                <Text style={styles.title}>Your Profile</Text>

                {/* neon banner */}
                <LinearGradient colors={['#111', '#0b0b0b']} style={styles.banner}>
                    <LinearGradient
                        colors={['#a78bfa', '#22d3ee']}
                        start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }}
                        style={styles.bannerGlow}
                    />
                    <View style={styles.profileRow}>
                        <View style={styles.picWrap}>
                            <LinearGradient colors={['#a78bfa', '#22d3ee']} style={styles.picRing} />
                            <View style={styles.pic} />
                        </View>
                        <View style={{ flex: 1 }}>
                            <Text style={styles.name}>Your Name</Text>
                            <Text style={styles.meta}>Runner • Gym • Cycling</Text>
                        </View>
                        <Pressable style={styles.editIcon}>
                            <Feather name="edit-3" size={16} color="#fff" />
                        </Pressable>
                    </View>
                </LinearGradient>

                {/* about */}
                <View style={styles.aboutBox}>
                    <Text style={styles.aboutLabel}>About</Text>
                    <Text style={styles.aboutText}>
                        Complete your profile to stand out and attract the perfect training partner.
                    </Text>
                </View>

                {/* actions */}
                <Pressable style={styles.primaryBtn}>
                    <LinearGradient colors={['#a78bfa', '#22d3ee']} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={styles.primaryFill}>
                        <Text style={styles.primaryText}>Edit Profile</Text>
                    </LinearGradient>
                </Pressable>

                <View style={styles.row2}>
                    <Pressable style={styles.secondaryBtn}>
                        <Feather name="shield" size={16} color="#c084fc" />
                        <Text style={styles.secondaryText}>Privacy</Text>
                    </Pressable>
                    <Pressable style={styles.secondaryBtn}>
                        <Feather name="bell" size={16} color="#c084fc" />
                        <Text style={styles.secondaryText}>Notifications</Text>
                    </Pressable>
                </View>
            </View>
        </SafeAreaView>
    );
}

const styles = StyleSheet.create({
    title: { color: '#fff', fontSize: 24, fontWeight: '900', marginBottom: 12 },
    banner: { borderRadius: 18, padding: 14, marginBottom: 16, overflow: 'hidden', borderWidth: 1, borderColor: '#111827' },
    bannerGlow: { ...StyleSheet.absoluteFillObject, opacity: 0.25 },
    profileRow: { flexDirection: 'row', alignItems: 'center', gap: 12 },
    picWrap: { width: 64, height: 64 },
    picRing: { ...StyleSheet.absoluteFillObject, borderRadius: 16 },
    pic: { flex: 1, borderRadius: 16, backgroundColor: '#1f2937', borderWidth: 2, borderColor: '#0b1220' },
    name: { color: '#fff', fontSize: 20, fontWeight: '900' },
    meta: { color: '#94a3b8', marginTop: 4 },
    editIcon: { width: 34, height: 34, borderRadius: 17, backgroundColor: 'rgba(124,58,237,0.35)', alignItems: 'center', justifyContent: 'center' },

    aboutBox: { backgroundColor: 'rgba(15,23,42,0.65)', borderRadius: 16, borderWidth: 1, borderColor: '#1f2937', padding: 14, marginBottom: 14 },
    aboutLabel: { color: '#22d3ee', fontWeight: '900', letterSpacing: 1, fontSize: 12, marginBottom: 6, textTransform: 'uppercase' },
    aboutText: { color: '#cbd5e1' },

    primaryBtn: { borderRadius: 14, overflow: 'hidden', marginBottom: 12 },
    primaryFill: { paddingVertical: 14, alignItems: 'center' },
    primaryText: { color: '#fff', fontWeight: '900', letterSpacing: 1 },
    row2: { flexDirection: 'row', gap: 12 },
    secondaryBtn: { flex: 1, flexDirection: 'row', gap: 8, alignItems: 'center', justifyContent: 'center', backgroundColor: 'rgba(15,23,42,0.65)', borderRadius: 14, borderWidth: 1, borderColor: '#1f2937', paddingVertical: 12 },
    secondaryText: { color: '#e5e7eb', fontWeight: '800' },
});
