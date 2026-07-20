import { useState, useEffect, useCallback } from 'react';
import { StyleSheet, ScrollView, View, TouchableOpacity, Text, TextInput, Alert } from 'react-native';
import { Link, useFocusEffect } from 'expo-router';
import { ThemedView } from '@/components/themed-view';
import { ThemedText } from '@/components/themed-text';
import { db } from '@/firebaseConfig';
import { ref, set, get } from 'firebase/database';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { useHapticFeedback } from '@/hooks/use-haptic-feedback';
import { useToast } from '@/components/toast-provider';
import { useTheme } from '../ThemeContext';
import { themeConfig } from '../themeConfig';

interface WorkoutSession {
  id: string;
  time: string;
  duration: number;
  pushUps: number;
  pullUps: number;
  squats: number;
  totalPoints: number;
}

export default function HomeScreen() {
  const [isTracking, setIsTracking] = useState(false);
  const [secondsElapsed, setSecondsElapsed] = useState(0);
  const [pushUps, setPushUps] = useState('');
  const [pullUps, setPullUps] = useState('');
  const [squats, setSquats] = useState('');
  const [sessions, setSessions] = useState<WorkoutSession[]>([]);
  const [totalScore, setTotalScore] = useState(0);
  const [username, setUsername] = useState('');
  const [userId, setUserId] = useState('');
  const [streak, setStreak] = useState(0);
  const { appTheme, setAppTheme } = useTheme();
  const { trigger: hapticFeedback } = useHapticFeedback();
  const { showToast } = useToast();
  const colors = themeConfig[appTheme];
  const borderRadius = appTheme === 'kitty' ? 25 : 12;

  // Load username, userId, and streak from AsyncStorage on screen focus
  useFocusEffect(
    useCallback(() => {
      const loadUsernameAndUserId = async () => {
        try {
          const savedUsername = await AsyncStorage.getItem('athleteName');
          let savedUserId = await AsyncStorage.getItem('userId');
          const savedStreak = await AsyncStorage.getItem('streak');
          
          // Generate a new userId if it doesn't exist
          if (!savedUserId) {
            savedUserId = Date.now().toString();
            await AsyncStorage.setItem('userId', savedUserId);
          }
          
          if (savedUsername) {
            setUsername(savedUsername);
          }
          setUserId(savedUserId);
          
          if (savedStreak) {
            setStreak(parseInt(savedStreak, 10));
          }
        } catch (error) {
          console.error('Error loading username, userId, or streak:', error);
        }
      };
      loadUsernameAndUserId();
    }, [])
  );

  // Save username to AsyncStorage when it changes
  const handleUsernameChange = async (newUsername: string) => {
    setUsername(newUsername);
    try {
      await AsyncStorage.setItem('athleteName', newUsername);
    } catch (error) {
      console.error('Error saving username:', error);
    }
  };

  useEffect(() => {
    let interval: number;
    if (isTracking) {
      interval = setInterval(() => {
        setSecondsElapsed((prev) => prev + 1);
      }, 1000);
    }
    return () => {
      if (interval) clearInterval(interval);
    };
  }, [isTracking]);

  const formatTime = (seconds: number): string => {
    const minutes = Math.floor(seconds / 60);
    const remainingSeconds = seconds % 60;
    return `${minutes.toString().padStart(2, '0')}:${remainingSeconds
      .toString()
      .padStart(2, '0')}`;
  };

  const calculatePoints = (pushUpsVal: number, pullUpsVal: number, squatsVal: number): number => {
    return Math.round((pushUpsVal * 1 + pullUpsVal * 2 + squatsVal * 0.2) * 10) / 10;
  };

  const getCurrentTime = (): string => {
    const now = new Date();
    return now.toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit', second: '2-digit' });
  };

  const handleThemeChange = (theme: string) => {
    setAppTheme(theme as any);
    hapticFeedback('light');
    showToast(`Theme changed to ${theme}!`, 'info');
  };

  const handleStartWorkout = () => {
    hapticFeedback('medium');
    setIsTracking(true);
    showToast('Workout started! 💪', 'success');
  };

  const handleStopAndSave = async () => {
    // Validate that username is not empty
    if (!username || username.trim() === '') {
      showToast('Please enter your athlete name', 'error');
      hapticFeedback('error');
      return;
    }

    // Check username registry for uniqueness
    try {
      const usernameRef = ref(db, `usernames/${username.toLowerCase()}`);
      const usernameSnapshot = await get(usernameRef);

      // If username is taken by someone else, block the save
      if (usernameSnapshot.exists()) {
        const ownerId = usernameSnapshot.val();
        if (ownerId !== userId) {
          showToast('That username is already taken. Choose another.', 'warning');
          hapticFeedback('warning');
          return;
        }
      }
    } catch (error) {
      console.error('Error checking username registry:', error);
      showToast('Failed to verify username availability', 'error');
      hapticFeedback('error');
      return;
    }

    const pushUpsVal = parseInt(pushUps) || 0;
    const pullUpsVal = parseInt(pullUps) || 0;
    const squatsVal = parseInt(squats) || 0;
    const sessionPoints = calculatePoints(pushUpsVal, pullUpsVal, squatsVal);

    const newSession: WorkoutSession = {
      id: Date.now().toString(),
      time: getCurrentTime(),
      duration: secondsElapsed,
      pushUps: pushUpsVal,
      pullUps: pullUpsVal,
      squats: squatsVal,
      totalPoints: sessionPoints,
    };

    // Update local timeline
    setSessions([newSession, ...sessions]);
    const newTotalScore = totalScore + sessionPoints;
    setTotalScore(newTotalScore);

    // Update Firebase Realtime Database with userId as key (name stored as display name)
    try {
      // Claim the username in the registry
      await set(ref(db, `usernames/${username.toLowerCase()}`), userId);
      
      // Save the workout data
      await set(ref(db, `users/${userId}`), { name: username, score: newTotalScore });
      console.log(`Score updated for ${username} (ID: ${userId}):`, newTotalScore);
      
      // Increment streak and save to AsyncStorage
      const newStreak = streak + 1;
      setStreak(newStreak);
      await AsyncStorage.setItem('streak', newStreak.toString());
      
      showToast(`Great session! +${sessionPoints} points 🔥 Streak: ${newStreak} days!`, 'success');
      hapticFeedback('success');
    } catch (error) {
      console.error('Error updating Firebase:', error);
      showToast('Failed to save workout', 'error');
      hapticFeedback('error');
    }

    setIsTracking(false);
    setSecondsElapsed(0);
    setPushUps('');
    setPullUps('');
    setSquats('');
  };

  return (
    <ScrollView style={[styles.container, { backgroundColor: colors.background }]} showsVerticalScrollIndicator={false}>
      {!isTracking ? (
        // Home Timeline View
        <View style={styles.timelineContainer}>
          <ThemedView style={[styles.timelineHeader, { backgroundColor: colors.headerBackground, borderBottomColor: colors.borderColor }]}>
            <ThemedText type="subtitle" style={[styles.timelineTitle, { color: colors.textPrimary }]}>
              Home Timeline
            </ThemedText>
            
            {/* Username Input */}
            <TextInput
              style={[styles.usernameInput, { backgroundColor: colors.cardBackground, borderColor: colors.borderColor, color: colors.textPrimary }]}
              placeholder="Enter your athlete name"
              placeholderTextColor={colors.textSecondary}
              value={username}
              onChangeText={handleUsernameChange}
            />
            
            {/* Theme Switcher */}
            <View style={styles.themeSwitcherContainer}>
              <TouchableOpacity
                style={[styles.themeButton, appTheme === 'neon' && { backgroundColor: colors.primaryAccent, borderColor: colors.primaryAccent }]}
                onPress={() => handleThemeChange('neon')}
              >
                <Text style={[styles.themeButtonText, appTheme === 'neon' && { color: '#0a0a0a', fontWeight: 'bold' }]}>Neon</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={[styles.themeButton, appTheme === 'spiderman' && { backgroundColor: colors.primaryAccent, borderColor: colors.primaryAccent }]}
                onPress={() => handleThemeChange('spiderman')}
              >
                <Text style={[styles.themeButtonText, appTheme === 'spiderman' && { color: '#fff', fontWeight: 'bold' }]}>🕸️</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={[styles.themeButton, appTheme === 'kitty' && { backgroundColor: colors.primaryAccent, borderColor: colors.primaryAccent }]}
                onPress={() => handleThemeChange('kitty')}
              >
                <Text style={[styles.themeButtonText, appTheme === 'kitty' && { color: '#fff', fontWeight: 'bold' }]}>🎀</Text>
              </TouchableOpacity>
            </View>
            
            <View style={[styles.streakBadge, { backgroundColor: appTheme === 'kitty' ? '#FFB6D9' : '#2a1810', borderColor: colors.borderColor, shadowColor: colors.primaryAccent }]}>
              <Text style={[styles.streakBadgeText, { color: colors.primaryAccent }]}>🔥 {streak} Day Streak</Text>
            </View>
          </ThemedView>

          <View style={styles.sessionsScrollContainer}>
            {sessions.length === 0 ? (
              <ThemedView style={[styles.placeholderSection, { backgroundColor: colors.cardBackground, borderLeftColor: colors.borderColor }]}>
                <Text style={[styles.placeholderText, { color: colors.textSecondary }]}>No workouts logged today. Hit Play to start!</Text>
              </ThemedView>
            ) : (
              <View style={styles.sessionsList}>
                {sessions.map((session) => (
                  <ThemedView key={session.id} style={[styles.sessionCard, { backgroundColor: colors.cardBackground, borderLeftColor: colors.borderColor }]}>
                    <View style={styles.sessionCardHeader}>
                      <Text style={[styles.sessionTime, { color: colors.textPrimary }]}>{session.time}</Text>
                      <Text style={[styles.sessionPoints, { color: colors.primaryAccent }]}>{session.totalPoints.toFixed(1)} pts</Text>
                    </View>
                    <View style={styles.sessionCardDuration}>
                      <Text style={[styles.sessionDurationLabel, { color: colors.textSecondary }]}>Duration:</Text>
                      <Text style={[styles.sessionDurationValue, { color: colors.textPrimary }]}>{formatTime(session.duration)}</Text>
                    </View>
                    <View style={styles.sessionCardReps}>
                      <Text style={[styles.sessionRepBreakdown, { color: colors.textSecondary }]}>
                        {session.pushUps} Push / {session.pullUps} Pull / {session.squats} Squat
                      </Text>
                    </View>
                  </ThemedView>
                ))}
              </View>
            )}
          </View>

          <View style={styles.actionButtonsContainer}>
            <TouchableOpacity
              style={[styles.offlineButton, { backgroundColor: colors.primaryAccent, borderColor: colors.primaryAccent, shadowColor: colors.primaryAccent, borderRadius }]}
              onPress={handleStartWorkout}
            >
              <Text style={[styles.offlineButtonText, { color: appTheme === 'kitty' ? '#1a1a1a' : '#fff' }]}>Offline Record ⏱️</Text>
            </TouchableOpacity>

            <Link href={'/AiTrackerScreen' as any} asChild>
              <TouchableOpacity style={[styles.aiButton, { backgroundColor: appTheme === 'neon' ? '#00ff41' : colors.secondaryAccent, borderColor: appTheme === 'neon' ? '#00ff41' : colors.secondaryAccent, shadowColor: appTheme === 'neon' ? '#00ff41' : colors.secondaryAccent, borderRadius }]}>
                <Text style={[styles.aiButtonText, { color: appTheme === 'kitty' ? '#1a1a1a' : appTheme === 'spiderman' ? '#fff' : '#000' }]}>AI Online Record 📷</Text>
              </TouchableOpacity>
            </Link>
          </View>
        </View>
      ) : (
        // Workout in Progress View
        <View style={styles.workoutContainer}>
          <ThemedView style={[styles.workoutHeader, { backgroundColor: colors.headerBackground, borderBottomColor: colors.borderColor }]}>
            <ThemedText type="subtitle" style={[styles.workoutTitle, { color: colors.textPrimary }]}>
              Workout in Progress
            </ThemedText>
          </ThemedView>

          <View style={[styles.timerSection, { backgroundColor: colors.cardBackground, borderLeftColor: colors.borderColor, borderRadius }]}>
            <Text style={[styles.timerDisplay, { color: colors.primaryAccent }]}>{formatTime(secondsElapsed)}</Text>
          </View>

          <ThemedView style={[styles.workoutInputSection, { backgroundColor: colors.cardBackground, borderLeftColor: colors.borderColor, borderRadius }]}>
            <ThemedText type="subtitle" style={[styles.workoutSectionTitle, { color: colors.textPrimary }]}>
              Log Reps
            </ThemedText>

            <View style={styles.inputGroup}>
              <ThemedText style={[styles.label, { color: colors.textPrimary }]}>Push Ups</ThemedText>
              <TextInput
                style={[styles.input, { backgroundColor: colors.background, borderColor: colors.borderColor, color: colors.textPrimary, borderRadius }]}
                placeholder="0"
                keyboardType="number-pad"
                value={pushUps}
                onChangeText={setPushUps}
                placeholderTextColor={colors.textSecondary}
              />
              <ThemedText style={[styles.points, { color: colors.textSecondary }]}>1 pt each</ThemedText>
            </View>

            <View style={styles.inputGroup}>
              <ThemedText style={[styles.label, { color: colors.textPrimary }]}>Pull Ups</ThemedText>
              <TextInput
                style={[styles.input, { backgroundColor: colors.background, borderColor: colors.borderColor, color: colors.textPrimary, borderRadius }]}
                placeholder="0"
                keyboardType="number-pad"
                value={pullUps}
                onChangeText={setPullUps}
                placeholderTextColor={colors.textSecondary}
              />
              <ThemedText style={[styles.points, { color: colors.textSecondary }]}>2 pts each</ThemedText>
            </View>

            <View style={styles.inputGroup}>
              <ThemedText style={[styles.label, { color: colors.textPrimary }]}>Squats</ThemedText>
              <TextInput
                style={[styles.input, { backgroundColor: colors.background, borderColor: colors.borderColor, color: colors.textPrimary, borderRadius }]}
                placeholder="0"
                keyboardType="number-pad"
                value={squats}
                onChangeText={setSquats}
                placeholderTextColor={colors.textSecondary}
              />
              <ThemedText style={[styles.points, { color: colors.textSecondary }]}>0.2 pts each</ThemedText>
            </View>
          </ThemedView>

          <View style={styles.stopButtonContainer}>
            <TouchableOpacity
              style={[styles.stopSaveButton, { backgroundColor: colors.primaryAccent, borderRadius }]}
              onPress={handleStopAndSave}
            >
              <Text style={[styles.stopSaveButtonText, { color: appTheme === 'kitty' ? '#1a1a1a' : '#fff' }]}>Stop & Save</Text>
            </TouchableOpacity>
          </View>
        </View>
      )}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  usernameSection: {
    marginHorizontal: 16,
    marginVertical: 16,
  },
  usernameInput: {
    borderWidth: 2,
    borderRadius: 10,
    paddingHorizontal: 16,
    paddingVertical: 12,
    fontSize: 16,
    fontWeight: '600',
  },
  timelineContainer: {
    flex: 1,
  },
  timelineHeader: {
    paddingVertical: 24,
    paddingHorizontal: 16,
    alignItems: 'center',
    borderBottomWidth: 2,
    marginBottom: 20,
  },
  timelineTitle: {
    fontSize: 24,
    fontWeight: 'bold',
  },
  placeholderSection: {
    marginHorizontal: 16,
    marginBottom: 24,
    borderRadius: 12,
    padding: 40,
    borderLeftWidth: 4,
    justifyContent: 'center',
    alignItems: 'center',
  },
  placeholderText: {
    fontSize: 16,
    textAlign: 'center',
  },
  startButtonContainer: {
    paddingHorizontal: 16,
    paddingVertical: 20,
    justifyContent: 'flex-end',
  },
  aiTrackerButtonContainer: {
    paddingHorizontal: 16,
    paddingVertical: 12,
    justifyContent: 'center',
  },
  aiTrackerButton: {
    paddingVertical: 18,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
    shadowOffset: { width: 0, height: 0 },
    shadowOpacity: 0.8,
    shadowRadius: 12,
    elevation: 10,
  },
  aiTrackerButtonText: {
    fontSize: 18,
    fontWeight: 'bold',
  },
  startWorkoutButton: {
    paddingVertical: 18,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  startWorkoutButtonText: {
    fontSize: 18,
    fontWeight: 'bold',
  },
  workoutContainer: {
    flex: 1,
  },
  workoutHeader: {
    paddingVertical: 24,
    paddingHorizontal: 16,
    alignItems: 'center',
    borderBottomWidth: 2,
    marginBottom: 20,
  },
  workoutTitle: {
    fontSize: 24,
    fontWeight: 'bold',
  },
  timerSection: {
    marginHorizontal: 16,
    marginBottom: 40,
    borderRadius: 12,
    padding: 40,
    borderLeftWidth: 4,
    justifyContent: 'center',
    alignItems: 'center',
  },
  timerDisplay: {
    fontSize: 80,
    fontWeight: 'bold',
    fontVariant: ['tabular-nums'],
  },
  workoutInputSection: {
    marginHorizontal: 16,
    marginBottom: 24,
    borderRadius: 12,
    padding: 16,
    borderLeftWidth: 4,
  },
  workoutSectionTitle: {
    marginBottom: 16,
    fontSize: 18,
  },
  inputGroup: {
    marginBottom: 16,
  },
  label: {
    marginBottom: 8,
    fontSize: 14,
    fontWeight: '600',
  },
  input: {
    borderWidth: 1,
    borderRadius: 8,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontSize: 16,
    marginBottom: 4,
  },
  points: {
    fontSize: 12,
  },
  stopButtonContainer: {
    paddingHorizontal: 16,
    paddingVertical: 20,
    justifyContent: 'flex-end',
  },
  stopSaveButton: {
    paddingVertical: 18,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  stopSaveButtonText: {
    fontSize: 18,
    fontWeight: 'bold',
  },
  sessionsScrollContainer: {
    flex: 1,
  },
  sessionsList: {
    marginHorizontal: 16,
    marginTop: 16,
    marginBottom: 24,
  },
  sessionCard: {
    borderRadius: 12,
    padding: 16,
    marginBottom: 12,
    borderLeftWidth: 4,
  },
  sessionCardHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 12,
  },
  sessionTime: {
    fontSize: 14,
    fontWeight: '600',
  },
  sessionPoints: {
    fontSize: 14,
    fontWeight: 'bold',
  },
  sessionCardDuration: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 10,
  },
  sessionDurationLabel: {
    fontSize: 13,
    marginRight: 8,
  },
  sessionDurationValue: {
    fontSize: 13,
    fontWeight: '600',
  },
  sessionCardReps: {
    marginTop: 8,
  },
  sessionRepBreakdown: {
    fontSize: 12,
  },
  actionButtonsContainer: {
    flexDirection: 'row',
    gap: 12,
    paddingHorizontal: 16,
    paddingVertical: 20,
    justifyContent: 'center',
    alignItems: 'center',
  },
  offlineButton: {
    flex: 1,
    paddingVertical: 18,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 2,
    shadowOffset: { width: 0, height: 0 },
    shadowOpacity: 0.6,
    shadowRadius: 16,
    elevation: 12,
  },
  offlineButtonText: {
    fontSize: 16,
    fontWeight: '700',
    letterSpacing: 0.5,
  },
  aiButton: {
    flex: 1,
    paddingVertical: 18,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 2,
    shadowOffset: { width: 0, height: 0 },
    shadowOpacity: 0.6,
    shadowRadius: 16,
    elevation: 12,
  },
  aiButtonText: {
    fontSize: 16,
    fontWeight: '700',
    letterSpacing: 0.5,
  },
  streakBadge: {
    marginTop: 16,
    borderRadius: 12,
    paddingVertical: 12,
    paddingHorizontal: 24,
    borderWidth: 2,
    shadowOffset: { width: 0, height: 0 },
    shadowOpacity: 0.7,
    shadowRadius: 16,
    elevation: 12,
  },
  streakBadgeText: {
    fontSize: 18,
    fontWeight: '900',
    letterSpacing: 1.2,
    textAlign: 'center',
  },
  themeSwitcherContainer: {
    flexDirection: 'row',
    gap: 10,
    marginVertical: 12,
    justifyContent: 'center',
  },
  themeButton: {
    paddingVertical: 8,
    paddingHorizontal: 14,
    borderRadius: 8,
    borderWidth: 2,
    borderColor: '#666',
  },
  themeButtonText: {
    fontSize: 13,
    fontWeight: '600',
    color: '#999',
  },
});
