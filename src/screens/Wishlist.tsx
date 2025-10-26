import React, { useState, useEffect } from "react";
import {
  View,
  Text,
  StyleSheet,
  FlatList,
  Image,
  TouchableOpacity,
  ActivityIndicator,
  Modal,
  Dimensions,
  ScrollView,
  Linking,
  RefreshControl,
} from "react-native";
import { FontAwesome6 } from "@expo/vector-icons";
import { MaterialIcons } from "@expo/vector-icons";
import { supabase } from "../utils/supabase";

const { width, height } = Dimensions.get("window");

interface WishlistItem {
  id: string;
  product_id: number;
  added_at: string;
  products: {
    id: number;
    name: string;
    price: number;
    image_urls: string[];
    category: string;
    product_url: string;
  };
}

export const WishlistScreen: React.FC = () => {
  const [wishlist, setWishlist] = useState<WishlistItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [selectedProduct, setSelectedProduct] = useState<WishlistItem | null>(
    null
  );
  const [isModalVisible, setIsModalVisible] = useState(false);

  useEffect(() => {
    loadWishlist();
  }, []);

  const loadWishlist = async () => {
    try {
      const {
        data: { session },
      } = await supabase.auth.getSession();

      if (!session) {
        console.log("No session found");
        setLoading(false);
        setRefreshing(false);
        return;
      }

      const { data, error } = await supabase
        .from("wishlists")
        .select(
          `
          id,
          product_id,
          added_at,
          products (
            id,
            name,
            price,
            image_urls,
            category,
            product_url
          )
        `
        )
        .eq("user_id", session.user.id)
        .order("added_at", { ascending: false });

      if (error) {
        console.error("Error loading wishlist:", error);
        return;
      }
      setWishlist(data as unknown as WishlistItem[]);
    } catch (error) {
      console.error("Error:", error);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  };

  const onRefresh = () => {
    setRefreshing(true);
    loadWishlist();
  };

  const removeFromWishlist = async (wishlistId: string, productId: number) => {
    try {
      const { error } = await supabase
        .from("wishlists")
        .delete()
        .eq("id", wishlistId);

      if (error) {
        console.error("Error removing from wishlist:", error);
        return;
      }

      setWishlist((prev) => prev.filter((item) => item.id !== wishlistId));

      if (selectedProduct?.id === wishlistId) {
        setIsModalVisible(false);
        setSelectedProduct(null);
      }
    } catch (error) {
      console.error("Error:", error);
    }
  };

  const openProductInBrowser = async (url: string) => {
    try {
      const supported = await Linking.canOpenURL(url);
      if (supported) {
        await Linking.openURL(url);
      } else {
        console.error("Cannot open URL:", url);
      }
    } catch (error) {
      console.error("Error opening URL:", error);
    }
  };

  const openProductModal = (item: WishlistItem) => {
    setSelectedProduct(item);
    setIsModalVisible(true);
  };

  if (loading) {
    return (
      <View style={styles.loadingContainer}>
        <ActivityIndicator size="large" color="#32a852" />
      </View>
    );
  }

  if (wishlist.length === 0 && !refreshing) {
    return (
      <ScrollView
        contentContainerStyle={styles.emptyContainer}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={onRefresh}
            tintColor="#32a852"
          />
        }
      >
        <Text style={styles.emptyText}>💚</Text>
        <Text style={styles.emptyTitle}>No items yet</Text>
        <Text style={styles.emptySubtitle}>
          Start swiping to add products to your wishlist
        </Text>
      </ScrollView>
    );
  }

  return (
    <View style={styles.container}>
      <FlatList
        data={wishlist}
        keyExtractor={(item) => item.id}
        numColumns={2}
        contentContainerStyle={styles.listContainer}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={onRefresh}
            tintColor="#32a852"
          />
        }
        renderItem={({ item }) => (
          <TouchableOpacity
            style={styles.card}
            onPress={() => openProductModal(item)}
            activeOpacity={0.8}
          >
            <View style={styles.imageWrapper}>
              <Image
                source={{ uri: item.products.image_urls[0] }}
                style={styles.image}
                resizeMode="cover"
              />
            </View>
            <View style={styles.info}>
              <Text style={styles.name} numberOfLines={2}>
                {item.products.name}
              </Text>
              <Text style={styles.price}>
                ₹{item.products.price.toLocaleString("en-IN")}
              </Text>
              <View style={styles.buttonRow}>
                <TouchableOpacity
                  style={styles.removeButton}
                  onPress={(e) => {
                    e.stopPropagation();
                    removeFromWishlist(item.id, item.products.id);
                  }}
                >
                  <MaterialIcons name="close" size={18} color="#fff" />
                </TouchableOpacity>
                <TouchableOpacity
                  style={styles.browserButton}
                  onPress={(e) => {
                    e.stopPropagation();
                    openProductInBrowser(item.products.product_url);
                  }}
                >
                  <FontAwesome6 name="arrow-up-right-from-square" size={16} color="#000" />
                </TouchableOpacity>
              </View>
            </View>
          </TouchableOpacity>
        )}
      />

      {/* Full Product Modal */}
      <Modal
        visible={isModalVisible}
        transparent={true}
        animationType="fade"
        onRequestClose={() => {
          setIsModalVisible(false);
          setSelectedProduct(null);
        }}
      >
        {selectedProduct && (
          <View style={styles.modalOverlay}>
            <View style={styles.modalContainer}>
              <TouchableOpacity
                style={styles.closeButton}
                onPress={() => {
                  setIsModalVisible(false);
                  setSelectedProduct(null);
                }}
              >
                <MaterialIcons name="close" size={28} color="#1a1a1a" />
              </TouchableOpacity>

              <ScrollView
                horizontal
                pagingEnabled
                showsHorizontalScrollIndicator={false}
                style={styles.imageGallery}
              >
                {selectedProduct.products.image_urls.map((url, index) => (
                  <View key={index} style={styles.modalImageWrapper}>
                    <Image
                      source={{ uri: url }}
                      style={styles.modalImage}
                      resizeMode="contain"
                    />
                  </View>
                ))}
              </ScrollView>

              <View style={styles.modalInfo}>
                <Text style={styles.modalName}>
                  {selectedProduct.products.name}
                </Text>
                <View style={{flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center'}}>
                  <Text style={styles.modalPrice}>
                    ₹{selectedProduct.products.price.toLocaleString("en-IN")}
                  </Text>
                  <View style={styles.modalBadge}>
                    <Text style={styles.modalBadgeText}>
                      {selectedProduct.products.category}
                    </Text>
                  </View>
                </View>

                <View style={styles.modalButtonRow}>
                  <TouchableOpacity
                    style={styles.modalRemoveButton}
                    onPress={() =>
                      removeFromWishlist(
                        selectedProduct.id,
                        selectedProduct.products.id
                      )
                    }
                  >
                    <MaterialIcons
                      name="close"
                      size={20}
                      color="#fff"
                      style={styles.buttonIcon}
                    />
                    <Text style={{color: "#fff", fontSize: 15, fontWeight: "600"}}>Remove</Text>
                  </TouchableOpacity>
                  <TouchableOpacity
                    style={styles.modalBrowserButton}
                    onPress={() =>
                      openProductInBrowser(selectedProduct.products.product_url)
                    }
                  >
                    <FontAwesome6
                      name="arrow-up-right-from-square"
                      size={18}
                      color="#000"
                      style={styles.buttonIcon}
                    />
                    <Text style={styles.modalButtonText}>View Product</Text>
                  </TouchableOpacity>
                </View>
              </View>
            </View>
          </View>
        )}
      </Modal>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: "#000",
  },
  loadingContainer: {
    flex: 1,
    backgroundColor: "#000",
    justifyContent: "center",
    alignItems: "center",
  },
  emptyContainer: {
    flex: 1,
    backgroundColor: "#000",
    justifyContent: "center",
    alignItems: "center",
    padding: 20,
    minHeight: height,
  },
  emptyText: {
    fontSize: 80,
    marginBottom: 20,
  },
  emptyTitle: {
    color: "#fff",
    fontSize: 24,
    fontWeight: "600",
    marginBottom: 8,
  },
  emptySubtitle: {
    color: "#888",
    fontSize: 16,
    textAlign: "center",
  },
  listContainer: {
    padding: 8,
  },
  card: {
    flex: 1,
    margin: 8,
    backgroundColor: "#1a1a1a",
    borderRadius: 12,
    overflow: "hidden",
    maxWidth: "47%",
  },
  imageWrapper: {
    width: "100%",
    height: 200,
    backgroundColor: "#2a2a2a",
    overflow: "hidden",
  },
  image: {
    width: "100%",
    height: "100%",
    resizeMode: "cover",
  },
  info: {
    padding: 12,
  },
  name: {
    color: "#fff",
    fontSize: 14,
    fontWeight: "500",
    marginBottom: 4,
  },
  price: {
    color: "#32a852",
    fontSize: 16,
    fontWeight: "600",
    marginBottom: 8,
  },
  buttonRow: {
    flexDirection: "row",
    gap: 8,
  },
  removeButton: {
    backgroundColor: "#ff4444",
    paddingVertical: 8,
    paddingHorizontal: 12,
    borderRadius: 6,
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
  },
  browserButton: {
    backgroundColor: "#f4f5f7",
    paddingVertical: 8,
    paddingHorizontal: 12,
    borderRadius: 6,
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
  },
  // Modal Styles
  modalOverlay: {
    flex: 1,
    backgroundColor: "rgba(0, 0, 0, 0.8)",
    justifyContent: "center",
    alignItems: "center",
    padding: 20,
  },
  modalContainer: {
    width: width * 0.9,
    maxHeight: height * 0.85,
    backgroundColor: "#212121",
    borderRadius: 20,
    overflow: "hidden",
  },
  closeButton: {
    position: "absolute",
    top: 16,
    right: 16,
    zIndex: 10,
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: "rgba(255, 255, 255, 0.9)",
    alignItems: "center",
    justifyContent: "center",
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.25,
    shadowRadius: 4,
    elevation: 5,
  },
  imageGallery: {
    maxHeight: height * 0.5,
  },
  modalImageWrapper: {
    width: width * 0.9,
    height: height * 0.5,
    justifyContent: "center",
    alignItems: "center",
    backgroundColor: "#2a2a2a",
  },
  modalImage: {
    width: "100%",
    height: "100%",
  },
  modalInfo: {
    padding: 20,
    backgroundColor: "#1a1a1a",
    gap: 4,
  },
  modalName: {
    fontSize: 20,
    fontWeight: "700",
    color: "#fff",
    marginBottom: 8,
  },
  modalPrice: {
    fontSize: 24,
    fontWeight: "800",
    color: "#32a852",
    marginBottom: 12,
  },
  modalBadge: {
    backgroundColor: "rgba(255,255,255,0.2)",
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 14,
    alignSelf: "flex-start",
    marginBottom: 16,
  },
  modalBadgeText: {
    color: "#fff",
    fontSize: 12,
    fontWeight: "600",
    textTransform: "capitalize",
  },
  modalButtonRow: {
    flexDirection: "row",
    gap: 12,
  },
  modalBrowserButton: {
    backgroundColor: "#f4f5f7",
    paddingVertical: 14,
    paddingHorizontal: 16,
    borderRadius: 10,
    flex: 1,
    alignItems: "center",
    flexDirection: "row",
    justifyContent: "center",
    gap: 8,
  },
  modalRemoveButton: {
    backgroundColor: "#ff4444",
    paddingVertical: 14,
    paddingHorizontal: 16,
    borderRadius: 10,
    flex: 1,
    alignItems: "center",
    flexDirection: "row",
    justifyContent: "center",
    gap: 8,
  },
  modalButtonText: {
    color: "#000",
    fontSize: 15,
    fontWeight: "600",
  },
  buttonIcon: {
    marginRight: 4,
  },
});
