import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  Alert,
  Switch,
  Platform,
  Linking,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import AsyncStorage from '@react-native-async-storage/async-storage';
import * as FileSystem from 'expo-file-system';
import * as Sharing from 'expo-sharing';
import * as SMS from 'expo-sms';
import { useRouter } from 'expo-router';
import { apiService } from '../../utils/api';
import { COLORS, SPACING, FONT_SIZES } from '../../constants/theme';

export default function SettingsScreen() {
  const router = useRouter();
  const [smsPermissionGranted, setSmsPermissionGranted] = useState(false);
  const [smsScanDays, setSmsScanDays] = useState(90);
  const [isExporting, setIsExporting] = useState(false);

  useEffect(() => {
    loadSettings();
  }, []);

  const loadSettings = async () => {
    try {
      const smsPermission = await AsyncStorage.getItem('sms_permission');
      const scanDays = await AsyncStorage.getItem('sms_scan_days');
      
      setSmsPermissionGranted(smsPermission === 'true');
      setSmsScanDays(scanDays ? parseInt(scanDays) : 90);
    } catch (error) {
      console.error('Error loading settings:', error);
    }
  };

  const requestSMSPermission = async () => {
    try {
      const isAvailable = await SMS.isAvailableAsync();
      
      if (!isAvailable) {
        Alert.alert(
          'SMS Not Available',
          'SMS functionality is not available on this device or platform.'
        );
        return;
      }

      Alert.alert(
        'SMS Permission',
        'This app needs SMS permission to automatically detect transactions from your bank SMS messages. Your data stays private and local.\n\nNote: SMS reading is not fully supported on all platforms. You can always add transactions manually.',
        [
          { text: 'Cancel', style: 'cancel' },
          {
            text: 'Grant Permission',
            onPress: async () => {
              try {
                // For now, just enable the feature
                await AsyncStorage.setItem('sms_permission', 'true');
                setSmsPermissionGranted(true);
                Alert.alert('Success', 'SMS detection enabled! Note: Full SMS reading requires native permissions on Android.');
              } catch (error) {
                console.error('Error granting permission:', error);
                Alert.alert('Error', 'Failed to enable SMS detection');
              }
            },
          },
        ]
      );
    } catch (error) {
      console.error('Error checking SMS availability:', error);
      Alert.alert('Error', 'Failed to check SMS availability');
    }
  };

  const handleExportCSV = async () => {
    try {
      setIsExporting(true);
      const csvContent = await apiService.exportCSV();
      
      const filename = `finance_tracker_${new Date().toISOString().split('T')[0]}.csv`;
      const fileUri = FileSystem.documentDirectory + filename;
      
      await FileSystem.writeAsStringAsync(fileUri, csvContent);
      
      const canShare = await Sharing.isAvailableAsync();
      if (canShare) {
        await Sharing.shareAsync(fileUri, {
          mimeType: 'text/csv',
          dialogTitle: 'Export Finance Data',
        });
      } else {
        Alert.alert('Success', `Data exported to ${fileUri}`);
      }
    } catch (error) {
      console.error('Error exporting CSV:', error);
      Alert.alert('Error', 'Failed to export data');
    } finally {
      setIsExporting(false);
    }
  };

  const handleResetOnboarding = async () => {
    Alert.alert(
      'Reset Onboarding',
      'This will show the onboarding screens again. Your data will not be deleted.',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Reset',
          onPress: async () => {
            await AsyncStorage.removeItem('onboarding_completed');
            router.replace('/');
          },
        },
      ]
    );
  };

  const handleClearData = async () => {
    Alert.alert(
      'Clear All Data',
      'This will delete all your financial entries. This action cannot be undone!',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Clear',
          style: 'destructive',
          onPress: async () => {
            try {
              // You would need to implement a bulk delete endpoint
              Alert.alert('Info', 'Data clearing not fully implemented yet. Please contact support.');
            } catch (error) {
              console.error('Error clearing data:', error);
              Alert.alert('Error', 'Failed to clear data');
            }
          },
        },
      ]
    );
  };

  return (
    <SafeAreaView style={styles.container}>
      <View style={styles.header}>
        <Text style={styles.headerTitle}>Settings</Text>
      </View>

      <ScrollView style={styles.scrollView}>
        {/* SMS Settings */}
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>SMS Detection</Text>
          
          <View style={styles.settingItem}>
            <View style={styles.settingInfo}>
              <Ionicons name="mail" size={24} color={COLORS.primary} />
              <View style={styles.settingText}>
                <Text style={styles.settingLabel}>Enable SMS Detection</Text>
                <Text style={styles.settingDescription}>
                  {smsPermissionGranted ? 'SMS detection is enabled' : 'Grant permission to read SMS'}
                </Text>
              </View>
            </View>
            {!smsPermissionGranted ? (
              <TouchableOpacity
                style={styles.button}
                onPress={requestSMSPermission}
              >
                <Text style={styles.buttonText}>Enable</Text>
              </TouchableOpacity>
            ) : (
              <Ionicons name="checkmark-circle" size={24} color={COLORS.success} />
            )}
          </View>

          <View style={styles.infoBox}>
            <Ionicons name="information-circle" size={20} color={COLORS.info} />
            <Text style={styles.infoText}>
              Note: SMS reading requires native Android permissions. On iOS and web, please add transactions manually.
            </Text>
          </View>
        </View>

        {/* Data Management */}
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Data Management</Text>
          
          <TouchableOpacity
            style={styles.settingItem}
            onPress={handleExportCSV}
            disabled={isExporting}
          >
            <View style={styles.settingInfo}>
              <Ionicons name="download" size={24} color={COLORS.primary} />
              <View style={styles.settingText}>
                <Text style={styles.settingLabel}>Export Data</Text>
                <Text style={styles.settingDescription}>Export all entries as CSV</Text>
              </View>
            </View>
            {isExporting ? (
              <Text style={styles.settingValue}>Exporting...</Text>
            ) : (
              <Ionicons name="chevron-forward" size={24} color={COLORS.textSecondary} />
            )}
          </TouchableOpacity>
        </View>

        {/* Privacy */}
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Privacy</Text>
          
          <View style={styles.privacyCard}>
            <Ionicons name="shield-checkmark" size={32} color={COLORS.success} />
            <Text style={styles.privacyTitle}>Your Data is Private</Text>
            <Text style={styles.privacyText}>
              All your financial data is stored locally on your device. We never send your data to any external server.
            </Text>
            <Text style={styles.privacyText}>
              SMS access is only used to detect transaction messages for your convenience. You have full control over your data.
            </Text>
          </View>
        </View>

        {/* App Info */}
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>App Information</Text>
          
          <View style={styles.infoItem}>
            <Text style={styles.infoLabel}>Version</Text>
            <Text style={styles.infoValue}>1.0.0</Text>
          </View>
          
          <View style={styles.infoItem}>
            <Text style={styles.infoLabel}>Developer</Text>
            <Text style={styles.infoValue}>Finance Tracker Team</Text>
          </View>
        </View>

        {/* Danger Zone */}
        <View style={styles.section}>
          <Text style={[styles.sectionTitle, { color: COLORS.danger }]}>Danger Zone</Text>
          
          <TouchableOpacity
            style={[styles.settingItem, styles.dangerItem]}
            onPress={handleResetOnboarding}
          >
            <View style={styles.settingInfo}>
              <Ionicons name="refresh" size={24} color={COLORS.danger} />
              <View style={styles.settingText}>
                <Text style={[styles.settingLabel, { color: COLORS.danger }]}>Reset Onboarding</Text>
                <Text style={styles.settingDescription}>Show welcome screens again</Text>
              </View>
            </View>
            <Ionicons name="chevron-forward" size={24} color={COLORS.textSecondary} />
          </TouchableOpacity>
        </View>

        <View style={{ height: 100 }} />
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: COLORS.background,
  },
  header: {
    padding: SPACING.lg,
    backgroundColor: COLORS.surface,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.border,
  },
  headerTitle: {
    fontSize: FONT_SIZES.xxl,
    fontWeight: 'bold',
    color: COLORS.text,
  },
  scrollView: {
    flex: 1,
  },
  section: {
    marginTop: SPACING.lg,
    paddingHorizontal: SPACING.md,
  },
  sectionTitle: {
    fontSize: FONT_SIZES.md,
    fontWeight: '600',
    color: COLORS.textSecondary,
    marginBottom: SPACING.sm,
    textTransform: 'uppercase',
    letterSpacing: 0.5,
  },
  settingItem: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: COLORS.surface,
    padding: SPACING.md,
    borderRadius: 12,
    marginBottom: SPACING.sm,
  },
  settingInfo: {
    flexDirection: 'row',
    alignItems: 'center',
    flex: 1,
  },
  settingText: {
    marginLeft: SPACING.md,
    flex: 1,
  },
  settingLabel: {
    fontSize: FONT_SIZES.md,
    fontWeight: '600',
    color: COLORS.text,
  },
  settingDescription: {
    fontSize: FONT_SIZES.sm,
    color: COLORS.textSecondary,
    marginTop: 2,
  },
  settingValue: {
    fontSize: FONT_SIZES.md,
    color: COLORS.textSecondary,
  },
  button: {
    backgroundColor: COLORS.primary,
    paddingHorizontal: SPACING.md,
    paddingVertical: SPACING.sm,
    borderRadius: 8,
  },
  buttonText: {
    color: '#FFFFFF',
    fontSize: FONT_SIZES.sm,
    fontWeight: '600',
  },
  infoBox: {
    flexDirection: 'row',
    backgroundColor: `${COLORS.info}20`,
    padding: SPACING.md,
    borderRadius: 8,
    marginTop: SPACING.sm,
  },
  infoText: {
    flex: 1,
    fontSize: FONT_SIZES.sm,
    color: COLORS.text,
    marginLeft: SPACING.sm,
    lineHeight: 18,
  },
  privacyCard: {
    backgroundColor: COLORS.surface,
    padding: SPACING.lg,
    borderRadius: 12,
    alignItems: 'center',
  },
  privacyTitle: {
    fontSize: FONT_SIZES.lg,
    fontWeight: '600',
    color: COLORS.text,
    marginTop: SPACING.sm,
    marginBottom: SPACING.md,
  },
  privacyText: {
    fontSize: FONT_SIZES.md,
    color: COLORS.textSecondary,
    textAlign: 'center',
    lineHeight: 20,
    marginBottom: SPACING.sm,
  },
  infoItem: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    backgroundColor: COLORS.surface,
    padding: SPACING.md,
    borderRadius: 12,
    marginBottom: SPACING.sm,
  },
  infoLabel: {
    fontSize: FONT_SIZES.md,
    color: COLORS.textSecondary,
  },
  infoValue: {
    fontSize: FONT_SIZES.md,
    fontWeight: '600',
    color: COLORS.text,
  },
  dangerItem: {
    borderWidth: 1,
    borderColor: COLORS.danger,
  },
});
