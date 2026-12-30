import { generateKeyPairSync, sign } from "node:crypto";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { handleInteraction, botSettings } from "@/lib/discord/interactions";
import { resolveCommand } from "@/lib/discord/practice-commands";
import { lessons, levels } from "@/lib/discord/lessons";
import { commands, games } from "@/lib/discord/commands";
import { materialWords } from "@/lib/discord/material-words";
import { MAX_PDF_BYTES, publishMaterial } from "@/lib/discord/materials";
import { testSettings as env } from "../discord/settings";

const pair = generateKeyPairSync("ed25519");
const key = Buffer.from(pair.publicKey.export({ format: "jwk" }).x!, "base64url").toString("hex");
const user = "200000000000000001";
const materialsChannelId = "100000000000000055";
const fileId = "400000000000000001";
const validPdfUrl = "https://cdn.discordapp.com/attachments/100000000000000010/400000000000000001/lesson.pdf";
const roles = [env.DISCORD_ROLE_LINKED, env.DISCORD_ROLE_B1];
let counter = 1000;
const makeEvent = (name: string) => ({
  type: 2, id: "30000000000000" + ++counter, token: "offline", application_id: env.DISCORD_CLIENT_ID,
  guild_id: env.DISCORD_GUILD_ID, member: { user: { id: user }, roles }, data: { name },
});

function request(event: unknown, age = 0, tamper = false) {
  const body = JSON.stringify(event);
  const time = String(Math.floor(Date.now() / 1000) - age);
  const signature = sign(null, Buffer.from(time + body), pair.privateKey).toString("hex");
  return new Request("http://localhost/api/discord/interactions", {
    method: "POST", body: tamper ? body + " " : body,
    headers: { "x-signature-timestamp": time, "x-signature-ed25519": signature },
  });
}

beforeEach(() => {
  for (const [name, value] of Object.entries(env)) vi.stubEnv(name, value);
  vi.stubEnv("DATABASE_URL", "postgresql://127.0.0.1:56293/postgres");
  vi.stubEnv("DISCORD_PUBLIC_KEY", key);
  vi.stubEnv("DISCORD_COMMANDS", "true");
  vi.stubEnv("DISCORD_DRAIN", "false");
  vi.stubEnv("DISCORD_ACCOUNT_COMMANDS", "true");
  vi.stubEnv("DISCORD_ATTENDANCE", "true");
  vi.stubEnv("DISCORD_STAFF_ROLES", env.DISCORD_REVIEW_ROLES);
  vi.stubEnv("DISCORD_MATERIALS_CHANNEL_ID", materialsChannelId);
});
afterEach(() => {
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
});

it("verifies Discord's raw message and timestamp before handling a ping", async () => {
  const ping = { type: 1 };
  const defer = vi.fn();
  expect(await (await handleInteraction(request(ping), defer)).json()).toEqual({ type: 1 });
  expect((await handleInteraction(request(ping, 0, true), defer)).status).toBe(401);
  expect((await handleInteraction(request(ping, 400), defer)).status).toBe(401);
  vi.stubEnv("DISCORD_MODE", "identity");
  expect((await handleInteraction(request(ping), defer)).status).toBe(404);
  expect(defer).not.toHaveBeenCalled();
});

it("rejects another guild and app, defers a private profile once and limits repeats", async () => {
  const defer = vi.fn();
  const event = makeEvent("profile");
  for (const change of [{ guild_id: user }, { application_id: user }]) {
    expect((await handleInteraction(request({ ...event, ...change }), defer)).status).toBe(403);
  }
  const send = async () => (await handleInteraction(request(event), defer)).json();
  expect(await send()).toMatchObject({ type: 5, data: { flags: 64 } });
  expect(await send()).toMatchObject({ type: 4, data: { flags: 64 } });
  expect(defer).toHaveBeenCalledTimes(1);
});

it("keeps peer conversation activities off the database and prevents role pings", async () => {
  const defer = vi.fn();
  const event = { ...makeEvent("topic"), data: { name: "topic", options: [{ name: "topic", value: "introductions" }] } };
  const { data } = await (await handleInteraction(request(event), defer)).json();
  expect(data.content).toContain(lessons[0].questions[2]);
  expect(data.allowed_mentions.parse).toEqual([]);
  expect(data.components[0].components).toEqual([
    expect.objectContaining({ custom_id: "save:introductions", label: "Add to My Cards" }),
    expect.objectContaining({ url: expect.stringContaining("/speaking?topic=introductions") }),
  ]);
  expect(defer).not.toHaveBeenCalled();
});

