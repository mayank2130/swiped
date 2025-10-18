import AsyncStorage from '@react-native-async-storage/async-storage';
import { SwipeEvent, CompareEvent, UserProfile } from '../types';
import UserStorage from './userStorage';

class Analytics {
  private static instance: Analytics;
  private swipeEvents: SwipeEvent[] = [];
  private compareEvents: CompareEvent[] = [];
  private userProfile: UserProfile | null = null;

  private constructor() {
    this.loadUserProfile();
  }

  static getInstance(): Analytics {
    if (!Analytics.instance) {
      Analytics.instance = new Analytics();
    }
    return Analytics.instance;
  }

  private async loadUserProfile() {
    this.userProfile = await UserStorage.getUserProfile();
  }

  async logSwipe(event: SwipeEvent) {
    this.swipeEvents.push(event);
    console.log('Swipe Event:', event);
    await this.persist();
  }

  async logCompare(event: CompareEvent) {
    this.compareEvents.push(event);
    console.log('Compare Event:', event);
    await this.persist();
  }

  private async persist() {
    try {
      await AsyncStorage.setItem(
        'swipeEvents',
        JSON.stringify(this.swipeEvents)
      );
      await AsyncStorage.setItem(
        'compareEvents',
        JSON.stringify(this.compareEvents)
      );
    } catch (error) {
      console.error('Failed to persist analytics:', error);
    }
  }

  async getAnalytics() {
    if (!this.userProfile) {
      this.userProfile = await UserStorage.getUserProfile();
    }

    return {
      user: this.userProfile,
      swipes: this.swipeEvents,
      compares: this.compareEvents,
      totalInteractions: this.swipeEvents.length + this.compareEvents.length,
    };
  }

  async exportData() {
    const data = await this.getAnalytics();
    console.log('Export Data:', JSON.stringify(data, null, 2));
    return data;
  }
}

export default Analytics.getInstance();