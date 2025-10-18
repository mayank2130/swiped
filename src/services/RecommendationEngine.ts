import { Product, SwipeEvent, CompareEvent, UserProfile, Context } from '../types';

interface TasteProfile {
  userId: string;
  likedProductIds: Set<string>;
  passedProductIds: Set<string>;
  attributeWeights: Map<string, number>; // attribute → cumulative weight
  categoryScores: Map<string, number>; // category → like count
  pricePreferences: {
    sneaker: { sum: number; count: number; avg: number };
    perfume: { sum: number; count: number; avg: number };
    clothing: { sum: number; count: number; avg: number };
  };
  dwellTimeThreshold: number; // Products with dwell > this but passed = "almost liked"
  almostLikedProducts: Set<string>;
  sessionStartTime: number;
  totalSwipes: number;
}

interface ScoredProduct {
  product: Product;
  score: number;
  reason: string[];
}

class RecommendationEngine {
  private tasteProfile: TasteProfile | null = null;
  private allProducts: Product[] = [];
  private seenProductIds: Set<string> = new Set();

  initialize(products: Product[], userProfile: UserProfile) {
    this.allProducts = products;
    this.tasteProfile = {
      userId: userProfile.name,
      likedProductIds: new Set(),
      passedProductIds: new Set(),
      attributeWeights: new Map(),
      categoryScores: new Map([
        ['sneaker', 0],
        ['perfume', 0],
        ['clothing', 0],
      ]),
      pricePreferences: {
        sneaker: { sum: 0, count: 0, avg: 4000 },
        perfume: { sum: 0, count: 0, avg: 3500 },
        clothing: { sum: 0, count: 0, avg: 3000 },
      },
      dwellTimeThreshold: 4000, // 4 seconds
      almostLikedProducts: new Set(),
      sessionStartTime: Date.now(),
      totalSwipes: 0,
    };
    
    console.log('🎯 Recommendation Engine Initialized');
  }

  // Get dynamic product queue with cold start → personalized transition
  getProductQueue(context: Context): Product[] {
    if (!this.tasteProfile) {
      return this.allProducts;
    }

    const unseenProducts = this.allProducts.filter(
      (p) => !this.seenProductIds.has(p.id)
    );

    if (unseenProducts.length === 0) {
      console.log('✅ All products seen, resetting for new session');
      this.seenProductIds.clear();
      return this.getProductQueue(context);
    }

    // Cold start: first 5 products are diverse exploration
    if (this.tasteProfile.totalSwipes < 5) {
      return this.getColdStartQueue(unseenProducts);
    }

    // Personalized: score and rank remaining products
    return this.getPersonalizedQueue(unseenProducts, context);
  }

  // Cold start: diversified sampling across categories and price points
  private getColdStartQueue(products: Product[]): Product[] {
    const sneakers = products.filter((p) => p.category === 'sneaker');
    const perfumes = products.filter((p) => p.category === 'perfume');
    const clothing = products.filter((p) => p.category === 'clothing');

    console.log('🌱 Cold Start Mode: Exploring diverse products');

    // Interleave categories for balanced exploration
    const queue: Product[] = [];
    const maxPerCategory = Math.ceil(products.length / 3);

    for (let i = 0; i < maxPerCategory; i++) {
      if (sneakers[i]) queue.push(sneakers[i]);
      if (perfumes[i]) queue.push(perfumes[i]);
      if (clothing[i]) queue.push(clothing[i]);
    }

    return queue.filter(Boolean);
  }

  // Personalized: score each product based on learned preferences
  private getPersonalizedQueue(products: Product[], context: Context): Product[] {
    const scored = products.map((product) => 
      this.scoreProduct(product, context)
    );

    // Sort by score descending
    scored.sort((a, b) => b.score - a.score);

    // Log top 5 recommendations with reasons
    console.log('🎯 Personalized Recommendations:');
    scored.slice(0, 5).forEach((sp, idx) => {
      console.log(`  ${idx + 1}. ${sp.product.name} (${sp.score.toFixed(1)}) - ${sp.reason.join(', ')}`);
    });

    // 70% exploitation (top scores), 30% exploration (random)
    const exploitCount = Math.ceil(products.length * 0.7);
    const exploreCount = products.length - exploitCount;

    const topScored = scored.slice(0, exploitCount).map((s) => s.product);
    const randomExplore = this.sampleRandom(
      products.filter((p) => !topScored.includes(p)),
      exploreCount
    );

    return [...topScored, ...randomExplore];
  }

