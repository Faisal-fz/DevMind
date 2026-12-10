import { describe, expect, it } from "vitest";
import {
  createParticle,
  getTransform,
  MAX_SPEED,
  MIN_SPEED,
  move,
  steer,
  type Particle,
} from "./chaos-motion";

const BOUNDS = { width: 200, height: 100 };

function makeParticle(overrides: Partial<Particle> = {}): Particle {
  return { x: 50, y: 40, vx: 30, vy: 0, size: 20, phase: 0, ...overrides };
}

function speedOf({ vx, vy }: Particle): number {
  return Math.hypot(vx, vy);
}

describe("createParticle", () => {
  it("starts at the given position with a drifting speed", () => {
    const particle = createParticle({ x: 5, y: 7 }, 56);
    expect(particle).toMatchObject({ x: 5, y: 7, size: 56 });
    expect(speedOf(particle)).toBeGreaterThanOrEqual(MIN_SPEED - 0.001);
    expect(speedOf(particle)).toBeLessThanOrEqual(MAX_SPEED + 0.001);
  });
});

describe("move", () => {
  it("moves by velocity times time", () => {
    const particle = makeParticle({ vx: 30, vy: -20 });
    move(particle, BOUNDS, 0.5);
    expect(particle).toMatchObject({ x: 65, y: 30, vx: 30, vy: -20 });
  });

  it.each([
    ["left", { x: 1, vx: -30 }, { x: 0, vx: 30 }],
    ["right", { x: 179, vx: 30 }, { x: 180, vx: -30 }],
    ["top", { y: 1, vx: 0, vy: -30 }, { y: 0, vy: 30 }],
    ["bottom", { y: 79, vx: 0, vy: 30 }, { y: 80, vy: -30 }],
  ])("bounces off the %s wall", (_wall, start, expected) => {
    const particle = makeParticle(start);
    move(particle, BOUNDS, 0.5);
    expect(particle).toMatchObject(expected);
  });

  it("pulls the particle back inside when the box shrinks", () => {
    const particle = makeParticle({ x: 150 });
    move(particle, { width: 100, height: 100 }, 0);
    expect(particle.x).toBe(80);
  });

  it("stays at the origin when the box is smaller than the particle", () => {
    const particle = makeParticle();
    move(particle, { width: 10, height: 10 }, 0.1);
    expect(particle).toMatchObject({ x: 0, y: 0 });
  });
});

describe("steer", () => {
  it("pushes away from a nearby pointer", () => {
    const particle = makeParticle({ vx: 0, vy: 0 });
    steer(particle, { x: 30, y: 50 }, 0.05);
    expect(particle.vx).toBeGreaterThan(0);
    expect(particle.vy).toBeCloseTo(0);
  });

  it("ignores a pointer out of range", () => {
    const particle = makeParticle({ vx: 40 });
    steer(particle, { x: 500, y: 500 }, 0.05);
    expect(speedOf(particle)).toBeCloseTo(40);
  });

  it("slows a fleeing particle down and speeds a slow one up", () => {
    const fast = makeParticle({ vx: 200 });
    steer(fast, null, 0.05);
    expect(speedOf(fast)).toBeLessThan(200);
    expect(speedOf(fast)).toBeGreaterThan(MAX_SPEED);

    const slow = makeParticle({ vx: 5 });
    steer(slow, null, 0.05);
    expect(speedOf(slow)).toBeCloseTo(MIN_SPEED);
  });
});

describe("getTransform", () => {
  it("places the particle without a wobble at the start of its cycle", () => {
    expect(getTransform(makeParticle(), 0)).toBe("translate(50px, 40px) rotate(0deg) scale(1)");
  });
});
