import React, { useState, useEffect } from "react";
import {
  View,
  Text,
  StyleSheet,
  FlatList,
  Image,
  TouchableOpacity,
  ActivityIndicator,
} from "react-native";
import { supabase } from "../utils/supabase";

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
  };
}

export const WishlistScreen: React.FC = () => {
  const [wishlist, setWishlist] = useState<WishlistItem[]>([]);
  const [loading, setLoading] = useState(true);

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
            category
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
    }
  };

  const removeFromWishlist = async (wishlistId: string, productId: number) => {
    try {
      const { error } = await supabase
        .from("wishlist")
        .delete()
        .eq("id", wishlistId);

      if (error) {
        console.error("Error removing from wishlist:", error);
        return;
      }

      setWishlist((prev) => prev.filter((item) => item.id !== wishlistId));
    } catch (error) {
      console.error("Error:", error);
    }
  };

  if (loading) {
    return (
      <View style={styles.loadingContainer}>
        <ActivityIndicator size="large" color="#32a852" />
      </View>
    );
  }

  if (wishlist.length === 0) {
    return (
      <View style={styles.emptyContainer}>
        <Text style={styles.emptyText}>💚</Text>
        <Text style={styles.emptyTitle}>No items yet</Text>
        <Text style={styles.emptySubtitle}>
          Start swiping to add products to your wishlist
        </Text>
      </View>
    );
  }

  return (
    <View style={styles.container}>
      <FlatList
        data={wishlist}
        keyExtractor={(item) => item.id}
        numColumns={2}
        contentContainerStyle={styles.listContainer}
        renderItem={({ item }) => (
          <View style={styles.card}>
            <Image
              source={{ uri: item.products.image_urls[0] }}
              style={styles.image}
              resizeMode="cover"
            />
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
                  onPress={() => removeFromWishlist(item.id, item.products.id)}
                >
                  <Text style={styles.removeText}>Remove</Text>
                </TouchableOpacity>
              </View>
            </View>
          </View>
        )}
      />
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
  image: {
    width: "100%",
    height: 200,
    backgroundColor: "#2a2a2a",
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
    paddingVertical: 6,
    paddingHorizontal: 12,
    borderRadius: 6,
    flex: 1,
    alignItems: "center",
  },
  removeText: {
    color: "#fff",
    fontSize: 12,
    fontWeight: "600",
  },
});
