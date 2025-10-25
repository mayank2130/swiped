import {
  ClothingProduct,
  SwipeEvent,
  CompareEvent,
  UserProfile,
  Context,
  ClothingCategory,
} from "../types";

interface AttributePreference {
  length: Map<string, number>;
  sleeve_length: Map<string, number>;
  fit: Map<string, number>;
  style: Map<string, number>;
  neckline: Map<string, number>;
}

interface TasteProfile {
  userId: string;
  likedProductIds: Set<string>;
  passedProductIds: Set<string>;

  // User taste vector for fast similarity computation
  tasteVector: number[];

  // Legacy attribute preferences (kept for logging)
  categoryPreferences: {
    tops: AttributePreference;
    jeans: AttributePreference;
    dresses: AttributePreference;
  };

  categoryScores: Map<ClothingCategory, number>;

  pricePreferences: {
    tops: { sum: number; count: number; avg: number };
    jeans: { sum: number; count: number; avg: number };
    dresses: { sum: number; count: number; avg: number };
  };

  dwellTimeThreshold: number;
  almostLikedProducts: Set<string>;
  sessionStartTime: number;
  totalSwipes: number;
}

interface ProductEmbedding {
  productId: string;
  vector: number[];
  category: ClothingCategory;
  price: number;
}

interface ScoredProduct {
  product: ClothingProduct;
  score: number;
  reason: string[];
}

class RecommendationEngine {
  private tasteProfile: TasteProfile | null = null;
  private allProducts: ClothingProduct[] = [];
  private productEmbeddings: Map<string, ProductEmbedding> = new Map();
  private seenProductIds: Set<string> = new Set();

  // Caches
  private scoringCache: Map<string, number> = new Map();
  private currentProductScores: Map<string, ScoredProduct> = new Map();

  private lastQueueUpdate: number = 0;
  private cachedQueue: ClothingProduct[] = [];

  // Attribute encoding maps
  private lengthEncoder: Map<string, number> = new Map();
  private sleeveEncoder: Map<string, number> = new Map();
  private fitEncoder: Map<string, number> = new Map();
  private styleEncoder: Map<string, number> = new Map();
  private necklineEncoder: Map<string, number> = new Map();

  getProductScore(productId: string): number | null {
    const scoredProduct = this.currentProductScores.get(productId);
    return scoredProduct ? scoredProduct.score : null;
  }

  getSeenCount(): number {
    return this.seenProductIds.size;
  }  
  // NEW METHOD: Get full scored product data
  getScoredProduct(productId: string): ScoredProduct | null {
    return this.currentProductScores.get(productId) || null;
  }

  initialize(products: ClothingProduct[], userProfile: UserProfile) {
    this.allProducts = products;

    console.log("🎯 Initializing Recommendation Engine...");

    // Build attribute encoders
    this.buildEncoders(products);

    // Calculate vector dimensions
    const vectorDim =
      this.lengthEncoder.size +
      this.sleeveEncoder.size +
      this.fitEncoder.size +
      this.styleEncoder.size +
      this.necklineEncoder.size +
      5; // +5 for price & category

    console.log(`📐 Vector dimension: ${vectorDim}`);

    // Pre-compute product embeddings
    this.computeProductEmbeddings(products);

    this.tasteProfile = {
      userId: userProfile.name,
      likedProductIds: new Set(),
      passedProductIds: new Set(),
      tasteVector: new Array(vectorDim).fill(0), // Dynamic size

      categoryPreferences: {
        tops: this.createEmptyAttributePreference(),
        jeans: this.createEmptyAttributePreference(),
        dresses: this.createEmptyAttributePreference(),
      },

      categoryScores: new Map([
        ["tops", 0],
        ["jeans", 0],
        ["dresses", 0],
      ]),

      pricePreferences: {
        tops: { sum: 0, count: 0, avg: 900 },
        jeans: { sum: 0, count: 0, avg: 1600 },
        dresses: { sum: 0, count: 0, avg: 2000 },
      },

      dwellTimeThreshold: 4000,
      almostLikedProducts: new Set(),
      sessionStartTime: Date.now(),
      totalSwipes: 0,
    };

    console.log(
      `✅ Engine Ready: ${products.length} products, ${this.productEmbeddings.size} embeddings`
    );
  }

