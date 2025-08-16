import { type Conversion, type InsertConversion } from "@shared/schema";
import { randomUUID } from "crypto";

export interface IStorage {
  getConversion(id: string): Promise<Conversion | undefined>;
  createConversion(conversion: InsertConversion): Promise<Conversion>;
  updateConversion(id: string, updates: Partial<Conversion>): Promise<Conversion | undefined>;
  deleteConversion(id: string): Promise<boolean>;
}

export class MemStorage implements IStorage {
  private conversions: Map<string, Conversion>;

  constructor() {
    this.conversions = new Map();
  }

  async getConversion(id: string): Promise<Conversion | undefined> {
    return this.conversions.get(id);
  }

  async createConversion(insertConversion: InsertConversion): Promise<Conversion> {
    const id = randomUUID();
    const conversion: Conversion = {
      ...insertConversion,
      id,
      status: "pending",
      progress: 0,
      slideCount: null,
      outputPath: null,
      errorMessage: null,
      createdAt: new Date(),
      completedAt: null,
      settings: insertConversion.settings || {},
    };
    this.conversions.set(id, conversion);
    return conversion;
  }

  async updateConversion(id: string, updates: Partial<Conversion>): Promise<Conversion | undefined> {
    const conversion = this.conversions.get(id);
    if (!conversion) return undefined;

    const updatedConversion = { ...conversion, ...updates };
    this.conversions.set(id, updatedConversion);
    return updatedConversion;
  }

  async deleteConversion(id: string): Promise<boolean> {
    return this.conversions.delete(id);
  }
}

export const storage = new MemStorage();
