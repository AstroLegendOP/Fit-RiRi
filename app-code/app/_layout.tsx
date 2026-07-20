import { useState, useEffect } from 'react';
import { DarkTheme, DefaultTheme, ThemeProvider as NavigationThemeProvider } from '@react-navigation/native';
import { Stack, useRouter, useSegments } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import 'react-native-reanimated';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { getAuth, onAuthStateChanged } from 'firebase/auth';

import { useColorScheme } from '@/hooks/use-color-scheme';
import { ToastProvider } from '@/components/toast-provider';
import { ThemeProvider } from './ThemeContext';

export const unstable_settings = {
  anchor: '(tabs)',
};

export default function RootLayout() {
  const colorScheme = useColorScheme();
  const segments = useSegments();
  const router = useRouter();
  const [isLoggedIn, setIsLoggedIn] = useState<boolean | null>(null);

  // Check auth state on app load using Firebase onAuthStateChanged
  useEffect(() => {
    const auth = getAuth();
    console.log('Setting up auth state listener...');
    
    const unsubscribe = onAuthStateChanged(auth, async (user) => {
      console.log('Auth state changed. User:', user ? user.uid : 'No user logged in');
      
      if (user) {
        console.log('User is logged in, setting isLoggedIn to true');
        setIsLoggedIn(true);
      } else {
        console.log('User is not logged in, setting isLoggedIn to false');
        setIsLoggedIn(false);
      }
    });

    return () => unsubscribe();
  }, []);

  // Handle auth-based routing
  useEffect(() => {
    if (isLoggedIn === null) return; // Still loading

    const firstSegment = segments[0];

    if (!isLoggedIn && firstSegment !== 'login') {
      // User is not logged in and trying to access protected screens
      console.log('User not logged in, redirecting to login...');
      router.replace('/login');
    } else if (isLoggedIn && firstSegment === 'login') {
      // User is logged in but on login screen, redirect to home
      console.log('User is logged in but on login screen, redirecting to home...');
      router.replace('/');
    } else {
      console.log('Auth routing check complete. isLoggedIn:', isLoggedIn, 'firstSegment:', firstSegment);
    }
  }, [isLoggedIn, segments, router]);

  // Show loading state while checking auth
  if (isLoggedIn === null) {
    return null;
  }

  return (
    <ToastProvider>
      <ThemeProvider>
        <NavigationThemeProvider value={colorScheme === 'dark' ? DarkTheme : DefaultTheme}>
          <Stack>
            <Stack.Screen name="login" options={{ headerShown: false }} />
            <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
            <Stack.Screen name="modal" options={{ presentation: 'modal', title: 'Modal' }} />
          </Stack>
          <StatusBar style="auto" />
        </NavigationThemeProvider>
      </ThemeProvider>
    </ToastProvider>
  );
}