it("hides every instructor command by default, omits them in student help and rejects forged controls", async () => {
  const hidden = commands.filter(cmd => cmd.default_member_permissions === "0").map(cmd => cmd.name);
  expect(hidden.sort()).toEqual(["attendance", "correction", "phonics", "question", "recap", "session", "set-material"]);
  const c = botSettings()!;
  const help = resolveCommand({ name: "help", user, roles, options: {} }, c);
  if (!("content" in help)) throw new Error("Missing help");
  for (const name of hidden) expect(help.content).not.toContain("/" + name);
  for (const permissions of ["8", "0"]) {
    const event = { ...makeEvent("help"), member: { permissions, roles: [], user: { id: fileId } } };
    const result = await handleInteraction(request(event), vi.fn());
    const reply = await result.json();
    expect(reply.data.content.includes("/session")).toBe(permissions === "8");
  }
  const defer = vi.fn();
  for (const name of ["approve", "finish", "publish", "words"]) {
    const event = { ...makeEvent(name), member: { roles: [env.DISCORD_REVIEW_ROLES], user: { id: fileId } } };
    const result = await handleInteraction(request(event), defer);
    expect((await result.json()).data.content).toContain("Unknown");
  }
  expect(defer).not.toHaveBeenCalled();
});

it("validates and normalizes an optional bilingual word list before any upload", () => {
  expect(materialWords("pan | a cooking container؛ PAN! | duplicate; chop | cut | يقطع | Chop it. | verb")?.cards)
    .toMatchObject([{ chunk: "pan" }, { chunk: "chop", meaningAr: "يقطع", wordType: "Verb" }]);
  for (const raw of ["", "no definition", "pan | ", "pan|pot|||invalid", "a|b;".repeat(21), "a|b".repeat(401)]) {
    expect(materialWords(raw)).toBeNull();
  }
});

it("removes /materials and keeps /session free-text and staff-only", () => {
  const c = botSettings()!;
  const removed = resolveCommand({ name: "materials", user, roles, options: { topic: "introductions" } }, c);
  expect(removed).toMatchObject({ flags: 64 });
  if ("content" in removed) expect(removed.content).toContain("/help");

  const denied = resolveCommand({ name: "session", user, roles, options: { lesson: "Ordering coffee" } }, c);
  expect(denied).toMatchObject({ flags: 64 });

  const teacher = { name: "session", interactionId: fileId, user, roles: [env.DISCORD_REVIEW_ROLES], options: {
    lesson: "Ordering coffee politely", level: "A2", notes: "Focus on polite requests",
  } };
  const reply = resolveCommand(teacher, c);
  if (!("content" in reply)) throw new Error("Expected private preview");
  expect(reply.flags).toBe(64);
  expect(reply.allowed_mentions.parse).toEqual([]);
  expect(reply.components[0].components[0].custom_id).toBe("publish:" + fileId);
  expect(reply.content).toContain("Live Speaking Session · A2");
  expect(reply.content).toContain("Ordering coffee politely");
  expect(reply.content).toContain("Focus on polite requests");
  expect(reply.content.length).toBeLessThanOrEqual(2000);
});

it("uses the button clicker rather than the original speaker and pauses writes separately", async () => {
  const defer = vi.fn();
  const event = { ...makeEvent(""), type: 3, data: { custom_id: "save:introductions" } };
  expect(await (await handleInteraction(request(event), defer)).json()).toMatchObject({ type: 5, data: { flags: 64 } });
  expect(resolveCommand({ user, roles, name: "save", options: { topic: "introductions" } }, botSettings()!))
    .toMatchObject({ user, kind: "save", lesson: { id: "introductions" } });
  vi.stubEnv("DISCORD_ACCOUNT_COMMANDS", "false");
  const paused = await handleInteraction(request({ ...event, id: makeEvent("").id }), defer);
  expect(await paused.json()).toMatchObject({ type: 4, data: { flags: 64 } });
  expect(defer).toHaveBeenCalledTimes(1);
});

it("reserves participation for allowlisted staff with optional free-text lessons and blocks self-awards", () => {
  const c = botSettings()!;
  const student = "200000000000000002";
  const denied = { name: "attendance", roles, user, options: { student, lesson: "Kitchen recap" } };
  expect(resolveCommand(denied, c)).toMatchObject({ flags: 64 });
  const teacher = { ...denied, roles: [env.DISCORD_REVIEW_ROLES] };
  expect(resolveCommand(teacher, c)).toMatchObject({ kind: "attendance", user: student, lessonTitle: "Kitchen recap" });
  expect(resolveCommand({ ...teacher, options: { student } }, c)).toMatchObject({
    kind: "attendance", user: student, lessonTitle: "Live speaking session",
  });
  expect(resolveCommand({ ...teacher, user: student }, c)).toMatchObject({ flags: 64 });
});

