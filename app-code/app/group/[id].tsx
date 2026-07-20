import { useState, useEffect } from 'react';
import {
  SafeAreaView,
  KeyboardAvoidingView,
  Platform,
  View,
  Text,
  TextInput,
  TouchableOpacity,
  ScrollView,
  Image,
  ActivityIndicator,
} from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import Ionicons from '@expo/vector-icons/Ionicons';
import { db, auth } from '@/firebaseConfig';
import { ref, onValue, push, get } from 'firebase/database';
import AsyncStorage from '@react-native-async-storage/async-storage';

interface Message {
  id: string;
  text: string;
  senderId: string;
  senderName: string;
  avatar?: string;
  timestamp: number;
}

interface LeaderboardUser {
  userId: string;
  name: string;
  score: number;
  avatar?: string;
}

export default function GroupDetailScreen() {
  const { id } = useLocalSearchParams();
  const router = useRouter();
  const groupId = Array.isArray(id) ? id[0] : id;

  const [activeTab, setActiveTab] = useState<'leaderboard' | 'chat'>('leaderboard');
  const [messageInput, setMessageInput] = useState('');
  const [messages, setMessages] = useState<Message[]>([]);
  const [leaderboard, setLeaderboard] = useState<LeaderboardUser[]>([]);
  const [currentUserId, setCurrentUserId] = useState('');
  const [currentUserName, setCurrentUserName] = useState('');
  const [currentUserAvatar, setCurrentUserAvatar] = useState('');
  const [groupName, setGroupName] = useState('Group');
  const [loading, setLoading] = useState(true);
  const [sending, setSending] = useState(false);

  // Load current user info
  useEffect(() => {
    const loadCurrentUser = async () => {
      try {
        const userId = await AsyncStorage.getItem('userId');
        const userName = await AsyncStorage.getItem('athleteName');
        if (userId) setCurrentUserId(userId);
        if (userName) setCurrentUserName(userName);
      } catch (error) {
        console.error('Error loading current user:', error);
      }
    };
    loadCurrentUser();
  }, []);

  // Load group name
  useEffect(() => {
    if (!groupId) return;

    const groupRef = ref(db, `groups/${groupId}`);
    const unsubscribe = onValue(groupRef, (snapshot) => {
      if (snapshot.exists()) {
        const data = snapshot.val();
        setGroupName(data.name || 'Group');
      }
    });

    return () => unsubscribe();
  }, [groupId]);

  // Load leaderboard
  useEffect(() => {
    if (!groupId) return;

    const groupMembersRef = ref(db, `groups/${groupId}/members`);
    const usersRef = ref(db, 'users');

    let groupMemberIds: string[] = [];

    const membersUnsubscribe = onValue(groupMembersRef, (snapshot) => {
      if (snapshot.exists()) {
        groupMemberIds = Object.keys(snapshot.val());
      }
    });

    const usersUnsubscribe = onValue(usersRef, (snapshot) => {
      if (snapshot.exists()) {
        const usersData = snapshot.val();
        const leaderboardData: LeaderboardUser[] = [];

        Object.entries(usersData).forEach(([userId, userData]: any) => {
          if (groupMemberIds.includes(userId)) {
            leaderboardData.push({
              userId,
              name: userData.name || 'Unknown',
              score: userData.score || 0,
              avatar: userData.avatar || undefined,
            });
          }
        });

        leaderboardData.sort((a, b) => b.score - a.score);
        setLeaderboard(leaderboardData);
        setLoading(false);
      }
    });

    return () => {
      membersUnsubscribe();
      usersUnsubscribe();
    };
  }, [groupId]);

  // Load messages
  useEffect(() => {
    if (!groupId) return;

    const messagesRef = ref(db, `groups/${groupId}/messages`);
    const usersRef = ref(db, 'users');

    const messagesUnsubscribe = onValue(messagesRef, async (snapshot) => {
      if (snapshot.exists()) {
        const messagesData = snapshot.val();
        const usersSnapshot = await get(usersRef);
        const usersDataCache = usersSnapshot.exists() ? usersSnapshot.val() : {};

        const messagesList: Message[] = Object.entries(messagesData).map(
          ([key, value]: any) => ({
            id: key,
            text: value.text,
            senderId: value.senderId,
            senderName: value.senderName,
            avatar: usersDataCache[value.senderId]?.avatar,
            timestamp: value.timestamp,
          })
        );

        messagesList.sort((a, b) => a.timestamp - b.timestamp);
        setMessages(messagesList);
      }
    });

    return () => messagesUnsubscribe();
  }, [groupId]);

  // Load current user's full data (including avatar)
  useEffect(() => {
    if (!currentUserId) return;

    const userRef = ref(db, `users/${currentUserId}`);
    const unsubscribe = onValue(userRef, (snapshot) => {
      if (snapshot.exists()) {
        const userData = snapshot.val();
        setCurrentUserAvatar(userData.avatar || '');
      }
    });

    return () => unsubscribe();
  }, [currentUserId]);

  const handleSendMessage = async () => {
    if (!messageInput.trim() || !groupId || !currentUserId) return;

    setSending(true);
    try {
      const messagesRef = ref(db, `groups/${groupId}/messages`);
      await push(messagesRef, {
        text: messageInput.trim(),
        senderId: currentUserId,
        senderName: currentUserName || 'User',
        avatar: currentUserAvatar,
        timestamp: Date.now(),
      });
      setMessageInput('');
    } catch (error) {
      console.error('Error sending message:', error);
    } finally {
      setSending(false);
    }
  };

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: '#0a0a0a' }}>
      {/* Header */}
      <View style={styles.header}>
        <TouchableOpacity onPress={() => router.back()} style={styles.backButton}>
          <Ionicons name="chevron-back" size={28} color="#ff6b35" />
        </TouchableOpacity>
        <Text style={styles.groupTitle}>{groupName}</Text>
        <View style={styles.headerSpacer} />
      </View>

      {/* Tab Selector */}
      <View style={styles.tabContainer}>
        <TouchableOpacity
          style={[
            styles.tabButton,
            activeTab === 'leaderboard' && styles.tabButtonActive,
          ]}
          onPress={() => setActiveTab('leaderboard')}
        >
          <Text
            style={[
              styles.tabButtonText,
              activeTab === 'leaderboard' && styles.tabButtonTextActive,
            ]}
          >
            Leaderboard
          </Text>
        </TouchableOpacity>
        <TouchableOpacity
          style={[
            styles.tabButton,
            activeTab === 'chat' && styles.tabButtonActive,
          ]}
          onPress={() => setActiveTab('chat')}
        >
          <Text
            style={[
              styles.tabButtonText,
              activeTab === 'chat' && styles.tabButtonTextActive,
            ]}
          >
            Chat
          </Text>
        </TouchableOpacity>
      </View>

      {/* Leaderboard View */}
      {activeTab === 'leaderboard' && (
        <ScrollView style={styles.content} showsVerticalScrollIndicator={false}>
          {loading ? (
            <View style={styles.loadingContainer}>
              <ActivityIndicator size="large" color="#ff6b35" />
            </View>
          ) : leaderboard.length === 0 ? (
            <View style={styles.emptyContainer}>
              <Text style={styles.emptyText}>No members yet</Text>
            </View>
          ) : (
            <View style={styles.leaderboardContainer}>
              {leaderboard.map((user, index) => (
                <View key={user.userId} style={styles.leaderboardCard}>
                  <View style={styles.rankBadge}>
                    <Text style={styles.rankText}>{index + 1}</Text>
                  </View>
                  {user.avatar ? (
                    <Image source={{ uri: user.avatar }} style={styles.avatar} />
                  ) : (
                    <View style={[styles.avatar, styles.avatarPlaceholder]}>
                      <Text style={styles.avatarPlaceholderText}>
                        {user.name.charAt(0).toUpperCase()}
                      </Text>
                    </View>
                  )}
                  <View style={styles.userInfo}>
                    <Text style={styles.userName}>{user.name}</Text>
                  </View>
                  <Text style={styles.userScore}>
                    {user.score.toLocaleString()}
                  </Text>
                </View>
              ))}
            </View>
          )}
        </ScrollView>
      )}

      {/* Chat View */}
      {activeTab === 'chat' && (
        <KeyboardAvoidingView
          behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
          style={{ flex: 1 }}
        >
          {/* Messages ScrollView */}
          <ScrollView
            style={styles.messagesContainer}
            showsVerticalScrollIndicator={false}
          >
            {messages.length === 0 ? (
              <View style={styles.emptyContainer}>
                <Text style={styles.emptyText}>No messages yet</Text>
              </View>
            ) : (
              messages.map((message) => (
                <View
                  key={message.id}
                  style={[
                    styles.messageBubbleRow,
                    message.senderId === currentUserId &&
                      styles.messageBubbleRowRight,
                  ]}
                >
                  {message.senderId !== currentUserId && (
                    <>
                      {message.avatar ? (
                        <Image
                          source={{ uri: message.avatar }}
                          style={styles.senderAvatar}
                        />
                      ) : (
                        <View
                          style={[
                            styles.senderAvatar,
                            styles.avatarPlaceholder,
                          ]}
                        >
                          <Text style={styles.avatarPlaceholderSmallText}>
                            {message.senderName.charAt(0).toUpperCase()}
                          </Text>
                        </View>
                      )}
                    </>
                  )}
                  <View
                    style={[
                      styles.messageBubble,
                      message.senderId === currentUserId
                        ? styles.myMessageBubble
                        : styles.otherMessageBubble,
                    ]}
                  >
                    {message.senderId !== currentUserId && (
                      <Text style={styles.senderName}>{message.senderName}</Text>
                    )}
                    <Text
                      style={[
                        styles.messageText,
                        message.senderId === currentUserId &&
                          styles.myMessageText,
                      ]}
                    >
                      {message.text}
                    </Text>
                  </View>
                  {message.senderId === currentUserId && (
                    <>
                      {currentUserAvatar ? (
                        <Image
                          source={{ uri: currentUserAvatar }}
                          style={styles.senderAvatar}
                        />
                      ) : (
                        <View
                          style={[
                            styles.senderAvatar,
                            styles.avatarPlaceholder,
                          ]}
                        >
                          <Text style={styles.avatarPlaceholderSmallText}>
                            {currentUserName.charAt(0).toUpperCase()}
                          </Text>
                        </View>
                      )}
                    </>
                  )}
                </View>
              ))
            )}
          </ScrollView>

          {/* Message Input */}
          <View style={styles.inputRow}>
            <TextInput
              style={styles.messageInputField}
              placeholder="Type a message..."
              placeholderTextColor="#666"
              value={messageInput}
              onChangeText={setMessageInput}
              editable={!sending}
              multiline
            />
            <TouchableOpacity
              style={[
                styles.sendButton,
                sending && styles.sendButtonDisabled,
              ]}
              onPress={handleSendMessage}
              disabled={sending || !messageInput.trim()}
            >
              {sending ? (
                <ActivityIndicator size="small" color="#fff" />
              ) : (
                <Ionicons name="send" size={20} color="#fff" />
              )}
            </TouchableOpacity>
          </View>
        </KeyboardAvoidingView>
      )}
    </SafeAreaView>
  );
}

