import { describe, it, expect } from "vitest";
import { PET_FOLLOW_DISTANCE } from "@prymoris/shared";
import { PetFollower } from "./petMotion";

const distance = (a: { x: number; y: number }, b: { x: number; y: number }) => Math.hypot(a.x - b.x, a.y - b.y);

describe("a pet", () => {
  it("starts PET_FOLLOW_DISTANCE from its player", () => {
    const pet = new PetFollower().update("a", 100, 100, 0);
    expect(distance(pet, { x: 100, y: 100 })).toBeCloseTo(PET_FOLLOW_DISTANCE);
  });

  it("follows behind its player when it walks, and catches up when it stops", () => {
    const pets = new PetFollower();
    let x = 100;
    let pose = pets.update("a", x, 100, 0);
    // Walking east at 150 units per second for 2 seconds.
    for (let t = 16; t <= 2000; t += 16) pose = pets.update("a", (x += 150 * 0.016), 100, t);
    expect(pose.x).toBeLessThan(x - PET_FOLLOW_DISTANCE * 0.9); // behind (west of) the player
    expect(Math.abs(pose.angle)).toBeLessThan(0.2); // facing east, the way it goes
    // Standing still for a second: it is at its place behind the player.
    for (let t = 2016; t <= 3000; t += 16) pose = pets.update("a", x, 100, t);
    expect(distance(pose, { x, y: 100 })).toBeCloseTo(PET_FOLLOW_DISTANCE, 0);
  });

  it("bobs up and down a little only while standing still", () => {
    const pets = new PetFollower();
    const bobs: number[] = [];
    for (let t = 0; t <= 3000; t += 50) bobs.push(pets.update("a", 0, 0, t).bob);
    expect(Math.min(...bobs)).toBeLessThan(-1.5);
    expect(Math.max(...bobs)).toBeLessThanOrEqual(0);
    let x = 0;
    for (let t = 3016; t <= 5000; t += 16) pets.update("a", (x += 200 * 0.016), 0, t);
    // Once it is going it hardly bobs.
    expect(pets.update("a", (x += 200 * 0.016), 0, 5016).bob).toBeGreaterThan(-0.3);
  });

  it("jumps behind its player after a teleport, and starts anew once forgotten", () => {
    const pets = new PetFollower();
    pets.update("a", 0, 0, 0);
    expect(distance(pets.update("a", 5000, 5000, 16), { x: 5000, y: 5000 })).toBeCloseTo(PET_FOLLOW_DISTANCE);
    pets.keepOnly([]);
    expect(distance(pets.update("a", 0, 0, 32), { x: 0, y: 0 })).toBeCloseTo(PET_FOLLOW_DISTANCE);
  });
});
