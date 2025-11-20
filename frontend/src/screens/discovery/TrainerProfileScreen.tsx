// frontend/src/screens/discovery/TrainerProfileScreen.tsx
import React from 'react';
import {
    View,
    Text,
    StyleSheet,
    ScrollView,
    ImageBackground,
    Pressable,
} from 'react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import { LinearGradient } from 'expo-linear-gradient';
import { Feather } from '@expo/vector-icons';
import { RouteProp, useNavigation } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';

import type { DiscoverStackParamList } from '../../navigation/DiscoverNavigator';

type ProfileRoute = RouteProp<DiscoverStackParamList, 'TrainerProfile'>;
type Nav = NativeStackNavigationProp<DiscoverStackParamList>;

type Props = {
    route: ProfileRoute;
};

export default function TrainerProfileScreen({ route }: Props) {
    const { name, age, activity, location, followers, posts, following, image } = route.params;
    const insets = useSafeAreaInsets();
    const navigation = useNavigation<Nav>();

    const heroSource =
        image != null
            ? { uri: image }
            : {
                uri: 'https://images.pexels.com/photos/733872/pexels-photo-733872.jpeg?auto=compress&cs=tinysrgb&w=800',
            };

    const nameLine = age != null ? `${name}, ${age}` : name;

    return (
        // 👇 only use safe area on TOP so bottom can hug the tab bar
        <SafeAreaView style={styles.safe} edges={['top']}>
            <ScrollView
                showsVerticalScrollIndicator={false}
                contentContainerStyle={{ paddingBottom: 0 }}
            >
                {/* HERO IMAGE + TOP BAR + STATS */}
                <View style={{ height: 420 }}>
                    <ImageBackground source={heroSource} style={styles.hero} resizeMode="cover">
                        {/* dark overlay */}
                        <LinearGradient
                            colors={['rgba(0,0,0,0.25)', 'rgba(0,0,0,0.9)']}
                            start={{ x: 0.5, y: 0 }}
                            end={{ x: 0.5, y: 1 }}
                            style={StyleSheet.absoluteFill}
                        />

                        {/* top icons */}
                        <View style={[styles.topBar, { paddingTop: insets.top || 12 }]}>
                            <Pressable style={styles.iconBtn} onPress={() => navigation.goBack()}>
                                <Feather name="chevron-left" size={20} color="#fff" />
                            </Pressable>
                            <View style={{ flexDirection: 'row', gap: 12 }}>
                                <Pressable style={styles.iconBtn}>
                                    <Feather name="user" size={18} color="#fff" />
                                </Pressable>
                                <Pressable style={styles.iconBtn}>
                                    <Feather name="x" size={18} color="#fff" />
                                </Pressable>
                            </View>
                        </View>

                        {/* stats at bottom of image */}
                        <View style={styles.statsRow}>
                            <View style={styles.stat}>
                                <Text style={styles.statNumber}>{followers}</Text>
                                <Text style={styles.statLabel}>connections</Text>
                            </View>
                            <View style={styles.stat}>
                                <Text style={styles.statNumber}>{posts}</Text>
                                <Text style={styles.statLabel}>sessions</Text>
                            </View>
                            <View style={styles.stat}>
                                <Text style={styles.statNumber}>{following}</Text>
                                <Text style={styles.statLabel}>following</Text>
                            </View>
                        </View>
                    </ImageBackground>
                </View>

                {/* BOTTOM SHEET CARD */}
                <View style={styles.sheetWrapper}>
                    <View style={styles.sheetHandle} />
                    <View style={styles.sheetCard}>
                        {/* name + follow row */}
                        <View style={styles.headerRow}>
                            <View style={{ flex: 1 }}>
                                <Text style={styles.sheetName}>{nameLine}</Text>
                                <Text style={styles.sheetLocation}>{location}</Text>
                                <Text style={styles.sheetActivity}>{activity}</Text>
                            </View>
                            <Pressable style={styles.followBtn}>
                                <Text style={styles.followText}>FOLLOW</Text>
                            </Pressable>
                        </View>

                        {/* about */}
                        <View style={{ marginTop: 20 }}>
                            <Text style={styles.sectionTitle}>About</Text>
                            <Text style={styles.sectionBody}>
                                Workout partner focused on staying consistent and making training more social.
                                Loves early-morning sessions, coffee after workouts, and helping people show up
                                even on low-motivation days.
                            </Text>
                        </View>

                        {/* photos row */}
                        <View style={{ marginTop: 24 }}>
                            <View style={styles.sectionHeaderRow}>
                                <Text style={styles.sectionTitle}>Photos</Text>
                                <Text style={styles.sectionLink}>See all</Text>
                            </View>
                            <ScrollView
                                horizontal
                                showsHorizontalScrollIndicator={false}
                                contentContainerStyle={{ gap: 10, paddingTop: 10 }}
                            >
                                {[1, 2, 3].map((i) => (
                                    <View key={i} style={styles.photoCard} />
                                ))}
                            </ScrollView>
                        </View>

                        {/* completed events / sessions */}
                        <View style={{ marginTop: 24 }}>
                            <Text style={styles.sectionTitle}>Completed Sessions</Text>
                            <View style={styles.eventCard}>
                                <View style={{ flex: 1 }}>
                                    <Text style={styles.eventTitle}>Sunrise run along the river</Text>
                                    <Text style={styles.eventMeta}>10 km • Pace 5:15 / km • 32 joined</Text>
                                </View>
                                <Feather name="chevron-right" size={18} color="#9ca3af" />
                            </View>
                            <View style={styles.eventCard}>
                                <View style={{ flex: 1 }}>
                                    <Text style={styles.eventTitle}>Strength & core studio session</Text>
                                    <Text style={styles.eventMeta}>
                                        60 min • Barbell + bodyweight • 12 joined
                                    </Text>
                                </View>
                                <Feather name="chevron-right" size={18} color="#9ca3af" />
                            </View>
                        </View>
                    </View>
                </View>
            </ScrollView>
        </SafeAreaView>
    );
}

