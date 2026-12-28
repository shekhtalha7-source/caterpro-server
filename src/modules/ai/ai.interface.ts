export type AIChatRole = "user" | "model";

export interface AIChatHistoryItem {
  role: AIChatRole;
  text: string;
}

export interface AIChatInput {
  message: string;
  eventType?: string;
  guestCount?: number;
  budget?: number;
  foodPreferences?: string[];
  history?: AIChatHistoryItem[];
}

export interface AIChatResponse {
  reply: string;
  recommendedPackages: {
    id: string;
    name: string;
    pricePerPerson: number;
    estimatedTotal: number | null;
    currency: "BDT";
  }[];
}