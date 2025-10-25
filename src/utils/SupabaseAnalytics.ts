import { supabase } from './supabase';
import { SwipeEvent, CompareEvent, ClothingProduct } from '../types';

interface TasteProfile {
  categoryScores: Map<string, number>;
  pricePreferences: any;
  categoryPreferences: any;
  totalSwipes: number;
  tasteVector: number[];
  likedProductIds: Set<string>;
}

class SupabaseService {
  private userId: string | null = null;

  // ========================================
  // USER MANAGEMENT
  // ========================================
  private swipeBuffer: any[] = [];
  private readonly BATCH_SIZE = 10;

  setUserId(id: string) {
    this.userId = id;
  }


  async createUser(userData: {
    name: string;
    age: number;
    country: string;
    state: string;
    email: string;
  }): Promise<string | null> {
    try {
      const { data, error } = await supabase
        .from('users')
        .insert({
          ...userData,
          onboarding_completed_at: new Date().toISOString(),
        })
        .select()
        .single();

      if (error) throw error;

      this.userId = data.id;
      console.log('✅ User created:', data.id);
      return data.id;
    } catch (error) {
      console.error('❌ Failed to create user:', error);
      return null;
    }
  }

  async getUserStats(): Promise<{
    totalSwipes: number;
    totalLikes: number;
    totalPasses: number;
    lastActiveAt: string;
  } | null> {
    if (!this.userId) return null;

    try {
      const { data, error } = await supabase
        .from('users')
        .select('total_swipes, total_likes, total_passes, last_active_at')
        .eq('id', this.userId)
        .single();

      if (error) throw error;
      return {
        totalSwipes: data.total_swipes,
        totalLikes: data.total_likes,
        totalPasses: data.total_passes,
        lastActiveAt: data.last_active_at,
      };
    } catch (error) {
      console.error('❌ Failed to get user stats:', error);
      return null;
    }
  }

  // ========================================
  // PRODUCTS
  // ========================================

  async fetchProducts(limit: number = 216): Promise<ClothingProduct[]> {
    try {
      const { data, error } = await supabase
        .from('products')
        .select('*')
        .eq('in_stock', true)
        .limit(limit);

      if (error) throw error;

      console.log(`✅ Fetched ${data.length} products from Supabase`);
      
      // Transform to ClothingProduct type
      return data.map((p) => ({
        id: p.id,
        name: p.name,
        description: p.description || '',
        category: p.category,
        price: Number(p.price),
        length: p.length || 'N/A',
        sleeve_length: p.sleeve_length || 'N/A',
        fit: p.fit || 'N/A',
        style: p.style || 'N/A',
        neckline: p.neckline || 'N/A',
        image_urls: p.image_urls as string[],
        product_url: p.product_url || '',
        article_code: p.article_code || '',
        image_count: (p.image_urls as string[]).length,
      }));
    } catch (error) {
      console.error('❌ Failed to fetch products:', error);
      return [];
    }
  }

  async bulkInsertProducts(products: ClothingProduct[]): Promise<boolean> {
    try {
      const productsData = products.map((p) => ({
        id: p.id,
        name: p.name,
        description: p.description,
        category: p.category,
        price: p.price,
        length: p.length,
        sleeve_length: p.sleeve_length,
        fit: p.fit,
        style: p.style,
        neckline: p.neckline,
        image_urls: p.image_urls,
        product_url: p.product_url,
        article_code: p.article_code,
        in_stock: true,
      }));

      const { error } = await supabase.from('products').insert(productsData);

      if (error) throw error;

      console.log(`✅ Inserted ${products.length} products`);
      return true;
    } catch (error) {
      console.error('❌ Failed to insert products:', error);
      return false;
    }
  }

  // ========================================
  // SWIPE EVENTS
  // ========================================