const styles = StyleSheet.create({
    safe: { flex: 1, backgroundColor: '#000' },

    hero: { flex: 1, justifyContent: 'space-between' },

    topBar: {
        flexDirection: 'row',
        justifyContent: 'space-between',
        alignItems: 'center',
        paddingHorizontal: 16,
    },
    iconBtn: {
        width: 32,
        height: 32,
        borderRadius: 16,
        backgroundColor: 'rgba(0,0,0,0.45)',
        alignItems: 'center',
        justifyContent: 'center',
    },

    statsRow: {
        flexDirection: 'row',
        justifyContent: 'space-around',
        paddingBottom: 26,
        paddingHorizontal: 24,
    },
    stat: { alignItems: 'center' },
    statNumber: { color: '#fff', fontWeight: '800', fontSize: 18 },
    statLabel: {
        color: '#e5e7eb',
        fontSize: 11,
        textTransform: 'uppercase',
        letterSpacing: 1,
        marginTop: 2,
    },

    // pull card slightly into the hero so there's no visible gap
    sheetWrapper: {
        marginTop: -24,
        paddingHorizontal: 0,
    },
    sheetHandle: {
        alignSelf: 'center',
        width: 40,
        height: 4,
        borderRadius: 2,
        backgroundColor: '#e5e7eb',
        marginBottom: 10,
    },
    sheetCard: {
        backgroundColor: '#ffffff',
        borderRadius: 28,
        paddingHorizontal: 20,
        paddingTop: 18,
        paddingBottom: 28, // breathing room inside the card
        shadowColor: '#000',
        shadowOpacity: 0.16,
        shadowRadius: 18,
        shadowOffset: { width: 0, height: 10 },
        elevation: 12,
    },

    headerRow: { flexDirection: 'row', alignItems: 'center', gap: 12 },
    sheetName: { fontSize: 22, fontWeight: '900', color: '#0f172a' },
    sheetLocation: { marginTop: 4, color: '#6b7280', fontSize: 13 },
    sheetActivity: { marginTop: 2, color: '#f97316', fontWeight: '700', fontSize: 12 },

    followBtn: {
        paddingHorizontal: 18,
        paddingVertical: 8,
        borderRadius: 999,
        borderWidth: 1.5,
        borderColor: '#f97373',
        backgroundColor: '#fff',
    },
    followText: { color: '#ef4444', fontWeight: '800', fontSize: 12, letterSpacing: 1 },

    sectionTitle: {
        fontWeight: '800',
        fontSize: 14,
        color: '#0f172a',
        marginBottom: 2,
    },
    sectionBody: {
        marginTop: 4,
        color: '#4b5563',
        fontSize: 13,
        lineHeight: 20,
    },

    sectionHeaderRow: {
        flexDirection: 'row',
        justifyContent: 'space-between',
        alignItems: 'center',
    },
    sectionLink: { color: '#9ca3af', fontSize: 12 },

    photoCard: {
        width: 96,
        height: 96,
        borderRadius: 14,
        backgroundColor: '#e5e7eb',
    },

    eventCard: {
        marginTop: 10,
        paddingVertical: 10,
        paddingHorizontal: 10,
        borderRadius: 14,
        backgroundColor: '#f3f4f6',
        flexDirection: 'row',
        alignItems: 'center',
        gap: 10,
    },
    eventTitle: { color: '#111827', fontWeight: '700', fontSize: 13 },
    eventMeta: { color: '#6b7280', fontSize: 12, marginTop: 3 },
});
