import React, { useRef, useEffect, useState } from "react";
import {
  View,
  Text,
  Image,
  StyleSheet,
  Dimensions,
  Animated,
  PanResponder,
  TouchableOpacity,
  ScrollView,
  Modal,
  ActivityIndicator,
} from "react-native";
import { ClothingProduct } from "../types";
import * as Haptics from "expo-haptics";

const { width, height } = Dimensions.get("window");

interface ProductCardProps {
  product: ClothingProduct;
  onSwipeLeft: () => void;
  onSwipeRight: () => void;
}

const ProductCard: React.FC<ProductCardProps> = ({
  product,
  onSwipeLeft,
  onSwipeRight,
}) => {
  const translateX = useRef(new Animated.Value(0)).current;
  const opacity = useRef(new Animated.Value(1)).current;
  const longPressTimer = useRef<NodeJS.Timeout | null>(null);
  const hasSwipedRef = useRef(false);
  const [currentImageIndex, setCurrentImageIndex] = useState(0);
  const [isFullView, setIsFullView] = useState(false);

  const { width, height } = Dimensions.get("window");

  // Reset animation values when product changes
  useEffect(() => {
    translateX.setValue(0);
    opacity.setValue(1);
    hasSwipedRef.current = false;
    setCurrentImageIndex(0);

    return () => {
      if (longPressTimer.current) {
        clearTimeout(longPressTimer.current);
        longPressTimer.current = null;
      }
    };
  }, [product.id]);

  const panResponder = useRef(
    PanResponder.create({
      onStartShouldSetPanResponder: () => false,
      onMoveShouldSetPanResponder: (_, gesture) => {
        if (hasSwipedRef.current) return false;

        const isHorizontalSwipe =
          Math.abs(gesture.dx) > Math.abs(gesture.dy) * 2 &&
          Math.abs(gesture.dx) > 15;

        return isHorizontalSwipe;
      },
      onPanResponderGrant: () => {
        if (hasSwipedRef.current) return;
        translateX.flattenOffset();

        longPressTimer.current = setTimeout(() => {
          Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Heavy);
        }, 500);
      },
      onPanResponderMove: (_, gesture) => {
        if (hasSwipedRef.current) return;

        if (
          longPressTimer.current &&
          (Math.abs(gesture.dx) > 10 || Math.abs(gesture.dy) > 10)
        ) {
          clearTimeout(longPressTimer.current);
          longPressTimer.current = null;
        }

        // Only move horizontally
        translateX.setValue(gesture.dx);
      },
      onPanResponderRelease: (_, gesture) => {
        if (hasSwipedRef.current) return;

        if (longPressTimer.current) {
          clearTimeout(longPressTimer.current);
          longPressTimer.current = null;
        }

        const SWIPE_THRESHOLD = width * 0.25;

        if (gesture.dx > SWIPE_THRESHOLD) {
          hasSwipedRef.current = true;
          Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
          animateSwipeOut("right");
        } else if (gesture.dx < -SWIPE_THRESHOLD) {
          hasSwipedRef.current = true;
          Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
          animateSwipeOut("left");
        } else {
          Animated.spring(translateX, {
            toValue: 0,
            useNativeDriver: true,
            friction: 5,
          }).start();
        }
      },
      onPanResponderTerminationRequest: () => false,
    })
  ).current;

  const animateSwipeOut = (direction: "left" | "right") => {
    const toValue = direction === "right" ? width + 100 : -(width + 100);

    Animated.parallel([
      Animated.timing(translateX, {
        toValue,
        duration: 250,
        useNativeDriver: true,
      }),
      Animated.timing(opacity, {
        toValue: 0,
        duration: 250,
        useNativeDriver: true,
      }),
    ]).start(() => {
      if (direction === "right") {
        onSwipeRight();
      } else {
        onSwipeLeft();
      }
    });
  };

  const rotate = translateX.interpolate({
    inputRange: [-width / 2, 0, width / 2],
    outputRange: ["-10deg", "0deg", "10deg"],
    extrapolate: "clamp",
  });

  const likeOpacity = translateX.interpolate({
    inputRange: [0, width * 0.25],
    outputRange: [0, 1],
    extrapolate: "clamp",
  });

  const passOpacity = translateX.interpolate({
    inputRange: [-width * 0.25, 0],
    outputRange: [1, 0],
    extrapolate: "clamp",
  });

  const lastTap = useRef<number | null>(null);
  const handleDoubleTap = () => {
    const now = Date.now();
    const DOUBLE_TAP_DELAY = 300;

    if (lastTap.current && now - lastTap.current < DOUBLE_TAP_DELAY) {
      setIsFullView(true);
      lastTap.current = null;
    } else {
      lastTap.current = now;
    }
  };

  if (!product || !product.image_urls || product.image_urls.length === 0) {
    return (
      <View style={styles.container}>
        <View style={[styles.card, styles.loadingCard]}>
          <View style={styles.loadingContent}>
            <ActivityIndicator size="large" color="#4A90E2" />
            <Text style={styles.loadingText}>Loading product...</Text>
          </View>
        </View>
      </View>
    );
  }

  return (
    <View style={styles.container}>
      <Animated.View
        style={[
          styles.card,
          {
            opacity,
            transform: [{ translateX }, { rotate }],
          },
        ]}
        {...panResponder.panHandlers}
      >
        <View style={styles.imageContainer}>
          <ScrollView
            pagingEnabled
            indicatorStyle="black"
            showsVerticalScrollIndicator={false}
            scrollEnabled={true}
            onMomentumScrollEnd={(e) => {
              const index = Math.round(
                e.nativeEvent.contentOffset.y / (height * 0.75)
              );
              setCurrentImageIndex(index);
            }}
            style={{ height: height * 0.75 }}
          >
            {product.image_urls.map((url, index) => (
              <TouchableOpacity
                key={index}
                activeOpacity={1}
                onPress={handleDoubleTap}
                style={{ height: height * 0.75 }}
              >
                <Image
                  source={{ uri: url }}
                  style={styles.image}
                  resizeMode="cover"
                />
              </TouchableOpacity>
            ))}
          </ScrollView>

          {/* Image Indicators */}
          <View style={styles.indicators}>
            {product.image_urls.map((_, index) => (
              <View
                key={index}
                style={[
                  styles.indicator,
                  currentImageIndex === index && styles.indicatorActive,
                ]}
              />
            ))}
          </View>
        </View>

        <Animated.View style={[styles.likeLabel, { opacity: likeOpacity }]}>
          <Text style={styles.labelIcon}>♥</Text>
        </Animated.View>

        <Animated.View style={[styles.passLabel, { opacity: passOpacity }]}>
          <Text style={styles.labelIcon}>✕</Text>
        </Animated.View>

        <View style={styles.overlay}>
          <View style={styles.info}>
            <Text style={styles.name} numberOfLines={2}>
              {product.name}
            </Text>
            <Text style={styles.description} numberOfLines={2}>
              {product.description || `${product.fit} • ${product.length}`}
            </Text>
            <View style={styles.priceRow}>
              <Text style={styles.price}>
                ₹{product.price.toLocaleString("en-IN")}
              </Text>
              <View style={styles.badge}>
                <Text style={styles.badgeText}>{product.category}</Text>
              </View>
            </View>
          </View>
        </View>
      </Animated.View>

      {/* Full View Modal */}
      <Modal
        visible={isFullView}
        transparent={true}
        animationType="fade"
        onRequestClose={() => setIsFullView(false)}
      >
        <View style={styles.fullViewContainer}>
          <TouchableOpacity
            style={styles.backButton}
            onPress={() => setIsFullView(false)}
          >
            <Text style={styles.backButtonText}>✕</Text>
          </TouchableOpacity>

          <ScrollView
            horizontal
            pagingEnabled
            showsHorizontalScrollIndicator={false}
          >
            {product.image_urls.map((url, index) => (
              <View key={index} style={{ width, height }}>
                <Image
                  source={{ uri: url }}
                  style={styles.fullViewImage}
                  resizeMode="contain"
                />
              </View>
            ))}
          </ScrollView>
        </View>
      </Modal>
    </View>
  );
};

