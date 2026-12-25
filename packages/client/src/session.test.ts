import { describe, expect, it } from "vitest";
import { BATTLE_MAP, MAPS, STARTING_ZONE_MAP, type BallState } from "@prymoris/shared";
import { Session } from "./session";

const ball = (id: string, x = 100, y = 200) => ({ id, x, y, health: 80, recall: 0.5 }) as BallState;

function playing(): Session {
  const session = new Session();
  session.myId = "me";
  session.mapId = "town";
  session.lastBalls = [ball("other"), ball("me", 10, 20)];
  return session;
}

describe("Session", () => {
  it("knows the own ball and where it is", () => {
    const session = playing();
    expect(session.me()?.x).toBe(10);
    expect(session.whereabouts(0)).toEqual({ mapId: "town", x: 10, y: 20 });
  });

  it("is nowhere outside the game", () => {
    expect(new Session().whereabouts(0)).toBeNull();
  });

  it("keeps the own ball where it died, without health and a job", () => {
    const session = playing();
    session.actionHint = "Press {action} to talk";
    session.die(0);
    expect(session.fallen).toMatchObject({ id: "me", x: 10, y: 20, health: 0, recall: undefined });
    expect(session.actionHint).toBeNull();
    session.lastBalls = [];
    expect(session.whereabouts(0)).toEqual({ mapId: "town", x: 10, y: 20 });
  });

  it("starts the steps again for a new ball, and keeps the possessions", () => {
    const session = playing();
    const { predictor, stepBatcher } = session;
    session.droppedItem = true;
    session.newBall();
    expect(session.predictor).not.toBe(predictor);
    expect(session.stepBatcher).not.toBe(stepBatcher);
    expect(session.mapId).toBeNull();
    expect(session.myId).toBe("me");
    expect(session.droppedItem).toBe(true);
  });

  it("walks on the map it is on, or on that of its private battle", () => {
    const session = playing();
    expect(session.walkingMap()).toBe(MAPS.town);
    session.inPrivate = "trial";
    expect(session.walkingMap()).toBe(STARTING_ZONE_MAP);
    session.inPrivate = "village";
    expect(session.walkingMap()).toBe(BATTLE_MAP);
  });

  it("forgets everything on a reset", () => {
    const session = playing();
    session.newcomer = "talk" as never;
    session.inPrivate = "trial";
    session.jobRewarded = true;
    session.die(0);
    session.reset();
    const { predictor: _p, stepBatcher: _s, ...rest } = session;
    const { predictor: _p2, stepBatcher: _s2, ...fresh } = new Session();
    expect(rest).toEqual(fresh);
    expect(session.newcomer).toBeUndefined();
  });
});
