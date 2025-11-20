import React, { useMemo, useRef, useState } from 'react';
import {
    View,
    Text,
    StyleSheet,
    Pressable,
    ScrollView,
    Animated,
    TextInput,
    Platform,
} from 'react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import { LinearGradient } from 'expo-linear-gradient';
import { Feather } from '@expo/vector-icons';
import { useBottomTabBarHeight } from '@react-navigation/bottom-tabs';

// 🧭 navigation imports
import { useNavigation } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import type { DiscoverStackParamList } from '../../navigation/DiscoverNavigator';

type Nav = NativeStackNavigationProp<DiscoverStackParamList>;

type Trainer = {
    id: number;
    name: string;
    age: number;
    activity: string;
    level: string;
    distance: string;
    bio: string;
    gradient: [string, string, string];
};

const TRAINERS: Trainer[] = [
    {
        id: 1,
        name: 'Alex',
        age: 28,
        activity: 'Running',
        level: 'Intermediate',
        distance: '2km away',
        bio: 'Trail runner looking for weekend partners',
        gradient: ['#7c3aed', '#9333ea', '#22d3ee'],
    },
    {
        id: 2,
        name: 'Sarah',
        age: 26,
        activity: 'Gym',
        level: 'Advanced',
        distance: '1.5km away',
        bio: 'Strength training. Early mornings!',
        gradient: ['#db2777', '#ef4444', '#fb923c'],
    },
    {
        id: 3,
        name: 'Marcus',
        age: 32,
        activity: 'Cycling',
        level: 'Beginner',
        distance: '3km away',
        bio: 'Just started cycling, learning fast',
        gradient: ['#22d3ee', '#60a5fa', '#a78bfa'],
    },
];

const FilterChip = ({ label, active = false }: { label: string; active?: boolean }) => (
    <View
        style={[
            styles.chip,
            active && {
                backgroundColor: 'rgba(124,58,237,0.2)',
                borderColor: 'rgba(168,85,247,0.5)',
            },
        ]}
    >
        <Text style={[styles.chipText, active && { color: '#c084fc' }]}>{label}</Text>
    </View>
);

