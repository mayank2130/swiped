export interface Product {
  id: string;
  name: string;
  price: number;
  category: 'sneaker' | 'perfume' | 'clothing';
  image: string;
  attributes: string[];
  description: string;
}

export interface Context {
  occasion: string;
  weather?: string;
  budgetMin: number;
  budgetMax: number;
}

export interface SwipeEvent {
  productId: string;
  action: 'like' | 'pass' | 'wishlist';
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
  | 'comfort' 
  | 'grip' 
  | 'style' 
  | 'water_resistance' 
  | 'material' 
  | 'price_fairness'
  | 'longevity'
  | 'sillage'
  | 'office_safe'
  | 'uniqueness';

export interface UserProfile {
  name: string;
  age: string;
  country: string;
  state: string;
  completedAt: number;
}
