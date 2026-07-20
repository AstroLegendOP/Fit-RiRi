import { useCallback } from 'react';
import * as Haptics from 'expo-haptics';

type HapticFeedbackType = 'light' | 'medium' | 'heavy' | 'success' | 'warning' | 'error';

/**
 * Custom hook for triggering haptic feedback
 * Provides subtle vibrations for button presses and interactions
 * Gracefully handles devices that don't support haptics
 */
export function useHapticFeedback() {
  const trigger = useCallback(async (feedbackType: HapticFeedbackType = 'light') => {
    try {
      switch (feedbackType) {
        case 'light':
          await Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
          break;
        case 'medium':
          await Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
          break;
        case 'heavy':
          await Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Heavy);
          break;
        case 'success':
          await Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
          break;
        case 'warning':
          await Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning);
          break;
        case 'error':
          await Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error);
          break;
        default:
          await Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
      }
    } catch (error) {
      // Silently fail on devices without haptic support
      console.log('Haptic feedback not available on this device');
    }
  }, []);

  return { trigger };
}