it("validates /set-material permissions, channel config, PDF constraints and SSRF host", () => {
  const c = botSettings()!;
  const goodAtt = { id: fileId, filename: "week-1.pdf", size: 2048, url: validPdfUrl, content_type: "application/pdf" };
  const base = {
    name: "set-material",
    user,
    roles: [env.DISCORD_REVIEW_ROLES],
    options: { lesson: "Week 1 recap", notes: "Review phrases" },
    attachment: goodAtt,
  };
  expect(resolveCommand({ ...base, roles }, c)).toMatchObject({ flags: 64 });
  expect(resolveCommand(base, { ...c, materialsChannelId: null })).toMatchObject({ flags: 64 });
  expect(resolveCommand({ ...base, attachment: { ...goodAtt, filename: "notes.txt" } }, c)).toMatchObject({ flags: 64 });
  expect(resolveCommand({ ...base, attachment: { ...goodAtt, content_type: "image/png" } }, c)).toMatchObject({ flags: 64 });
  expect(resolveCommand({ ...base, attachment: { ...goodAtt, size: MAX_PDF_BYTES + 1 } }, c)).toMatchObject({ flags: 64 });
  expect(resolveCommand({ ...base, attachment: { ...goodAtt, url: "https://evil.example/attachments/1/2/a.pdf" } }, c)).toMatchObject({ flags: 64 });
  expect(resolveCommand(base, c)).toMatchObject({
    kind: "publish-material",
    lessonTitle: "Week 1 recap",
    notes: "Review phrases",
    attachment: goodAtt,
  });
});

it("defers valid /set-material uploads, blocks spoofed files and posts real PDFs to the materials channel", async () => {
  const postedId = "500000000000000099";
  let capturedPost: RequestInit | undefined;
  let capturedPatch: string | undefined;
  let downloadBytes: Buffer = Buffer.from("not a pdf!!!");
  vi.stubGlobal("fetch", async (url: string, init?: RequestInit) => {
    if (url === validPdfUrl) {
      return new Response(new Uint8Array(downloadBytes), {
        status: 200,
        headers: { "content-type": "application/pdf", "content-length": String(downloadBytes.byteLength) },
      });
    }
    if (url.endsWith("/channels/" + materialsChannelId + "/messages")) {
      capturedPost = init;
      return Response.json({ id: postedId });
    }
    if (url.includes("/webhooks/" + env.DISCORD_CLIENT_ID + "/")) {
      capturedPatch = String(init?.body ?? "");
      return Response.json({});
    }
    throw new Error("Unexpected fetch: " + url);
  });

  const spoof = await publishMaterial({
    kind: "publish-material",
    user,
    lessonTitle: "Spoof",
    notes: "",
    attachment: { id: fileId, filename: "fake.pdf", size: 12, url: validPdfUrl, content_type: "application/pdf" },
  }, { guildId: env.DISCORD_GUILD_ID, bot: env.DISCORD_BOT_TOKEN, materialsChannelId });
  expect(spoof.content).toContain("not a valid PDF");
  expect(capturedPost).toBeUndefined();

  downloadBytes = Buffer.from("%PDF-1.7\nreal pdf body");
  const tasks: (() => Promise<void>)[] = [];
  const staffEvent = {
    ...makeEvent("set-material"),
    member: { user: { id: "200000000000000099" }, roles: [env.DISCORD_REVIEW_ROLES] },
    data: {
      name: "set-material",
      options: [
        { name: "lesson", value: "Kitchen Recap" },
        { name: "file", value: fileId },
        { name: "notes", value: "Practice phrases" },
      ],
      resolved: {
        attachments: {
          [fileId]: {
            id: fileId,
            filename: "../kitchen notes.pdf",
            size: downloadBytes.byteLength,
            url: validPdfUrl,
            content_type: "application/pdf",
          },
        },
      },
    },
  };
  const ack = await handleInteraction(request(staffEvent), fn => tasks.push(fn));
  expect(await ack.json()).toMatchObject({ type: 5, data: { flags: 64 } });
  expect(tasks).toHaveLength(1);
  await tasks[0]();

  expect(capturedPost?.method).toBe("POST");
  const form = capturedPost?.body as FormData;
  const payload = JSON.parse(String(form.get("payload_json")));
  expect(payload.content).toContain("Session Material · Kitchen Recap");
  expect(payload.content).toContain("Practice phrases");
  expect(payload.allowed_mentions.parse).toEqual([]);
  const uploaded = form.get("files[0]") as File;
  expect(uploaded.name).toBe("kitchen_notes.pdf");
  expect(uploaded.type).toBe("application/pdf");

  const expectedUrl = "https://discord.com/channels/" + env.DISCORD_GUILD_ID + "/" + materialsChannelId + "/" + postedId;
  expect(capturedPatch).toContain(expectedUrl);
  expect(payload.components).toEqual([]);
  const withWords = { ...staffEvent, id: makeEvent("").id, data: { ...staffEvent.data, options: [
    ...staffEvent.data.options, { name: "words", value: "pan | pot | طاسة; chop | cut" },
  ] } };
  await handleInteraction(request(withWords), fn => tasks.push(fn));
  await tasks[1]();
  const posted = JSON.parse(String((capturedPost?.body as FormData).get("payload_json")));
  expect(posted.content).toContain("pan | pot");
  const custom_id = posted.components[0].components[0].custom_id;
  const click = { ...makeEvent(""), type: 3, data: { custom_id }, channel_id: materialsChannelId,
    message: { author: { id: env.DISCORD_CLIENT_ID }, content: posted.content } };
  const defer = vi.fn();
  for (const change of [{ channel_id: user }, { message: { ...click.message, content: posted.content + "!" } },
    { message: { ...click.message, author: { id: user } } }]) {
    const invalid = await handleInteraction(request({ ...click, ...change, id: makeEvent("").id }), defer);
    expect((await invalid.json()).data.flags).toBe(64);
  }
  expect(defer).not.toHaveBeenCalled();
  expect(await (await handleInteraction(request(click), defer)).json()).toMatchObject({ type: 5, data: { flags: 64 } });
  expect(defer).toHaveBeenCalledTimes(1);
});

