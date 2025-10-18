import React, { useState, useRef, useEffect } from 'react';
import {
  View,
  StyleSheet,
  TouchableOpacity,
  Text,
  Dimensions,
} from 'react-native';
import { Product, Context, ReasonTag } from '../types';
import { ALL_PRODUCTS } from '../data/product';
import ProductCard from '../components/ProductCard';
import CompareOverlay from '../components/CompareOverlay';
import ContextChips from '../components/ContextChips';
import ReasonStickers from '../components/ReasonStickers';
import Analytics from '../utils/analytics';
import RecommendationEngine from '../services/RecommendationEngine';
import UserStorage from '../utils/userStorage';

const { height } = Dimensions.get('window');

const SwipeFeed: React.FC = () => {
  const [context, setContext] = useState<Context>({
    occasion: 'Rainy Brunch',
    weather: 'Light Rain',
    budgetMin: 3000,
    budgetMax: 5000,
  });

  const [productQueue, setProductQueue] = useState<Product[]>([]);
  const [currentIndex, setCurrentIndex] = useState(0);
  const [nextIndex, setNextIndex] = useState(1);
  const [showCompare, setShowCompare] = useState(false);
  const [compareProducts, setCompareProducts] = useState<{
    left: Product;
    right: Product;
  } | null>(null);
  const [showReasons, setShowReasons] = useState(false);
  const [currentReasonProduct, setCurrentReasonProduct] = useState<Product | null>(null);

  const dwellStartTime = useRef<number>(Date.now());
  const compareStartTime = useRef<number>(0);
  const isInitialized = useRef(false);

  // Initialize recommendation engine
  useEffect(() => {
    initializeEngine();
  }, []);

  // Re-rank queue when context changes
  useEffect(() => {
    if (isInitialized.current && currentIndex > 0) {
      console.log('🔄 Context changed, re-ranking remaining products');
      reRankQueue();
    }
  }, [context]);

  const initializeEngine = async () => {
    const userProfile = await UserStorage.getUserProfile();
    if (userProfile) {
      RecommendationEngine.initialize(ALL_PRODUCTS, userProfile);
      const initialQueue = RecommendationEngine.getProductQueue(context);
      setProductQueue(initialQueue);
      setNextIndex(1);
      isInitialized.current = true;
      
      console.log(`🎬 Initial Queue: ${initialQueue.length} products`);
    }
  };

  const reRankQueue = () => {
    const remainingProducts = productQueue.slice(currentIndex);
    const newQueue = RecommendationEngine.getProductQueue(context);
    
    // Keep current product, replace rest with re-ranked queue
    setProductQueue([
      productQueue[currentIndex],
      ...newQueue.filter(p => p.id !== productQueue[currentIndex].id)
    ]);
  };

  useEffect(() => {
    dwellStartTime.current = Date.now();
  }, [currentIndex]);

  const handleSwipeRight = () => {
    const product = productQueue[currentIndex];
    const dwellTime = Date.now() - dwellStartTime.current;

    const event = {
      productId: product.id,
      action: 'like' as const,
      dwellTimeMs: dwellTime,
      timestamp: Date.now(),
      context,
    };

    Analytics.logSwipe(event);
    RecommendationEngine.updateFromSwipe(event, product);

    moveToNextProduct();
  };

  const handleSwipeLeft = () => {
    const product = productQueue[currentIndex];
    const dwellTime = Date.now() - dwellStartTime.current;

    const event = {
      productId: product.id,
      action: 'pass' as const,
      dwellTimeMs: dwellTime,
      timestamp: Date.now(),
      context,
    };

    Analytics.logSwipe(event);
    RecommendationEngine.updateFromSwipe(event, product);

    moveToNextProduct();
  };

  const moveToNextProduct = () => {
    const next = currentIndex + 1;

    if (next >= productQueue.length) {
      setCurrentIndex(productQueue.length);
      return;
    }

    // Every 5 swipes, re-rank remaining queue with updated preferences
    if (next % 5 === 0 && next < productQueue.length - 2) {
      console.log('🔄 Re-ranking queue based on learned preferences');
      const unseenProducts = productQueue.slice(next);
      const rerankedQueue = RecommendationEngine.getProductQueue(context);
      
      setProductQueue([
        ...productQueue.slice(0, next),
        ...rerankedQueue.filter(p => unseenProducts.some(up => up.id === p.id))
      ]);
    }

    setNextIndex(next + 1 < productQueue.length ? next + 1 : next);
    setCurrentIndex(next);

    // Trigger compare overlay at specific indices (after cold start)
    if ((next === 6 || next === 10) && next < productQueue.length - 1) {
      setTimeout(() => {
        setCompareProducts({
          left: productQueue[next],
          right: productQueue[next + 1],
        });
        setShowCompare(true);
        compareStartTime.current = Date.now();
      }, 500);
    }
  };

  const handleLongPress = () => {
    setCurrentReasonProduct(productQueue[currentIndex]);
    setShowReasons(true);
  };

  const handleReasonSelect = (reasons: ReasonTag[]) => {
    if (currentReasonProduct) {
      console.log(`📝 Reason tags for ${currentReasonProduct.name}:`, reasons);
    }
    setCurrentReasonProduct(null);
  };

  const handleCompareChoice = (winner: Product) => {
    if (!compareProducts) return;

    const event = {
      leftProductId: compareProducts.left.id,
      rightProductId: compareProducts.right.id,
      winner: winner.id,
      timeToChoiceMs: Date.now() - compareStartTime.current,
      reasons: [],
      context,
      timestamp: Date.now(),
    };

    Analytics.logCompare(event);
    RecommendationEngine.updateFromCompare(
      event,
      winner,
      winner.id === compareProducts.left.id ? compareProducts.right : compareProducts.left
    );

    setShowCompare(false);
    setCompareProducts(null);
  };

  const handleCompareDismiss = () => {
    setShowCompare(false);
    setCompareProducts(null);
  };

  const handleContextChange = (newContext: Context) => {
    setContext(newContext);
  };

  const exportAnalytics = async () => {
    const data = await Analytics.exportData();
    const tasteProfile = RecommendationEngine.getTasteProfile();
    
    console.log('\n========== ANALYTICS EXPORT ==========');
    console.log('Total Interactions:', data.totalInteractions);
    console.log('\nSwipe Events:', data.swipes.length);
    console.log('Compare Events:', data.compares.length);
    
    const likes = data.swipes.filter((s: any) => s.action === 'like');
    const passes = data.swipes.filter((s: any) => s.action === 'pass');
    
    console.log('\nLikes:', likes.length);
    console.log('Passes:', passes.length);
    console.log('\nAverage dwell time:', 
      (data.swipes.reduce((acc: number, s: any) => acc + s.dwellTimeMs, 0) / data.swipes.length / 1000).toFixed(2), 
      'seconds'
    );
    
    if (tasteProfile) {
      console.log('\n📊 Learned Taste Profile:');
      console.log('Category Preferences:', Object.fromEntries(tasteProfile.categoryScores));
      console.log('Price Preferences:', tasteProfile.pricePreferences);
    }
    
    console.log('\nDetailed Data:');
    console.log(JSON.stringify(data, null, 2));
    console.log('======================================\n');
    
    alert(`📊 Analytics Exported!\n\n✅ Likes: ${likes.length}\n❌ Passes: ${passes.length}\n🆚 Compares: ${data.compares.length}\n\nCheck console for taste profile.`);
  };

  const handleRestart = () => {
    setCurrentIndex(0);
    setNextIndex(1);
    RecommendationEngine.reset();
    const freshQueue = RecommendationEngine.getProductQueue(context);
    setProductQueue(freshQueue);
    console.log('🔄 Session restarted with fresh recommendations');
  };

  if (currentIndex >= productQueue.length) {
    return (
      <View style={styles.endContainer}>
        <Text style={styles.endText}>🎉 All done!</Text>
        <Text style={styles.endSubtext}>
          You've reviewed {productQueue.length} products
        </Text>
        <TouchableOpacity style={styles.restartButton} onPress={handleRestart}>
          <Text style={styles.restartText}>Start Over</Text>
        </TouchableOpacity>
        <TouchableOpacity style={styles.exportButtonEnd} onPress={exportAnalytics}>
          <Text style={styles.exportText}>📊 Export Data</Text>
        </TouchableOpacity>
      </View>
    );
  }

  return (
    <View style={styles.container}>
      <ContextChips context={context} onContextChange={handleContextChange} />

      <View style={styles.cardContainer}>
        <ProductCard
          key={`current-${productQueue[currentIndex].id}`}
          product={productQueue[currentIndex]}
          onSwipeLeft={handleSwipeLeft}
          onSwipeRight={handleSwipeRight}
          onLongPress={handleLongPress}
        />
        
        {nextIndex < productQueue.length && (
          <View style={styles.hiddenCard}>
            <ProductCard
              key={`next-${productQueue[nextIndex].id}`}
              product={productQueue[nextIndex]}
              onSwipeLeft={() => {}}
              onSwipeRight={() => {}}
              onLongPress={() => {}}
            />
          </View>
        )}
      </View>

      <View style={styles.footer}>
        <Text style={styles.counter}>
          {currentIndex + 1} / {productQueue.length}
        </Text>
      </View>

      {showCompare && compareProducts && (
        <CompareOverlay
          leftProduct={compareProducts.left}
          rightProduct={compareProducts.right}
          onChoose={handleCompareChoice}
          onDismiss={handleCompareDismiss}
        />
      )}

      {showReasons && currentReasonProduct && (
        <ReasonStickers
          visible={showReasons}
          category={currentReasonProduct.category as 'sneaker' | 'perfume'}
          onSelect={handleReasonSelect}
          onClose={() => {
            setShowReasons(false);
            setCurrentReasonProduct(null);
          }}
        />
      )}

      <TouchableOpacity style={styles.exportButton} onPress={exportAnalytics}>
        <Text style={styles.exportText}>📊</Text>
      </TouchableOpacity>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#000',
  },
  cardContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  hiddenCard: {
    position: 'absolute',
    opacity: 0,
    zIndex: -1,
  },
  footer: {
    paddingVertical: 20,
    alignItems: 'center',
  },
  counter: {
    fontSize: 16,
    color: '#666',
    fontWeight: '600',
  },
  endContainer: {
    flex: 1,
    backgroundColor: '#000',
    justifyContent: 'center',
    alignItems: 'center',
    padding: 40,
  },
  endText: {
    fontSize: 48,
    color: '#fff',
    fontWeight: '700',
    marginBottom: 16,
  },
  endSubtext: {
    fontSize: 18,
    color: '#aaa',
    marginBottom: 40,
  },
  restartButton: {
    backgroundColor: '#4A90E2',
    paddingHorizontal: 40,
    paddingVertical: 16,
    borderRadius: 30,
    marginBottom: 20,
  },
  restartText: {
    color: '#fff',
    fontSize: 18,
    fontWeight: '700',
  },
  exportButton: {
    position: 'absolute',
    bottom: 40,
    right: 20,
    width: 60,
    height: 60,
    borderRadius: 30,
    backgroundColor: '#4A90E2',
    justifyContent: 'center',
    alignItems: 'center',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.3,
    shadowRadius: 6,
    elevation: 8,
  },
  exportButtonEnd: {
    backgroundColor: '#333',
    paddingHorizontal: 30,
    paddingVertical: 14,
    borderRadius: 25,
  },
  exportText: {
    fontSize: 24,
  },
});

export default SwipeFeed;