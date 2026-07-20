import { useState, useEffect, useRef } from 'react';
import {
  StyleSheet,
  ScrollView,
  View,
  Text,
  TouchableOpacity,
  TextInput,
  ActivityIndicator,
  Image,
  Linking,
} from 'react-native';
import { useFocusEffect } from '@react-navigation/native';
import { ThemedView } from '@/components/themed-view';
import { ThemedText } from '@/components/themed-text';
import { db, auth } from '@/firebaseConfig';
import { ref, get, set, onValue } from 'firebase/database';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { signOut } from 'firebase/auth';
import * as ImagePicker from 'expo-image-picker';
import Ionicons from '@expo/vector-icons/Ionicons';
import { useHapticFeedback } from '@/hooks/use-haptic-feedback';
import { useToast } from '@/components/toast-provider';
import { useTheme } from '../ThemeContext';
import { themeConfig } from '../themeConfig';
import React from 'react';

export default function ProfileScreen() {
  const [name, setName] = useState('');
  const [bio, setBio] = useState('');
  const [avatar, setAvatar] = useState('');
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [theme, setTheme] = useState<'Dark' | 'Light' | 'System'>('Dark');
  const { appTheme } = useTheme();
  const { trigger: hapticFeedback } = useHapticFeedback();
  const { showToast } = useToast();
  const colors = themeConfig[appTheme];
  const borderRadius = appTheme === 'kitty' ? 25 : 12;
  const isMountedRef = useRef(true);

  // Track if component is mounted to prevent state updates after unmount
  useEffect(() => {
    isMountedRef.current = true;
    return () => {
      isMountedRef.current = false;
    };
  }, []);

  // Load theme preference
  useEffect(() => {
    const loadTheme = async () => {
      try {
        const savedTheme = await AsyncStorage.getItem('theme') as 'Dark' | 'Light' | 'System' | null;
        if (savedTheme && isMountedRef.current) {
          setTheme(savedTheme);
        }
      } catch (error) {
        console.error('Error loading theme:', error);
      }
    };
    loadTheme();
  }, []);

  // Load avatar from AsyncStorage on mount (fast, local cache)
  useEffect(() => {
    const loadAvatarFromCache = async () => {
      try {
        const cachedAvatar = await AsyncStorage.getItem('cachedAvatar');
        if (cachedAvatar && isMountedRef.current) {
          setAvatar(cachedAvatar);
        }
      } catch (error) {
        console.error('Error loading cached avatar:', error);
      }
    };
    loadAvatarFromCache();
  }, []);

  // Reload avatar when screen is focused (ensures latest image is shown)
  useFocusEffect(
    React.useCallback(() => {
      const reloadAvatarFromCache = async () => {
        try {
          const cachedAvatar = await AsyncStorage.getItem('cachedAvatar');
          if (cachedAvatar && isMountedRef.current) {
            setAvatar(cachedAvatar);
          }
        } catch (error) {
          console.error('Error reloading cached avatar on focus:', error);
        }
      };
      reloadAvatarFromCache();
    }, [])
  );

  // Load user profile from Firebase with real-time listener
  useEffect(() => {
    if (!auth.currentUser?.uid) {
      setLoading(false);
      return;
    }

    const userRef = ref(db, `users/${auth.currentUser.uid}`);
    
    const unsubscribe = onValue(
      userRef,
      (snapshot) => {
        try {
          if (snapshot.exists() && isMountedRef.current) {
            const userData = snapshot.val();
            setName(userData.name || '');
            setBio(userData.bio || '');
            // Only update avatar if Firebase has a value; preserve local cache if empty
            if (userData.avatar) {
              setAvatar(userData.avatar);
            }
          }
          if (isMountedRef.current) {
            setLoading(false);
          }
        } catch (error) {
          console.error('Error loading profile:', error);
          if (isMountedRef.current) {
            setLoading(false);
          }
        }
      },
      (error) => {
        console.error('Error listening to profile:', error);
        if (isMountedRef.current) {
          showToast('Failed to load profile', 'error');
          hapticFeedback('error');
          setLoading(false);
        }
      }
    );

    return () => unsubscribe();
  }, [auth.currentUser?.uid, showToast, hapticFeedback]);

  const handlePickImage = async () => {
    try {
      const result = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ImagePicker.MediaTypeOptions.Images,
        allowsEditing: true,
        aspect: [1, 1],
        quality: 0.1,
        base64: true,
      });

      if (!result.canceled && result.assets && result.assets[0].base64 && isMountedRef.current) {
        const base64Image = `data:image/jpeg;base64,${result.assets[0].base64}`;
        setAvatar(base64Image);
        // Cache avatar locally immediately for instant persistence
        try {
          await AsyncStorage.setItem('cachedAvatar', base64Image);
        } catch (cacheError) {
          console.error('Error caching avatar:', cacheError);
        }
        hapticFeedback('light');
        showToast('Photo updated! 📸', 'success');
      }
    } catch (error) {
      console.error('Error picking image:', error);
      showToast('Failed to pick image', 'error');
      hapticFeedback('error');
    }
  };

  const handleSaveProfile = async () => {
    if (!name.trim()) {
      showToast('Please enter your name', 'error');
      hapticFeedback('error');
      return;
    }

    setSaving(true);
    try {
      const userRef = ref(db, `users/${auth.currentUser?.uid}`);
      const snapshot = await get(userRef);
      const existingData = snapshot.val() || {};

      // Save to Firebase
      await set(userRef, {
        ...existingData,
        name: name.trim(),
        bio: bio.trim(),
        avatar: avatar,
      });

      // Cache avatar locally for instant persistence and offline access
      if (avatar) {
        try {
          await AsyncStorage.setItem('cachedAvatar', avatar);
        } catch (cacheError) {
          console.error('Error caching avatar during profile save:', cacheError);
        }
      }

      // Save athlete name to AsyncStorage for home screen
      await AsyncStorage.setItem('athleteName', name.trim());

      if (isMountedRef.current) {
        showToast('Profile updated successfully! ✅', 'success');
        hapticFeedback('success');
      }
    } catch (error) {
      console.error('Error saving profile:', error);
      if (isMountedRef.current) {
        showToast('Failed to save profile', 'error');
        hapticFeedback('error');
      }
    } finally {
      if (isMountedRef.current) {
        setSaving(false);
      }
    }
  };

  const handleThemeChange = async (selectedTheme: 'Dark' | 'Light' | 'System') => {
    try {
      if (isMountedRef.current) {
        setTheme(selectedTheme);
      }
      await AsyncStorage.setItem('theme', selectedTheme);
      hapticFeedback('light');
      if (isMountedRef.current) {
        showToast(`Theme changed to ${selectedTheme} mode`, 'info');
      }
    } catch (error) {
      console.error('Error saving theme:', error);
      if (isMountedRef.current) {
        showToast('Failed to save theme preference', 'error');
        hapticFeedback('error');
      }
    }
  };

  const handleSignOut = () => {
    if (!isMountedRef.current) return;
    showToast('Signing out...', 'info');
    hapticFeedback('light');
    setTimeout(async () => {
      try {
        await signOut(auth);
        console.log('User signed out successfully');
        if (isMountedRef.current) {
          showToast('Signed out! See you next time! 👋', 'success');
          hapticFeedback('success');
        }
      } catch (error) {
        console.error('Error signing out:', error);
        if (isMountedRef.current) {
          showToast('Failed to sign out. Please try again.', 'error');
          hapticFeedback('error');
        }
      }
    }, 300);
  };

  const handleSendFeedback = async () => {
    try {
      const email = 'negi61122@gmail.com';
      const subject = 'Fit RIRI App Feedback';
      const message = `mailto:${email}?subject=${encodeURIComponent(subject)}`;
      
      await Linking.openURL(message);
      hapticFeedback('light');
    } catch (error) {
      console.error('Error opening email:', error);
      showToast('Unable to open email app', 'error');
      hapticFeedback('error');
    }
  };

  if (loading) {
    return (
      <View style={[styles.container, { backgroundColor: colors.background }]}>
        <View style={styles.loadingContainer}>
          <ActivityIndicator size="large" color={colors.primaryAccent} />
        </View>
      </View>
    );
  }

  return (
    <ScrollView style={[styles.container, { backgroundColor: colors.background }]} showsVerticalScrollIndicator={false}>
      <ThemedView style={[styles.header, { backgroundColor: colors.headerBackground, borderBottomColor: colors.borderColor }]}>
        <ThemedText type="subtitle" style={[styles.headerTitle, { color: colors.textPrimary }]}>
          Profile
        </ThemedText>
      </ThemedView>

      {/* Avatar Section */}
      <View style={styles.avatarSection}>
        <TouchableOpacity
          style={styles.avatarContainer}
          onPress={handlePickImage}
          activeOpacity={0.7}
        >
          {avatar ? (
            <Image source={{ uri: avatar }} style={[styles.avatar, { borderColor: colors.borderColor }]} />
          ) : (
            <View style={[styles.avatar, styles.avatarPlaceholder, { backgroundColor: colors.cardBackground, borderColor: colors.borderColor }]}>
              <Ionicons name="person" size={60} color={colors.textPrimary} />
            </View>
          )}
          <View style={[styles.editBadge, { backgroundColor: colors.primaryAccent }]}>
            <Ionicons name="camera" size={16} color="#fff" />
          </View>
        </TouchableOpacity>
        <Text style={[styles.avatarHint, { color: colors.textSecondary }]}>Tap to change photo</Text>
      </View>

      {/* Form Section */}
      <ThemedView style={[styles.formSection, { backgroundColor: colors.cardBackground, borderLeftColor: colors.borderColor }]}>
        <View style={styles.inputGroup}>
          <ThemedText style={[styles.label, { color: colors.textPrimary }]}>Name</ThemedText>
          <TextInput
            style={[styles.input, { backgroundColor: colors.background, borderColor: colors.borderColor, color: colors.textPrimary }]}
            placeholder="Enter your name"
            placeholderTextColor={colors.textSecondary}
            value={name}
            onChangeText={setName}
            editable={!saving}
          />
        </View>

        <View style={styles.inputGroup}>
          <ThemedText style={[styles.label, { color: colors.textPrimary }]}>Bio</ThemedText>
          <TextInput
            style={[styles.input, styles.bioInput, { backgroundColor: colors.background, borderColor: colors.borderColor, color: colors.textPrimary }]}
            placeholder="Tell us about yourself..."
            placeholderTextColor={colors.textSecondary}
            value={bio}
            onChangeText={setBio}
            multiline
            numberOfLines={4}
            editable={!saving}
          />
        </View>

        {/* Appearance Section */}
        <View style={styles.appearanceSection}>
          <ThemedText style={[styles.label, { color: colors.textPrimary }]}>Appearance</ThemedText>
          <View style={styles.themeOptionsContainer}>
            <TouchableOpacity
              style={[
                styles.themeOption,
                { backgroundColor: colors.background, borderColor: theme === 'Dark' ? colors.primaryAccent : '#333' },
                theme === 'Dark' && { backgroundColor: appTheme === 'kitty' ? '#FFB6D9' : '#2a1810' },
              ]}
              onPress={() => handleThemeChange('Dark')}
              activeOpacity={0.7}
            >
              <Ionicons
                name="moon"
                size={24}
                color={theme === 'Dark' ? colors.primaryAccent : colors.textSecondary}
              />
              <ThemedText
                style={[
                  styles.themeOptionText,
                  { color: theme === 'Dark' ? colors.primaryAccent : colors.textSecondary },
                  theme === 'Dark' && { fontWeight: '700' },
                ]}
              >
                Dark
              </ThemedText>
            </TouchableOpacity>

            <TouchableOpacity
              style={[
                styles.themeOption,
                { backgroundColor: colors.background, borderColor: theme === 'Light' ? colors.primaryAccent : '#333' },
                theme === 'Light' && { backgroundColor: appTheme === 'kitty' ? '#FFB6D9' : '#2a1810' },
              ]}
              onPress={() => handleThemeChange('Light')}
              activeOpacity={0.7}
            >
              <Ionicons
                name="sunny"
                size={24}
                color={theme === 'Light' ? colors.primaryAccent : colors.textSecondary}
              />
              <ThemedText
                style={[
                  styles.themeOptionText,
                  { color: theme === 'Light' ? colors.primaryAccent : colors.textSecondary },
                  theme === 'Light' && { fontWeight: '700' },
                ]}
              >
                Light
              </ThemedText>
            </TouchableOpacity>

            <TouchableOpacity
              style={[
                styles.themeOption,
                { backgroundColor: colors.background, borderColor: theme === 'System' ? colors.primaryAccent : '#333' },
                theme === 'System' && { backgroundColor: appTheme === 'kitty' ? '#FFB6D9' : '#2a1810' },
              ]}
              onPress={() => handleThemeChange('System')}
              activeOpacity={0.7}
            >
              <Ionicons
                name="phone-portrait"
                size={24}
                color={theme === 'System' ? colors.primaryAccent : colors.textSecondary}
              />
              <ThemedText
                style={[
                  styles.themeOptionText,
                  { color: theme === 'System' ? colors.primaryAccent : colors.textSecondary },
                  theme === 'System' && { fontWeight: '700' },
                ]}
              >
                System
              </ThemedText>
            </TouchableOpacity>
          </View>
        </View>

        {/* Save Button */}
        <TouchableOpacity
          style={[styles.saveButton, { backgroundColor: colors.primaryAccent, borderRadius }, saving && styles.saveButtonDisabled]}
          onPress={handleSaveProfile}
          disabled={saving}
        >
          {saving ? (
            <ActivityIndicator color={appTheme === 'kitty' ? '#1a1a1a' : '#fff'} />
          ) : (
            <Text style={[styles.saveButtonText, { color: appTheme === 'kitty' ? '#1a1a1a' : '#fff' }]}>Save Profile</Text>
          )}
        </TouchableOpacity>
      </ThemedView>

      {/* Sign Out Section */}
      <View style={styles.signOutSection}>
        <TouchableOpacity
          style={[styles.signOutButton, { borderColor: colors.primaryAccent }]}
          onPress={handleSignOut}
        >
          <Text style={[styles.signOutButtonText, { color: colors.primaryAccent }]}>Sign Out</Text>
        </TouchableOpacity>
      </View>

      {/* Developer Feedback Section */}
      <View style={styles.feedbackSection}>
        <TouchableOpacity
          style={[styles.feedbackButton, { backgroundColor: colors.cardBackground, borderColor: colors.borderColor, shadowColor: colors.primaryAccent }]}
          onPress={handleSendFeedback}
          activeOpacity={0.8}
        >
          <Ionicons name="mail" size={20} color={colors.primaryAccent} />
          <Text style={[styles.feedbackButtonText, { color: colors.textPrimary }]}>Drop Feedback or Bug Reports</Text>
          <Ionicons name="chevron-forward" size={20} color={colors.primaryAccent} />
        </TouchableOpacity>
      </View>

      <View style={styles.paddingBottom} />
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#0a0a0a',
  },
  loadingContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    minHeight: 400,
  },
  header: {
    backgroundColor: '#1a1a1a',
    paddingVertical: 24,
    paddingHorizontal: 16,
    alignItems: 'center',
    borderBottomWidth: 2,
    borderBottomColor: '#ff6b35',
    marginBottom: 24,
  },
  headerTitle: {
    color: '#fff',
    fontSize: 28,
    fontWeight: 'bold',
  },
  avatarSection: {
    alignItems: 'center',
    marginBottom: 32,
  },
  avatarContainer: {
    position: 'relative',
    marginBottom: 12,
  },
  avatar: {
    width: 120,
    height: 120,
    borderRadius: 60,
    borderWidth: 3,
    borderColor: '#ff6b35',
  },
  avatarPlaceholder: {
    backgroundColor: '#1a1a1a',
    justifyContent: 'center',
    alignItems: 'center',
  },
  editBadge: {
    position: 'absolute',
    bottom: 0,
    right: 0,
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: '#ff6b35',
    justifyContent: 'center',
    alignItems: 'center',
    borderWidth: 3,
    borderColor: '#0a0a0a',
  },
  avatarHint: {
    color: '#999',
    fontSize: 12,
    fontStyle: 'italic',
  },
  formSection: {
    marginHorizontal: 16,
    backgroundColor: '#1a1a1a',
    borderRadius: 12,
    padding: 16,
    borderLeftWidth: 4,
    borderLeftColor: '#ff6b35',
    marginBottom: 24,
  },
  inputGroup: {
    marginBottom: 20,
  },
  label: {
    fontSize: 14,
    fontWeight: '600',
    color: '#fff',
    marginBottom: 8,
  },
  input: {
    backgroundColor: '#0a0a0a',
    borderWidth: 2,
    borderColor: '#ff6b35',
    borderRadius: 10,
    paddingHorizontal: 16,
    paddingVertical: 12,
    fontSize: 16,
    color: '#fff',
  },
  bioInput: {
    textAlignVertical: 'top',
    minHeight: 100,
  },
  saveButton: {
    backgroundColor: '#ff6b35',
    paddingVertical: 16,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 24,
  },
  saveButtonDisabled: {
    opacity: 0.6,
  },
  saveButtonText: {
    color: '#fff',
    fontSize: 16,
    fontWeight: 'bold',
  },
  signOutSection: {
    marginHorizontal: 16,
    marginBottom: 32,
  },
  signOutButton: {
    paddingVertical: 12,
    paddingHorizontal: 16,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'transparent',
    borderWidth: 1,
    borderColor: '#e74c3c',
  },
  signOutButtonText: {
    color: '#e74c3c',
    fontSize: 14,
    fontWeight: '600',
  },
  paddingBottom: {
    height: 40,
  },
  appearanceSection: {
    marginTop: 20,
    marginBottom: 20,
  },
  themeOptionsContainer: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    gap: 12,
    marginTop: 12,
  },
  themeOption: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 16,
    paddingHorizontal: 12,
    borderRadius: 10,
    backgroundColor: '#0a0a0a',
    borderWidth: 2,
    borderColor: '#333',
    gap: 8,
  },
  themeOptionActive: {
    borderColor: '#ff6b35',
    backgroundColor: '#2a1810',
  },
  themeOptionText: {
    fontSize: 14,
    fontWeight: '600',
    color: '#999',
  },
  themeOptionTextActive: {
    color: '#ff6b35',
    fontWeight: '700',
  },
  feedbackSection: {
    marginHorizontal: 16,
    marginBottom: 32,
  },
  feedbackButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 16,
    paddingHorizontal: 20,
    borderRadius: 12,
    backgroundColor: '#1a1a1a',
    borderWidth: 2,
    borderColor: '#ff6b35',
    gap: 12,
    shadowColor: '#ff6b35',
    shadowOffset: { width: 0, height: 0 },
    shadowOpacity: 0.4,
    shadowRadius: 12,
    elevation: 8,
  },
  feedbackButtonText: {
    color: '#fff',
    fontSize: 15,
    fontWeight: '700',
    flex: 1,
    textAlign: 'center',
  },
});
