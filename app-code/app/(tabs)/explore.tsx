import { useState, useEffect } from 'react';
import { StyleSheet, ScrollView, View, TouchableOpacity, Text, TextInput } from 'react-native';
// @ts-ignore
import AsyncStorage from '@react-native-async-storage/async-storage';
import { ThemedView } from '@/components/themed-view';
import { ThemedText } from '@/components/themed-text';
import { EmptyState } from '@/components/empty-state';
import { useHapticFeedback } from '@/hooks/use-haptic-feedback';
import { useToast } from '@/components/toast-provider';
import { useTheme } from '../ThemeContext';
import { themeConfig } from '../themeConfig';

interface Goal {
  id: string;
  title: string;
  completed: boolean;
}

const STORAGE_KEY = 'workoutGoals';

export default function WorkoutPlanScreen() {
  const [goals, setGoals] = useState<Goal[]>([]);
  const [newGoalInput, setNewGoalInput] = useState('');
  const { appTheme } = useTheme();
  const colors = themeConfig[appTheme];
  const borderRadius = appTheme === 'kitty' ? 25 : 12;
  const { trigger: hapticFeedback } = useHapticFeedback();
  const { showToast } = useToast();

  // Load goals from AsyncStorage on mount
  useEffect(() => {
    loadGoals();
  }, []);

  // Save goals to AsyncStorage whenever they change
  useEffect(() => {
    saveGoals();
  }, [goals]);

  const loadGoals = async () => {
    try {
      const savedGoals = await AsyncStorage.getItem(STORAGE_KEY);
      if (savedGoals) {
        setGoals(JSON.parse(savedGoals));
      }
    } catch (error) {
      console.error('Error loading goals:', error);
    }
  };

  const saveGoals = async () => {
    try {
      await AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(goals));
    } catch (error) {
      console.error('Error saving goals:', error);
    }
  };

  const addGoal = () => {
    if (newGoalInput.trim() === '') {
      showToast('Please enter a goal', 'info');
      return;
    }

    hapticFeedback('light');

    const newGoal: Goal = {
      id: Date.now().toString(),
      title: newGoalInput,
      completed: false,
    };

    setGoals([newGoal, ...goals]);
    setNewGoalInput('');
    showToast('Goal added! 🎯', 'success');
  };

  const toggleGoalCompletion = (id: string) => {
    hapticFeedback('light');
    const goal = goals.find(g => g.id === id);
    setGoals(
      goals.map((g) =>
        g.id === id ? { ...g, completed: !g.completed } : g
      )
    );
    if (goal && !goal.completed) {
      showToast('Goal completed! 🎉', 'success');
    }
  };

  const deleteGoal = (id: string) => {
    hapticFeedback('medium');
    setGoals(goals.filter((goal) => goal.id !== id));
    showToast('Goal removed', 'info');
  };

  const handleKeyPress = (e: any) => {
    if (e.nativeEvent.key === 'Enter') {
      addGoal();
    }
  };

  return (
    <ScrollView style={[styles.container, { backgroundColor: colors.background }]} showsVerticalScrollIndicator={false}>
      <ThemedView style={[styles.header, { backgroundColor: colors.headerBackground, borderBottomColor: colors.borderColor }]}>
        <ThemedText type="subtitle" style={[styles.headerTitle, { color: colors.textPrimary }]}>
          Daily Plan
        </ThemedText>
      </ThemedView>

      <View style={[styles.inputSection, { backgroundColor: colors.cardBackground, borderLeftColor: colors.borderColor }]}>
        <TextInput
          style={[styles.input, { backgroundColor: colors.background, borderColor: colors.borderColor, color: colors.textPrimary }]}
          placeholder="Add a new goal (e.g., 50 pushups)"
          placeholderTextColor={colors.textSecondary}
          value={newGoalInput}
          onChangeText={setNewGoalInput}
          onSubmitEditing={addGoal}
          returnKeyType="done"
        />
        <TouchableOpacity style={[styles.addButton, { backgroundColor: colors.primaryAccent, borderRadius }]} onPress={addGoal}>
          <Text style={[styles.addButtonText, { color: appTheme === 'kitty' ? '#1a1a1a' : '#fff' }]}>Add Goal</Text>
        </TouchableOpacity>
      </View>

      <View style={styles.goalsList}>
        {goals.length === 0 ? (
          <EmptyState
            icon="checkbox-outline"
            title="No Goals Yet"
            description="Create a daily plan to stay motivated and track your progress!"
            onRefresh={() => {
              hapticFeedback('light');
              // Goals screen doesn't need to refresh from server, but this is here for UX consistency
            }}
            refreshButtonText="Done"
            style={{ paddingTop: 40 }}
          />
        ) : (
          goals.map((goal) => (
            <TouchableOpacity
              key={goal.id}
              style={[styles.goalCard, { backgroundColor: colors.cardBackground, borderLeftColor: colors.borderColor, borderRadius }]}
              onPress={() => toggleGoalCompletion(goal.id)}
            >
              <View style={styles.goalContent}>
                <Text
                  style={[
                    styles.goalTitle,
                    { color: colors.textPrimary },
                    goal.completed && { color: colors.textSecondary, textDecorationLine: 'line-through' },
                  ]}
                >
                  {goal.title}
                </Text>
              </View>
              <TouchableOpacity
                style={styles.deleteButton}
                onPress={() => deleteGoal(goal.id)}
                hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
              >
                <Text style={[styles.deleteButtonText, { color: colors.primaryAccent }]}>✕</Text>
              </TouchableOpacity>
            </TouchableOpacity>
          ))
        )}
      </View>
    </ScrollView>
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
  inputSection: {
    marginHorizontal: 16,
    marginBottom: 24,
    borderRadius: 12,
    padding: 16,
    borderLeftWidth: 4,
  },
  input: {
    borderWidth: 1,
    borderRadius: 8,
    paddingHorizontal: 12,
    paddingVertical: 12,
    fontSize: 16,
    marginBottom: 12,
  },
  addButton: {
    paddingVertical: 12,
    borderRadius: 8,
    alignItems: 'center',
    justifyContent: 'center',
  },
  addButtonText: {
    fontSize: 16,
    fontWeight: 'bold',
  },
  goalsList: {
    marginHorizontal: 16,
    marginBottom: 24,
  },
  emptyState: {
    borderRadius: 12,
    padding: 40,
    borderLeftWidth: 4,
    justifyContent: 'center',
    alignItems: 'center',
  },
  emptyStateText: {
    fontSize: 16,
    textAlign: 'center',
  },
  goalCard: {
    borderRadius: 12,
    paddingHorizontal: 16,
    paddingVertical: 14,
    marginBottom: 12,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    borderLeftWidth: 4,
  },
  goalContent: {
    flex: 1,
  },
  goalTitle: {
    fontSize: 16,
    fontWeight: '500',
  },
  goalTitleCompleted: {
    textDecorationLine: 'line-through',
  },
  deleteButton: {
    paddingHorizontal: 8,
    paddingVertical: 4,
  },
  deleteButtonText: {
    fontSize: 20,
    fontWeight: 'bold',
  },
});
