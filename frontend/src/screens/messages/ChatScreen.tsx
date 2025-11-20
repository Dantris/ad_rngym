import React, { useState } from 'react';
import {
    View,
    Text,
    FlatList,
    TextInput,
    TouchableOpacity,
    StyleSheet,
    ActivityIndicator,
    Alert,
} from 'react-native';
import { useRoute } from '@react-navigation/native';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { useAuth } from '../../store/AuthProvider';
import type { RouteProp } from '@react-navigation/native';
import type { MainTabParamList } from '../../navigation/MainNavigator';

const API_URL =
    process.env.EXPO_PUBLIC_API_BASE_URL || 'http://localhost:3000';

type ChatRouteProp = RouteProp<MainTabParamList, 'Chat'>;

type Message = {
    id: string;
    activityId: string;
    senderId: string;
    recipientId: string;
    body: string;
    createdAt: string;
};

type MessagesResponse = {
    messages: Message[];
};

export default function ChatScreen() {
    const route = useRoute<ChatRouteProp>();
    const { token, user } = useAuth();
    const qc = useQueryClient();
    const [text, setText] = useState('');

    const activityId = route.params?.activityId;

    const {
        data,
        isLoading,
        isError,
    } = useQuery<MessagesResponse>({
        queryKey: ['messages', activityId],
        enabled: !!token && !!activityId,
        queryFn: async () => {
            const res = await fetch(`${API_URL}/api/messages/${activityId}`, {
                headers: { Authorization: `Bearer ${token}` },
            });
            const json = await res.json();
            if (!res.ok) {
                throw new Error(json.error || 'Failed to load messages');
            }
            return json;
        },
    });

    const sendMutation = useMutation({
        mutationFn: async (body: string) => {
            const res = await fetch(`${API_URL}/api/messages`, {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                    Authorization: `Bearer ${token}`,
                },
                body: JSON.stringify({ activityId, body }),
            });
            const json = await res.json();
            if (!res.ok) {
                throw new Error(json.error || 'Failed to send');
            }
            return json.message as Message;
        },
        onSuccess: () => {
            setText('');
            qc.invalidateQueries({ queryKey: ['messages', activityId] });
        },
        onError: (err: any) => {
            Alert.alert(
                'Could not send',
                err?.message || 'Please try again in a moment.',
            );
        },
    });

    if (!activityId) {
        return (
            <View style={styles.center}>
                <Text style={styles.muted}>
                    No activity selected. Join a session from Home and open its chat.
                </Text>
            </View>
        );
    }

    if (isLoading) {
        return (
            <View style={styles.center}>
                <ActivityIndicator />
            </View>
        );
    }

    if (isError || !data) {
        return (
            <View style={styles.center}>
                <Text style={styles.muted}>Failed to load messages.</Text>
            </View>
        );
    }

    const renderItem = ({ item }: { item: Message }) => {
        const mine = item.senderId === user?.id;
        return (
            <View
                style={[
                    styles.msgBubble,
                    mine ? styles.msgMine : styles.msgTheirs,
                ]}
            >
                <Text style={styles.msgText}>{item.body}</Text>
                <Text style={styles.msgMeta}>
                    {new Date(item.createdAt).toLocaleTimeString([], {
                        hour: '2-digit',
                        minute: '2-digit',
                    })}
                </Text>
            </View>
        );
    };

    return (
        <View style={styles.container}>
            <FlatList
                data={data.messages}
                keyExtractor={(m) => m.id}
                renderItem={renderItem}
                contentContainerStyle={styles.listContent}
            />
            <View style={styles.inputRow}>
                <TextInput
                    style={styles.input}
                    value={text}
                    onChangeText={setText}
                    placeholder="Type a message…"
                />
                <TouchableOpacity
                    style={styles.sendBtn}
                    onPress={() => {
                        if (!text.trim() || sendMutation.isPending) return;
                        sendMutation.mutate(text.trim());
                    }}
                >
                    <Text style={styles.sendText}>
                        {sendMutation.isPending ? '…' : 'Send'}
                    </Text>
                </TouchableOpacity>
            </View>
        </View>
    );
}

const styles = StyleSheet.create({
    container: { flex: 1 },
    listContent: { padding: 12, paddingBottom: 8 },
    center: {
        flex: 1,
        alignItems: 'center',
        justifyContent: 'center',
        padding: 24,
    },
    muted: { color: '#777', textAlign: 'center' },
    msgBubble: {
        maxWidth: '80%',
        padding: 8,
        borderRadius: 12,
        marginBottom: 6,
    },
    msgMine: {
        alignSelf: 'flex-end',
        backgroundColor: '#007AFF',
    },
    msgTheirs: {
        alignSelf: 'flex-start',
        backgroundColor: '#E5E5EA',
    },
    msgText: {
        color: '#000',
    },
    msgMeta: {
        fontSize: 9,
        color: '#555',
        marginTop: 2,
        textAlign: 'right',
    },
    inputRow: {
        flexDirection: 'row',
        paddingHorizontal: 8,
        paddingVertical: 6,
        borderTopWidth: 1,
        borderColor: '#eee',
        backgroundColor: '#fafafa',
    },
    input: {
        flex: 1,
        paddingHorizontal: 10,
        paddingVertical: 8,
        borderRadius: 16,
        borderWidth: 1,
        borderColor: '#ddd',
        marginRight: 6,
    },
    sendBtn: {
        alignSelf: 'center',
        paddingHorizontal: 12,
        paddingVertical: 8,
        borderRadius: 16,
        backgroundColor: '#007AFF',
    },
    sendText: { color: '#fff', fontWeight: '600' },
});
