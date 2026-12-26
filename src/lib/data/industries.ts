/** Generated from the published WordStream tables (Google: May 2026, Meta: Sep 2026). USD and percent. */
export interface Industry {
  id: string;
  name: string;
  /** Google search ads: cost per click, conversion rate %, cost per lead. */
  google: { cpc: number; cvr: number; cpl: number };
  /** Meta traffic campaigns: cost per click. */
  metaTrafficCpc?: number;
  /** Meta lead campaigns. Missing where the report had too few campaigns. */
  metaLeads?: { cpc: number; cvr: number; cpl: number };
}

export const INDUSTRIES: Industry[] = [
  { id: "animals-pets", name: "Animals & Pets", google: { cpc: 4.06, cvr: 16.22, cpl: 31.5 }, metaTrafficCpc: 0.51 },
  { id: "apparel-fashion-jewelry", name: "Apparel / Fashion & Jewelry", google: { cpc: 4.44, cvr: 4.5, cpl: 97.51 }, metaTrafficCpc: 0.71 },
  { id: "arts-entertainment", name: "Arts & Entertainment", google: { cpc: 1.63, cvr: 5.91, cpl: 26.84 }, metaTrafficCpc: 0.34, metaLeads: { cpc: 0.88, cvr: 15.31, cpl: 14.59 } },
  { id: "attorneys-legal-services", name: "Attorneys & Legal Services", google: { cpc: 9.87, cvr: 5.55, cpl: 131.63 }, metaTrafficCpc: 0.69 },
  { id: "automotive-for-sale", name: "Car sales", google: { cpc: 2.27, cvr: 6.01, cpl: 44.26 }, metaTrafficCpc: 0.7, metaLeads: { cpc: 2.01, cvr: 4.15, cpl: 35.52 } },
  { id: "automotive-repair-service-parts", name: "Car repair, service & parts", google: { cpc: 4.35, cvr: 15.51, cpl: 29.96 }, metaTrafficCpc: 0.74 },
  { id: "beauty-personal-care", name: "Beauty & Personal Care", google: { cpc: 4.62, cvr: 10.35, cpl: 39.25 }, metaTrafficCpc: 0.5, metaLeads: { cpc: 2.97, cvr: 5.63, cpl: 50.91 } },
  { id: "business-services", name: "Business Services", google: { cpc: 5.87, cvr: 4.85, cpl: 93.69 }, metaTrafficCpc: 0.7 },
  { id: "career-employment", name: "Career & Employment", google: { cpc: 5.81, cvr: 3.05, cpl: 67.36 }, metaLeads: { cpc: 0.73, cvr: 5.38, cpl: 12.3 } },
  { id: "dentists-dental-services", name: "Dentists & Dental Services", google: { cpc: 8.0, cvr: 10.67, cpl: 72.97 }, metaTrafficCpc: 0.61, metaLeads: { cpc: 5.7, cvr: 6.07, cpl: 61.56 } },
  { id: "education-instruction", name: "Education & Instruction", google: { cpc: 4.81, cvr: 13.14, cpl: 77.48 }, metaTrafficCpc: 0.7, metaLeads: { cpc: 1.72, cvr: 15.87, cpl: 26.31 } },
  { id: "finance-insurance", name: "Finance & Insurance", google: { cpc: 3.39, cvr: 2.64, cpl: 74.44 }, metaTrafficCpc: 0.86 },
  { id: "furniture", name: "Furniture", google: { cpc: 3.97, cvr: 2.99, cpl: 106.7 }, metaTrafficCpc: 0.64, metaLeads: { cpc: 2.18, cvr: 5.66, cpl: 39.25 } },
  { id: "health-fitness", name: "Health & Fitness", google: { cpc: 6.17, cvr: 6.94, cpl: 67.36 }, metaTrafficCpc: 0.64, metaLeads: { cpc: 1.84, cvr: 7.98, cpl: 27.11 } },
  { id: "home-home-improvement", name: "Home & Home Improvement", google: { cpc: 8.33, cvr: 8.05, cpl: 90.92 }, metaTrafficCpc: 0.63, metaLeads: { cpc: 2.18, cvr: 5.32, cpl: 42.95 } },
  { id: "industrial-commercial", name: "Industrial & Commercial", google: { cpc: 5.87, cvr: 8.2, cpl: 75.19 }, metaTrafficCpc: 0.54, metaLeads: { cpc: 1.55, cvr: 4.5, cpl: 35.87 } },
  { id: "personal-services", name: "Personal Services", google: { cpc: 7.17, cvr: 12.34, cpl: 54.6 }, metaTrafficCpc: 0.67, metaLeads: { cpc: 1.62, cvr: 6.61, cpl: 38.09 } },
  { id: "physicians-surgeons", name: "Physicians & Surgeons", google: { cpc: 4.76, cvr: 12.43, cpl: 40.04 }, metaTrafficCpc: 0.61, metaLeads: { cpc: 1.68, cvr: 6.41, cpl: 32.14 } },
  { id: "real-estate", name: "Real Estate", google: { cpc: 3.22, cvr: 3.7, cpl: 102.51 }, metaTrafficCpc: 0.55, metaLeads: { cpc: 1.27, cvr: 9.95, cpl: 13.74 } },
  { id: "restaurants-food", name: "Restaurants & Food", google: { cpc: 2.05, cvr: 8.05, cpl: 30.57 }, metaTrafficCpc: 0.45 },
  { id: "shopping-collectibles-gifts", name: "Shopping, Collectibles & Gifts", google: { cpc: 4.14, cvr: 4.01, cpl: 49.4 }, metaTrafficCpc: 0.59 },
  { id: "sports-recreation", name: "Sports & Recreation", google: { cpc: 2.77, cvr: 7.69, cpl: 44.26 }, metaTrafficCpc: 0.59, metaLeads: { cpc: 1.08, cvr: 6.75, cpl: 15.49 } },
  { id: "travel", name: "Travel", google: { cpc: 2.14, cvr: 5.83, cpl: 44.7 }, metaTrafficCpc: 0.42 },
];

export const GOOGLE_ALL = { cpc: 5.42, cvr: 8.18, cpl: 66.69 };
export const META_TRAFFIC_ALL = { cpc: 0.6 };
export const META_LEADS_ALL = { cpc: 1.8, cvr: 8.54, cpl: 27.39 };

export function industryById(id: string | undefined): Industry | undefined {
  return INDUSTRIES.find((i) => i.id === id);
}
