import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  SafeAreaView,
  ActivityIndicator,
} from 'react-native';
import { CameraView, useCameraPermissions } from 'expo-camera';

// ==================== TYPE DEFINITIONS ====================

interface ExerciseConfig {
  name: string;
}

type ExerciseType = 'pushups' | 'squats' | 'pullups';

// ==================== EXERCISE CONFIGS ====================

const EXERCISE_CONFIGS: Record<ExerciseType, ExerciseConfig> = {
  pushups: {
    name: 'Push-ups',
  },
  squats: {
    name: 'Squats',
  },
  pullups: {
    name: 'Pull-ups',
  },
};

// ==================== MAIN COMPONENT ====================

const AiTrackerScreen: React.FC = () => {
  const [repCount, setRepCount] = useState(0);
  const [currentExercise, setCurrentExercise] = useState<ExerciseType>('pushups');
  const [permission, requestPermission] = useCameraPermissions();

  // Request camera permissions on mount
  useEffect(() => {
    if (permission === null) {
      requestPermission();
    }
  }, [permission, requestPermission]);

  const handleCameraTap = () => {
    setRepCount(repCount + 1);
  };

  const handleExerciseChange = (exercise: ExerciseType) => {
    setCurrentExercise(exercise);
    setRepCount(0);
  };

  if (permission === null) {
    return (
      <SafeAreaView style={styles.container}>
        <ActivityIndicator size="large" color="#00FF00" />
        <Text style={styles.loadingText}>Requesting camera permission...</Text>
      </SafeAreaView>
    );
  }

  if (!permission.granted) {
    return (
      <SafeAreaView style={styles.container}>
        <Text style={styles.errorText}>Camera permission is required</Text>
        <TouchableOpacity onPress={requestPermission} style={styles.grantButton}>
          <Text style={styles.buttonText}>Grant Permission</Text>
        </TouchableOpacity>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={styles.container}>
      {/* Camera Feed as Tap Button */}
      <TouchableOpacity
        activeOpacity={0.9}
        style={StyleSheet.absoluteFill}
        onPress={handleCameraTap}
      >
        <CameraView style={styles.camera} />
      </TouchableOpacity>

      {/* Overlay Content */}
      <View style={styles.overlay} pointerEvents="box-none">
        {/* Rep Counter Display */}
        <View style={styles.counterContainer} pointerEvents="none">
          <Text style={styles.counterText}>{repCount}</Text>
          <Text style={styles.exerciseLabel}>
            {EXERCISE_CONFIGS[currentExercise].name}
          </Text>
        </View>

        {/* Exercise Selection Buttons */}
        <View style={styles.buttonContainer} pointerEvents="auto">
          <TouchableOpacity
            style={[
              styles.button,
              currentExercise === 'pushups' && styles.activeButton,
            ]}
            onPress={() => handleExerciseChange('pushups')}
          >
            <Text style={styles.buttonText}>Push-ups</Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={[
              styles.button,
              currentExercise === 'squats' && styles.activeButton,
            ]}
            onPress={() => handleExerciseChange('squats')}
          >
            <Text style={styles.buttonText}>Squats</Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={[
              styles.button,
              currentExercise === 'pullups' && styles.activeButton,
            ]}
            onPress={() => handleExerciseChange('pullups')}
          >
            <Text style={styles.buttonText}>Pull-ups</Text>
          </TouchableOpacity>
        </View>
      </View>
    </SafeAreaView>
  );
};

// ==================== STYLES ====================

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#000',
  },

  camera: {
    flex: 1,
  },

  overlay: {
    flex: 1,
    justifyContent: 'space-between',
    paddingVertical: 20,
    paddingHorizontal: 16,
  },

  counterContainer: {
    alignItems: 'center',
    marginTop: 40,
  },

  counterText: {
    fontSize: 120,
    fontWeight: '900',
    color: '#00FF00',
    letterSpacing: -5,
    textShadowColor: '#00FF00',
    textShadowOffset: { width: 0, height: 0 },
    textShadowRadius: 20,
  },

  exerciseLabel: {
    fontSize: 18,
    fontWeight: '600',
    color: '#00FF00',
    marginTop: 10,
    textShadowColor: '#00FF00',
    textShadowOffset: { width: 0, height: 0 },
    textShadowRadius: 10,
  },

  buttonContainer: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    gap: 12,
    paddingBottom: 10,
  },

  button: {
    flex: 1,
    paddingVertical: 14,
    paddingHorizontal: 12,
    borderRadius: 8,
    backgroundColor: 'rgba(255, 255, 255, 0.1)',
    borderWidth: 2,
    borderColor: 'rgba(255, 255, 255, 0.3)',
    alignItems: 'center',
  },

  activeButton: {
    backgroundColor: 'rgba(0, 255, 0, 0.3)',
    borderColor: '#00FF00',
  },

  grantButton: {
    marginTop: 24,
    paddingVertical: 14,
    paddingHorizontal: 12,
    borderRadius: 8,
    backgroundColor: 'rgba(0, 255, 0, 0.3)',
    borderWidth: 2,
    borderColor: '#00FF00',
    alignItems: 'center',
  },

  buttonText: {
    fontSize: 14,
    fontWeight: '700',
    color: '#FFF',
  },

  errorText: {
    fontSize: 18,
    color: '#FF6B6B',
    textAlign: 'center',
  },

  loadingText: {
    marginTop: 16,
    fontSize: 16,
    color: '#00FF00',
    textAlign: 'center',
  },
});

export default AiTrackerScreen;