  private buildEncoders(products: ClothingProduct[]) {
    const uniqueLengths = new Set<string>();
    const uniqueSleeves = new Set<string>();
    const uniqueFits = new Set<string>();
    const uniqueStyles = new Set<string>();
    const uniqueNecklines = new Set<string>();

    products.forEach((p) => {
      if (p.length && p.length !== "N/A") uniqueLengths.add(p.length);
      if (p.sleeve_length && p.sleeve_length !== "N/A")
        uniqueSleeves.add(p.sleeve_length);
      if (p.fit && p.fit !== "N/A") uniqueFits.add(p.fit);
      if (p.style && p.style !== "N/A") uniqueStyles.add(p.style);
      if (p.neckline && p.neckline !== "N/A") uniqueNecklines.add(p.neckline);
    });

    // No limits - encode everything
    Array.from(uniqueLengths).forEach((val, idx) =>
      this.lengthEncoder.set(val, idx)
    );
    Array.from(uniqueSleeves).forEach((val, idx) =>
      this.sleeveEncoder.set(val, idx)
    );
    Array.from(uniqueFits).forEach((val, idx) => this.fitEncoder.set(val, idx));
    Array.from(uniqueStyles).forEach((val, idx) =>
      this.styleEncoder.set(val, idx)
    );
    Array.from(uniqueNecklines).forEach((val, idx) =>
      this.necklineEncoder.set(val, idx)
    );

    console.log(
      `📊 Encoders built: ${this.lengthEncoder.size} lengths, ${this.sleeveEncoder.size} sleeves, ${this.fitEncoder.size} fits, ${this.styleEncoder.size} styles, ${this.necklineEncoder.size} necklines`
    );
  }

  private computeProductEmbeddings(products: ClothingProduct[]) {
    console.log("⚙️ Computing product embeddings...");

    let skippedCount = 0;

    products.forEach((product) => {
      try {
        const vector = this.productToVector(product);

        // Validate vector is not all zeros
        const hasValues = vector.some((v) => v !== 0);
        if (!hasValues) {
          console.warn(
            `⚠️ Product ${product.id} has zero vector - missing attributes?`
          );
          skippedCount++;
        }

        this.productEmbeddings.set(product.id, {
          productId: product.id,
          vector,
          category: product.category,
          price: product.price,
        });
      } catch (error) {
        console.error(
          `❌ Failed to compute embedding for product ${product.id}:`,
          error
        );
        skippedCount++;
      }
    });

    if (skippedCount > 0) {
      console.warn(
        `⚠️ Skipped ${skippedCount} products with invalid embeddings`
      );
    }
  }

  private productToVector(product: ClothingProduct): number[] {
    // Calculate total dimensions needed
    const lengthDims = Math.max(this.lengthEncoder.size, 1);
    const sleeveDims = Math.max(this.sleeveEncoder.size, 1);
    const fitDims = Math.max(this.fitEncoder.size, 1);
    const styleDims = Math.max(this.styleEncoder.size, 1);
    const necklineDims = Math.max(this.necklineEncoder.size, 1);

    const totalDims =
      lengthDims + sleeveDims + fitDims + styleDims + necklineDims + 5; // +5 for price & category
    const vector = new Array(totalDims).fill(0);

    let offset = 0;

    // Length
    const lengthIdx = this.lengthEncoder.get(product.length);
    if (lengthIdx !== undefined) {
      vector[offset + lengthIdx] = 1;
    }
    offset += lengthDims;

    // Sleeve
    const sleeveIdx = this.sleeveEncoder.get(product.sleeve_length);
    if (sleeveIdx !== undefined) {
      vector[offset + sleeveIdx] = 1;
    }
    offset += sleeveDims;

    // Fit
    const fitIdx = this.fitEncoder.get(product.fit);
    if (fitIdx !== undefined) {
      vector[offset + fitIdx] = 1;
    }
    offset += fitDims;

    // Style
    const styleIdx = this.styleEncoder.get(product.style);
    if (styleIdx !== undefined) {
      vector[offset + styleIdx] = 1;
    }
    offset += styleDims;

    // Neckline
    const necklineIdx = this.necklineEncoder.get(product.neckline);
    if (necklineIdx !== undefined) {
      vector[offset + necklineIdx] = 1;
    }
    offset += necklineDims;

    // Price (normalized 0-1)
    vector[offset] = Math.min(Math.max(product.price / 6000, 0), 1);
    offset++;

    // Category one-hot (3 dims)
    if (product.category === "tops") vector[offset] = 1;
    else if (product.category === "jeans") vector[offset + 1] = 1;
    else if (product.category === "dresses") vector[offset + 2] = 1;

    return vector;
  }

