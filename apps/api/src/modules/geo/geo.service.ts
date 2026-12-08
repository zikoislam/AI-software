/**
 * geo.service.ts — Postal Registry Lookup Service
 */

import { addressNormalizer } from "../webhooks/normalizers/address.normalizer";
import { BdPostalEntry } from "../../database/schema/models";

export class GeoService {
  async lookup(q?: string, type?: "district" | "thana" | "all", districtId?: string) {
    const registry = await addressNormalizer.getPostalRegistry();

    let filtered: BdPostalEntry[] = registry;

    if (q) {
      const searchTerm = q.toLowerCase().trim();
      filtered = filtered.filter(
        (item) =>
          item.Thana.toLowerCase().includes(searchTerm) ||
          item.District.toLowerCase().includes(searchTerm) ||
          (item.PostCode && item.PostCode.includes(searchTerm))
      );
    }

    if (type === "district") {
      // Unique list of districts
      const uniqueDistricts = Array.from(new Set(filtered.map((f) => f.District))).map((name) => {
        const item = filtered.find((f) => f.District === name);
        return {
          district: name,
          division: item?.Division,
          deliveryZone: item?.DeliveryZone,
        };
      });
      return uniqueDistricts;
    }

    if (type === "thana") {
      return filtered.map((f) => ({
        id: f.Id,
        thana: f.Thana,
        district: f.District,
        postCode: f.PostCode,
        deliveryZone: f.DeliveryZone,
      }));
    }

    return filtered;
  }
}

export const geoService = new GeoService();