  // Score a product based on learned taste profile
  private scoreProduct(product: Product, context: Context): ScoredProduct {
    if (!this.tasteProfile) {
      return { product, score: 0, reason: [] };
    }

    let score = 0;
    const reasons: string[] = [];

    // 1. Attribute matching (strongest signal)
    let attributeScore = 0;
    product.attributes.forEach((attr) => {
      const weight = this.tasteProfile!.attributeWeights.get(attr) || 0;
      if (weight > 0) {
        attributeScore += weight * 5;
      } else if (weight < 0) {
        attributeScore += weight * 3; // Negative weights penalize less
      }
    });
    
    if (attributeScore > 0) {
      score += attributeScore;
      reasons.push(`matches liked attributes (+${attributeScore.toFixed(1)})`);
    }

    // 2. Category preference
    const categoryScore = (this.tasteProfile.categoryScores.get(product.category) || 0) * 8;
    if (categoryScore > 0) {
      score += categoryScore;
      reasons.push(`${product.category} affinity (+${categoryScore.toFixed(1)})`);
    }

    // 3. Price fit (Gaussian curve around category-specific average)
    const pricePrefs = this.tasteProfile.pricePreferences[product.category];
    if (pricePrefs.count > 0) {
      const priceDiff = Math.abs(product.price - pricePrefs.avg);
      const priceScore = Math.max(0, 15 - priceDiff / 300);
      score += priceScore;
      if (priceScore > 10) {
        reasons.push(`optimal price range (+${priceScore.toFixed(1)})`);
      }
    }

    // 4. Context alignment (weather, occasion)
    if (context.weather === 'Light Rain' || context.weather === 'Cold') {
      if (product.attributes.includes('water_resistant') || 
          product.attributes.includes('DWR') ||
          product.attributes.includes('leather')) {
        score += 12;
        reasons.push('weather-appropriate (+12)');
      }
    }

    if (context.occasion === 'Office Day' && product.category === 'perfume') {
      if (product.attributes.includes('light') || 
          product.attributes.includes('fresh') ||
          product.name.toLowerCase().includes('cologne')) {
        score += 10;
        reasons.push('office-safe scent (+10)');
      }
    }

    // 5. "Almost liked" boost (long dwell but passed)
    if (this.tasteProfile.almostLikedProducts.has(product.id)) {
      score += 8;
      reasons.push('reconsidering (previous interest +8)');
    }

    // 6. Cross-category lift (if user likes sneakers, boost certain perfumes)
    const sneakerLikes = this.tasteProfile.categoryScores.get('sneaker') || 0;
    const perfumeLikes = this.tasteProfile.categoryScores.get('perfume') || 0;

    if (product.category === 'perfume' && sneakerLikes > 2) {
      // Users who like bold sneakers tend to like complex/woody perfumes
      if (product.attributes.includes('woody') || 
          product.attributes.includes('amber') ||
          product.attributes.includes('oud')) {
        score += 7;
        reasons.push('cross-category lift (+7)');
      }
    }

    if (product.category === 'sneaker' && perfumeLikes > 2) {
      // Users who like perfumes tend to appreciate style-first sneakers
      if (product.attributes.includes('retro') || 
          product.attributes.includes('street') ||
          product.attributes.includes('premium')) {
        score += 7;
        reasons.push('cross-category lift (+7)');
      }
    }

    // 7. Exploration bonus for novel attributes
    const hasNovelAttribute = product.attributes.some(
      (attr) => !this.tasteProfile!.attributeWeights.has(attr)
    );
    if (hasNovelAttribute && score > 0) {
      score += 3;
      reasons.push('novel discovery (+3)');
    }

    return { product, score, reason: reasons.length ? reasons : ['exploration'] };
  }

