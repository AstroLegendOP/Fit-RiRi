import React, { createContext, useContext, useState, useCallback, ReactNode } from 'react';
import { View, StyleSheet, SafeAreaView } from 'react-native';
import Animated, {
  useSharedValue,
  useAnimatedStyle,
  withSpring,
  withDelay,
  Easing,
  withTiming,
  runOnJS,
} from 'react-native-reanimated';
import { ThemedText } from './themed-text';
import Ionicons from '@expo/vector-icons/Ionicons';
import { useColorScheme } from '@/hooks/use-color-scheme';
import { Colors } from '@/constants/theme';

export type ToastType = 'success' | 'error' | 'info' | 'warning';

export interface Toast {
  id: string;
  message: string;
  type: ToastType;
  duration?: number;
  icon?: string;
}

interface ToastContextType {
  showToast: (message: string, type?: ToastType, duration?: number) => void;
  hideToast: (id: string) => void;
}

const ToastContext = createContext<ToastContextType | undefined>(undefined);

export const useToast = () => {
  const context = useContext(ToastContext);
  if (!context) {
    throw new Error('useToast must be used within ToastProvider');
  }
  return context;
};

/**
 * Toast Provider Component
 * Wraps your app to enable toast notifications
 * Place this at the root of your app
 */
export const ToastProvider: React.FC<{ children: ReactNode }> = ({ children }) => {
  const [toasts, setToasts] = useState<Toast[]>([]);

  const showToast = useCallback(
    (message: string, type: ToastType = 'info', duration: number = 3000) => {
      const id = Date.now().toString();
      const newToast: Toast = {
        id,
        message,
        type,
        duration,
        icon: getIconForType(type),
      };

      setToasts((prev) => [...prev, newToast]);

      if (duration > 0) {
        setTimeout(() => {
          hideToast(id);
        }, duration);
      }
    },
    []
  );

  const hideToast = useCallback((id: string) => {
    setToasts((prev) => prev.filter((toast) => toast.id !== id));
  }, []);

  return (
    <ToastContext.Provider value={{ showToast, hideToast }}>
      {children}
      <SafeAreaView style={styles.container} pointerEvents="box-none">
        {toasts.map((toast) => (
          <ToastItem key={toast.id} toast={toast} onClose={() => hideToast(toast.id)} />
        ))}
      </SafeAreaView>
    </ToastContext.Provider>
  );
};

/**
 * Individual Toast Item Component
 */
interface ToastItemProps {
  toast: Toast;
  onClose: () => void;
}

const ToastItem: React.FC<ToastItemProps> = ({ toast, onClose }) => {
  const colorScheme = useColorScheme();
  const colors = Colors[colorScheme ?? 'light'];
  const translateY = useSharedValue(-120);

  React.useEffect(() => {
    translateY.value = withSpring(-10, {
      damping: 10,
      mass: 0.8,
      overshootClamping: true,
    });

    if (toast.duration && toast.duration > 0) {
      const hideTimer = setTimeout(() => {
        translateY.value = withTiming(-120, { duration: 300, easing: Easing.inOut(Easing.ease) }, () => {
          runOnJS(onClose)();
        });
      }, toast.duration);

      return () => clearTimeout(hideTimer);
    }
  }, [toast.duration, translateY, onClose]);

  const animatedStyle = useAnimatedStyle(() => ({
    transform: [{ translateY: translateY.value }],
  }));

  const backgroundColor = getColorForType(toast.type, colorScheme ?? 'light');
  const textColor = toast.type === 'warning' ? '#000' : '#fff';

  return (
    <Animated.View style={[styles.toast, animatedStyle, { backgroundColor }]}>
      <View style={styles.toastContent}>
        {toast.icon && (
          <Ionicons name={toast.icon as any} size={20} color={textColor} style={styles.toastIcon} />
        )}
        <ThemedText style={[styles.toastText, { color: textColor }]}>{toast.message}</ThemedText>
      </View>
    </Animated.View>
  );
};

function getIconForType(type: ToastType): string {
  switch (type) {
    case 'success':
      return 'checkmark-circle';
    case 'error':
      return 'close-circle';
    case 'warning':
      return 'alert-circle';
    case 'info':
    default:
      return 'information-circle';
  }
}

function getColorForType(type: ToastType, colorScheme: 'light' | 'dark'): string {
  switch (type) {
    case 'success':
      return '#10B981';
    case 'error':
      return '#EF4444';
    case 'warning':
      return '#F59E0B';
    case 'info':
    default:
      return colorScheme === 'dark' ? '#3B82F6' : '#0a7ea4';
  }
}

const styles = StyleSheet.create({
  container: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    paddingHorizontal: 16,
    zIndex: 9999,
  },
  toast: {
    marginTop: 8,
    marginHorizontal: 8,
    borderRadius: 8,
    padding: 16,
    flexDirection: 'row',
    alignItems: 'center',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.25,
    shadowRadius: 3.84,
    elevation: 5,
  },
  toastContent: {
    flexDirection: 'row',
    alignItems: 'center',
    flex: 1,
  },
  toastIcon: {
    marginRight: 12,
  },
  toastText: {
    flex: 1,
    fontWeight: '500',
    fontSize: 14,
    lineHeight: 20,
  },
});
