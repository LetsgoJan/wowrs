import { describe, it, expect } from "vitest";
import { DEFAULT_VOLUMES, loadVolumes, saveVolumes, volumeGain } from "./volumes";

function fakeStorage(value: string | null = null) {
  const storage = {
    value,
    getItem: () => storage.value,
    setItem: (_key: string, v: string) => void (storage.value = v),
  };
  return storage;
}

describe("the volumes", () => {
  it("start at 55% music and 60% effects, and are remembered", () => {
    const storage = fakeStorage();
    expect(loadVolumes(() => storage)).toEqual({ music: 55, effects: 60 });
    saveVolumes(() => storage, { music: 0, effects: 80 });
    expect(loadVolumes(() => storage)).toEqual({ music: 0, effects: 80 });
  });

  it("use the default for what is missing or not valid", () => {
    expect(loadVolumes(() => fakeStorage('{"music":-5,"effects":20}'))).toEqual({ ...DEFAULT_VOLUMES, effects: 20 });
    expect(loadVolumes(() => fakeStorage('{"music":"loud","effects":20}'))).toEqual({ ...DEFAULT_VOLUMES, effects: 20 });
    expect(loadVolumes(() => fakeStorage("{oops"))).toEqual(DEFAULT_VOLUMES);
    const blocked = () => {
      throw new Error("blocked");
    };
    expect(loadVolumes(blocked)).toEqual(DEFAULT_VOLUMES);
    expect(() => saveVolumes(blocked, DEFAULT_VOLUMES)).not.toThrow();
  });

  it("0 is silent, 100 is as loud as the sounds were made, and more is always louder", () => {
    expect([volumeGain(0), volumeGain(100)]).toEqual([0, 1]);
    for (let v = 1; v <= 100; v++) expect(volumeGain(v)).toBeGreaterThan(volumeGain(v - 1));
  });
});
