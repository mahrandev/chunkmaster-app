import { afterEach, beforeEach, describe, expect, it } from "vitest";

import { PUT } from "@/app/api/user/profile/route";

import { cleanupTestArtifacts, createUniqueTestUser } from "../helpers/factories";
import { makeJsonRequest } from "../helpers/request";
import { mockSession, mockUnauthenticated } from "../helpers/test-auth";
import { testPrisma } from "../helpers/test-prisma";

describe("PUT /api/user/profile", () => {
  let userId: string;

  beforeEach(async () => {
    const user = await createUniqueTestUser({
      name: "Original Name",
      image: "https://example.test/avatar.png",
      xp: 77,
    });
    userId = user.id;
  });

  afterEach(async () => {
    await cleanupTestArtifacts({ userIds: [userId] });
  });

  it("returns 401 when user is unauthenticated", async () => {
    mockUnauthenticated();

    const res = await PUT(makeJsonRequest("http://localhost:3000/api/user/profile", {
      name: "Updated Name",
    }, { method: "PUT" }));

    expect(res.status).toBe(401);
  });

  it("returns 400 when name is too short", async () => {
    mockSession(userId);

    const res = await PUT(makeJsonRequest("http://localhost:3000/api/user/profile", {
      name: "A",
    }, { method: "PUT" }));

    expect(res.status).toBe(400);
  });

  it("rejects Arabic, 3-word, and >25-char names and accepts underscore compound names", async () => {
    mockSession(userId);

    for (const badName of ["أحمد علي", "Amr Ali Mahran", "A".repeat(26)]) {
      const res = await PUT(
        makeJsonRequest(
          "http://localhost:3000/api/user/profile",
          { name: badName },
          { method: "PUT" }
        )
      );
      expect(res.status, `Expected 400 for ${badName}`).toBe(400);
    }

    const okRes = await PUT(
      makeJsonRequest(
        "http://localhost:3000/api/user/profile",
        { name: "Abdel_Rahman Ali" },
        { method: "PUT" }
      )
    );
    expect(okRes.status).toBe(200);
    const okData = await okRes.json();
    expect(okData.user.name).toBe("Abdel_Rahman Ali");
  });

  it("updates only the provided profile name", async () => {
    mockSession(userId);

    const res = await PUT(makeJsonRequest("http://localhost:3000/api/user/profile", {
      name: "Updated Name",
    }, { method: "PUT" }));
    const data = await res.json();

    const user = await testPrisma.user.findUnique({
      where: { id: userId },
      select: { name: true, image: true },
    });

    expect(res.status).toBe(200);
    expect(data.user.name).toBe("Updated Name");
    expect(user).toEqual({
      name: "Updated Name",
      image: "https://example.test/avatar.png",
    });
  });

  it("clears the avatar image when image is null", async () => {
    mockSession(userId);

    const res = await PUT(makeJsonRequest("http://localhost:3000/api/user/profile", {
      image: null,
    }, { method: "PUT" }));

    const user = await testPrisma.user.findUnique({
      where: { id: userId },
      select: { image: true },
    });

    expect(res.status).toBe(200);
    expect(user?.image).toBeNull();
  });

  it("accepts static /avatars/{name}.svg preset paths and rejects inline SVG data URLs", async () => {
    mockSession(userId);

    const okRes = await PUT(
      makeJsonRequest(
        "http://localhost:3000/api/user/profile",
        {
          name: "Preset User",
          image: "/avatars/fox.svg",
        },
        { method: "PUT" }
      )
    );
    expect(okRes.status).toBe(200);
    const okData = await okRes.json();
    expect(okData.user.image).toBe("/avatars/fox.svg");

    const badRes = await PUT(
      makeJsonRequest(
        "http://localhost:3000/api/user/profile",
        {
          name: "Preset User",
          image: "data:image/svg+xml;utf8,%3Csvg%3E%3C/svg%3E",
        },
        { method: "PUT" }
      )
    );
    expect(badRes.status).toBe(400);
  });

  it("ignores forbidden internal fields such as xp", async () => {
    mockSession(userId);

    const res = await PUT(makeJsonRequest("http://localhost:3000/api/user/profile", {
      name: "Safe Name",
      xp: 99999,
      currentStreak: 99999,
    }, { method: "PUT" }));
    const data = await res.json();

    const user = await testPrisma.user.findUnique({
      where: { id: userId },
      select: { name: true, xp: true, currentStreak: true },
    });

    expect(res.status).toBe(200);
    expect(data.user).not.toHaveProperty("xp");
    expect(user).toEqual({
      name: "Safe Name",
      xp: 77,
      currentStreak: 0,
    });
  });
});
