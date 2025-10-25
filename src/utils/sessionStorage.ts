import AsyncStorage from '@react-native-async-storage/async-storage';
import { ClothingProduct } from '../types';

const SESSION_KEY = 'swipe_session';

interface SwipeSession {
  productQueue: ClothingProduct[];
  currentIndex: number;
  timestamp: number;
}

class SessionStorage {
  async saveSession(productQueue: ClothingProduct[], currentIndex: number) {
    try {
      const session: SwipeSession = {
        productQueue,
        currentIndex,
        timestamp: Date.now(),
      };
      await AsyncStorage.setItem(SESSION_KEY, JSON.stringify(session));
    } catch (error) {
      console.error('Failed to save session:', error);
    }
  }

  async getSession(): Promise<SwipeSession | null> {
    try {
      const data = await AsyncStorage.getItem(SESSION_KEY);
      if (!data) return null;

      const session: SwipeSession = JSON.parse(data);
      
      // Expire sessions older than 24 hours
      const hoursSinceSession = (Date.now() - session.timestamp) / (1000 * 60 * 60);
      if (hoursSinceSession > 24) {
        await this.clearSession();
        return null;
      }

      return session;
    } catch (error) {
      console.error('Failed to load session:', error);
      return null;
    }
  }

  async clearSession() {
    try {
      await AsyncStorage.removeItem(SESSION_KEY);
    } catch (error) {
      console.error('Failed to clear session:', error);
    }
  }
}

export default new SessionStorage();