const styles = StyleSheet.create({
  loadingCard: {
    justifyContent: "center",
    alignItems: "center",
  },
  loadingContent: {
    alignItems: "center",
    gap: 16,
  },
  loadingText: {
    color: "#fff",
    fontSize: 16,
  },
  container: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
    backgroundColor: "#000",
  },
  card: {
    width: width * 0.95,
    height: height * 0.75,
    borderRadius: 20,
    overflow: "hidden",
    backgroundColor: "#1a1a1a",
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 10 },
    shadowOpacity: 0.5,
    shadowRadius: 20,
    elevation: 10,
  },
  image: {
    width: "100%",
    height: "100%",
  },
  indicators: {
    position: "absolute",
    top: 20,
    left: 0,
    right: 0,
    flexDirection: "row",
    justifyContent: "center",
    gap: 6,
  },
  indicator: {
    width: 40,
    height: 3,
    backgroundColor: "rgba(255, 255, 255, 0.5)",
    borderRadius: 2,
  },
  indicatorActive: {
    backgroundColor: "#fff",
  },
  fullViewContainer: {
    flex: 1,
    backgroundColor: "#000",
  },
  backButton: {
    position: "absolute",
    top: 40,
    right: 20,
    zIndex: 10,
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: "rgba(255, 255, 255, 0.3)",
    alignItems: "center",
    justifyContent: "center",
  },
  backButtonText: {
    fontSize: 24,
    color: "#fff",
    fontWeight: "bold",
  },
  fullViewImage: {
    width: "100%",
    height: "100%",
  },
  overlay: {
    position: "absolute",
    bottom: 0,
    left: 0,
    right: 0,
    padding: 24,
    backgroundColor: "rgba(0,0,0,0.6)",
  },
  info: {
    gap: 8,
  },
  name: {
    fontSize: 28,
    fontWeight: "700",
    color: "#fff",
  },
  description: {
    fontSize: 15,
    color: "#ddd",
    marginBottom: 8,
  },
  priceRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  price: {
    fontSize: 24,
    fontWeight: "800",
    color: "#4A90E2",
  },
  badge: {
    backgroundColor: "rgba(255,255,255,0.2)",
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 14,
  },
  badgeText: {
    color: "#fff",
    fontSize: 12,
    fontWeight: "600",
    textTransform: "capitalize",
  },
  likeLabel: {
    position: "absolute",
    top: 100,
    right: 40,
    backgroundColor: "rgba(0, 0, 0, 0.5)",
    width: 80,
    height: 80,
    borderRadius: 40,
    alignItems: "center",
    justifyContent: "center",
    borderWidth: 2,
    borderColor: "rgba(0, 0, 0, 0.1)",
  },
  passLabel: {
    position: "absolute",
    top: 100,
    left: 40,
    backgroundColor: "rgba(0, 0, 0, 0.05)",
    width: 80,
    height: 80,
    borderRadius: 40,
    alignItems: "center",
    justifyContent: "center",
    borderWidth: 4,
    borderColor: "rgba(0, 0, 0, 0.1)",
  },
  labelIcon: {
    color: "#9CA3AF",
    fontSize: 40,
    fontWeight: "700",
  },
  instructions: {
    flexDirection: "row",
    justifyContent: "space-between",
    width: width * 0.9,
    marginTop: 20,
    paddingHorizontal: 20,
  },
  instructionItem: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },
  arrow: {
    fontSize: 24,
    color: "#fff",
  },
  instructionText: {
    fontSize: 16,
    color: "#aaa",
    fontWeight: "600",
  },
  imageContainer: {
    flex: 1,
  },
});

export default ProductCard;
