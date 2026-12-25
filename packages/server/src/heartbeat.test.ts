import { describe, expect, it, vi } from "vitest";
import { Heartbeat, MAX_MISSED_BEATS } from "./heartbeat";

const fakeSocket = () => ({ ping: vi.fn(), terminate: vi.fn() });

describe("the heartbeat", () => {
  it("ends a connection that does not answer any more, once", () => {
    const heartbeat = new Heartbeat();
    const socket = fakeSocket();
    heartbeat.add(socket);
    for (let i = 0; i < MAX_MISSED_BEATS; i++) heartbeat.beat();
    expect(socket.ping).toHaveBeenCalledTimes(MAX_MISSED_BEATS);
    expect(socket.terminate).not.toHaveBeenCalled();
    heartbeat.beat();
    heartbeat.beat();
    expect(socket.terminate).toHaveBeenCalledTimes(1);
  });

  it("keeps a connection that answers now and then", () => {
    const heartbeat = new Heartbeat();
    const socket = fakeSocket();
    heartbeat.add(socket);
    for (let i = 0; i < 20; i++) {
      heartbeat.beat();
      if (i % MAX_MISSED_BEATS === 0) heartbeat.alive(socket);
    }
    expect(socket.terminate).not.toHaveBeenCalled();
  });

  it("forgets a connection that closed", () => {
    const heartbeat = new Heartbeat();
    const socket = fakeSocket();
    heartbeat.add(socket);
    heartbeat.remove(socket);
    heartbeat.alive(socket);
    heartbeat.beat();
    expect(socket.ping).not.toHaveBeenCalled();
  });
});
