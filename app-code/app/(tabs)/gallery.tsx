import { useState, useEffect, useCallback } from 'react';
import {
  StyleSheet,
  ScrollView,
  View,
  Text,
  TouchableOpacity,
  Image,
  ActivityIndicator,
  Dimensions,
  FlatList,
  Alert,
} from 'react-native';
import { useFocusEffect } from 'expo-router';
import * as ImagePicker from 'expo-image-picker';
import AsyncStorage from '@react-native-async-storage/async-storage';
import Ionicons from '@expo/vector-icons/Ionicons';
import { ThemedView } from '@/components/themed-view';
import { ThemedText } from '@/components/themed-text';
import { useHapticFeedback } from '@/hooks/use-haptic-feedback';
import { useToast } from '@/components/toast-provider';
import { useTheme } from '../ThemeContext';
import { themeConfig } from '../themeConfig';

interface ProgressImage {
  id: string;
  uri: string;
  timestamp: number;
}

const STORAGE_KEY = 'progressGallery';
const COLUMNS = 2;
const screenWidth = Dimensions.get('window').width;
const imageSize = (screenWidth - 48) / COLUMNS;

export default function GalleryScreen() {
  const [images, setImages] = useState<ProgressImage[]>([]);
  const [loading, setLoading] = useState(true);
  const [uploading, setUploading] = useState(false);
  const { appTheme } = useTheme();
  const { trigger: hapticFeedback } = useHapticFeedback();
  const { showToast } = useToast();
  const colors = themeConfig[appTheme];
  const borderRadius = appTheme === 'kitty' ? 25 : 12;

  // Load images from AsyncStorage on screen focus
  useFocusEffect(
    useCallback(() => {
      const loadImages = async () => {
        try {
          setLoading(true);
          const savedImages = await AsyncStorage.getItem(STORAGE_KEY);
          if (savedImages) {
            const parsedImages = JSON.parse(savedImages);
            setImages(parsedImages);
          }
          setLoading(false);
        } catch (error) {
          console.error('Error loading progress images:', error);
          showToast('Failed to load gallery', 'error');
          hapticFeedback('error');
          setLoading(false);
        }
      };
      loadImages();
    }, [])
  );

  const saveImagesToStorage = async (newImages: ProgressImage[]) => {
    try {
      await AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(newImages));
    } catch (error) {
      console.error('Error saving images to storage:', error);
      showToast('Failed to save image', 'error');
      hapticFeedback('error');
    }
  };

  const handlePickImage = async () => {
    try {
      setUploading(true);
      hapticFeedback('light');

      const result = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ImagePicker.MediaTypeOptions.Images,
        allowsEditing: true,
        aspect: [1, 1],
        quality: 0.8,
      });

      if (!result.canceled && result.assets && result.assets[0]) {
        const newImage: ProgressImage = {
          id: Date.now().toString(),
          uri: result.assets[0].uri,
          timestamp: Date.now(),
        };

        const updatedImages = [newImage, ...images];
        setImages(updatedImages);
        await saveImagesToStorage(updatedImages);

        showToast('Photo added to gallery! 🎉', 'success');
        hapticFeedback('success');
      }
    } catch (error) {
      console.error('Error picking image from library:', error);
      showToast('Failed to pick image', 'error');
      hapticFeedback('error');
    } finally {
      setUploading(false);
    }
  };

  const handleTakePhoto = async () => {
    try {
      setUploading(true);
      hapticFeedback('light');

      const result = await ImagePicker.launchCameraAsync({
        mediaTypes: ImagePicker.MediaTypeOptions.Images,
        allowsEditing: true,
        aspect: [1, 1],
        quality: 0.8,
      });

      if (!result.canceled && result.assets && result.assets[0]) {
        const newImage: ProgressImage = {
          id: Date.now().toString(),
          uri: result.assets[0].uri,
          timestamp: Date.now(),
        };

        const updatedImages = [newImage, ...images];
        setImages(updatedImages);
        await saveImagesToStorage(updatedImages);

        showToast('Photo captured and saved! 📸', 'success');
        hapticFeedback('success');
      }
    } catch (error) {
      console.error('Error taking photo:', error);
      showToast('Failed to take photo', 'error');
      hapticFeedback('error');
    } finally {
      setUploading(false);
    }
  };

  const handleDeleteImage = (imageId: string) => {
    Alert.alert('Delete Photo', 'Are you sure you want to delete this progress photo?', [
      {
        text: 'Cancel',
        onPress: () => {},
        style: 'cancel',
      },
      {
        text: 'Delete',
        onPress: async () => {
          try {
            const updatedImages = images.filter((img) => img.id !== imageId);
            setImages(updatedImages);
            await saveImagesToStorage(updatedImages);
            showToast('Photo deleted', 'info');
            hapticFeedback('light');
          } catch (error) {
            console.error('Error deleting image:', error);
            showToast('Failed to delete photo', 'error');
            hapticFeedback('error');
          }
        },
        style: 'destructive',
      },
    ]);
  };

  const formatDate = (timestamp: number): string => {
    const date = new Date(timestamp);
    return date.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
  };

  const renderImageCard = ({ item }: { item: ProgressImage }) => (
    <View style={styles.imageCardWrapper}>
      <View style={[styles.imageCard, { borderColor: colors.borderColor }]}>
        <Image source={{ uri: item.uri }} style={styles.image} />
        <TouchableOpacity
          style={[styles.deleteButton, { backgroundColor: colors.primaryAccent }]}
          onPress={() => handleDeleteImage(item.id)}
          activeOpacity={0.7}
        >
          <Ionicons name="trash" size={16} color={appTheme === 'kitty' ? '#1a1a1a' : '#fff'} />
        </TouchableOpacity>
        <View style={[styles.imageTimestamp, { backgroundColor: appTheme === 'kitty' ? 'rgba(255, 217, 228, 0.9)' : 'rgba(0, 0, 0, 0.8)' }]}>
          <Text style={[styles.timestampText, { color: colors.primaryAccent }]}>{formatDate(item.timestamp)}</Text>
        </View>
      </View>
    </View>
  );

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
          Progress Gallery
        </ThemedText>
      </ThemedView>

      {/* Add Progress Pic Section */}
      <View style={styles.actionButtonsContainer}>
        <TouchableOpacity
          style={[styles.primaryButton, { backgroundColor: colors.primaryAccent, borderColor: colors.primaryAccent, shadowColor: colors.primaryAccent, borderRadius }, uploading && styles.buttonDisabled]}
          onPress={handleTakePhoto}
          disabled={uploading}
          activeOpacity={0.8}
        >
          {uploading ? (
            <ActivityIndicator color={appTheme === 'kitty' ? '#1a1a1a' : '#fff'} />
          ) : (
            <>
              <Ionicons name="camera" size={20} color={appTheme === 'kitty' ? '#1a1a1a' : '#fff'} />
              <Text style={[styles.primaryButtonText, { color: appTheme === 'kitty' ? '#1a1a1a' : '#fff' }]}>Take Photo 📸</Text>
            </>
          )}
        </TouchableOpacity>

        <TouchableOpacity
          style={[styles.secondaryButton, { backgroundColor: colors.cardBackground, borderColor: colors.borderColor, shadowColor: colors.primaryAccent, borderRadius }, uploading && styles.buttonDisabled]}
          onPress={handlePickImage}
          disabled={uploading}
          activeOpacity={0.8}
        >
          {uploading ? (
            <ActivityIndicator color={colors.primaryAccent} />
          ) : (
            <>
              <Ionicons name="image" size={20} color={colors.primaryAccent} />
              <Text style={[styles.secondaryButtonText, { color: colors.primaryAccent }]}>Upload Photo 🖼️</Text>
            </>
          )}
        </TouchableOpacity>
      </View>

      {/* Gallery Grid */}
      <View style={styles.galleryContainer}>
        {images.length === 0 ? (
          <ThemedView style={[styles.emptyStateContainer, { backgroundColor: colors.cardBackground, borderLeftColor: colors.borderColor }]}>
            <Ionicons name="image-outline" size={60} color={colors.textSecondary} />
            <ThemedText style={[styles.emptyStateText, { color: colors.textPrimary }]}>No progress photos yet</ThemedText>
            <ThemedText style={[styles.emptyStateSubtext, { color: colors.textSecondary }]}>
              Start capturing your fitness journey!
            </ThemedText>
          </ThemedView>
        ) : (
          <FlatList
            data={images}
            renderItem={renderImageCard}
            keyExtractor={(item) => item.id}
            numColumns={COLUMNS}
            scrollEnabled={false}
            columnWrapperStyle={styles.columnWrapper}
            contentContainerStyle={styles.flatListContent}
          />
        )}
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
  actionButtonsContainer: {
    flexDirection: 'row',
    gap: 12,
    paddingHorizontal: 16,
    marginBottom: 28,
  },
  primaryButton: {
    flex: 1,
    flexDirection: 'row',
    backgroundColor: '#ff6b35',
    paddingVertical: 16,
    paddingHorizontal: 12,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    borderWidth: 2,
    borderColor: '#ff6b35',
    shadowColor: '#ff6b35',
    shadowOffset: { width: 0, height: 0 },
    shadowOpacity: 0.6,
    shadowRadius: 16,
    elevation: 12,
  },
  secondaryButton: {
    flex: 1,
    flexDirection: 'row',
    backgroundColor: '#1a1a1a',
    paddingVertical: 16,
    paddingHorizontal: 12,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    borderWidth: 2,
    borderColor: '#ff6b35',
    shadowColor: '#ff6b35',
    shadowOffset: { width: 0, height: 0 },
    shadowOpacity: 0.4,
    shadowRadius: 12,
    elevation: 8,
  },
  buttonDisabled: {
    opacity: 0.6,
  },
  primaryButtonText: {
    color: '#fff',
    fontSize: 14,
    fontWeight: '700',
  },
  secondaryButtonText: {
    color: '#ff6b35',
    fontSize: 14,
    fontWeight: '700',
  },
  galleryContainer: {
    paddingHorizontal: 16,
    marginBottom: 16,
  },
  flatListContent: {
    paddingBottom: 16,
  },
  columnWrapper: {
    justifyContent: 'space-between',
    marginBottom: 12,
    gap: 12,
  },
  imageCardWrapper: {
    width: imageSize,
  },
  imageCard: {
    position: 'relative',
    width: imageSize,
    height: imageSize,
    borderRadius: 12,
    overflow: 'hidden',
    backgroundColor: '#1a1a1a',
    borderWidth: 2,
    borderColor: '#ff6b35',
  },
  image: {
    width: '100%',
    height: '100%',
    backgroundColor: '#0a0a0a',
  },
  deleteButton: {
    position: 'absolute',
    top: 8,
    right: 8,
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: '#e74c3c',
    justifyContent: 'center',
    alignItems: 'center',
    shadowColor: '#e74c3c',
    shadowOffset: { width: 0, height: 0 },
    shadowOpacity: 0.7,
    shadowRadius: 8,
    elevation: 6,
  },
  imageTimestamp: {
    position: 'absolute',
    bottom: 0,
    left: 0,
    right: 0,
    backgroundColor: 'rgba(0, 0, 0, 0.8)',
    paddingVertical: 8,
    paddingHorizontal: 8,
  },
  timestampText: {
    color: '#ff6b35',
    fontSize: 11,
    fontWeight: '600',
    textAlign: 'center',
  },
  emptyStateContainer: {
    marginTop: 60,
    paddingVertical: 80,
    paddingHorizontal: 40,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#1a1a1a',
    borderRadius: 12,
    borderLeftWidth: 4,
    borderLeftColor: '#ff6b35',
  },
  emptyStateText: {
    fontSize: 18,
    fontWeight: '600',
    color: '#fff',
    marginTop: 16,
  },
  emptyStateSubtext: {
    fontSize: 14,
    color: '#999',
    marginTop: 8,
    textAlign: 'center',
  },
  paddingBottom: {
    height: 40,
  },
});
