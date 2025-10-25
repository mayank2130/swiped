export type ClothingCategory = "tops" | "jeans" | "dresses";

export interface ClothingProduct {
  id: string;
  name: string;
  description: string;
  category: ClothingCategory;
  price: number;
  length: string;
  sleeve_length: string;
  image_urls: string[];
  fit: string;
  style: string;
  neckline: string;
  product_url: string;
  article_code: string;
  image_count: number;
}

export interface Context {
  occasion: string;
  weather?: string;
  budgetMin: number;
  budgetMax: number;
}

export interface SwipeEvent {
  productId: string;
  action: "like" | "pass" | "wishlist";
  dwellTimeMs: number;
  timestamp: number;
  context: Context;
}

export interface CompareEvent {
  leftProductId: string;
  rightProductId: string;
  winner: string;
  timeToChoiceMs: number;
  reasons: string[];
  context: Context;
  timestamp: number;
}

export type ReasonTag =
  | "fit"
  | "style"
  | "length"
  | "neckline"
  | "sleeve"
  | "comfort"
  | "occasion_match"
  | "price_fairness"
  | "color"
  | "fabric";

export interface UserProfile {
  userId: string;
  name: string;
  age: string;
  country: string;
  state: string;
  email: string;
  password: string;
  completedAt: number;
}


// Database types
export interface Database {
  public: {
    Tables: {
      users: {
        Row: {
          id: string;
          name: string;
          age: number;
          country: string;
          state: string;
          email: string;
          total_swipes: number;
          total_likes: number;
          total_passes: number;
          onboarding_completed_at: string | null;
          last_active_at: string;
          created_at: string;
          updated_at: string;
        };
        Insert: Omit<Database['public']['Tables']['users']['Row'], 'id' | 'created_at' | 'updated_at' | 'total_swipes' | 'total_likes' | 'total_passes'>;
        Update: Partial<Database['public']['Tables']['users']['Insert']>;
      };
      products: {
        Row: {
          id: string;
          name: string;
          description: string | null;
          category: 'tops' | 'jeans' | 'dresses';
          price: number;
          length: string | null;
          sleeve_length: string | null;
          fit: string | null;
          style: string | null;
          neckline: string | null;
          image_urls: string[];
          product_url: string | null;
          article_code: string | null;
          embedding: number[] | null;
          in_stock: boolean;
          created_at: string;
          updated_at: string;
        };
        Insert: Omit<Database['public']['Tables']['products']['Row'], 'created_at' | 'updated_at'>;
        Update: Partial<Database['public']['Tables']['products']['Insert']>;
      };
      swipe_events: {
        Row: {
          id: string;
          user_id: string;
          product_id: string | null;
          action: 'like' | 'pass' | 'wishlist';
          dwell_time_ms: number;
          context: {
            occasion: string;
            weather?: string;
            budgetMin: number;
            budgetMax: number;
          };
          recommendation_score: number | null;
          recommendation_reason: any | null;
          created_at: string;
        };
        Insert: Omit<Database['public']['Tables']['swipe_events']['Row'], 'id' | 'created_at'>;
        Update: Partial<Database['public']['Tables']['swipe_events']['Insert']>;
      };
      compare_events: {
        Row: {
          id: string;
          user_id: string;
          left_product_id: string | null;
          right_product_id: string | null;
          winner_product_id: string | null;
          time_to_choice_ms: number;
          reasons: string[];
          context: any;
          created_at: string;
        };
        Insert: Omit<Database['public']['Tables']['compare_events']['Row'], 'id' | 'created_at'>;
        Update: Partial<Database['public']['Tables']['compare_events']['Insert']>;
      };
      wishlists: {
        Row: {
          id: string;
          user_id: string;
          product_id: string;
          added_at: string;
          notes: string | null;
        };
        Insert: Omit<Database['public']['Tables']['wishlists']['Row'], 'id' | 'added_at'>;
        Update: Partial<Database['public']['Tables']['wishlists']['Insert']>;
      };
      user_preferences: {
        Row: {
          user_id: string;
          category_scores: any;
          price_preferences: any;
          attribute_preferences: any;
          total_swipes: number;
          last_swipe_at: string | null;
          updated_at: string;
        };
        Insert: Omit<Database['public']['Tables']['user_preferences']['Row'], 'updated_at'>;
        Update: Partial<Database['public']['Tables']['user_preferences']['Insert']>;
      };
    };
  };
}
