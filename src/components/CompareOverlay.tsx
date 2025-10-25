import React, { useEffect, useState } from 'react';
import {
  View,
  Text,
  Image,
  StyleSheet,
  Dimensions,
  TouchableOpacity,
  Animated,
} from 'react-native';
import { ClothingProduct } from '../types';

const { width, height } = Dimensions.get('window');

interface CompareOverlayProps {
  leftProduct: ClothingProduct;
  rightProduct: ClothingProduct;
  onChoose: (winner: ClothingProduct, loser: ClothingProduct) => void;
  onDismiss: () => void;
}

const CompareOverlay: React.FC<CompareOverlayProps> = ({
  leftProduct,
  rightProduct,
  onChoose,
  onDismiss,
}) => {
  const [opacity] = useState(new Animated.Value(0));

  useEffect(() => {
    Animated.timing(opacity, {
      toValue: 1,
      duration: 200,
      useNativeDriver: true,
    }).start();

    const timer = setTimeout(() => {
      onDismiss();
    }, 4000);

    return () => clearTimeout(timer);
  }, []);

  const handleChoice = (product: ClothingProduct, loserProduct: ClothingProduct) => {
    Animated.timing(opacity, {
      toValue: 0,
      duration: 150,
      useNativeDriver: true,
    }).start(() => onChoose(product, loserProduct));
  };

  return (
    <Animated.View style={[styles.container, { opacity }]}>
      <View style={styles.header}>
        <Text style={styles.title}>Quick compare? 👀</Text>
        <TouchableOpacity onPress={onDismiss} style={styles.closeButton}>
          <Text style={styles.closeText}>✕</Text>
        </TouchableOpacity>
      </View>

      <View style={styles.cardsContainer}>
        <TouchableOpacity
          style={styles.card}
          onPress={() => handleChoice(leftProduct, rightProduct)}
          activeOpacity={0.9}
        >
          <Image source={{ uri: leftProduct.image_urls[0] }} style={styles.cardImage} />
          <View style={styles.cardInfo}>
            <Text style={styles.cardName} numberOfLines={1}>
              {leftProduct.name}
            </Text>
            <Text style={styles.cardPrice}>₹{leftProduct.price.toLocaleString('en-IN')}</Text>
          </View>
        </TouchableOpacity>

        <View style={styles.vs}>
          <Text style={styles.vsText}>VS</Text>
        </View>

        <TouchableOpacity
          style={styles.card}
          onPress={() => handleChoice(rightProduct, leftProduct)}
          activeOpacity={0.9}
        >
          <Image source={{ uri: rightProduct.image_urls[0] }} style={styles.cardImage} />
          <View style={styles.cardInfo}>
            <Text style={styles.cardName} numberOfLines={1}>
              {rightProduct.name}
            </Text>
            <Text style={styles.cardPrice}>₹{rightProduct.price.toLocaleString('en-IN')}</Text>
          </View>
        </TouchableOpacity>
      </View>
    </Animated.View>
  );
};

const styles = StyleSheet.create({
  container: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: 'rgba(0,0,0,0.95)',
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: 20,
    zIndex: 1000,
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    width: '100%',
    marginBottom: 30,
  },
  title: {
    fontSize: 22,
    fontWeight: '700',
    color: '#fff',
  },
  closeButton: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: 'rgba(255,255,255,0.2)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  closeText: {
    fontSize: 20,
    color: '#fff',
    fontWeight: '600',
  },
  cardsContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 16,
  },
  card: {
    width: width * 0.38,
    backgroundColor: '#1a1a1a',
    borderRadius: 16,
    overflow: 'hidden',
    borderWidth: 2,
    borderColor: '#333',
  },
  cardImage: {
    width: '100%',
    height: 200,
    resizeMode: 'cover',
  },
  cardInfo: {
    padding: 12,
  },
  cardName: {
    fontSize: 15,
    fontWeight: '600',
    color: '#fff',
    marginBottom: 6,
  },
  cardPrice: {
    fontSize: 16,
    fontWeight: '700',
    color: '#4A90E2',
  },
  vs: {
    width: 50,
    height: 50,
    borderRadius: 25,
    backgroundColor: '#4A90E2',
    justifyContent: 'center',
    alignItems: 'center',
  },
  vsText: {
    fontSize: 16,
    fontWeight: '900',
    color: '#fff',
  },
});

export default CompareOverlay;
