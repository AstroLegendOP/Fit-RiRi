import { useState, useEffect } from 'react';
import {
  StyleSheet,
  ScrollView,
  View,
  Text,
  TouchableOpacity,
  Modal,
  TextInput,
  Alert,
} from 'react-native';
import { useRouter } from 'expo-router';
import { ThemedView } from '@/components/themed-view';
import { ThemedText } from '@/components/themed-text';
import { db } from '@/firebaseConfig';
import { ref, onValue, set, update, get } from 'firebase/database';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { useTheme } from '../ThemeContext';
import { themeConfig } from '../themeConfig';

interface LeaderboardEntry {
  rank: number;
  name: string;
  score: number;
}

interface GroupData {
  id: string;
  code: string;
  name: string;
  members: number;
}

const generateRandomCode = (): string => {
  const chars = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789';
  let code = '';
  for (let i = 0; i < 6; i++) {
    code += chars.charAt(Math.floor(Math.random() * chars.length));
  }
  return code;
};

export default function GroupsScreen() {
  const router = useRouter();
  const [leaderboardData, setLeaderboardData] = useState<LeaderboardEntry[]>([]);
  const [myGroups, setMyGroups] = useState<GroupData[]>([]);
  const [createModalVisible, setCreateModalVisible] = useState(false);
  const [joinModalVisible, setJoinModalVisible] = useState(false);
  const [groupNameInput, setGroupNameInput] = useState('');
  const [joinCodeInput, setJoinCodeInput] = useState('');
  const [username, setUsername] = useState('');
  const [userId, setUserId] = useState('');
  const { appTheme } = useTheme();
  const colors = themeConfig[appTheme];
  const borderRadius = appTheme === 'kitty' ? 25 : 12;

  // Load username and userId from AsyncStorage on mount
  useEffect(() => {
    const loadUsernameAndUserId = async () => {
      try {
        const savedUsername = await AsyncStorage.getItem('athleteName');
        let savedUserId = await AsyncStorage.getItem('userId');
        
        // Generate a new userId if it doesn't exist
        if (!savedUserId) {
          savedUserId = Date.now().toString();
          await AsyncStorage.setItem('userId', savedUserId);
        }
        
        if (savedUsername) {
          setUsername(savedUsername);
        }
        setUserId(savedUserId);
      } catch (error) {
        console.error('Error loading username or userId:', error);
      }
    };
    loadUsernameAndUserId();
  }, []);

  // Listen to Global Leaderboard
  useEffect(() => {
    const leaderboardRef = ref(db, 'users');
    const unsubscribe = onValue(leaderboardRef, (snapshot) => {
      if (snapshot.exists()) {
        const data = snapshot.val();
        const leaderboard: LeaderboardEntry[] = Object.entries(data)
          .map(([name, userData]: any, index) => ({
            rank: index + 1,
            name: userData.name || name,
            score: userData.score || 0,
          }))
          .sort((a, b) => b.score - a.score)
          .map((entry, index) => ({ ...entry, rank: index + 1 }));

        setLeaderboardData(leaderboard);
      }
    });

    return () => unsubscribe();
  }, []);

  // Listen to My Groups
  useEffect(() => {
    const groupsRef = ref(db, 'groups');
    const unsubscribe = onValue(groupsRef, (snapshot) => {
      if (snapshot.exists()) {
        const data = snapshot.val();
        const myGroupsList: GroupData[] = [];

        Object.entries(data).forEach(([code, groupData]: any) => {
          // Check if the current user is a member of this group using userId
          if (groupData.members && groupData.members[userId]) {
            myGroupsList.push({
              id: code,
              code,
              name: groupData.name,
              members: Object.keys(groupData.members).length,
            });
          }
        });

        setMyGroups(myGroupsList);
      }
    });

    return () => unsubscribe();
  }, [userId]);

  const handleCreateGroup = async () => {
    if (!groupNameInput.trim()) {
      Alert.alert('Error', 'Please enter a group name');
      return;
    }

    const code = generateRandomCode();
    try {
      await set(ref(db, `groups/${code}`), {
        name: groupNameInput,
        members: { [userId]: username },
      });
      Alert.alert('Success', `Group created with code: ${code}`);
      setGroupNameInput('');
      setCreateModalVisible(false);
    } catch (error) {
      Alert.alert('Error', 'Failed to create group');
      console.error(error);
    }
  };

  const handleJoinGroup = async () => {
    const code = joinCodeInput.toUpperCase().trim();
    if (!code) {
      Alert.alert('Error', 'Please enter a code');
      return;
    }

    try {
      // Check if group exists
      const groupRef = ref(db, `groups/${code}`);
      const snapshot = await get(groupRef);

      if (!snapshot.exists()) {
        Alert.alert('Error', 'Group not found');
        return;
      }

      // Add userId to the group's members with username as the value
      await update(ref(db, `groups/${code}/members`), { [userId]: username });
      Alert.alert('Success', 'Joined group successfully!');
      setJoinCodeInput('');
      setJoinModalVisible(false);
    } catch (error) {
      Alert.alert('Error', 'Failed to join group');
      console.error(error);
    }
  };

  return (
    <>
      <ScrollView style={[styles.container, { backgroundColor: colors.background }]} showsVerticalScrollIndicator={false}>
        <ThemedView style={[styles.header, { backgroundColor: colors.headerBackground, borderBottomColor: colors.borderColor }]}>
          <ThemedText type="subtitle" style={[styles.headerTitle, { color: colors.textPrimary }]}>
            Groups
          </ThemedText>
        </ThemedView>

        {/* Action Buttons */}
        <View style={styles.buttonContainer}>
          <TouchableOpacity
            style={[styles.primaryButton, { backgroundColor: colors.primaryAccent, borderRadius }]}
            onPress={() => setCreateModalVisible(true)}
            activeOpacity={0.8}
          >
            <Text style={[styles.buttonText, { color: appTheme === 'kitty' ? '#1a1a1a' : '#fff' }]}>Create Group</Text>
          </TouchableOpacity>
          <TouchableOpacity
            style={[styles.secondaryButton, { borderColor: colors.primaryAccent, borderRadius }]}
            onPress={() => setJoinModalVisible(true)}
            activeOpacity={0.8}
          >
            <Text style={[styles.buttonText, { color: colors.textPrimary }]}>Join Group</Text>
          </TouchableOpacity>
        </View>

        {/* My Squads Section */}
        <ThemedView style={[styles.squadsSection, { backgroundColor: colors.cardBackground, borderLeftColor: colors.borderColor }]}>
          <ThemedText type="subtitle" style={[styles.sectionTitle, { color: colors.textPrimary }]}>
            My Squads
          </ThemedText>

          <View style={styles.squadsGrid}>
            {myGroups.length === 0 ? (
              <Text style={[styles.noGroupsText, { color: colors.textSecondary }]}>
                No groups yet. Create or join one!
              </Text>
            ) : (
              myGroups.map((group) => (
                <TouchableOpacity
                  key={group.code}
                  onPress={() => router.push({ pathname: '/group/[id]', params: { id: group.id } })}
                  activeOpacity={0.7}
                >
                  <ThemedView style={[styles.squadCard, { backgroundColor: colors.background, borderLeftColor: colors.primaryAccent, borderRadius }]}>
                    <View style={styles.squadContent}>
                      <Text style={[styles.squadName, { color: colors.textPrimary }]}>{group.name}</Text>
                      <Text style={[styles.squadCode, { color: colors.primaryAccent }]}>Code: {group.code}</Text>
                      <View style={[styles.membersBadge, { backgroundColor: colors.primaryAccent }]}>
                        <Text style={[styles.membersText, { color: appTheme === 'kitty' ? '#1a1a1a' : '#fff' }]}>
                          {group.members} members
                        </Text>
                      </View>
                    </View>
                    <View style={styles.squadArrow}>
                      <Text style={[styles.arrowText, { color: colors.primaryAccent }]}>›</Text>
                    </View>
                  </ThemedView>
                </TouchableOpacity>
              ))
            )}
          </View>
        </ThemedView>

        {/* Global Rankings Section */}
        <ThemedView style={[styles.leaderboardSection, { backgroundColor: colors.cardBackground, borderLeftColor: colors.borderColor }]}>
          <ThemedText type="subtitle" style={[styles.sectionTitle, { color: colors.textPrimary }]}>
            Global Rankings
          </ThemedText>

          <View style={[styles.leaderboardHeader, { borderBottomColor: colors.borderColor }]}>
            <Text style={[styles.headerRank, { color: colors.textSecondary }]}>Rank</Text>
            <Text style={[styles.headerName, { color: colors.textSecondary }]}>Name</Text>
            <Text style={[styles.headerScore, { color: colors.textSecondary }]}>Score</Text>
          </View>

          {leaderboardData.length === 0 ? (
            <Text style={[styles.noDataText, { color: colors.textSecondary }]}>Loading leaderboard...</Text>
          ) : (
            leaderboardData.map((entry) => (
              <View key={entry.rank} style={[styles.leaderboardRow, { backgroundColor: colors.background }]}>
                <View style={[styles.rankBadge, { backgroundColor: colors.primaryAccent }]}>
                  <Text style={[styles.rankText, { color: appTheme === 'kitty' ? '#1a1a1a' : '#fff' }]}>{entry.rank}</Text>
                </View>
                <Text style={[styles.playerName, { color: colors.textPrimary }]}>{entry.name}</Text>
                <Text style={[styles.playerScore, { color: colors.primaryAccent }]}>
                  {entry.score.toLocaleString()}
                </Text>
              </View>
            ))
          )}
        </ThemedView>

        <View style={styles.padding} />
      </ScrollView>

      {/* Create Group Modal */}
      <Modal
        transparent
        visible={createModalVisible}
        animationType="fade"
        onRequestClose={() => setCreateModalVisible(false)}
      >
        <View style={styles.modalOverlay}>
          <View style={[styles.modalContent, { backgroundColor: colors.cardBackground, borderLeftColor: colors.borderColor }]}>
            <Text style={[styles.modalTitle, { color: colors.textPrimary }]}>Create a New Group</Text>
            <TextInput
              style={[styles.modalInput, { backgroundColor: colors.background, borderColor: colors.primaryAccent, color: colors.textPrimary }]}
              placeholder="Enter group name"
              placeholderTextColor={colors.textSecondary}
              value={groupNameInput}
              onChangeText={setGroupNameInput}
            />
            <View style={styles.modalButtonContainer}>
              <TouchableOpacity
                style={[styles.modalCancelButton, { borderColor: colors.primaryAccent, borderRadius }]}
                onPress={() => {
                  setCreateModalVisible(false);
                  setGroupNameInput('');
                }}
              >
                <Text style={[styles.modalButtonText, { color: colors.textPrimary }]}>Cancel</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={[styles.modalSubmitButton, { backgroundColor: colors.primaryAccent, borderRadius }]}
                onPress={handleCreateGroup}
              >
                <Text style={[styles.modalButtonText, { color: appTheme === 'kitty' ? '#1a1a1a' : '#fff' }]}>Create</Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>

      {/* Join Group Modal */}
      <Modal
        transparent
        visible={joinModalVisible}
        animationType="fade"
        onRequestClose={() => setJoinModalVisible(false)}
      >
        <View style={styles.modalOverlay}>
          <View style={[styles.modalContent, { backgroundColor: colors.cardBackground, borderLeftColor: colors.borderColor }]}>
            <Text style={[styles.modalTitle, { color: colors.textPrimary }]}>Join a Group</Text>
            <TextInput
              style={[styles.modalInput, { backgroundColor: colors.background, borderColor: colors.primaryAccent, color: colors.textPrimary }]}
              placeholder="Enter 6-character code"
              placeholderTextColor={colors.textSecondary}
              value={joinCodeInput}
              onChangeText={(text) => setJoinCodeInput(text.toUpperCase())}
              maxLength={6}
              autoCapitalize="characters"
            />
            <View style={styles.modalButtonContainer}>
              <TouchableOpacity
                style={[styles.modalCancelButton, { borderColor: colors.primaryAccent, borderRadius }]}
                onPress={() => {
                  setJoinModalVisible(false);
                  setJoinCodeInput('');
                }}
              >
                <Text style={[styles.modalButtonText, { color: colors.textPrimary }]}>Cancel</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={[styles.modalSubmitButton, { backgroundColor: colors.primaryAccent, borderRadius }]}
                onPress={handleJoinGroup}
              >
                <Text style={[styles.modalButtonText, { color: appTheme === 'kitty' ? '#1a1a1a' : '#fff' }]}>Join</Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>
    </>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  header: {
    paddingVertical: 24,
    paddingHorizontal: 16,
    alignItems: 'center',
    borderBottomWidth: 2,
    marginBottom: 20,
  },
  headerTitle: {
    fontSize: 28,
    fontWeight: 'bold',
  },
  // Action Buttons
  buttonContainer: {
    flexDirection: 'row',
    marginHorizontal: 16,
    marginBottom: 28,
    gap: 12,
  },
  primaryButton: {
    flex: 1,
    paddingVertical: 14,
    paddingHorizontal: 16,
    borderRadius: 10,
    justifyContent: 'center',
    alignItems: 'center',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.3,
    shadowRadius: 8,
    elevation: 8,
  },
  secondaryButton: {
    flex: 1,
    paddingVertical: 14,
    paddingHorizontal: 16,
    borderRadius: 10,
    justifyContent: 'center',
    alignItems: 'center',
    borderWidth: 2,
  },
  buttonText: {
    fontSize: 16,
    fontWeight: 'bold',
  },
  // My Squads Section
  squadsSection: {
    marginHorizontal: 16,
    marginBottom: 28,
    borderRadius: 12,
    padding: 16,
    borderLeftWidth: 4,
  },
  sectionTitle: {
    marginBottom: 16,
    fontSize: 18,
    fontWeight: 'bold',
  },
  squadsGrid: {
    gap: 0,
  },
  squadCard: {
    borderRadius: 10,
    padding: 16,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    borderLeftWidth: 3,
    marginBottom: 12,
  },
  squadContent: {
    flex: 1,
  },
  squadName: {
    fontSize: 16,
    fontWeight: '600',
    marginBottom: 8,
  },
  squadCode: {
    fontSize: 12,
    fontWeight: '600',
    marginBottom: 8,
    letterSpacing: 1,
  },
  membersBadge: {
    borderRadius: 6,
    paddingVertical: 4,
    paddingHorizontal: 10,
    alignSelf: 'flex-start',
  },
  membersText: {
    fontSize: 12,
    fontWeight: '600',
  },
  squadArrow: {
    marginLeft: 12,
  },
  arrowText: {
    fontSize: 24,
    fontWeight: '300',
  },
  noGroupsText: {
    fontSize: 14,
    textAlign: 'center',
    paddingVertical: 20,
  },
  // Global Rankings Section
  leaderboardSection: {
    marginHorizontal: 16,
    marginBottom: 24,
    borderRadius: 12,
    padding: 16,
    borderLeftWidth: 4,
  },
  leaderboardHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 12,
    paddingHorizontal: 12,
    marginBottom: 12,
    borderBottomWidth: 1,
  },
  headerRank: {
    fontSize: 12,
    fontWeight: '600',
    width: 50,
  },
  headerName: {
    fontSize: 12,
    fontWeight: '600',
    flex: 1,
  },
  headerScore: {
    fontSize: 12,
    fontWeight: '600',
    textAlign: 'right',
    width: 80,
  },
  leaderboardRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 12,
    paddingHorizontal: 12,
    marginBottom: 8,
    borderRadius: 8,
  },
  rankBadge: {
    width: 40,
    height: 40,
    borderRadius: 20,
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 12,
  },
  rankText: {
    fontWeight: 'bold',
    fontSize: 16,
  },
  playerName: {
    flex: 1,
    fontSize: 16,
    fontWeight: '500',
  },
  playerScore: {
    fontSize: 16,
    fontWeight: 'bold',
    textAlign: 'right',
    width: 80,
  },
  noDataText: {
    fontSize: 14,
    textAlign: 'center',
    paddingVertical: 20,
  },
  // Modal Styles
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.8)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  modalContent: {
    borderRadius: 16,
    paddingHorizontal: 24,
    paddingVertical: 28,
    width: '85%',
    borderLeftWidth: 4,
  },
  modalTitle: {
    fontSize: 20,
    fontWeight: '700',
    marginBottom: 20,
    textAlign: 'center',
  },
  modalInput: {
    borderWidth: 2,
    borderRadius: 10,
    paddingHorizontal: 16,
    paddingVertical: 12,
    fontSize: 16,
    marginBottom: 20,
  },
  modalButtonContainer: {
    flexDirection: 'row',
    gap: 12,
  },
  modalCancelButton: {
    flex: 1,
    borderWidth: 2,
    paddingVertical: 12,
    borderRadius: 10,
    alignItems: 'center',
  },
  modalSubmitButton: {
    flex: 1,
    paddingVertical: 12,
    borderRadius: 10,
    alignItems: 'center',
  },
  modalButtonText: {
    fontSize: 16,
    fontWeight: 'bold',
  },
  padding: {
    height: 20,
  },
});