export default function HomeScreen() {
    const navigation = useNavigation<Nav>();
    const [activeIndex, setActiveIndex] = useState(0);
    const trainer = useMemo(
        () => TRAINERS[activeIndex % TRAINERS.length],
        [activeIndex],
    );

    const pulse = useRef(new Animated.Value(0)).current;
    const tabBarHeight = useBottomTabBarHeight();
    const insets = useSafeAreaInsets();

    const handleSwipe = (liked: boolean) => {
        if (liked) {
            Animated.sequence([
                Animated.timing(pulse, { toValue: 1, duration: 110, useNativeDriver: true }),
                Animated.timing(pulse, { toValue: 0, duration: 110, useNativeDriver: true }),
            ]).start();
        }
        setActiveIndex((p) => (p + 1) % TRAINERS.length);
    };

    const scale = pulse.interpolate({ inputRange: [0, 1], outputRange: [1, 0.96] });
    const rotate = pulse.interpolate({ inputRange: [0, 1], outputRange: ['0deg', '6deg'] });

    const openProfile = () => {
        navigation.navigate('TrainerProfile', {
            id: trainer.id,
            name: trainer.name,
            age: trainer.age,        // 👈 add this
            activity: trainer.activity,
            location: trainer.distance,
            followers: 869,
            posts: 135,
            following: 485,
            image: undefined,
        });
    };


    return (
        <SafeAreaView style={styles.safe}>
            {/* subtle background glow */}
            <LinearGradient
                colors={['rgba(124,58,237,0.25)', 'transparent']}
                start={{ x: 0.5, y: 0 }}
                end={{ x: 0.5, y: 1 }}
                style={StyleSheet.absoluteFill}
            />

            {/* header */}
            <View style={[styles.header, { paddingTop: insets.top || 8 }]}>
                <View style={styles.headerRow}>
                    <View>
                        <Text style={styles.greet}>Hi, Adrian</Text>
                        <Text style={styles.sub}>
                            Give any command naturally—plans, sessions, or messages.
                        </Text>
                    </View>
                    <View style={styles.avatarWrap}>
                        <LinearGradient colors={['#a78bfa', '#22d3ee']} style={styles.avatarRing} />
                        <View style={styles.avatar} />
                    </View>
                </View>
                <View style={styles.headerActions}>
                    <View style={styles.premiumPill}>
                        <Feather name="star" size={12} color="#f0abfc" />
                        <Text style={styles.premiumText}>Try Premium</Text>
                    </View>
                    <Pressable style={styles.settingsBtn}>
                        <Feather name="settings" size={18} color="#94a3b8" />
                    </Pressable>
                </View>
            </View>

            <ScrollView
                showsVerticalScrollIndicator={false}
                contentContainerStyle={{
                    paddingHorizontal: 16,
                    paddingBottom: tabBarHeight + insets.bottom + 96,
                    paddingTop: 8,
                }}
            >
                {/* search + filters */}
                <View style={styles.searchBox}>
                    <Feather name="search" size={18} color="#94a3b8" />
                    <TextInput
                        placeholder="Search activities, people, goals"
                        placeholderTextColor="#94a3b8"
                        style={styles.searchInput}
                    />
                    <Pressable style={styles.filterBtn}>
                        <Feather name="sliders" size={16} color="#fff" />
                    </Pressable>
                </View>

                <ScrollView
                    horizontal
                    showsHorizontalScrollIndicator={false}
                    contentContainerStyle={{ gap: 8, paddingVertical: 8 }}
                >
                    <FilterChip label="All" active />
                    <FilterChip label="Running" />
                    <FilterChip label="Gym" />
                    <FilterChip label="Cycling" />
                    <FilterChip label="HIIT" />
                    <FilterChip label="Yoga" />
                </ScrollView>

                {/* hero card (discover) */}
                <View style={{ height: 320, marginTop: 8, marginBottom: 16 }}>
                    <Pressable style={{ flex: 1 }} onPress={openProfile}>
                        <Animated.View
                            style={[styles.cardContainer, { transform: [{ scale }, { rotate }] }]}
                        >
                            <LinearGradient
                                colors={trainer.gradient}
                                start={{ x: 0, y: 0 }}
                                end={{ x: 1, y: 1 }}
                                style={styles.card}
                            >
                                <LinearGradient
                                    colors={['rgba(0,0,0,0.85)', 'rgba(0,0,0,0.4)', 'transparent']}
                                    start={{ x: 0.5, y: 1 }}
                                    end={{ x: 0.5, y: 0 }}
                                    style={StyleSheet.absoluteFill}
                                />
                                <View style={styles.cardTop}>
                                    <View>
                                        <Text style={styles.name}>{trainer.name}</Text>
                                        <View style={styles.row}>
                                            <Feather name="map-pin" size={14} color="#f472b6" />
                                            <Text style={styles.distance}>{trainer.distance}</Text>
                                        </View>
                                    </View>
                                    <View style={styles.levelPill}>
                                        <Text style={styles.levelText}>{trainer.level}</Text>
                                    </View>
                                </View>
                                <View style={styles.cardBottom}>
                                    <View style={styles.infoBox}>
                                        <Text style={styles.activityLabel}>{trainer.activity}</Text>
                                        <Text style={styles.bio}>{trainer.bio}</Text>
                                    </View>
                                    <Text style={styles.hint}>Tap heart to match</Text>
                                </View>
                            </LinearGradient>
                        </Animated.View>
                    </Pressable>

                    {/* quick like/dislike */}
                    <View style={styles.quickActions}>
                        <Pressable style={styles.btnNo} onPress={() => handleSwipe(false)}>
                            <Feather name="x" size={24} color="#94a3b8" />
                        </Pressable>
                        <Pressable style={styles.btnYes} onPress={() => handleSwipe(true)}>
                            <LinearGradient
                                colors={['#a78bfa', '#22d3ee']}
                                style={StyleSheet.absoluteFill}
                                start={{ x: 0, y: 0 }}
                                end={{ x: 1, y: 1 }}
                            />
                            <Feather name="heart" size={28} color="#fff" />
                        </Pressable>
                    </View>
                </View>

                {/* action grid */}
                <View style={styles.grid}>
                    {[
                        { icon: 'check-circle', title: 'Generate Plan', sub: 'AI training' },
                        { icon: 'calendar', title: 'Schedule Session', sub: 'Find time' },
                        { icon: 'activity', title: 'Log Workout', sub: 'Quick entry' },
                        { icon: 'file-text', title: 'Write Note', sub: 'Ideas + tips' },
                    ].map((item, idx) => (
                        <Pressable key={idx} style={styles.gridCard}>
                            <View style={styles.gridIcon}>
                                <Feather name={item.icon as any} size={18} color="#c084fc" />
                            </View>
                            <Text style={styles.gridTitle}>{item.title}</Text>
                            <Text style={styles.gridSub}>{item.sub}</Text>
                            <View style={styles.gridCTA}>
                                <Feather name="arrow-right" size={16} color="#fff" />
                            </View>
                        </Pressable>
                    ))}
                </View>
            </ScrollView>
        </SafeAreaView>
    );
}