  private cosineSimilarity(vecA: number[], vecB: number[]): number {
    let dotProduct = 0;
    let magA = 0;
    let magB = 0;

    for (let i = 0; i < vecA.length; i++) {
      dotProduct += vecA[i] * vecB[i];
      magA += vecA[i] * vecA[i];
      magB += vecB[i] * vecB[i];
    }

    if (magA === 0 || magB === 0) return 0;
    return dotProduct / (Math.sqrt(magA) * Math.sqrt(magB));
  }

  private updateTasteVector() {
    if (!this.tasteProfile) return;

    // Compute taste vector as weighted average of liked product embeddings
    const likedEmbeddings: number[][] = [];

    this.tasteProfile.likedProductIds.forEach((productId) => {
      const embedding = this.productEmbeddings.get(productId);
      if (embedding) likedEmbeddings.push(embedding.vector);
    });

    if (likedEmbeddings.length === 0) {
      this.tasteProfile.tasteVector = new Array(30).fill(0);
      return;
    }

    // Average all liked embeddings
    const avgVector = new Array(30).fill(0);
    likedEmbeddings.forEach((vec) => {
      for (let i = 0; i < 30; i++) {
        avgVector[i] += vec[i];
      }
    });

    for (let i = 0; i < 30; i++) {
      avgVector[i] /= likedEmbeddings.length;
    }

    this.tasteProfile.tasteVector = avgVector;
  }

  getProductQueue(context: Context, batchSize: number = 20): ClothingProduct[] {
    if (!this.tasteProfile) {
      return this.allProducts.slice(0, batchSize);
    }
  
    const unseenProducts = this.allProducts.filter(
      (p) => !this.seenProductIds.has(p.id)
    );
  
    console.log(`🔍 Seen: ${this.seenProductIds.size}, Unseen: ${unseenProducts.length} of ${this.allProducts.length}`);
  
    // DON'T reset - just return empty if nothing left
    if (unseenProducts.length === 0) {
      console.log("✅ All products seen");
      return [];
    }
  
    // Cold start: ALWAYS return exactly 8 (ignore batchSize parameter)
    if (this.tasteProfile.totalSwipes < 8) {
      return this.getColdStartQueue(unseenProducts, 8);
    }
  
    // Personalized batch
    return this.getPersonalizedBatch(unseenProducts, context, batchSize);
  }
  
  
  private getColdStartQueue(products: ClothingProduct[], totalSize: number): ClothingProduct[] {
    const tops = products.filter((p) => p.category === "tops");
    const jeans = products.filter((p) => p.category === "jeans");
    const dresses = products.filter((p) => p.category === "dresses");
  
    console.log(`🌱 Cold Start: Exactly 8 products (diverse)`);
  
    // Return exactly 8 products, interleaved
    const queue: ClothingProduct[] = [];
    for (let i = 0; i < 3; i++) {
      if (tops[i]) queue.push(tops[i]);
      if (jeans[i]) queue.push(jeans[i]);
    }
    for (let i = 0; i < 2; i++) {
      if (dresses[i]) queue.push(dresses[i]);
    }
  
    // Always return exactly 8, no more
    return queue.slice(0, 8);
  } 
  
