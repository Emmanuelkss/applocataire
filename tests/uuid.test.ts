import { expect, it } from "vitest";
import { isUuid, newUuid } from "../src/lib/uuid";

it("crée des UUID v4 valides et différents", () => {
  const ids = Array.from({ length: 200 }, newUuid);
  for (const id of ids) {
    expect(isUuid(id)).toBe(true);
    expect(id).toMatch(/^.{14}4.{4}[89ab]/);
  }
  expect(new Set(ids).size).toBe(ids.length);
});
