import React, { useState, useEffect } from 'react';
import { StatusBar } from 'expo-status-bar';
import { StyleSheet } from 'react-native';
import { SafeAreaProvider, SafeAreaView } from 'react-native-safe-area-context';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import SplashScreen from './src/screens/SplashScreen';
import OnboardingScreen from './src/screens/OnboardingScreen';
import SwipeFeed from './src/screens/SwipeFeed';
import UserStorage from './src/utils/userStorage';

type AppState = 'splash' | 'onboarding' | 'main';

export default function App() {
  const [appState, setAppState] = useState<AppState>('splash');

  useEffect(() => {
    checkUserProfile();
  }, []);

  const checkUserProfile = async () => {
    const profile = await UserStorage.getUserProfile();
    // For now, always show splash first
    // Profile check happens after splash
  };

  const handleSplashFinish = async () => {
    const profile = await UserStorage.getUserProfile();
    if (profile) {
      console.log('Existing user:', profile);
      setAppState('main');
    } else {
      setAppState('onboarding');
    }
  };

  const handleOnboardingComplete = () => {
    setAppState('main');
  };

  const renderScreen = () => {
    switch (appState) {
      case 'splash':
        return <SplashScreen onFinish={handleSplashFinish} />;
      case 'onboarding':
        return <OnboardingScreen onComplete={handleOnboardingComplete} />;
      case 'main':
        return (
          <SafeAreaView style={styles.container} edges={['top']}>
            <SwipeFeed />
          </SafeAreaView>
        );
    }
  };

  return (
    <SafeAreaProvider>
      <GestureHandlerRootView style={{ flex: 1 }}>
        <StatusBar style="light" />
        {renderScreen()}
      </GestureHandlerRootView>
    </SafeAreaProvider>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#000',
  },
});