  // NEW METHOD: Find contrarian products (opposite of user's taste)
  private getContrarianProducts(
    products: ClothingProduct[],
    count: number = 3
  ): ClothingProduct[] {
    if (!this.tasteProfile || this.tasteProfile.likedProductIds.size === 0) {
      // No likes yet, return random
      return this.sampleRandom(products, count);
    }

    console.log(
      `🔄 Finding ${count} contrarian products (opposite of taste)...`
    );

    // Score products but INVERT the scores (low score = contrarian)
    const scored = products.map((product) => {
      const normalScore = this.scoreFast(
        product,
        this.tasteProfile!.categoryScores.size > 0
          ? { occasion: "Weekend Casual", budgetMin: 0, budgetMax: 10000 }
          : ({} as Context)
      );

      return {
        product,
        // Invert: products that score LOW are contrarian
        contrarianScore: 100 - normalScore.score,
        reasons: this.explainContrarian(product),
      };
    });

    // Sort by contrarian score (highest = most different from taste)
    scored.sort((a, b) => b.contrarianScore - a.contrarianScore);

    const contrarians = scored.slice(0, count).map((s) => s.product);

    console.log("🔄 Contrarian picks:");
    scored.slice(0, count).forEach((s, idx) => {
      console.log(`  ${idx + 1}. ${s.product.name} - ${s.reasons.join(", ")}`);
    });

    return contrarians;
  }

  // NEW METHOD: Explain why product is contrarian
  private explainContrarian(product: ClothingProduct): string[] {
    if (!this.tasteProfile) return ["exploration"];

    const reasons: string[] = [];

    // Check category contrast
    const categoryScores = this.tasteProfile.categoryScores;
    const likedCategories = Array.from(categoryScores.entries())
      .filter(([cat, score]) => score > 0)
      .map(([cat]) => cat);

    if (
      likedCategories.length > 0 &&
      !likedCategories.includes(product.category)
    ) {
      reasons.push(`different category (${product.category})`);
    }

    // Check price contrast
    const pricePrefs = this.tasteProfile.pricePreferences[product.category];
    if (pricePrefs.count > 0) {
      const priceDiff = Math.abs(product.price - pricePrefs.avg);
      if (priceDiff > pricePrefs.avg * 0.4) {
        reasons.push(
          product.price > pricePrefs.avg ? "premium price" : "budget option"
        );
      }
    }

    // Check attribute contrast (fit, length, style)
    const categoryPrefs =
      this.tasteProfile.categoryPreferences[product.category];

    // Fit contrast
    const likedFits = Array.from(categoryPrefs.fit.entries())
      .filter(([fit, weight]) => weight > 0)
      .map(([fit]) => fit);

    if (
      likedFits.length > 0 &&
      product.fit &&
      !likedFits.includes(product.fit)
    ) {
      reasons.push(`different fit (${product.fit})`);
    }

    // Length contrast
    const likedLengths = Array.from(categoryPrefs.length.entries())
      .filter(([len, weight]) => weight > 0)
      .map(([len]) => len);

    if (
      likedLengths.length > 0 &&
      product.length &&
      !likedLengths.includes(product.length)
    ) {
      reasons.push(`different length (${product.length})`);
    }

    // Style contrast
    const likedStyles = Array.from(categoryPrefs.style.entries())
      .filter(([style, weight]) => weight > 0)
      .map(([style]) => style);

    if (
      likedStyles.length > 0 &&
      product.style &&
      !likedStyles.includes(product.style)
    ) {
      reasons.push(`different style (${product.style})`);
    }

    return reasons.length > 0 ? reasons : ["fresh perspective"];
  }