  async logSwipe(
    event: SwipeEvent,
    score?: number,
    reasons?: string[]
  ): Promise<boolean> {
    if (!this.userId) {
      console.error("❌ No user ID set");
      return false;
    }

    // Add to buffer instead of immediate insert
    this.swipeBuffer.push({
      user_id: this.userId,
      product_id: event.productId,
      action: event.action,
      dwell_time_ms: event.dwellTimeMs,
      recommendation_score: score?.toString(), 
      context: event.context,
    });

    console.log(`✅ Swipe buffered: ${event.action} on ${event.productId} (${this.swipeBuffer.length}/${this.BATCH_SIZE})`);

    // Flush when buffer reaches batch size
    if (this.swipeBuffer.length >= this.BATCH_SIZE) {
      await this.flushSwipes();
    }

    return true;
  }

  async flushSwipes(): Promise<boolean> {
    if (this.swipeBuffer.length === 0) return true;

    const batch = [...this.swipeBuffer];
    this.swipeBuffer = [];

    try {
      const { error } = await supabase.from("swipe_events").insert(batch);

      if (error) {
        console.error("❌ Failed to flush swipes:", error);
        // Re-add to buffer if failed
        this.swipeBuffer.unshift(...batch);
        return false;
      }

      console.log(`💾 Flushed ${batch.length} swipes to database`);
      return true;
    } catch (error) {
      console.error("❌ Flush error:", error);
      this.swipeBuffer.unshift(...batch);
      return false;
    }
  }

  async getUserSwipeHistory(limit: number = 50): Promise<any[]> {
    if (!this.userId) return [];

    try {
      const { data, error } = await supabase
        .from('swipe_events')
        .select('*, products(name, category, image_urls)')
        .eq('user_id', this.userId)
        .order('created_at', { ascending: false })
        .limit(limit);

      if (error) throw error;
      return data || [];
    } catch (error) {
      console.error('❌ Failed to get swipe history:', error);
      return [];
    }
  }

  async getUserLikedProducts(): Promise<string[]> {
    if (!this.userId) return [];

    try {
      const { data, error } = await supabase
        .from('swipe_events')
        .select('product_id')
        .eq('user_id', this.userId)
        .eq('action', 'like');

      if (error) throw error;
      return data?.map((s) => s.product_id).filter(Boolean) as string[];
    } catch (error) {
      console.error('❌ Failed to get liked products:', error);
      return [];
    }
  }

  // ========================================
  // COMPARE EVENTS
  // ========================================

  async logCompare(event: CompareEvent): Promise<boolean> {
    if (!this.userId) return false;

    try {
      const { error } = await supabase.from('compare_events').insert({
        user_id: this.userId,
        left_product_id: event.leftProductId,
        right_product_id: event.rightProductId,
        winner_product_id: event.winner,
        time_to_choice_ms: event.timeToChoiceMs,
        context: event.context as any,
      });

      if (error) throw error;

      console.log(`✅ Compare logged: ${event.winner} won`);
      return true;
    } catch (error) {
      console.error('❌ Failed to log compare:', error);
      return false;
    }
  }

  async getUserCompareHistory(limit: number = 20): Promise<any[]> {
    if (!this.userId) return [];

    try {
      const { data, error } = await supabase
        .from('compare_events')
        .select('*')
        .eq('user_id', this.userId)
        .order('created_at', { ascending: false })
        .limit(limit);

      if (error) throw error;
      return data || [];
    } catch (error) {
      console.error('❌ Failed to get compare history:', error);
      return [];
    }
  }

  // ========================================
  // WISHLISTS
  // ========================================

  async addToWishlist(productId: string, notes?: string): Promise<boolean> {
    if (!this.userId) return false;

    try {
      const { error } = await supabase.from('wishlists').insert({
        user_id: this.userId,
        product_id: productId,
        notes: notes || null,
      });

      if (error) {
        // Ignore duplicate key error (product already in wishlist)
        if (error.code === '23505') {
          console.log('⚠️ Product already in wishlist');
          return true;
        }
        throw error;
      }

      console.log(`✅ Added to wishlist: ${productId}`);
      return true;
    } catch (error) {
      console.error('❌ Failed to add to wishlist:', error);
      return false;
    }
  }

