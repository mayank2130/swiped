import React, { useRef } from 'react';
import {
  View,
  Text,
  Image,
  StyleSheet,
  Dimensions,
  Animated,
  PanResponder,
} from 'react-native';
import { Product } from '../types';
import * as Haptics from 'expo-haptics';

const { width, height } = Dimensions.get('window');
const SWIPE_THRESHOLD = 120;

interface ProductCardProps {
  product: Product;
  onSwipeLeft: () => void;
  onSwipeRight: () => void;
  onLongPress: () => void;
}

const ProductCard: React.FC<ProductCardProps> = ({
  product,
  onSwipeLeft,
  onSwipeRight,
  onLongPress,
}) => {
  const pan = useRef(new Animated.ValueXY()).current;
  const opacity = useRef(new Animated.Value(1)).current;
  const longPressTimer = useRef<NodeJS.Timeout | null>(null);

  const panResponder = useRef(
    PanResponder.create({
      onStartShouldSetPanResponder: () => true,
      onMoveShouldSetPanResponder: (_, gesture) => {
        return Math.abs(gesture.dx) > 5 || Math.abs(gesture.dy) > 5;
      },
      onPanResponderGrant: () => {
        longPressTimer.current = setTimeout(() => {
          Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Heavy);
          onLongPress();
        }, 500);
      },
      onPanResponderMove: (_, gesture) => {
        if (longPressTimer.current && (Math.abs(gesture.dx) > 10 || Math.abs(gesture.dy) > 10)) {
          clearTimeout(longPressTimer.current);
          longPressTimer.current = null;
        }
        pan.setValue({ x: gesture.dx, y: 0 });
      },
      onPanResponderRelease: (_, gesture) => {
        if (longPressTimer.current) {
          clearTimeout(longPressTimer.current);
          longPressTimer.current = null;
        }

        if (gesture.dx > SWIPE_THRESHOLD) {
          Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
          animateSwipeOut('right');
        } else if (gesture.dx < -SWIPE_THRESHOLD) {
          Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
          animateSwipeOut('left');
        } else {
          Animated.spring(pan, {
            toValue: { x: 0, y: 0 },
            useNativeDriver: false,
            friction: 5,
          }).start();
        }
      },
    })
  ).current;

  const animateSwipeOut = (direction: 'left' | 'right') => {
    const toValue = direction === 'right' ? width + 100 : -(width + 100);
    Animated.parallel([
      Animated.timing(pan.x, {
        toValue,
        duration: 200,
        useNativeDriver: false,
      }),
      Animated.timing(opacity, {
        toValue: 0,
        duration: 200,
        useNativeDriver: false,
      }),
    ]).start(() => {
      if (direction === 'right') {
        onSwipeRight();
      } else {
        onSwipeLeft();
      }
      pan.setValue({ x: 0, y: 0 });
      opacity.setValue(1);
    });
  };

  const rotate = pan.x.interpolate({
    inputRange: [-width / 2, 0, width / 2],
    outputRange: ['-10deg', '0deg', '10deg'],
    extrapolate: 'clamp',
  });

  const likeOpacity = pan.x.interpolate({
    inputRange: [0, SWIPE_THRESHOLD],
    outputRange: [0, 1],
    extrapolate: 'clamp',
  });

  const passOpacity = pan.x.interpolate({
    inputRange: [-SWIPE_THRESHOLD, 0],
    outputRange: [1, 0],
    extrapolate: 'clamp',
  });

  return (
    <View style={styles.container}>
      <Animated.View
        style={[
          styles.card,
          {
            opacity,
            transform: [{ translateX: pan.x }, { rotate }],
          },
        ]}
        {...panResponder.panHandlers}
      >
        <Image source={{ uri: product.image }} style={styles.image} />

        <Animated.View style={[styles.likeLabel, { opacity: likeOpacity }]}>
          <Text style={styles.labelText}>LIKE</Text>
        </Animated.View>

        <Animated.View style={[styles.passLabel, { opacity: passOpacity }]}>
          <Text style={styles.labelText}>PASS</Text>
        </Animated.View>

        <View style={styles.overlay}>
          <View style={styles.info}>
            <Text style={styles.name}>{product.name}</Text>
            <Text style={styles.description}>{product.description}</Text>
            <View style={styles.priceRow}>
              <Text style={styles.price}>₹{product.price.toLocaleString('en-IN')}</Text>
              <View style={styles.badge}>
                <Text style={styles.badgeText}>{product.category}</Text>
              </View>
            </View>
          </View>
        </View>
      </Animated.View>

      <View style={styles.instructions}>
        <View style={styles.instructionItem}>
          <Text style={styles.arrow}>←</Text>
          <Text style={styles.instructionText}>Pass</Text>
        </View>
        <View style={styles.instructionItem}>
          <Text style={styles.instructionText}>Like</Text>
          <Text style={styles.arrow}>→</Text>
        </View>
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: '#000',
  },
  card: {
    width: width * 0.9,
    height: height * 0.7,
    borderRadius: 20,
    overflow: 'hidden',
    backgroundColor: '#1a1a1a',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 10 },
    shadowOpacity: 0.5,
    shadowRadius: 20,
    elevation: 10,
  },
  image: {
    width: '100%',
    height: '100%',
    resizeMode: 'cover',
  },
  overlay: {
    position: 'absolute',
    bottom: 0,
    left: 0,
    right: 0,
    padding: 24,
    backgroundColor: 'rgba(0,0,0,0.6)',
  },
  info: {
    gap: 8,
  },
  name: {
    fontSize: 28,
    fontWeight: '700',
    color: '#fff',
  },
  description: {
    fontSize: 15,
    color: '#ddd',
    marginBottom: 8,
  },
  priceRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  price: {
    fontSize: 24,
    fontWeight: '800',
    color: '#4A90E2',
  },
  badge: {
    backgroundColor: 'rgba(255,255,255,0.2)',
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 14,
  },
  badgeText: {
    color: '#fff',
    fontSize: 12,
    fontWeight: '600',
    textTransform: 'capitalize',
  },
  likeLabel: {
    position: 'absolute',
    top: 50,
    right: 30,
    backgroundColor: '#4CAF50',
    paddingHorizontal: 30,
    paddingVertical: 12,
    borderRadius: 10,
    borderWidth: 4,
    borderColor: '#fff',
    transform: [{ rotate: '15deg' }],
  },
  passLabel: {
    position: 'absolute',
    top: 50,
    left: 30,
    backgroundColor: '#F44336',
    paddingHorizontal: 30,
    paddingVertical: 12,
    borderRadius: 10,
    borderWidth: 4,
    borderColor: '#fff',
    transform: [{ rotate: '-15deg' }],
  },
  labelText: {
    color: '#fff',
    fontSize: 32,
    fontWeight: '900',
    letterSpacing: 2,
  },
  instructions: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    width: width * 0.9,
    marginTop: 20,
    paddingHorizontal: 20,
  },
  instructionItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  arrow: {
    fontSize: 24,
    color: '#fff',
  },
  instructionText: {
    fontSize: 16,
    color: '#aaa',
    fontWeight: '600',
  },
});

export default ProductCard;