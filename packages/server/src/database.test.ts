import { describe, it, expect } from "vitest";
import { openDatabase, rowId, transaction } from "./database";

describe("the database", () => {
  it("keeps all changes of a transaction, or none when it fails", () => {
    const db = openDatabase(":memory:");
    db.exec("CREATE TABLE t (n INTEGER)");
    const add = (n: number) => db.prepare("INSERT INTO t (n) VALUES (?)").run(n);
    const count = () => (db.prepare("SELECT COUNT(*) AS n FROM t").get() as { n: number }).n;
    expect(transaction(db, () => (add(1), "done"))).toBe("done");
    expect(() =>
      transaction(db, () => {
        add(2);
        throw new Error("broken");
      }),
    ).toThrow("broken");
    expect(count()).toBe(1);
    db.close();
  });

  it("reads an id from a key", () => {
    expect(["12", "", "x", "-1", "1.5"].map(rowId)).toEqual([12, 0, 0, 0, 0]);
  });
});
