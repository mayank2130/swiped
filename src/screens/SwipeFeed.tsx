import SessionStorage from "../utils/sessionStorage";
import React, { useState, useRef, useEffect } from "react";
import {
  View,
  StyleSheet,
  TouchableOpacity,
  Text,
  ActivityIndicator,
  Alert,
} from "react-native";
import { ClothingProduct, Context } from "../types";
import ProductCard from "../components/ProductCard";
import CompareOverlay from "../components/CompareOverlay";
import RecommendationEngine from "../services/RecommendationEngine";
import UserStorage from "../utils/userStorage";
import SupabaseService from "../utils/SupabaseAnalytics";
import { supabase } from "../utils/supabase";

const SwipeFeed: React.FC = () => {
  const [context, setContext] = useState<Context>({
    occasion: "Rainy Brunch",
    weather: "Light Rain",
    budgetMin: 3000,
    budgetMax: 5000,
  });

  const [productQueue, setProductQueue] = useState<ClothingProduct[]>([]);
  const [currentIndex, setCurrentIndex] = useState(0);
  const currentIndexRef = useRef(0);
  const isSwipingRef = useRef(false);
  const [showCompare, setShowCompare] = useState(false);
  const [compareProducts, setCompareProducts] = useState<{
    left: ClothingProduct;
    right: ClothingProduct;
  } | null>(null);

  const dwellStartTime = useRef<number>(Date.now());
  const compareStartTime = useRef<number>(0);
  const isInitialized = useRef(false);
  const isLoadingMore = useRef(false);
  const [isLoadingProducts, setIsLoadingProducts] = useState(true);
  const productQueueRef = useRef<ClothingProduct[]>([]);

  // Update ref whenever queue changes
  useEffect(() => {
    productQueueRef.current = productQueue;
  }, [productQueue]);
  // Keep ref synced
  useEffect(() => {
    currentIndexRef.current = currentIndex;
  }, [currentIndex]);

  // Initialize once
  useEffect(() => {
    initializeEngine();
  }, []);
  // SINGLE hook for loading more + saving session
  useEffect(() => {
    dwellStartTime.current = Date.now();

    // Save session
    if (productQueue.length > 0 && currentIndex > 0) {
      SessionStorage.saveSession(productQueue, currentIndex);
    }

    // DON'T load more during initial render
    if (currentIndex === 0 || !isInitialized.current) {
      return;
    }

    // Load more products when FEWER THAN 10 remaining (was 20)
    const remaining = productQueue.length - currentIndex;
    if (remaining < 10 && productQueue.length < 216 && !isLoadingMore.current) {
      console.log(
        `📦 Loading more... (${remaining} left, index=${currentIndex})`
      );
      loadMoreProducts();
    }
  }, [currentIndex, productQueue.length]);

  const initializeEngine = async () => {
    try {
      setIsLoadingProducts(true);

      // Check for saved session first
      const savedSession = await SessionStorage.getSession();

      if (savedSession && savedSession.productQueue.length > 0) {
        console.log(
          `📱 Restoring session from index ${savedSession.currentIndex}`
        );
        setProductQueue(savedSession.productQueue);
        setCurrentIndex(savedSession.currentIndex);
        isInitialized.current = true;
        setIsLoadingProducts(false);
        return;
      }

      // Load products from database
      const { data: products, error } = await supabase
        .from("products")
        .select("*")
        .eq("in_stock", true);

      if (error || !products || products.length === 0) {
        Alert.alert("Error", "Failed to load products");
        return;
      }

      console.log(`✅ Loaded ${products.length} products`);

      const userProfile = await UserStorage.getUserProfile();

      if (userProfile) {
        RecommendationEngine.initialize(products, userProfile);

        // Start with 30 products instead of 50
        const initialQueue = RecommendationEngine.getProductQueue(context, 8);
        setProductQueue(initialQueue);
        isInitialized.current = true;

        console.log(`🎬 Queue: ${initialQueue.length} products`);
      }
    } catch (error) {
      console.error("Init error:", error);
      Alert.alert("Error", "Failed to load.");
    } finally {
      setIsLoadingProducts(false);
    }
  };

  const loadMoreProducts = () => {
    if (isLoadingMore.current || !isInitialized.current) return;

    isLoadingMore.current = true;

    setTimeout(() => {
      console.log(
        `🔄 Fetching fresh batch (seen: ${RecommendationEngine.getSeenCount()})`
      );

      const moreProducts = RecommendationEngine.getProductQueue(context, 50);

      const queueIds = new Set(productQueue.map((p) => p.id));
      const unseenProducts = moreProducts.filter((p) => !queueIds.has(p.id));

      console.log(
        `🔍 Got ${moreProducts.length} products, ${unseenProducts.length} are new`
      );

      if (unseenProducts.length > 0) {
        setProductQueue((prev) => {
          const newQueue = [...prev, ...unseenProducts];
          console.log(`📦 Queue updated: ${prev.length} → ${newQueue.length}`);
          return newQueue;
        });
      } else {
        // DON'T reset - just skip loading
        console.log("⚠️ No new products to add (all in queue already)");
      }

      isLoadingMore.current = false;
    }, 100);
  };

  const handleSwipeLeft = async () => {
    console.log("👆 SWIPE LEFT TRIGGERED");

    if (isSwipingRef.current) {
      console.log("⏸️ ALREADY SWIPING, BLOCKED");
      return;
    }

    isSwipingRef.current = true;
    console.log("✅ SWIPE LEFT PROCEEDING");

    setCurrentIndex((prevIndex) => {
      // Use ref to get latest queue
      const product = productQueueRef.current[prevIndex];

      console.log(
        `🔍 Swiping index=${prevIndex}, queue length=${productQueueRef.current.length}, product=${product?.name}`
      );

      if (!product) {
        console.log("❌ NO PRODUCT AT INDEX");
        isSwipingRef.current = false;
        return prevIndex;
      }

      const event = {
        productId: product.id,
        action: "pass" as const,
        dwellTimeMs: Date.now() - dwellStartTime.current,
        timestamp: Date.now(),
        context,
      };

      const scoredProduct = RecommendationEngine.getScoredProduct(product.id);
      SupabaseService.logSwipe(event, scoredProduct?.score);

      console.log(
        `🔖 BEFORE updateFromSwipe - seenCount: ${RecommendationEngine.getSeenCount()}`
      );
      RecommendationEngine.updateFromSwipe(event, product);
      console.log(
        `🔖 AFTER updateFromSwipe - seenCount: ${RecommendationEngine.getSeenCount()}`
      );

      setTimeout(() => {
        isSwipingRef.current = false;
      }, 300);

      return prevIndex + 1;
    });
  };

  const handleSwipeRight = async () => {
    console.log("👆 SWIPE RIGHT TRIGGERED");

    if (isSwipingRef.current) {
      console.log("⏸️ ALREADY SWIPING, BLOCKED");
      return;
    }

    isSwipingRef.current = true;
    console.log("✅ SWIPE RIGHT PROCEEDING");

    setCurrentIndex((prevIndex) => {
      const product = productQueueRef.current[prevIndex];

      console.log(
        `🔍 Swiping index=${prevIndex}, queue length=${productQueueRef.current.length}, product=${product?.name}`
      );

      if (!product) {
        console.log("❌ NO PRODUCT AT INDEX");
        isSwipingRef.current = false;
        return prevIndex;
      }

      const event = {
        productId: product.id,
        action: "like" as const,
        dwellTimeMs: Date.now() - dwellStartTime.current,
        timestamp: Date.now(),
        context,
      };

      const scoredProduct = RecommendationEngine.getScoredProduct(product.id);
      SupabaseService.logSwipe(event, scoredProduct?.score);
      SupabaseService.addToWishlist(product.id);

      console.log(
        `🔖 BEFORE updateFromSwipe - seenCount: ${RecommendationEngine.getSeenCount()}`
      );
      RecommendationEngine.updateFromSwipe(event, product);
      console.log(
        `🔖 AFTER updateFromSwipe - seenCount: ${RecommendationEngine.getSeenCount()}`
      );

      const newIndex = prevIndex + 1;

      if (newIndex % 10 === 0) {
        const tasteProfile = RecommendationEngine.getTasteProfile();
        if (tasteProfile) {
          SupabaseService.syncTasteProfile(tasteProfile);
          SupabaseService.flushSwipes();
        }
      }

      setTimeout(() => {
        isSwipingRef.current = false;
      }, 300);

      return newIndex;
    });
  };

  const handleCompareChoice = async (
    winner: ClothingProduct,
    loser: ClothingProduct
  ) => {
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

    await SupabaseService.logCompare(event);
    RecommendationEngine.updateFromCompare(winner, loser);

    setShowCompare(false);
    setCompareProducts(null);
  };

  const handleCompareDismiss = () => {
    setShowCompare(false);
    setCompareProducts(null);
  };

  // const handleContextChange = (newContext: Context) => {
  //   setContext(newContext);
  // };

  // const exportAnalytics = async () => {
  //   const data = await Analytics.exportData();
  //   const tasteProfile = RecommendationEngine.getTasteProfile();

  //   console.log("\n========== ANALYTICS EXPORT ==========");
  //   console.log("Total Interactions:", data.totalInteractions);
  //   console.log("\nSwipe Events:", data.swipes.length);
  //   console.log("Compare Events:", data.compares.length);

  //   const likes = data.swipes.filter((s: any) => s.action === "like");
  //   const passes = data.swipes.filter((s: any) => s.action === "pass");

  //   console.log("\nLikes:", likes.length);
  //   console.log("Passes:", passes.length);

  //   if (tasteProfile) {
  //     console.log("\n📊 Taste Profile:");
  //     console.log(
  //       "Category Scores:",
  //       Object.fromEntries(tasteProfile.categoryScores)
  //     );
  //     console.log(
  //       "Taste Vector (first 10 dims):",
  //       tasteProfile.tasteVector.slice(0, 10)
  //     );
  //   }

  //   console.log("======================================\n");

  //   alert(
  //     `📊 Analytics Exported!\n\n✅ Likes: ${likes.length}\n❌ Passes: ${passes.length}\n🆚 Compares: ${data.compares.length}`
  //   );
  // };

  const handleRestart = async () => {
    // Clear saved session
    await SessionStorage.clearSession();

    setCurrentIndex(0);
    RecommendationEngine.reset();

    // Reinitialize with fresh queue
    const freshQueue = RecommendationEngine.getProductQueue(context, 50);
    setProductQueue(freshQueue);

    console.log("🔄 Session restarted");
  };

  const currentProduct = productQueue[currentIndex];

  console.log(`📺 RENDER: index=${currentIndex}, queue=${productQueue.length}`);
  console.log(
    `📺 Product at [${currentIndex}]:`,
    currentProduct ? currentProduct.name : "undefined"
  );

  if (isLoadingProducts) {
    return (
      <View style={styles.loadingContainer}>
        <ActivityIndicator size="large" color="#fff" />
        <Text style={styles.loadingText}>Loading products...</Text>
      </View>
    );
  }

  if (productQueue.length === 0) {
    return (
      <View style={styles.endContainer}>
        <Text style={styles.endText}>Loading...</Text>
      </View>
    );
  }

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
        {/* <TouchableOpacity
          style={styles.exportButtonEnd}
          onPress={exportAnalytics}
        >
          <Text style={styles.exportText}>📊 Export Data</Text>
        </TouchableOpacity> */}
      </View>
    );
  }

  const nextIndex = currentIndex + 1;

  if (currentIndex >= productQueue.length) {
    console.log("🛑 END SCREEN SHOWN");
    return (
      <View style={styles.endContainer}>
        <Text style={styles.endText}>🎉 All done!</Text>
        // ...
      </View>
    );
  }

  // Check if product exists before rendering
  if (!currentProduct) {
    console.log("⚠️ NO PRODUCT AT CURRENT INDEX");
    return (
      <View style={styles.endContainer}>
        <Text style={styles.endText}>Error: No product found</Text>
      </View>
    );
  }

  return (
    <View style={styles.container}>
      {/* <ContextChips context={context} onContextChange={handleContextChange} /> */}

      <View style={styles.cardContainer}>
        {/* Third card (back) - zIndex 1 */}
        {currentIndex + 2 < productQueue.length && (
          <View
            style={[
              styles.cardWrapper,
              {
                transform: [{ scale: 0.88 }, { translateY: 40 }],
                opacity: 0.3,
              },
            ]}
          >
            <ProductCard
              product={productQueue[currentIndex + 2]}
              onSwipeLeft={() => {}}
              onSwipeRight={() => {}}
            />
          </View>
        )}
        {/* Second card (middle) - zIndex 2 */}
        {nextIndex < productQueue.length && (
          <View
            style={[
              styles.cardWrapper,
              {
                transform: [{ scale: 0.92 }, { translateY: 20 }],
                opacity: 0.5,
              },
            ]}
          >
            <ProductCard
              product={productQueue[nextIndex]}
              onSwipeLeft={() => {}}
              onSwipeRight={() => {}}
            />
          </View>
        )}
        {/* Front card - renders last, appears on top */}
        <View style={styles.cardWrapper}>
          <ProductCard
            product={productQueue[currentIndex]}
            onSwipeLeft={handleSwipeLeft}
            onSwipeRight={handleSwipeRight}
          />
        </View>
      </View>

      {showCompare && compareProducts && (
        <CompareOverlay
          leftProduct={compareProducts.left}
          rightProduct={compareProducts.right}
          onChoose={handleCompareChoice}
          onDismiss={handleCompareDismiss}
        />
      )}
{/* 
      <TouchableOpacity style={styles.exportButton} onPress={exportAnalytics}>
        <Text style={styles.exportText}>📊</Text>
      </TouchableOpacity> */}
    </View>
  );
};