const styles = {
  header: {
    flexDirection: 'row' as const,
    alignItems: 'center' as const,
    justifyContent: 'space-between' as const,
    backgroundColor: '#1a1a1a',
    paddingVertical: 16,
    paddingHorizontal: 16,
    borderBottomWidth: 2,
    borderBottomColor: '#ff6b35',
  },
  backButton: {
    padding: 8,
  },
  groupTitle: {
    color: '#fff',
    fontSize: 20,
    fontWeight: 'bold' as const,
    flex: 1,
    textAlign: 'center' as const,
  },
  headerSpacer: {
    width: 44,
  },
  tabContainer: {
    flexDirection: 'row' as const,
    backgroundColor: '#1a1a1a',
    borderBottomWidth: 1,
    borderBottomColor: '#333',
    paddingHorizontal: 16,
    paddingVertical: 12,
    gap: 12,
  },
  tabButton: {
    flex: 1,
    paddingVertical: 10,
    paddingHorizontal: 16,
    borderRadius: 8,
    backgroundColor: '#0a0a0a',
    borderWidth: 2,
    borderColor: '#333',
    alignItems: 'center' as const,
  },
  tabButtonActive: {
    backgroundColor: '#ff6b35',
    borderColor: '#ff6b35',
  },
  tabButtonText: {
    color: '#999',
    fontSize: 14,
    fontWeight: '600' as const,
  },
  tabButtonTextActive: {
    color: '#fff',
  },
  content: {
    flex: 1,
    backgroundColor: '#0a0a0a',
  },
  loadingContainer: {
    flex: 1,
    justifyContent: 'center' as const,
    alignItems: 'center' as const,
    minHeight: 400,
  },
  emptyContainer: {
    flex: 1,
    justifyContent: 'center' as const,
    alignItems: 'center' as const,
    minHeight: 300,
  },
  emptyText: {
    color: '#666',
    fontSize: 16,
    fontStyle: 'italic' as const,
  },
  leaderboardContainer: {
    paddingHorizontal: 16,
    paddingVertical: 12,
    gap: 12,
  },
  leaderboardCard: {
    flexDirection: 'row' as const,
    alignItems: 'center' as const,
    backgroundColor: '#1a1a1a',
    borderRadius: 12,
    padding: 12,
    borderLeftWidth: 4,
    borderLeftColor: '#ff6b35',
    gap: 12,
  },
  rankBadge: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: '#ff6b35',
    justifyContent: 'center' as const,
    alignItems: 'center' as const,
  },
  rankText: {
    color: '#fff',
    fontSize: 16,
    fontWeight: 'bold' as const,
  },
  avatar: {
    width: 50,
    height: 50,
    borderRadius: 25,
    borderWidth: 2,
    borderColor: '#ff6b35',
  },
  avatarPlaceholder: {
    backgroundColor: '#2a2a2a',
    justifyContent: 'center' as const,
    alignItems: 'center' as const,
    borderColor: '#666',
  },
  avatarPlaceholderText: {
    color: '#fff',
    fontSize: 20,
    fontWeight: 'bold' as const,
  },
  userInfo: {
    flex: 1,
  },
  userName: {
    color: '#fff',
    fontSize: 16,
    fontWeight: '600' as const,
  },
  userScore: {
    color: '#ff6b35',
    fontSize: 16,
    fontWeight: 'bold' as const,
  },
  messagesContainer: {
    flex: 1,
    paddingHorizontal: 16,
    paddingVertical: 12,
  },
  messageBubbleRow: {
    flexDirection: 'row' as const,
    alignItems: 'flex-end' as const,
    marginVertical: 8,
    gap: 8,
  },
  messageBubbleRowRight: {
    justifyContent: 'flex-end' as const,
  },
  messageBubble: {
    maxWidth: '75%',
    paddingHorizontal: 12,
    paddingVertical: 10,
    borderRadius: 12,
  },
  otherMessageBubble: {
    backgroundColor: '#333',
  },
  myMessageBubble: {
    backgroundColor: '#ff6b35',
  },
  senderName: {
    color: '#999',
    fontSize: 12,
    marginBottom: 4,
  },
  messageText: {
    color: '#fff',
    fontSize: 14,
  },
  myMessageText: {
    color: '#fff',
  },
  senderAvatar: {
    width: 40,
    height: 40,
    borderRadius: 20,
    borderWidth: 2,
    borderColor: '#ff6b35',
  },
  avatarPlaceholderSmallText: {
    color: '#fff',
    fontSize: 16,
    fontWeight: 'bold' as const,
  },
  inputRow: {
    flexDirection: 'row' as const,
    alignItems: 'flex-end' as const,
    backgroundColor: '#1a1a1a',
    paddingHorizontal: 16,
    paddingVertical: 12,
    gap: 12,
    borderTopWidth: 1,
    borderTopColor: '#333',
  },
  messageInputField: {
    flex: 1,
    backgroundColor: '#2a2a2a',
    color: '#fff',
    borderRadius: 20,
    paddingHorizontal: 16,
    paddingVertical: 10,
    fontSize: 14,
    maxHeight: 100,
  },
  sendButton: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: '#ff6b35',
    justifyContent: 'center' as const,
    alignItems: 'center' as const,
  },
  sendButtonDisabled: {
    opacity: 0.5,
  },
} as const;