  async removeFromWishlist(productId: string): Promise<boolean> {
    if (!this.userId) return false;

    try {
      const { error } = await supabase
        .from('wishlists')
        .delete()
        .match({ user_id: this.userId, product_id: productId });

      if (error) throw error;

      console.log(`✅ Removed from wishlist: ${productId}`);
      return true;
    } catch (error) {
      console.error('❌ Failed to remove from wishlist:', error);
      return false;
    }
  }

  async getWishlist(): Promise<ClothingProduct[]> {
    if (!this.userId) return [];

    try {
      const { data, error } = await supabase
        .from('wishlists')
        .select('product_id, added_at, notes, products(*)')
        .eq('user_id', this.userId)
        .order('added_at', { ascending: false });

      if (error) throw error;

      // Transform to ClothingProduct type
      return (data || [])
        .map((w: any) => {
          if (!w.products) return null;
          const p = w.products;
          return {
            id: p.id,
            name: p.name,
            description: p.description || '',
            category: p.category,
            price: Number(p.price),
            length: p.length || 'N/A',
            sleeve_length: p.sleeve_length || 'N/A',
            fit: p.fit || 'N/A',
            style: p.style || 'N/A',
            neckline: p.neckline || 'N/A',
            image_urls: p.image_urls as string[],
            product_url: p.product_url || '',
            article_code: p.article_code || '',
            image_count: (p.image_urls as string[]).length,
          };
        })
        .filter(Boolean) as ClothingProduct[];
    } catch (error) {
      console.error('❌ Failed to get wishlist:', error);
      return [];
    }
  }

  async isInWishlist(productId: string): Promise<boolean> {
    if (!this.userId) return false;

    try {
      const { data, error } = await supabase
        .from('wishlists')
        .select('id')
        .match({ user_id: this.userId, product_id: productId })
        .single();

      if (error && error.code !== 'PGRST116') throw error; // PGRST116 = not found
      return !!data;
    } catch (error) {
      console.error('❌ Failed to check wishlist:', error);
      return false;
    }
  }

  // ========================================
  // USER PREFERENCES (Taste Profile)
  // ========================================

  async syncTasteProfile(tasteProfile: TasteProfile): Promise<boolean> {
    if (!this.userId) return false;
  
    try {
      // Safely convert category scores Map to object
      const categoryScores: Record<string, number> = {};
      if (tasteProfile.categoryScores) {
        tasteProfile.categoryScores.forEach((value, key) => {
          categoryScores[key] = value;
        });
      }
  
      // Build price preferences
      const pricePreferences: Record<string, any> = {};
      if (tasteProfile.pricePreferences) {
        Object.entries(tasteProfile.pricePreferences).forEach(([category, prefs]) => {
          if (prefs && typeof prefs === 'object') {
            pricePreferences[category] = {
              avg: (prefs as any).avg || 0,
              min: (prefs as any).avg > 0 ? Math.floor((prefs as any).avg * 0.7) : 0,
              max: (prefs as any).avg > 0 ? Math.ceil((prefs as any).avg * 1.3) : 0,
              count: (prefs as any).count || 0
            };
          }
        });
      }
  
      // Use the helper function for attribute preferences
      const attributePreferences = this.serializeAttributePreferences(
        tasteProfile.categoryPreferences
      );
  
      // Convert Set to Array safely
      const likedProducts = tasteProfile.likedProductIds 
        ? Array.from(tasteProfile.likedProductIds) 
        : [];
  
      const preferences = {
        user_id: this.userId,
        total_swipes: tasteProfile.totalSwipes || 0,
        category_scores: categoryScores,
        price_preferences: pricePreferences,
        attribute_preferences: attributePreferences,
        liked_products: likedProducts,
        last_swipe_at: new Date().toISOString(),
        updated_at: new Date().toISOString(),
      };
  
      const { error } = await supabase
        .from("user_preferences")
        .upsert(preferences, { onConflict: 'user_id' });
  
      if (error) {
        console.error("❌ Failed to sync preferences:", error);
        return false;
      }
  
      console.log("💾 User preferences synced");
      return true;
    } catch (error) {
      console.error("❌ Sync error:", error);
      return false;
    }
  }
  
