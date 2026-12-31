import { describe, expect, it } from "vitest";
import { goalForSport, sportAllowsWeightLoss, type WeightGoal } from "./weightPlanner";

const loss = {
  start_weight_kg: 80, target_weight_kg: 75, rate_kg_per_week: 0.5, direction: "loss",
  start_date: "2026-12-01", target_date: "2027-02-01", is_active: true,
} as unknown as WeightGoal;

describe("weight goals by sport", () => {
  it("offers weight loss to every sport except football", () => {
    expect(["taekwondo", "karate", "kickboxing", "fitness", "football", null].filter((s) => !sportAllowsWeightLoss(s))).toEqual(["football"]);
  });

  it("treats a football player's existing loss goal as maintenance", () => {
    const g = goalForSport(loss, "football")!;
    expect(g.direction).toBe("maintain");
    expect(g.target_weight_kg).toBe(80);
    expect(g.rate_kg_per_week).toBe(0);
  });

  it("leaves other sports and other directions alone", () => {
    expect(goalForSport(loss, "taekwondo")).toBe(loss);
    expect(goalForSport(loss, "fitness")).toBe(loss);
    const gain = { ...loss, direction: "gain", target_weight_kg: 84 } as WeightGoal;
    expect(goalForSport(gain, "football")).toBe(gain);
    expect(goalForSport(null, "football")).toBeNull();
  });
});