const styles = StyleSheet.create({
  loadingContainer: {
    flex: 1,
    backgroundColor: "#000",
    justifyContent: "center",
    alignItems: "center",
  },
  loadingText: {
    color: "#fff",
    fontSize: 16,
    marginTop: 20,
  },
  container: {
    flex: 1,
    backgroundColor: "#000",
  },
  cardContainer: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
  },
  cardWrapper: {
    position: "absolute",
    width: "100%",
    height: "100%",
  },
  footer: {
    paddingVertical: 20,
    alignItems: "center",
  },
  counter: {
    fontSize: 16,
    color: "#666",
    fontWeight: "600",
  },
  endContainer: {
    flex: 1,
    backgroundColor: "#000",
    justifyContent: "center",
    alignItems: "center",
    padding: 40,
  },
  endText: {
    fontSize: 48,
    color: "#fff",
    fontWeight: "700",
    marginBottom: 16,
  },
  endSubtext: {
    fontSize: 18,
    color: "#aaa",
    marginBottom: 40,
  },
  restartButton: {
    backgroundColor: "#4A90E2",
    paddingHorizontal: 40,
    paddingVertical: 16,
    borderRadius: 30,
    marginBottom: 20,
  },
  restartText: {
    color: "#fff",
    fontSize: 18,
    fontWeight: "700",
  },
  exportButton: {
    position: "absolute",
    bottom: 40,
    right: 20,
    width: 60,
    height: 60,
    borderRadius: 30,
    backgroundColor: "#4A90E2",
    justifyContent: "center",
    alignItems: "center",
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.3,
    shadowRadius: 6,
    elevation: 8,
  },
  exportButtonEnd: {
    backgroundColor: "#333",
    paddingHorizontal: 30,
    paddingVertical: 14,
    borderRadius: 25,
  },
  exportText: {
    fontSize: 24,
  },
  backCard: {
    zIndex: 1,
  },
  middleCard: {
    zIndex: 2,
  },
  frontCard: {
    zIndex: 3,
  },
});

export default SwipeFeed;