  // Update taste profile from swipe event
  updateFromSwipe(event: SwipeEvent, product: Product) {
    if (!this.tasteProfile) return;

    this.seenProductIds.add(product.id);
    this.tasteProfile.totalSwipes++;

    if (event.action === 'like') {
      this.tasteProfile.likedProductIds.add(product.id);

      // Update attribute weights (positive reinforcement)
      product.attributes.forEach((attr) => {
        const current = this.tasteProfile!.attributeWeights.get(attr) || 0;
        this.tasteProfile!.attributeWeights.set(attr, current + 1);
      });

      // Update category score
      const currentCategoryScore = this.tasteProfile.categoryScores.get(product.category) || 0;
      this.tasteProfile.categoryScores.set(product.category, currentCategoryScore + 1);

      // Update price preference for this category
      const pricePrefs = this.tasteProfile.pricePreferences[product.category];
      pricePrefs.sum += product.price;
      pricePrefs.count++;
      pricePrefs.avg = pricePrefs.sum / pricePrefs.count;

      console.log(`✅ LIKE: ${product.name} | Category: ${product.category} (score: ${currentCategoryScore + 1}) | Avg Price: ₹${pricePrefs.avg.toFixed(0)}`);
      
    } else if (event.action === 'pass') {
      this.tasteProfile.passedProductIds.add(product.id);

      // If long dwell, mark as "almost liked" for future reconsideration
      if (event.dwellTimeMs > this.tasteProfile.dwellTimeThreshold) {
        this.tasteProfile.almostLikedProducts.add(product.id);
        console.log(`🤔 PASS (long dwell): ${product.name} - marked for reconsideration`);
      } else {
        console.log(`❌ PASS: ${product.name}`);
      }

      // Negative reinforcement for unique attributes (not in liked products)
      const likedAttributes = Array.from(this.tasteProfile.attributeWeights.keys())
        .filter((attr) => (this.tasteProfile!.attributeWeights.get(attr) || 0) > 0);
      
      const uniqueAttributes = product.attributes.filter(
        (attr) => !likedAttributes.includes(attr)
      );

      uniqueAttributes.forEach((attr) => {
        const current = this.tasteProfile!.attributeWeights.get(attr) || 0;
        this.tasteProfile!.attributeWeights.set(attr, current - 0.5);
      });
    }

    this.logTasteProfile();
  }

  // Update taste profile from compare event (stronger signal)
  updateFromCompare(event: CompareEvent, winner: Product, loser: Product) {
    if (!this.tasteProfile) return;

    console.log(`🆚 COMPARE: ${winner.name} defeats ${loser.name}`);

    // Winner gets amplified positive signal
    winner.attributes.forEach((attr) => {
      const current = this.tasteProfile!.attributeWeights.get(attr) || 0;
      this.tasteProfile!.attributeWeights.set(attr, current + 1.5);
    });

    // Loser's unique attributes get penalized
    const uniqueLoserAttrs = loser.attributes.filter(
      (attr) => !winner.attributes.includes(attr)
    );
    uniqueLoserAttrs.forEach((attr) => {
      const current = this.tasteProfile!.attributeWeights.get(attr) || 0;
      this.tasteProfile!.attributeWeights.set(attr, current - 1);
    });

    this.logTasteProfile();
  }

  // Utility: random sampling
  private sampleRandom<T>(array: T[], count: number): T[] {
    const shuffled = [...array].sort(() => Math.random() - 0.5);
    return shuffled.slice(0, count);
  }

  // Debug: log current taste profile
  private logTasteProfile() {
    if (!this.tasteProfile) return;

    console.log('\n📊 Taste Profile Update:');
    console.log(`  Swipes: ${this.tasteProfile.totalSwipes}`);
    console.log(`  Likes: ${this.tasteProfile.likedProductIds.size} | Passes: ${this.tasteProfile.passedProductIds.size}`);
    
    console.log('  Category Scores:');
    this.tasteProfile.categoryScores.forEach((score, category) => {
      console.log(`    ${category}: ${score}`);
    });

    console.log('  Top Attributes:');
    const topAttrs = Array.from(this.tasteProfile.attributeWeights.entries())
      .sort((a, b) => b[1] - a[1])
      .slice(0, 5);
    topAttrs.forEach(([attr, weight]) => {
      console.log(`    ${attr}: ${weight.toFixed(1)}`);
    });

    console.log('  Price Preferences:');
    Object.entries(this.tasteProfile.pricePreferences).forEach(([cat, prefs]) => {
      if (prefs.count > 0) {
        console.log(`    ${cat}: ₹${prefs.avg.toFixed(0)} (${prefs.count} likes)`);
      }
    });
    console.log('');
  }

  // Get current taste profile for export
  getTasteProfile(): TasteProfile | null {
    return this.tasteProfile;
  }

  // Reset for new session
  reset() {
    this.seenProductIds.clear();
    console.log('🔄 Recommendation Engine Reset');
  }
}

export default new RecommendationEngine();
