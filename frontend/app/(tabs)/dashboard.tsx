import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  RefreshControl,
  ActivityIndicator,
  Platform,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import DateTimePicker from '@react-native-community/datetimepicker';
import { apiService, DashboardSummary } from '../../utils/api';
import { COLORS, SPACING, FONT_SIZES } from '../../constants/theme';

export default function DashboardScreen() {
  const [summary, setSummary] = useState<DashboardSummary | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [startDate, setStartDate] = useState(new Date(new Date().getFullYear(), new Date().getMonth(), 1));
  const [endDate, setEndDate] = useState(new Date());
  const [showStartPicker, setShowStartPicker] = useState(false);
  const [showEndPicker, setShowEndPicker] = useState(false);

  useEffect(() => {
    loadDashboard();
  }, [startDate, endDate]);

  const loadDashboard = async () => {
    try {
      setLoading(true);
      const data = await apiService.getDashboard({
        start_date: startDate.toISOString().split('T')[0],
        end_date: endDate.toISOString().split('T')[0],
      });
      setSummary(data);
    } catch (error) {
      console.error('Error loading dashboard:', error);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  };

  const onRefresh = () => {
    setRefreshing(true);
    loadDashboard();
  };

  const formatCurrency = (amount: number) => {
    return `₹${amount.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
  };

  const formatDate = (date: Date) => {
    return date.toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' });
  };

  if (loading && !summary) {
    return (
      <SafeAreaView style={styles.container}>
        <View style={styles.loadingContainer}>
          <ActivityIndicator size="large" color={COLORS.primary} />
        </View>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={styles.container}>
      <ScrollView
        style={styles.scrollView}
        refreshControl={
          <RefreshControl refreshing={refreshing} onRefresh={onRefresh} colors={[COLORS.primary]} />
        }
      >
        <View style={styles.header}>
          <Text style={styles.headerTitle}>Dashboard</Text>
        </View>

        {/* Date Range Selector */}
        <View style={styles.dateRangeContainer}>
          <Text style={styles.dateRangeLabel}>Select Period</Text>
          <View style={styles.dateRow}>
            <TouchableOpacity style={styles.dateButton} onPress={() => setShowStartPicker(true)}>
              <Ionicons name="calendar" size={20} color={COLORS.primary} />
              <Text style={styles.dateText}>{formatDate(startDate)}</Text>
            </TouchableOpacity>
            <Text style={styles.dateSeparator}>to</Text>
            <TouchableOpacity style={styles.dateButton} onPress={() => setShowEndPicker(true)}>
              <Ionicons name="calendar" size={20} color={COLORS.primary} />
              <Text style={styles.dateText}>{formatDate(endDate)}</Text>
            </TouchableOpacity>
          </View>

          {showStartPicker && (
            <DateTimePicker
              value={startDate}
              mode="date"
              display={Platform.OS === 'ios' ? 'spinner' : 'default'}
              onChange={(event, selectedDate) => {
                setShowStartPicker(Platform.OS === 'ios');
                if (selectedDate) setStartDate(selectedDate);
              }}
            />
          )}

          {showEndPicker && (
            <DateTimePicker
              value={endDate}
              mode="date"
              display={Platform.OS === 'ios' ? 'spinner' : 'default'}
              onChange={(event, selectedDate) => {
                setShowEndPicker(Platform.OS === 'ios');
                if (selectedDate) setEndDate(selectedDate);
              }}
            />
          )}
        </View>

        {/* Summary Cards */}
        <View style={styles.cardsContainer}>
          <View style={[styles.card, { borderLeftColor: COLORS.income }]}>
            <View style={styles.cardHeader}>
              <Ionicons name="trending-up" size={24} color={COLORS.income} />
              <Text style={styles.cardTitle}>Income</Text>
            </View>
            <Text style={[styles.cardAmount, { color: COLORS.income }]}>
              {formatCurrency(summary?.total_income || 0)}
            </Text>
            <Text style={styles.cardCount}>{summary?.income_count || 0} transactions</Text>
          </View>

          <View style={[styles.card, { borderLeftColor: COLORS.expense }]}>
            <View style={styles.cardHeader}>
              <Ionicons name="trending-down" size={24} color={COLORS.expense} />
              <Text style={styles.cardTitle}>Expense</Text>
            </View>
            <Text style={[styles.cardAmount, { color: COLORS.expense }]}>
              {formatCurrency(summary?.total_expense || 0)}
            </Text>
            <Text style={styles.cardCount}>{summary?.expense_count || 0} transactions</Text>
          </View>

          <View style={[styles.card, { borderLeftColor: COLORS.investment }]}>
            <View style={styles.cardHeader}>
              <Ionicons name="rocket" size={24} color={COLORS.investment} />
              <Text style={styles.cardTitle}>Investment</Text>
            </View>
            <Text style={[styles.cardAmount, { color: COLORS.investment }]}>
              {formatCurrency(summary?.total_investment || 0)}
            </Text>
            <Text style={styles.cardCount}>{summary?.investment_count || 0} transactions</Text>
          </View>
        </View>

        {/* Net Balance */}
        <View style={styles.netBalanceCard}>
          <Text style={styles.netBalanceLabel}>Net Balance</Text>
          <Text style={[
            styles.netBalanceAmount,
            { color: (summary?.total_income || 0) - (summary?.total_expense || 0) - (summary?.total_investment || 0) >= 0 ? COLORS.income : COLORS.expense }
          ]}>
            {formatCurrency((summary?.total_income || 0) - (summary?.total_expense || 0) - (summary?.total_investment || 0))}
          </Text>
        </View>

        {/* Expense Breakdown */}
        {summary?.expense_by_category && Object.keys(summary.expense_by_category).length > 0 && (
          <View style={styles.breakdownCard}>
            <Text style={styles.breakdownTitle}>Expense by Category</Text>
            {Object.entries(summary.expense_by_category).map(([category, amount]) => (
              <View key={category} style={styles.breakdownItem}>
                <Text style={styles.breakdownCategory}>{category}</Text>
                <Text style={styles.breakdownAmount}>{formatCurrency(amount)}</Text>
              </View>
            ))}
          </View>
        )}

        {/* Investment Breakdown */}
        {summary?.investment_by_category && Object.keys(summary.investment_by_category).length > 0 && (
          <View style={styles.breakdownCard}>
            <Text style={styles.breakdownTitle}>Investment by Category</Text>
            {Object.entries(summary.investment_by_category).map(([category, amount]) => (
              <View key={category} style={styles.breakdownItem}>
                <Text style={styles.breakdownCategory}>{category}</Text>
                <Text style={styles.breakdownAmount}>{formatCurrency(amount)}</Text>
              </View>
            ))}
          </View>
        )}
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: COLORS.background,
  },
  scrollView: {
    flex: 1,
  },
  loadingContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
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
  dateRangeContainer: {
    padding: SPACING.md,
    backgroundColor: COLORS.surface,
    marginVertical: SPACING.sm,
  },
  dateRangeLabel: {
    fontSize: FONT_SIZES.sm,
    color: COLORS.textSecondary,
    marginBottom: SPACING.sm,
  },
  dateRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  dateButton: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: COLORS.background,
    padding: SPACING.sm,
    borderRadius: 8,
    flex: 1,
  },
  dateText: {
    marginLeft: SPACING.sm,
    fontSize: FONT_SIZES.md,
    color: COLORS.text,
  },
  dateSeparator: {
    marginHorizontal: SPACING.sm,
    color: COLORS.textSecondary,
  },
  cardsContainer: {
    padding: SPACING.md,
  },
  card: {
    backgroundColor: COLORS.surface,
    padding: SPACING.md,
    borderRadius: 12,
    marginBottom: SPACING.md,
    borderLeftWidth: 4,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
    elevation: 3,
  },
  cardHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: SPACING.sm,
  },
  cardTitle: {
    fontSize: FONT_SIZES.md,
    color: COLORS.textSecondary,
    marginLeft: SPACING.sm,
  },
  cardAmount: {
    fontSize: FONT_SIZES.xxl,
    fontWeight: 'bold',
    marginBottom: SPACING.xs,
  },
  cardCount: {
    fontSize: FONT_SIZES.sm,
    color: COLORS.textSecondary,
  },
  netBalanceCard: {
    backgroundColor: COLORS.surface,
    padding: SPACING.lg,
    marginHorizontal: SPACING.md,
    marginBottom: SPACING.md,
    borderRadius: 12,
    alignItems: 'center',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
    elevation: 3,
  },
  netBalanceLabel: {
    fontSize: FONT_SIZES.md,
    color: COLORS.textSecondary,
    marginBottom: SPACING.sm,
  },
  netBalanceAmount: {
    fontSize: FONT_SIZES.xxxl,
    fontWeight: 'bold',
  },
  breakdownCard: {
    backgroundColor: COLORS.surface,
    padding: SPACING.md,
    marginHorizontal: SPACING.md,
    marginBottom: SPACING.md,
    borderRadius: 12,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
    elevation: 3,
  },
  breakdownTitle: {
    fontSize: FONT_SIZES.lg,
    fontWeight: '600',
    color: COLORS.text,
    marginBottom: SPACING.md,
  },
  breakdownItem: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: SPACING.sm,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.border,
  },
  breakdownCategory: {
    fontSize: FONT_SIZES.md,
    color: COLORS.text,
  },
  breakdownAmount: {
    fontSize: FONT_SIZES.md,
    fontWeight: '600',
    color: COLORS.text,
  },
});