it("ships 30 instructor topics with no quran/handout/LanguageGuide links and keeps payloads under 2000 chars", () => {
  const c = botSettings()!;
  expect(new Set(commands.map(x => x.name)).size).toBe(commands.length);
  expect(commands.map(x => x.name)).not.toContain("materials");
  expect(commands.map(x => x.name)).toContain("set-material");
  expect(lessons).toHaveLength(30);
  expect(lessons.some(l => l.id === "quran")).toBe(false);
  expect(new Set(lessons.map(l => l.id)).size).toBe(30);
  expect(new Set(lessons.map(l => l.title)).size).toBe(30);

  for (const lesson of lessons) {
    expect(lesson.id).toMatch(/^[a-z]+$/);
    expect(new Set(lesson.phrases.map(p => p[0])).size).toBe(lesson.phrases.length);
    for (const level of levels) {
      const base = { roles: [...roles, ...c.staff], user, options: { topic: lesson.id, level } };
      for (const name of ["roleplay", "topic", ...Object.keys(games)]) {
        const isGame = Object.hasOwn(games, name);
        const reply = resolveCommand({ ...base, name: isGame ? "game" : name, options: { ...base.options, game: name } }, c);
        if (!("content" in reply)) throw Error(name);
        expect(reply.content.length).toBeLessThanOrEqual(2000);
        expect(reply.content).toContain(lesson.title);
        const buttons = reply.components[0]?.components ?? [];
        for (const btn of buttons) {
          expect(btn.label).not.toMatch(/Handout|LanguageGuide/i);
          expect(btn.url ?? "").not.toMatch(/handouts|languageguide/i);
        }
        if (name === "guess" || name === "taboo") {
          const id = buttons[0].custom_id!;
          expect(reply.content).not.toContain(lesson.phrases[Number(id.split(":")[2])][0]);
        }
      }
    }
  }
});

it("keeps classroom tools staff-only and repeats the same four prompts for all three bands", () => {
  const c = botSettings()!;
  for (const name of ["question", "phonics", "correction", "recap"]) {
    expect(resolveCommand({ name, user, roles, options: { topic: "1" } }, c)).toMatchObject({
      flags: 64, content: expect.stringContaining("Only the instructor"),
    });
  }
  for (const lesson of lessons) {
    const cmd = { name: "question", user, roles: c.staff, options: { topic: String(lesson.number) } };
    const before = resolveCommand(cmd, c);
    if (!("content" in before)) throw Error(lesson.id);
    expect(new Set(lesson.questions).size).toBe(4);
    for (const question of lesson.questions) expect(before.content).toContain(question);
    expect(before.content).not.toContain(lesson.after);
    expect(resolveCommand(cmd, c)).toEqual(before);
    expect(resolveCommand({ ...cmd, name: "phonics" }, c)).toMatchObject({
      content: expect.stringContaining(lesson.drill),
    });
    expect(resolveCommand({ ...cmd, name: "recap", interactionId: fileId, options: { lesson: cmd.options.topic } }, c))
      .toMatchObject({ kind: "recap", topic: lesson.id, sound: lesson.sound, grammar: lesson.grammar });
  }
});

it("rejects identifying mentions, foreign materials and incomplete custom recaps", () => {
  const c = botSettings()!;
  const invalid: Record<string, string>[] = [{ lesson: "1", correction: "<@123> spoke" }, { lesson: "1", material: "https://example.org" }, { lesson: "Custom" }];
  for (const options of invalid) {
    expect(resolveCommand({ name: "recap", user, roles: c.staff, interactionId: fileId, options }, c))
      .toMatchObject({ flags: 64 });
  }
});
