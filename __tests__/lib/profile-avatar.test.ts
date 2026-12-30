import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import {
  PRESET_AVATAR_NAMES,
  profileUpdateSchema,
  toJwtSafeAvatar,
} from "@/lib/profile-validation";

describe("profile preset avatars & validation", () => {
  it("ships all 16 static SVG avatar files in public/avatars/", () => {
    for (const name of PRESET_AVATAR_NAMES) {
      const filePath = join(process.cwd(), "public", "avatars", `${name}.svg`);
      expect(existsSync(filePath), `Missing ${name}.svg`).toBe(true);
      const svg = readFileSync(filePath, "utf8");
      expect(svg).toContain("<svg");
      expect(svg).toContain("linearGradient");
    }
  });

  it("accepts all 16 preset /avatars/{name}.svg paths and valid raster base64 images", () => {
    for (const name of PRESET_AVATAR_NAMES) {
      const parsed = profileUpdateSchema.safeParse({
        name: "Amr Mahran",
        image: `/avatars/${name}.svg`,
      });
      expect(parsed.success, `Failed on /avatars/${name}.svg`).toBe(true);
    }

    const rasterParsed = profileUpdateSchema.safeParse({
      name: "Amr Mahran",
      image: "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAAB",
    });
    expect(rasterParsed.success).toBe(true);
  });

  it("rejects inline SVG data URLs and path-traversal avatar strings", () => {
    const svgDataParsed = profileUpdateSchema.safeParse({
      name: "Amr Mahran",
      image:
        "data:image/svg+xml;utf8,%3Csvg%20xmlns%3D%22http%3A%2F%2Fwww.w3.org%2F2000%2Fsvg%22%3E%3C%2Fsvg%3E",
    });
    expect(svgDataParsed.success).toBe(false);

    const traversalParsed = profileUpdateSchema.safeParse({
      name: "Amr Mahran",
      image: "/avatars/../secret.svg",
    });
    expect(traversalParsed.success).toBe(false);

    const nestedTraversalParsed = profileUpdateSchema.safeParse({
      name: "Amr Mahran",
      image: "/avatars/sub/lion.svg",
    });
    expect(nestedTraversalParsed.success).toBe(false);
  });

  it("toJwtSafeAvatar allows preset/HTTPS URLs and strips data URIs, empty values, and oversized strings", () => {
    expect(toJwtSafeAvatar("/avatars/lion.svg")).toBe("/avatars/lion.svg");
    expect(toJwtSafeAvatar(" https://lh3.googleusercontent.com/a/photo ")).toBe(
      "https://lh3.googleusercontent.com/a/photo"
    );
    expect(toJwtSafeAvatar("data:image/png;base64,iVBORw0KGgo")).toBeNull();
    expect(toJwtSafeAvatar("")).toBeNull();
    expect(toJwtSafeAvatar("   ")).toBeNull();
    expect(toJwtSafeAvatar(null)).toBeNull();
    expect(toJwtSafeAvatar(undefined)).toBeNull();
    expect(toJwtSafeAvatar(`https://example.com/${"a".repeat(1025)}`)).toBeNull();
  });

  it("wires NextAuth JWT picture and /api/layout-shell DB user lookup for live sidebar avatar sync", () => {
    const authSource = readFileSync(
      join(process.cwd(), "src", "lib", "auth.ts"),
      "utf8"
    );
    expect(authSource).toContain("token.picture = toJwtSafeAvatar(dbUser.image)");
    expect(authSource).toContain("session.user.image = (token.picture as string | null | undefined) ?? null");
    expect(authSource).toContain("sanitizeEnglishDisplayName");
    expect(authSource).not.toMatch(/token\.image\s*=/);

    const profileApiSource = readFileSync(
      join(process.cwd(), "src", "app", "api", "user", "profile", "route.ts"),
      "utf8"
    );
    expect(profileApiSource).toContain('revalidateTag("leaderboard", "max")');

    const layoutShellApiSource = readFileSync(
      join(process.cwd(), "src", "app", "api", "layout-shell", "route.ts"),
      "utf8"
    );
    expect(layoutShellApiSource).toContain("prisma.user.findUnique");
    expect(layoutShellApiSource).toContain("image: dbUser ? dbUser.image : (session.user.image || null)");
  });
});
