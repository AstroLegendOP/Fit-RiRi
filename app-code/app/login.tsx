import { useState } from 'react';
import {
  StyleSheet,
  ScrollView,
  View,
  TextInput,
  TouchableOpacity,
  ActivityIndicator,
} from 'react-native';
import { useRouter } from 'expo-router';
import { ThemedView } from '@/components/themed-view';
import { ThemedText } from '@/components/themed-text';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { getAuth, signInWithEmailAndPassword, createUserWithEmailAndPassword } from 'firebase/auth';
import { db } from '@/firebaseConfig';
import { ref, set } from 'firebase/database';
import Ionicons from '@expo/vector-icons/Ionicons';
import { useHapticFeedback } from '@/hooks/use-haptic-feedback';
import { useToast } from '@/components/toast-provider';

export default function LoginScreen() {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [gamerTag, setGamerTag] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [isSignUp, setIsSignUp] = useState(false);
  const router = useRouter();
  const { trigger: hapticFeedback } = useHapticFeedback();
  const { showToast } = useToast();

  const handleLoginSignUp = async () => {
    // Trigger haptic feedback on button press
    await hapticFeedback('light');

    // Validate inputs
    if (!email.trim()) {
      showToast('Please enter your email', 'error');
      return;
    }
    if (!password.trim()) {
      showToast('Please enter your password', 'error');
      return;
    }
    if (isSignUp && !gamerTag.trim()) {
      showToast('Please enter a gamer tag', 'error');
      return;
    }

    setIsLoading(true);
    try {
      const auth = getAuth();
      let userCredential;

      if (isSignUp) {
        // Create new user account
        userCredential = await createUserWithEmailAndPassword(auth, email, password);
        console.log('Sign up successful, user ID:', userCredential.user.uid);
        
        // Save gamer tag to Realtime Database
        if (gamerTag.trim()) {
          const userRef = ref(db, `users/${userCredential.user.uid}`);
          await set(userRef, { name: gamerTag.trim() });
        }
      } else {
        // Sign in existing user
        userCredential = await signInWithEmailAndPassword(auth, email, password);
        console.log('Login successful, user ID:', userCredential.user.uid);
      }

      // Save additional user info to AsyncStorage
      await AsyncStorage.setItem('userEmail', email);
      await AsyncStorage.setItem('userId', userCredential.user.uid);
      if (isSignUp && gamerTag.trim()) {
        await AsyncStorage.setItem('athleteName', gamerTag);
      }

      // Navigate based on whether signing up or logging in
      if (isSignUp) {
        console.log('Sign up successful, redirecting to profile screen...');
        router.replace('/(tabs)/profile' as any);
      } else {
        console.log('Login successful, redirecting to home screen...');
        router.replace('/(tabs)/index' as any);
      }

      // Show success toast with appropriate feedback
      showToast(isSignUp ? 'Welcome! Account created!' : 'Welcome back! 👋', 'success');
      await hapticFeedback('success');
    } catch (error: any) {
      console.error('Authentication error:', error.message);
      showToast(error.message || 'Authentication failed', 'error');
      await hapticFeedback('error');
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <ScrollView style={styles.container} showsVerticalScrollIndicator={false}>
      <ThemedView style={styles.content}>
        <View style={styles.header}>
          <ThemedText type="title" style={styles.title}>
            {isSignUp ? 'Create Account' : 'Welcome Back'}
          </ThemedText>
          <ThemedText style={styles.subtitle}>
            {isSignUp ? 'Join the fitness community' : 'Log in to continue'}
          </ThemedText>
        </View>

        <View style={styles.formContainer}>
          {/* Email Input */}
          <View style={styles.inputGroup}>
            <ThemedText style={styles.label}>Email</ThemedText>
            <TextInput
              style={styles.input}
              placeholder="Enter your email"
              placeholderTextColor="#666"
              value={email}
              onChangeText={setEmail}
              keyboardType="email-address"
              autoCapitalize="none"
              editable={!isLoading}
            />
          </View>

          {/* Password Input */}
          <View style={styles.inputGroup}>
            <ThemedText style={styles.label}>Password</ThemedText>
            <View style={styles.passwordContainer}>
              <TextInput
                style={styles.passwordInput}
                placeholder="Enter your password"
                placeholderTextColor="#666"
                value={password}
                onChangeText={setPassword}
                secureTextEntry={!showPassword}
                editable={!isLoading}
              />
              <TouchableOpacity
                onPress={() => {
                  hapticFeedback('light');
                  setShowPassword(!showPassword);
                }}
                disabled={isLoading}
                style={styles.passwordToggle}
              >
                <Ionicons
                  name={showPassword ? 'eye' : 'eye-off'}
                  size={20}
                  color="#ff6b35"
                />
              </TouchableOpacity>
            </View>
          </View>

          {/* Gamer Tag Input (Sign Up Only) */}
          {isSignUp && (
            <View style={styles.inputGroup}>
              <ThemedText style={styles.label}>Gamer Tag</ThemedText>
              <TextInput
                style={styles.input}
                placeholder="Choose your gamer tag"
                placeholderTextColor="#666"
                value={gamerTag}
                onChangeText={setGamerTag}
                autoCapitalize="none"
                editable={!isLoading}
              />
            </View>
          )}

          {/* Login/Sign Up Button */}
          <TouchableOpacity
            style={[styles.submitButton, isLoading && styles.submitButtonDisabled]}
            onPress={handleLoginSignUp}
            disabled={isLoading}
          >
            {isLoading ? (
              <ActivityIndicator color="#fff" />
            ) : (
              <ThemedText style={styles.submitButtonText}>
                {isSignUp ? 'Create Account' : 'Log In'}
              </ThemedText>
            )}
          </TouchableOpacity>

          {/* Toggle between Login and Sign Up */}
          <View style={styles.toggleContainer}>
            <ThemedText style={styles.toggleText}>
              {isSignUp ? 'Already have an account? ' : "Don't have an account? "}
            </ThemedText>
            <TouchableOpacity
              onPress={() => {
                hapticFeedback('light');
                setIsSignUp(!isSignUp);
                setEmail('');
                setPassword('');
                setGamerTag('');
              }}
              disabled={isLoading}
            >
              <ThemedText style={styles.toggleButton}>
                {isSignUp ? 'Log In' : 'Sign Up'}
              </ThemedText>
            </TouchableOpacity>
          </View>
        </View>

        <View style={styles.footer}>
          <ThemedText style={styles.footerText}>
            {isSignUp
              ? 'By signing up, you agree to our Terms & Privacy'
              : 'Continue to track your workouts'}
          </ThemedText>
        </View>
      </ThemedView>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#0a0a0a',
  },
  content: {
    flex: 1,
    paddingHorizontal: 20,
    paddingVertical: 40,
  },
  header: {
    marginBottom: 40,
    alignItems: 'center',
  },
  title: {
    fontSize: 32,
    fontWeight: 'bold',
    color: '#fff',
    marginBottom: 8,
  },
  subtitle: {
    fontSize: 16,
    color: '#999',
  },
  formContainer: {
    marginBottom: 40,
  },
  inputGroup: {
    marginBottom: 24,
  },
  label: {
    fontSize: 14,
    fontWeight: '600',
    color: '#fff',
    marginBottom: 8,
  },
  input: {
    backgroundColor: '#1a1a1a',
    borderWidth: 2,
    borderColor: '#ff6b35',
    borderRadius: 10,
    paddingHorizontal: 16,
    paddingVertical: 14,
    fontSize: 16,
    color: '#fff',
  },
  passwordContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#1a1a1a',
    borderWidth: 2,
    borderColor: '#ff6b35',
    borderRadius: 10,
    paddingHorizontal: 16,
  },
  passwordInput: {
    flex: 1,
    paddingVertical: 14,
    fontSize: 16,
    color: '#fff',
  },
  passwordToggle: {
    padding: 8,
    justifyContent: 'center',
    alignItems: 'center',
  },
  submitButton: {
    backgroundColor: '#ff6b35',
    paddingVertical: 16,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 16,
    marginBottom: 24,
  },
  submitButtonDisabled: {
    opacity: 0.6,
  },
  submitButtonText: {
    color: '#fff',
    fontSize: 18,
    fontWeight: 'bold',
  },
  toggleContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
  },
  toggleText: {
    color: '#999',
    fontSize: 14,
  },
  toggleButton: {
    color: '#ff6b35',
    fontSize: 14,
    fontWeight: 'bold',
  },
  footer: {
    alignItems: 'center',
    marginTop: 40,
  },
  footerText: {
    color: '#666',
    fontSize: 12,
    textAlign: 'center',
  },
});