  private serializeAttributePreferences(categoryPrefs: any) {
    const result: any = {};
  
    ['tops', 'jeans', 'dresses'].forEach((category) => {
      if (!categoryPrefs[category]) return;
  
      result[category] = {
        length: categoryPrefs[category].length instanceof Map 
          ? Object.fromEntries(categoryPrefs[category].length) 
          : {},
        sleeve_length: categoryPrefs[category].sleeve instanceof Map 
          ? Object.fromEntries(categoryPrefs[category].sleeve) 
          : {},
        fit: categoryPrefs[category].fit instanceof Map 
          ? Object.fromEntries(categoryPrefs[category].fit) 
          : {},
        style: categoryPrefs[category].style instanceof Map 
          ? Object.fromEntries(categoryPrefs[category].style) 
          : {},
        neckline: categoryPrefs[category].neckline instanceof Map 
          ? Object.fromEntries(categoryPrefs[category].neckline) 
          : {},
      };
    });
  
    return result;
  }
  

  async getTasteProfile(): Promise<any | null> {
    if (!this.userId) return null;

    try {
      const { data, error } = await supabase
        .from('user_preferences')
        .select('*')
        .eq('user_id', this.userId)
        .single();

      if (error && error.code !== 'PGRST116') throw error;
      return data;
    } catch (error) {
      console.error('❌ Failed to get taste profile:', error);
      return null;
    }
  }
  // ========================================
  // ANALYTICS & EXPORTS
  // ========================================

  async exportUserData(): Promise<any> {
    if (!this.userId) return null;

    try {
      const [user, swipes, compares, wishlist, preferences] = await Promise.all([
        supabase.from('users').select('*').eq('id', this.userId).single(),
        supabase.from('swipe_events').select('*').eq('user_id', this.userId),
        supabase.from('compare_events').select('*').eq('user_id', this.userId),
        supabase.from('wishlists').select('*').eq('user_id', this.userId),
        supabase.from('user_preferences').select('*').eq('user_id', this.userId).single(),
      ]);

      return {
        user: user.data,
        swipes: swipes.data || [],
        compares: compares.data || [],
        wishlist: wishlist.data || [],
        preferences: preferences.data,
        exportedAt: new Date().toISOString(),
      };
    } catch (error) {
      console.error('❌ Failed to export user data:', error);
      return null;
    }
  }

  async getAnalyticsSummary(): Promise<any> {
    if (!this.userId) return null;

    try {
      const { data: swipes, error: swipesError } = await supabase
        .from('swipe_events')
        .select('action, dwell_time_ms, created_at')
        .eq('user_id', this.userId);

      if (swipesError) throw swipesError;

      const likes = swipes?.filter((s) => s.action === 'like') || [];
      const passes = swipes?.filter((s) => s.action === 'pass') || [];
      
      const avgDwellTime =
        swipes?.reduce((sum, s) => sum + s.dwell_time_ms, 0) / (swipes?.length || 1);

      const { data: compares, error: comparesError } = await supabase
        .from('compare_events')
        .select('id')
        .eq('user_id', this.userId);

      if (comparesError) throw comparesError;

      return {
        totalSwipes: swipes?.length || 0,
        totalLikes: likes.length,
        totalPasses: passes.length,
        likeRate: ((likes.length / (swipes?.length || 1)) * 100).toFixed(1),
        avgDwellTimeSeconds: (avgDwellTime / 1000).toFixed(2),
        totalCompares: compares?.length || 0,
      };
    } catch (error) {
      console.error('❌ Failed to get analytics summary:', error);
      return null;
    }
  }
}

export default new SupabaseService();