import { describe, it, expect } from "vitest";
import { loadVolumes, saveVolumes, volumeGain } from "./volumes";

function fakeStorage(value: string | null = null) {
  const storage = {
    value,
    getItem: () => storage.value,
    setItem: (_key: string, v: string) => void (storage.value = v),
  };
  return storage;
}

const FULL = { music: 100, ambient: 100, effects: 100 };

describe("the volumes", () => {
  it("are at full volume at first, and are remembered", () => {
    const storage = fakeStorage();
    expect(loadVolumes(() => storage)).toEqual(FULL);
    saveVolumes(() => storage, { music: 0, ambient: 35, effects: 80 });
    expect(loadVolumes(() => storage)).toEqual({ music: 0, ambient: 35, effects: 80 });
  });

  it("use full volume for what is missing or not valid", () => {
    expect(loadVolumes(() => fakeStorage('{"music":-5,"ambient":"loud","effects":20}'))).toEqual({ ...FULL, effects: 20 });
    expect(loadVolumes(() => fakeStorage("{oops"))).toEqual(FULL);
    const blocked = () => {
      throw new Error("blocked");
    };
    expect(loadVolumes(blocked)).toEqual(FULL);
    expect(() => saveVolumes(blocked, FULL)).not.toThrow();
  });

  it("0 is silent, 100 is as loud as the sounds were made, and more is always louder", () => {
    expect([volumeGain(0), volumeGain(100)]).toEqual([0, 1]);
    for (let v = 1; v <= 100; v++) expect(volumeGain(v)).toBeGreaterThan(volumeGain(v - 1));
  });
});
