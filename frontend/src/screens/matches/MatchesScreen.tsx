import React, { useState } from 'react';
import { SafeAreaView, ScrollView, View, Text, StyleSheet, TextInput, Pressable } from 'react-native';
import { Feather } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

const Seg = ({ label, active, onPress }: any) => (
    <Pressable onPress={onPress} style={[styles.seg, active && styles.segActive]}>
        <Text style={[styles.segText, active && styles.segTextActive]}>{label}</Text>
    </Pressable>
);

export default function MatchesScreen() {
    const [seg, setSeg] = useState<'All' | 'New' | 'Active'>('All');
    const insets = useSafeAreaInsets();

    return (
        <SafeAreaView style={{ flex: 1, backgroundColor: '#000' }}>
            <ScrollView contentContainerStyle={{ padding: 16, paddingTop: (insets.top || 8) + 6 }}>
                <Text style={styles.title}>Matches</Text>

                {/* search */}
                <View style={styles.searchBox}>
                    <Feather name="search" size={18} color="#94a3b8" />
                    <TextInput placeholder="Search matches" placeholderTextColor="#94a3b8" style={styles.searchInput} />
                </View>

                {/* segments */}
                <View style={styles.segRow}>
                    {(['All', 'New', 'Active'] as const).map((s) => (
                        <Seg key={s} label={s} active={seg === s} onPress={() => setSeg(s)} />
                    ))}
                </View>

                {/* list */}
                {[1, 2, 3, 4, 5].map((i) => (
                    <Pressable key={i} style={styles.card}>
                        <View style={styles.avatar} />
                        <View style={{ flex: 1 }}>
                            <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
                                <Text style={styles.name}>Match #{i}</Text>
                                <Text style={styles.time}>2h</Text>
                            </View>
                            <Text style={styles.last}>“Let’s run Saturday morning?”</Text>
                        </View>
                        <Feather name="chevron-right" size={18} color="#64748b" />
                    </Pressable>
                ))}
            </ScrollView>
        </SafeAreaView>
    );
}

const styles = StyleSheet.create({
    title: { color: '#fff', fontSize: 24, fontWeight: '900', marginBottom: 12 },
    searchBox: { flexDirection: 'row', alignItems: 'center', gap: 10, backgroundColor: 'rgba(15,23,42,0.6)', borderRadius: 14, paddingHorizontal: 12, height: 44, borderWidth: 1, borderColor: '#1f2937', marginBottom: 12 },
    searchInput: { color: '#e5e7eb', flex: 1 },
    segRow: { flexDirection: 'row', gap: 8, marginBottom: 14 },
    seg: { paddingHorizontal: 14, paddingVertical: 8, borderRadius: 999, borderWidth: 1, borderColor: 'rgba(148,163,184,0.35)', backgroundColor: 'rgba(2,6,23,0.6)' },
    segActive: { backgroundColor: 'rgba(124,58,237,0.2)', borderColor: 'rgba(168,85,247,0.5)' },
    segText: { color: '#cbd5e1', fontWeight: '700', fontSize: 12 },
    segTextActive: { color: '#c084fc' },
    card: { flexDirection: 'row', alignItems: 'center', gap: 12, backgroundColor: 'rgba(15,23,42,0.65)', padding: 12, borderRadius: 16, borderWidth: 1, borderColor: '#1f2937', marginBottom: 10 },
    avatar: { width: 52, height: 52, borderRadius: 12, backgroundColor: '#22d3ee' },
    name: { color: '#fff', fontWeight: '800', fontSize: 16 },
    time: { color: '#94a3b8', fontSize: 12 },
    last: { color: '#94a3b8', marginTop: 4 },
});