  // UPDATE: getPersonalizedBatch to include contrarian products
  private getPersonalizedBatch(
    products: ClothingProduct[],
    context: Context,
    batchSize: number
  ): ClothingProduct[] {
    console.log(`🎯 Scoring ${products.length} candidates for batch of ${batchSize}`);
  
    const contrarianCount = Math.min(3, Math.floor(batchSize * 0.1));
    const regularCount = batchSize - contrarianCount;
  
    const contrarianProducts = this.getContrarianProducts(
      products,
      contrarianCount
    );
  
    const regularCandidates = products.filter(
      (p) => !contrarianProducts.some((cp) => cp.id === p.id)
    );
  
    // CHANGE: Score ALL candidates, not just a subset
    const scored = regularCandidates.map((product) =>
      this.scoreFast(product, context)
    );
  
    // Clear old cache and save new scores
    this.currentProductScores.clear();
    scored.forEach((sp) => {
      this.currentProductScores.set(sp.product.id, sp);
    });
  
    scored.sort((a, b) => b.score - a.score);
  
    // Show unique top 5 (no duplicates)
    console.log("📊 Top 5 Recommendations:");
    const uniqueTop5 = [];
    const seenNames = new Set();
    for (const sp of scored) {
      if (!seenNames.has(sp.product.name)) {
        uniqueTop5.push(sp);
        seenNames.add(sp.product.name);
        if (uniqueTop5.length === 5) break;
      }
    }
    uniqueTop5.forEach((sp, idx) => {
      console.log(`  ${idx + 1}. ${sp.product.name} (${sp.score.toFixed(1)})`);
    });
  
    const exploitCount = Math.ceil(regularCount * 0.7);
    const exploreCount = regularCount - exploitCount;
  
    const topScored = scored.slice(0, exploitCount).map((s) => s.product);
    const randomExplore = this.sampleRandom(
      regularCandidates.filter((p) => !topScored.includes(p)),
      exploreCount
    );
  
    const finalBatch = [...topScored, ...randomExplore, ...contrarianProducts];
  
    console.log(
      `✅ Batch: ${topScored.length} exploit + ${randomExplore.length} explore + ${contrarianProducts.length} contrarian`
    );
  
    return finalBatch.slice(0, batchSize);
  }
  

  private filterCandidates(
    products: ClothingProduct[],
    context: Context
  ): ClothingProduct[] {
    if (!this.tasteProfile) return products;

    return products.filter((product) => {
      // Price filter: ±50% of category average
      const pricePrefs = this.tasteProfile!.pricePreferences[product.category];
      if (pricePrefs.count > 0) {
        const avgPrice = pricePrefs.avg;
        if (product.price < avgPrice * 0.5 || product.price > avgPrice * 1.5) {
          return false;
        }
      }

      // Context hard filters
      if (context.occasion === "Office Day") {
        if (product.category === "dresses" && product.length === "Mini")
          return false;
        if (
          product.category === "tops" &&
          product.style.includes("Off-the-shoulder")
        )
          return false;
      }

      return true;
    });
  }

  private scoreFast(product: ClothingProduct, context: Context): ScoredProduct {
    if (!this.tasteProfile) {
      return { product, score: 0, reason: [] };
    }

    // Check cache first
    const cacheKey = `${product.id}_${context.occasion}_${context.weather}`;
    if (this.scoringCache.has(cacheKey)) {
      return {
        product,
        score: this.scoringCache.get(cacheKey)!,
        reason: ["cached"],
      };
    }

    let score = 0;
    const reasons: string[] = [];

    // 1. Vector similarity (FAST - main signal)
    if (this.tasteProfile.likedProductIds.size > 0) {
      const productEmbedding = this.productEmbeddings.get(product.id);
      if (productEmbedding) {
        const similarity = this.cosineSimilarity(
          this.tasteProfile.tasteVector,
          productEmbedding.vector
        );

        const similarityScore = similarity * 50; // Scale to 0-50
        score += similarityScore;

        if (similarityScore > 20) {
          reasons.push(`taste match (+${similarityScore.toFixed(1)})`);
        }
      }
    }

    // 2. Category preference
    const categoryScore =
      (this.tasteProfile.categoryScores.get(product.category) || 0) * 10;
    if (categoryScore > 0) {
      score += categoryScore;
      reasons.push(`${product.category} affinity (+${categoryScore})`);
    }

    // 3. Price fit
    const pricePrefs = this.tasteProfile.pricePreferences[product.category];
    if (pricePrefs.count > 0) {
      const priceDiff = Math.abs(product.price - pricePrefs.avg);
      const priceScore = Math.max(0, 15 - priceDiff / 150);
      score += priceScore;
      if (priceScore > 10) {
        reasons.push(`price fit (+${priceScore.toFixed(1)})`);
      }
    }

    // 4. Context bonuses (lightweight)
    const contextScore = this.getContextBonus(product, context);
    if (contextScore > 0) {
      score += contextScore;
      reasons.push(`context (+${contextScore})`);
    }

    // 5. "Almost liked" boost
    if (this.tasteProfile.almostLikedProducts.has(product.id)) {
      score += 10;
      reasons.push("reconsider (+10)");
    }

    // Cache the result
    this.scoringCache.set(cacheKey, score);

    return { product, score, reason: reasons.length ? reasons : ["explore"] };
  }

