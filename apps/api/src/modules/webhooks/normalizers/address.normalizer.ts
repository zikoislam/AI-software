/**
 * address.normalizer.ts — Two-Tier Cached Address Parser
 *
 * Implements:
 * 1. L1 In-Memory LRU Cache (lru-cache, 24h TTL)
 * 2. L2 Redis Cache (geo:registry)
 * 3. MSSQL BdPostalRegistry source of truth
 * 4. Fuzzy / Token matching for District & Thana
 */

const LRU = require("lru-cache");
import { getDbPool } from "../../../database/connection";
import { getRedisClient } from "../../../core/config/redis";
import { BdPostalEntry } from "../../../database/schema/models";
import { logger } from "../../../core/utils/logger";

// L1 Cache: holds the entire Bangladesh Postal Registry list in memory
const l1Cache = new LRU({
  max: 10,
  maxAge: 24 * 60 * 60 * 1000, // 24 hours
});

const L1_CACHE_KEY = "bd_postal_registry_all";
const L2_CACHE_KEY = "geo:registry:all";

export interface NormalizedAddress {
  district: string;
  thana: string;
  deliveryZone: "INSIDE_DHAKA" | "OUTSIDE_DHAKA";
  postCode: string | null;
  landmark: string;
}

export class AddressNormalizer {
  /**
   * Fetches postal registry using Two-Tier cache (L1 Memory -> L2 Redis -> DB)
   */
  async getPostalRegistry(): Promise<BdPostalEntry[]> {
    // 1. Check L1 Memory Cache
    const l1Data = l1Cache.get(L1_CACHE_KEY);
    if (l1Data) {
      return l1Data;
    }

    // 2. Check L2 Redis Cache
    const redis = getRedisClient();
    try {
      const l2Data = await redis.get(L2_CACHE_KEY);
      if (l2Data) {
        const parsed = JSON.parse(l2Data);
        l1Cache.set(L1_CACHE_KEY, parsed);
        return parsed;
      }
    } catch (err: any) {
      logger.warn(`L2 Redis Geo Cache read error: ${err.message}`);
    }

    // 3. Fallback to SQL Server BdPostalRegistry
    const pool = await getDbPool();
    const result = await pool.request().query(`
      SELECT Id, District, Thana, PostCode, Division, DeliveryZone
      FROM dbo.BdPostalRegistry;
    `);

    const entries: BdPostalEntry[] = result.recordset;

    // Populate L1 & L2 caches
    l1Cache.set(L1_CACHE_KEY, entries);
    try {
      await redis.set(L2_CACHE_KEY, JSON.stringify(entries), "EX", 24 * 3600);
    } catch (err: any) {
      logger.warn(`L2 Redis Geo Cache write error: ${err.message}`);
    }

    return entries;
  }

  /**
   * Parses conversational / unformatted address into structured district and thana
   */
  async normalizeAddress(rawAddress: string): Promise<NormalizedAddress> {
    if (!rawAddress) {
      return {
        district: "Dhaka",
        thana: "Dhaka Sadar",
        deliveryZone: "INSIDE_DHAKA",
        postCode: null,
        landmark: "",
      };
    }

    const registry = await this.getPostalRegistry();
    const lowerText = rawAddress.toLowerCase();

    // 1. Search for matching Thana first (more specific than District)
    let matchedEntry: BdPostalEntry | null = null;
    for (const entry of registry) {
      const thanaWord = entry.Thana.toLowerCase();
      // Match whole words or clean tokens
      const regex = new RegExp(`\\b${thanaWord}\\b`, "i");
      if (regex.test(lowerText)) {
        matchedEntry = entry;
        break;
      }
    }

    // 2. If no Thana matched, search for District
    if (!matchedEntry) {
      for (const entry of registry) {
        const districtWord = entry.District.toLowerCase();
        const regex = new RegExp(`\\b${districtWord}\\b`, "i");
        if (regex.test(lowerText)) {
          matchedEntry = entry;
          break;
        }
      }
    }

    // 3. Defaults if completely unresolvable
    if (!matchedEntry) {
      // Default to Outside Dhaka if not detected
      return {
        district: "Dhaka",
        thana: "General",
        deliveryZone: lowerText.includes("dhaka") ? "INSIDE_DHAKA" : "OUTSIDE_DHAKA",
        postCode: null,
        landmark: rawAddress.trim(),
      };
    }

    return {
      district: matchedEntry.District,
      thana: matchedEntry.Thana,
      deliveryZone: matchedEntry.DeliveryZone,
      postCode: matchedEntry.PostCode,
      landmark: rawAddress.trim(),
    };
  }
}

export const addressNormalizer = new AddressNormalizer();