const styles = StyleSheet.create({
    safe: { flex: 1, backgroundColor: '#000' },

    header: { paddingHorizontal: 16, paddingBottom: 12 },
    headerRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
    greet: { color: '#fff', fontSize: 24, fontWeight: '900' },
    sub: { color: '#94a3b8', marginTop: 6, maxWidth: 240 },
    avatarWrap: { width: 44, height: 44 },
    avatarRing: { ...StyleSheet.absoluteFillObject, borderRadius: 22 },
    avatar: {
        flex: 1,
        borderRadius: 22,
        backgroundColor: '#1f2937',
        borderWidth: 2,
        borderColor: '#0b1220',
    },
    headerActions: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 10,
        marginTop: 12,
    },
    premiumPill: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 6,
        backgroundColor: 'rgba(124,58,237,0.18)',
        paddingHorizontal: 12,
        paddingVertical: 6,
        borderRadius: 999,
        borderWidth: 1,
        borderColor: 'rgba(168,85,247,0.35)',
    },
    premiumText: { color: '#f0abfc', fontWeight: '800', fontSize: 12 },
    settingsBtn: {
        width: 34,
        height: 34,
        borderRadius: 17,
        alignItems: 'center',
        justifyContent: 'center',
        backgroundColor: 'rgba(15,23,42,0.6)',
        borderWidth: 1,
        borderColor: '#1f2937',
    },

    searchBox: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 10,
        backgroundColor: 'rgba(15,23,42,0.6)',
        borderRadius: 14,
        paddingHorizontal: 12,
        height: 44,
        borderWidth: 1,
        borderColor: '#1f2937',
    },
    searchInput: {
        color: '#e5e7eb',
        flex: 1,
        paddingVertical: Platform.select({ ios: 8, android: 6 }),
    },
    filterBtn: {
        width: 32,
        height: 32,
        borderRadius: 8,
        backgroundColor: 'rgba(124,58,237,0.6)',
        alignItems: 'center',
        justifyContent: 'center',
    },
    chip: {
        paddingHorizontal: 12,
        paddingVertical: 8,
        borderRadius: 999,
        borderWidth: 1,
        borderColor: 'rgba(148,163,184,0.35)',
        backgroundColor: 'rgba(2,6,23,0.6)',
    },
    chipText: { color: '#cbd5e1', fontWeight: '700', fontSize: 12 },

    cardContainer: {
        flex: 1,
        borderRadius: 22,
        overflow: 'hidden',
        borderWidth: 1,
        borderColor: 'rgba(148,163,184,0.4)',
        backgroundColor: '#0b1220',
        elevation: 10,
    },
    card: { flex: 1, padding: 18, justifyContent: 'space-between' },
    cardTop: {
        flexDirection: 'row',
        justifyContent: 'space-between',
        alignItems: 'flex-start',
    },
    name: { fontSize: 28, fontWeight: '900', color: '#fff' },
    row: { flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: 6 },
    distance: { color: '#e5e7eb', fontSize: 13 },
    levelPill: {
        paddingHorizontal: 12,
        paddingVertical: 6,
        borderRadius: 999,
        backgroundColor: 'rgba(255,255,255,0.2)',
        borderWidth: 1,
        borderColor: 'rgba(255,255,255,0.3)',
    },
    levelText: { fontSize: 11, letterSpacing: 1, color: '#fff', fontWeight: '900' },
    cardBottom: { gap: 10 },
    infoBox: {
        backgroundColor: 'rgba(0,0,0,0.45)',
        borderWidth: 1,
        borderColor: 'rgba(255,255,255,0.1)',
        borderRadius: 16,
        padding: 12,
    },
    activityLabel: {
        color: '#a5f3fc',
        fontWeight: '900',
        letterSpacing: 1,
        marginBottom: 6,
        fontSize: 12,
        textTransform: 'uppercase',
    },
    bio: { color: '#fff', fontSize: 15, lineHeight: 20 },
    hint: { color: 'rgba(203,213,225,0.8)', fontSize: 12 },

    quickActions: {
        flexDirection: 'row',
        justifyContent: 'center',
        alignItems: 'center',
        gap: 14,
        marginTop: 12,
    },
    btnNo: {
        width: 58,
        height: 58,
        borderRadius: 29,
        alignItems: 'center',
        justifyContent: 'center',
        backgroundColor: '#0b1220',
        borderWidth: 1,
        borderColor: '#334155',
    },
    btnYes: {
        width: 76,
        height: 76,
        borderRadius: 38,
        alignItems: 'center',
        justifyContent: 'center',
        overflow: 'hidden',
        elevation: 8,
    },

    grid: { marginTop: 2, flexDirection: 'row', flexWrap: 'wrap', gap: 12 },
    gridCard: {
        width: '47.5%',
        backgroundColor: 'rgba(15,23,42,0.65)',
        borderRadius: 16,
        padding: 12,
        borderWidth: 1,
        borderColor: '#1f2937',
    },
    gridIcon: {
        width: 28,
        height: 28,
        borderRadius: 6,
        backgroundColor: 'rgba(124,58,237,0.2)',
        alignItems: 'center',
        justifyContent: 'center',
        marginBottom: 10,
    },
    gridTitle: { color: '#fff', fontWeight: '800' },
    gridSub: { color: '#94a3b8', fontSize: 12, marginTop: 4 },
    gridCTA: {
        marginTop: 10,
        alignSelf: 'flex-end',
        width: 28,
        height: 28,
        borderRadius: 14,
        alignItems: 'center',
        justifyContent: 'center',
        backgroundColor: 'rgba(124,58,237,0.6)',
    },

    micOrbWrap: { position: 'absolute', left: 0, right: 0, alignItems: 'center' },
    micOrb: {
        width: 78,
        height: 78,
        borderRadius: 39,
        alignItems: 'center',
        justifyContent: 'center',
    },
    micGlow: {
        position: 'absolute',
        width: 120,
        height: 120,
        borderRadius: 60,
        zIndex: -1,
        opacity: 0.6,
    },
    micHint: { marginTop: 10, color: '#94a3b8', fontSize: 12, fontWeight: '700' },
});