  private getContextBonus(product: ClothingProduct, context: Context): number {
    let bonus = 0;

    if (context.occasion === "Date Night") {
      if (
        product.category === "dresses" &&
        (product.style.includes("Cocktail") || product.length === "Mini")
      ) {
        bonus += 15;
      }
    }

    if (context.occasion === "Office Day") {
      if (product.category === "dresses" && product.style === "Shirt dress") {
        bonus += 12;
      }
    }

    if (
      context.weather === "Hot & Humid" &&
      product.sleeve_length === "Sleeveless"
    ) {
      bonus += 8;
    }

    if (context.weather === "Cold" && product.sleeve_length === "Long sleeve") {
      bonus += 10;
    }

    return bonus;
  }

  updateFromSwipe(event: SwipeEvent, product: ClothingProduct) {
    if (!this.tasteProfile) return;

    this.seenProductIds.add(product.id);
    this.tasteProfile.totalSwipes++;

    if (event.action === "like") {
      this.tasteProfile.likedProductIds.add(product.id);

      // Update taste vector
      this.updateTasteVector();

      // Update legacy preferences (for logging)
      const categoryPrefs =
        this.tasteProfile.categoryPreferences[product.category];

      if (product.length && product.length !== "N/A") {
        const current = categoryPrefs.length.get(product.length) || 0;
        categoryPrefs.length.set(product.length, current + 1);
      }

      if (product.fit && product.fit !== "N/A") {
        const current = categoryPrefs.fit.get(product.fit) || 0;
        categoryPrefs.fit.set(product.fit, current + 1);
      }

      // Update category score
      const currentScore =
        this.tasteProfile.categoryScores.get(product.category) || 0;
      this.tasteProfile.categoryScores.set(product.category, currentScore + 1);

      // Update price
      const pricePrefs = this.tasteProfile.pricePreferences[product.category];
      pricePrefs.sum += product.price;
      pricePrefs.count++;
      pricePrefs.avg = pricePrefs.sum / pricePrefs.count;

      console.log(
        `✅ LIKE: ${product.name} | ${product.category} (${
          currentScore + 1
        }) | ₹${pricePrefs.avg.toFixed(0)}`
      );

      // Clear cache on like (preferences changed)
      this.scoringCache.clear();
    } else if (event.action === "pass") {
      this.tasteProfile.passedProductIds.add(product.id);

      if (event.dwellTimeMs > this.tasteProfile.dwellTimeThreshold) {
        this.tasteProfile.almostLikedProducts.add(product.id);
        console.log(`🤔 PASS (long dwell): ${product.name}`);
      } else {
        console.log(`❌ PASS: ${product.name}`);
      }
    }
  }

  updateFromCompare(
    winner: ClothingProduct,
    loser: ClothingProduct
  ) {
    if (!this.tasteProfile) return;

    console.log(`🆚 COMPARE: ${winner.name} defeats ${loser.name}`);

    // Treat winner as a strong like
    this.tasteProfile.likedProductIds.add(winner.id);
    this.updateTasteVector();

    // Clear cache
    this.scoringCache.clear();
  }

  private sampleRandom<T>(array: T[], count: number): T[] {
    const shuffled = [...array].sort(() => Math.random() - 0.5);
    return shuffled.slice(0, count);
  }

  private createEmptyAttributePreference(): AttributePreference {
    return {
      length: new Map(),
      sleeve_length: new Map(),
      fit: new Map(),
      style: new Map(),
      neckline: new Map(),
    };
  }

  getTasteProfile(): TasteProfile | null {
    return this.tasteProfile;
  }

  reset() {
    this.seenProductIds.clear();
    this.scoringCache.clear();
    this.currentProductScores.clear(); // NEW
    this.cachedQueue = [];
    console.log('🔄 Engine Reset');
  }
}

export default new RecommendationEngine();