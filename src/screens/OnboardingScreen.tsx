import React, { useState } from 'react';
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  StyleSheet,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  Modal,
} from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { UserProfile } from '../types';
import { COUNTRIES, CountryData } from '../data/countries';
import UserStorage from '../utils/userStorage';

interface OnboardingScreenProps {
  onComplete: () => void;
}

const OnboardingScreen: React.FC<OnboardingScreenProps> = ({ onComplete }) => {
  const [step, setStep] = useState(1);
  const [name, setName] = useState('');
  const [age, setAge] = useState('');
  const [country, setCountry] = useState<CountryData | null>(null);
  const [state, setState] = useState('');
  const [showCountryPicker, setShowCountryPicker] = useState(false);
  const [showStatePicker, setShowStatePicker] = useState(false);

  const handleNext = () => {
    if (step === 1) {
      if (!name.trim() || !age.trim()) {
        alert('Please enter your name and age');
        return;
      }
      if (parseInt(age) < 13 || parseInt(age) > 120) {
        alert('Please enter a valid age');
        return;
      }
      setStep(2);
    }
  };

  const handleComplete = async () => {
    if (!country || !state) {
      alert('Please select your country and state');
      return;
    }

    const profile: UserProfile = {
      name: name.trim(),
      age: age.trim(),
      country: country.name,
      state: state,
      completedAt: Date.now(),
    };

    await UserStorage.saveUserProfile(profile);
    onComplete();
  };

  const handleCountrySelect = (selectedCountry: CountryData) => {
    setCountry(selectedCountry);
    setState(''); // Reset state when country changes
    setShowCountryPicker(false);
  };

  const handleStateSelect = (selectedState: string) => {
    setState(selectedState);
    setShowStatePicker(false);
  };

  const renderPicker = (
    visible: boolean,
    onClose: () => void,
    title: string,
    options: string[],
    onSelect: (item: string) => void
  ) => (
    <Modal visible={visible} transparent animationType="slide">
      <View style={styles.modalBackdrop}>
        <View style={styles.modalContent}>
          <View style={styles.modalHeader}>
            <Text style={styles.modalTitle}>{title}</Text>
            <TouchableOpacity onPress={onClose} style={styles.closeButton}>
              <Text style={styles.closeText}>✕</Text>
            </TouchableOpacity>
          </View>
          <ScrollView style={styles.optionsList}>
            {options.map((item, index) => (
              <TouchableOpacity
                key={index}
                style={styles.option}
                onPress={() => onSelect(item)}
              >
                <Text style={styles.optionText}>{item}</Text>
              </TouchableOpacity>
            ))}
          </ScrollView>
        </View>
      </View>
    </Modal>
  );

  return (
    <LinearGradient colors={['#1a1a1a', '#000']} style={styles.container}>
      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
        style={styles.keyboardView}
      >
        <ScrollView
          contentContainerStyle={styles.scrollContent}
          keyboardShouldPersistTaps="handled"
        >
          <View style={styles.header}>
            <Text style={styles.emoji}>👋</Text>
            <Text style={styles.title}>Welcome!</Text>
            <Text style={styles.subtitle}>
              {step === 1 ? "Let's get to know you" : "Where are you from?"}
            </Text>
          </View>

          <View style={styles.progressContainer}>
            <View style={[styles.progressBar, step >= 1 && styles.progressBarActive]} />
            <View style={[styles.progressBar, step >= 2 && styles.progressBarActive]} />
          </View>

          {step === 1 ? (
            <View style={styles.form}>
              <View style={styles.inputGroup}>
                <Text style={styles.label}>Your Name</Text>
                <TextInput
                  style={styles.input}
                  placeholder="Enter your name"
                  placeholderTextColor="#666"
                  value={name}
                  onChangeText={setName}
                  autoCapitalize="words"
                  returnKeyType="next"
                />
              </View>

              <View style={styles.inputGroup}>
                <Text style={styles.label}>Your Age</Text>
                <TextInput
                  style={styles.input}
                  placeholder="Enter your age"
                  placeholderTextColor="#666"
                  value={age}
                  onChangeText={setAge}
                  keyboardType="number-pad"
                  maxLength={3}
                  returnKeyType="done"
                />
              </View>

              <TouchableOpacity style={styles.button} onPress={handleNext}>
                <Text style={styles.buttonText}>Next →</Text>
              </TouchableOpacity>
            </View>
          ) : (
            <View style={styles.form}>
              <View style={styles.inputGroup}>
                <Text style={styles.label}>Country</Text>
                <TouchableOpacity
                  style={styles.picker}
                  onPress={() => setShowCountryPicker(true)}
                >
                  <Text style={country ? styles.pickerTextSelected : styles.pickerText}>
                    {country ? country.name : 'Select your country'}
                  </Text>
                  <Text style={styles.pickerArrow}>▼</Text>
                </TouchableOpacity>
              </View>

              {country && (
                <View style={styles.inputGroup}>
                  <Text style={styles.label}>State / Region</Text>
                  <TouchableOpacity
                    style={styles.picker}
                    onPress={() => setShowStatePicker(true)}
                  >
                    <Text style={state ? styles.pickerTextSelected : styles.pickerText}>
                      {state || 'Select your state'}
                    </Text>
                    <Text style={styles.pickerArrow}>▼</Text>
                  </TouchableOpacity>
                </View>
              )}

              <View style={styles.buttonRow}>
                <TouchableOpacity
                  style={styles.buttonSecondary}
                  onPress={() => setStep(1)}
                >
                  <Text style={styles.buttonSecondaryText}>← Back</Text>
                </TouchableOpacity>

                <TouchableOpacity
                  style={[styles.button, styles.buttonPrimary]}
                  onPress={handleComplete}
                >
                  <Text style={styles.buttonText}>Complete</Text>
                </TouchableOpacity>
              </View>
            </View>
          )}

          <Modal visible={showCountryPicker} transparent animationType="slide">
            <View style={styles.modalBackdrop}>
              <View style={styles.modalContent}>
                <View style={styles.modalHeader}>
                  <Text style={styles.modalTitle}>Select Country</Text>
                  <TouchableOpacity
                    onPress={() => setShowCountryPicker(false)}
                    style={styles.closeButton}
                  >
                    <Text style={styles.closeText}>✕</Text>
                  </TouchableOpacity>
                </View>
                <ScrollView style={styles.optionsList}>
                  {COUNTRIES.map((c) => (
                    <TouchableOpacity
                      key={c.code}
                      style={styles.option}
                      onPress={() => handleCountrySelect(c)}
                    >
                      <Text style={styles.optionText}>{c.name}</Text>
                    </TouchableOpacity>
                  ))}
                </ScrollView>
              </View>
            </View>
          </Modal>

          {country &&
            renderPicker(
              showStatePicker,
              () => setShowStatePicker(false),
              'Select State',
              country.states,
              handleStateSelect
            )}
        </ScrollView>
      </KeyboardAvoidingView>
    </LinearGradient>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  keyboardView: {
    flex: 1,
  },
  scrollContent: {
    flexGrow: 1,
    justifyContent: 'center',
    padding: 24,
  },
  header: {
    alignItems: 'center',
    marginBottom: 40,
  },
  emoji: {
    fontSize: 60,
    marginBottom: 16,
  },
  title: {
    fontSize: 36,
    fontWeight: '900',
    color: '#fff',
    marginBottom: 8,
  },
  subtitle: {
    fontSize: 16,
    color: '#aaa',
    fontWeight: '600',
  },
  progressContainer: {
    flexDirection: 'row',
    gap: 8,
    marginBottom: 40,
  },
  progressBar: {
    flex: 1,
    height: 4,
    backgroundColor: '#333',
    borderRadius: 2,
  },
  progressBarActive: {
    backgroundColor: '#4A90E2',
  },
  form: {
    gap: 24,
  },
  inputGroup: {
    gap: 8,
  },
  label: {
    fontSize: 14,
    fontWeight: '700',
    color: '#fff',
    textTransform: 'uppercase',
    letterSpacing: 1,
  },
  input: {
    backgroundColor: '#1a1a1a',
    borderWidth: 2,
    borderColor: '#333',
    borderRadius: 16,
    paddingHorizontal: 20,
    paddingVertical: 16,
    fontSize: 18,
    color: '#fff',
    fontWeight: '600',
  },
  picker: {
    backgroundColor: '#1a1a1a',
    borderWidth: 2,
    borderColor: '#333',
    borderRadius: 16,
    paddingHorizontal: 20,
    paddingVertical: 16,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  pickerText: {
    fontSize: 18,
    color: '#666',
    fontWeight: '600',
  },
  pickerTextSelected: {
    fontSize: 18,
    color: '#fff',
    fontWeight: '600',
  },
  pickerArrow: {
    fontSize: 12,
    color: '#666',
  },
  button: {
    backgroundColor: '#4A90E2',
    paddingVertical: 18,
    borderRadius: 16,
    alignItems: 'center',
    marginTop: 16,
  },
  buttonText: {
    fontSize: 18,
    fontWeight: '700',
    color: '#fff',
  },
  buttonRow: {
    flexDirection: 'row',
    gap: 12,
    marginTop: 16,
  },
  buttonSecondary: {
    flex: 1,
    backgroundColor: '#333',
    paddingVertical: 18,
    borderRadius: 16,
    alignItems: 'center',
  },
  buttonSecondaryText: {
    fontSize: 18,
    fontWeight: '700',
    color: '#fff',
  },
  buttonPrimary: {
    flex: 1,
  },
  modalBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.9)',
    justifyContent: 'flex-end',
  },
  modalContent: {
    backgroundColor: '#1a1a1a',
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    paddingBottom: 40,
    maxHeight: '70%',
  },
  modalHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    padding: 24,
    borderBottomWidth: 1,
    borderBottomColor: '#333',
  },
  modalTitle: {
    fontSize: 20,
    fontWeight: '700',
    color: '#fff',
  },
  closeButton: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: '#333',
    justifyContent: 'center',
    alignItems: 'center',
  },
  closeText: {
    fontSize: 18,
    color: '#fff',
    fontWeight: '700',
  },
  optionsList: {
    paddingHorizontal: 24,
  },
  option: {
    paddingVertical: 16,
    paddingHorizontal: 20,
    backgroundColor: '#2a2a2a',
    borderRadius: 12,
    marginTop: 12,
  },
  optionText: {
    fontSize: 16,
    color: '#fff',
    fontWeight: '600',
  },
});

export default OnboardingScreen;
