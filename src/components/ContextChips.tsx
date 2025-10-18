import React, { useState } from 'react';
import { View, Text, TouchableOpacity, StyleSheet, Modal, ScrollView } from 'react-native';
import { Context } from '../types';

interface ContextChipsProps {
  context: Context;
  onContextChange: (context: Context) => void;
}

const OCCASIONS = ['Rainy Brunch', 'Office Day', 'Date Night', 'Gym Session', 'Weekend Casual'];
const WEATHER = ['Light Rain', 'Sunny', 'Cold', 'Hot & Humid'];
const BUDGETS = [
  { min: 2000, max: 3500, label: '₹2k–₹3.5k' },
  { min: 3000, max: 5000, label: '₹3k–₹5k' },
  { min: 4000, max: 7000, label: '₹4k–₹7k' },
  { min: 5000, max: 10000, label: '₹5k–₹10k' },
];

const ContextChips: React.FC<ContextChipsProps> = ({ context, onContextChange }) => {
  const [showOccasionPicker, setShowOccasionPicker] = useState(false);
  const [showWeatherPicker, setShowWeatherPicker] = useState(false);
  const [showBudgetPicker, setShowBudgetPicker] = useState(false);

  const handleOccasionSelect = (occasion: string) => {
    onContextChange({ ...context, occasion });
    setShowOccasionPicker(false);
  };

  const handleWeatherSelect = (weather: string) => {
    onContextChange({ ...context, weather });
    setShowWeatherPicker(false);
  };

  const handleBudgetSelect = (budget: { min: number; max: number }) => {
    onContextChange({ ...context, budgetMin: budget.min, budgetMax: budget.max });
    setShowBudgetPicker(false);
  };

  const renderPicker = (
    visible: boolean,
    onClose: () => void,
    title: string,
    options: any[],
    onSelect: (item: any) => void,
    getLabel: (item: any) => string
  ) => (
    <Modal visible={visible} transparent animationType="fade">
      <TouchableOpacity style={styles.modalBackdrop} activeOpacity={1} onPress={onClose}>
        <View style={styles.modalContent}>
          <Text style={styles.modalTitle}>{title}</Text>
          <ScrollView style={styles.optionsList}>
            {options.map((item, index) => (
              <TouchableOpacity
                key={index}
                style={styles.option}
                onPress={() => onSelect(item)}
              >
                <Text style={styles.optionText}>{getLabel(item)}</Text>
              </TouchableOpacity>
            ))}
          </ScrollView>
        </View>
      </TouchableOpacity>
    </Modal>
  );

  return (
    <View style={styles.container}>
      <TouchableOpacity style={styles.chip} onPress={() => setShowOccasionPicker(true)}>
        <Text style={styles.chipText}>{context.occasion}</Text>
      </TouchableOpacity>

      {context.weather && (
        <TouchableOpacity style={styles.chip} onPress={() => setShowWeatherPicker(true)}>
          <Text style={styles.chipText}>{context.weather}</Text>
        </TouchableOpacity>
      )}

      <TouchableOpacity style={styles.budgetChip} onPress={() => setShowBudgetPicker(true)}>
        <Text style={styles.chipText}>
          ₹{(context.budgetMin / 1000).toFixed(0)}k–₹{(context.budgetMax / 1000).toFixed(0)}k
        </Text>
      </TouchableOpacity>

      {renderPicker(
        showOccasionPicker,
        () => setShowOccasionPicker(false),
        'Select Occasion',
        OCCASIONS,
        handleOccasionSelect,
        (item) => item
      )}

      {renderPicker(
        showWeatherPicker,
        () => setShowWeatherPicker(false),
        'Select Weather',
        WEATHER,
        handleWeatherSelect,
        (item) => item
      )}

      {renderPicker(
        showBudgetPicker,
        () => setShowBudgetPicker(false),
        'Select Budget',
        BUDGETS,
        handleBudgetSelect,
        (item) => item.label
      )}
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flexDirection: 'row',
    paddingHorizontal: 16,
    paddingVertical: 12,
    gap: 8,
    backgroundColor: 'rgba(0,0,0,0.05)',
  },
  chip: {
    paddingHorizontal: 16,
    paddingVertical: 8,
    backgroundColor: '#000',
    borderRadius: 20,
  },
  budgetChip: {
    paddingHorizontal: 16,
    paddingVertical: 8,
    backgroundColor: '#4A90E2',
    borderRadius: 20,
  },
  chipText: {
    color: '#fff',
    fontSize: 13,
    fontWeight: '600',
  },
  modalBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.8)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  modalContent: {
    backgroundColor: '#1a1a1a',
    borderRadius: 20,
    padding: 24,
    width: '80%',
    maxHeight: '60%',
  },
  modalTitle: {
    fontSize: 20,
    fontWeight: '700',
    color: '#fff',
    marginBottom: 20,
    textAlign: 'center',
  },
  optionsList: {
    maxHeight: 300,
  },
  option: {
    paddingVertical: 16,
    paddingHorizontal: 20,
    backgroundColor: '#2a2a2a',
    borderRadius: 12,
    marginBottom: 10,
  },
  optionText: {
    fontSize: 16,
    color: '#fff',
    fontWeight: '600',
    textAlign: 'center',
  },
});

export default ContextChips;