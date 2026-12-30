import type { DiscordConfig } from "./config";
import { games, staffCommands as staffOnly } from "./commands";
import { materialWords, wordHeader, wordsId } from "./material-words";
import type { ClassroomJob } from "./classroom";
import { lessons, lessonById, levels, type Lesson, type Level } from "./lessons";
import { validatePdfAttachment, type PublishMaterialJob, type ResolvedAttachment } from "./materials";

export type BotSettings = Pick<DiscordConfig, "roles" | "guildId" | "origin" | "clientId"> & {
  staff: string[];
  accounts: boolean;
  attendance: boolean;
  schedule: string;
  materialsChannelId: string | null;
};

export type Command = {
  name: string;
  user: string;
  roles: string[];
  administrator?: boolean;
  options: Record<string, string>;
  attachment?: ResolvedAttachment;
  channel?: string;
  interactionId?: string;
  original?: string;
  selected?: string[];
};

type Button = { type: 2; label: string; style: number; custom_id?: string; url?: string };
export const link = (label: string, url: string): Button => ({ type: 2, style: 5, label, url });
type Select = {
  type: 3; custom_id: string; placeholder: string; min_values: number; max_values: number;
  options: { label: string; value: string }[]; label?: never; url?: never;
};
export const button = (label: string, id: string, style = 1): Button => ({ type: 2, style, label, custom_id: id });
export function message(content: string, buttons: Button[] = [], personal = true, menu?: Select) {
  const components: { type: 1; components: Button[] | Select[] }[] = [];
  if (menu) components.push({ type: 1, components: [menu] });
  if (buttons.length) components.push({ type: 1, components: buttons });
  return {
    content, allowed_mentions: { parse: [] }, ...(personal ? { flags: 64 } : {}),
    components,
  };
}
export type Reply = ReturnType<typeof message>;
export type Job =
  | { kind: "recap"; id: string; title: string; topic?: string; grammar: string; sound: string; correction?: string; words?: string; material?: string }
  | { kind: "recards"; user: string; id: string }
  | { kind: "profile"; user: string }
  | { kind: "speaking"; user: string }
  | { kind: "save"; user: string; lesson: Lesson }
  | { kind: "words"; user: string; cards: NonNullable<ReturnType<typeof materialWords>>["cards"] }
  | ClassroomJob
  | { kind: "attendance"; user: string; lessonTitle: string }
  | PublishMaterialJob;

function pickIndex(length: number): number {
  if (length <= 1) return 0;
  const max = Math.floor(0x100000000 / length) * length;
  const buf = new Uint32Array(1);
  for (;;) {
    crypto.getRandomValues(buf);
    if (buf[0] < max) return buf[0] % length;
  }
}
const pick = <T,>(items: readonly T[]) => items[pickIndex(items.length)];
const tips = {
  A1: "Use short sentences. Ask one question. Try “Can I…?”",
  A2: "Give a reason with “because” and ask a follow-up question.",
  B1: "Suggest two solutions. Explain what would happen if you chose each one.",
  B2: "Challenge one assumption, acknowledge a drawback and negotiate a compromise.",
};

function cleanText(raw: string | undefined, max: number, multiline = false) {
  if (!raw) return "";
  const cleaned = multiline
    ? raw.replace(/\r/g, "").replace(/[\u0000-\u0009\u000b-\u001f\u007f]/g, " ").replace(/\n{3,}/g, "\n\n").trim()
    : raw.replace(/[\u0000-\u001f\u007f]/g, " ").replace(/\s+/g, " ").trim();
  return cleaned.slice(0, max);
}

function roleplay(lesson: Lesson, cmd: Command) {
  const players = [cmd.user, cmd.options.partner, cmd.options.third];
  const parts = ["Answer and give an example", "Ask a follow-up question", "Listen for the sound and suggest one improvement"].map((role, i) => {
    const who = players[i] ? "<@" + players[i] + ">" : i === 1 ? "Player 2" : "Optional player 3";
    return who + " — " + role;
  });
  return ["**Role play · 7 min**", lesson.mission, ...parts, "Swap parts and try again. What changed?"].join("\n");
}

function game(lesson: Lesson, level: Level, key: keyof typeof games) {
  const options = {
    guess: "One speaker opens the secret card. Explain it without saying the expression. First correct guess wins the round.",
    taboo: "One speaker opens the secret card. Explain the expression without using any words in it or its definition. Swap speakers after 60 seconds.",
    choice: "Would you rather solve this alone or ask a stranger for help? Pick a side, explain why and ask your partner to defend the other side.",
    truth: "Tell two true stories and one invented story about this topic. Ask a question each before voting for the invention.",
    story: "Start with “Everything was fine until my phone rang.” Add one sentence each, using every expression below before the story ends.",
    challenge: "Take turns naming words related to the situation. You have five seconds each. No repeats. The last speaker earns a point.",
    debate: "Discuss “Saving time matters more than saving money in this situation.” Take opposite sides. Give an example, then switch sides.",
    picture: "Study this scene for ten seconds, then look away. Describe the position of each object so a partner can draw it. Compare the result.\n" +
      pick(["🪴　🪟　🕰️\n🪑　📚　☕\n🐈　🧶　👟", "☁️　☀️　✈️\n🌳　🏠　🚗\n🐕　⚽　🚲", "🍎　🥛　🍞\n🍽️　🥕　🍋\n🥣　🧂　🥄"]),
  };
  const hidden = key === "guess" || key === "taboo";
  const clue = pick(lesson.phrases);
  return message(["**" + games[key] + " · " + level + " · " + lesson.title + "**",
    options[key], hidden || key === "picture" ? "" : lesson.mission,
    key === "story" ? lesson.phrases.map(p => p[0]).join(" · ") : "", tips[level],
  ].filter(Boolean).join("\n"), hidden ? [button("Speaker · reveal privately", "clue:" + lesson.id + ":" + lesson.phrases.indexOf(clue))] : [], false);
}

function practice(cmd: Command, c: BotSettings, lesson: Lesson, level: Level): Reply {
  const { name, options } = cmd;
  const title = "**" + lesson.title + " · " + level + "**";
  const question = lesson.questions.map((q, i) => (i + 1) + ". " + q).join("\n");
  const words = lesson.phrases.map(([chunk, , ar, example]) => "• **" + chunk + "** — " + ar + (example ? "\n  " + example : "")).join("\n");
  const buttons = c.accounts ? [button("Add to My Cards", "save:" + lesson.id)] : [];
  buttons.push(link("Practise on ChunkMaster", c.origin + "/speaking?topic=" + lesson.id));
  if (name === "game") {
    const keys = Object.keys(games) as (keyof typeof games)[];
    return game(lesson, level, keys.find(k => k === options.game) ?? pick(keys));
  }
  if (name === "clue") {
    const phrase = lesson.phrases[Number(options.index)];
    return message(phrase ? "**" + phrase[0] + "** — " + phrase[1] : "Start a new game.");
  }
  const players = [cmd.user, options.partner, options.third].filter(Boolean);
  if (new Set(players).size !== players.length) return message("Choose a different person for each part.");
  const activity = name === "roleplay" ? roleplay(lesson, cmd) : question + "\nTake turns. Ask “Why?” or “What happened next?”";
  return message([title, activity, tips[level], words].join("\n\n"), buttons, false);
}

export function resolveCommand(cmd: Command, c: BotSettings): Reply | Job {
  const { roles, name, user, options } = cmd;
  const settings = link("ChunkMaster settings", c.origin + "/settings#discord");
  const staff = cmd.administrator || c.staff.some(id => roles.includes(id));
  const linked = roles.includes(c.roles.Linked);
  const rank = levels.find(l => roles.includes(c.roles[l]));
  if (name === "link") return message("Connect your account or refresh your rank in Settings.", [settings]);
  if (name === "help") {
    const staffCommands = [
      "/session · /question · /phonics · /correction",
      c.accounts ? "/recap" : "",
      c.materialsChannelId ? "/set-material" : "",
      c.attendance && c.accounts ? "/attendance" : "",
    ].filter(Boolean).join(" · ");
    return message([
      "**ChunkMaster · Speaking**",
      "/link · /level · /schedule",
      "Pick a topic number (1–30) with /topic, /roleplay or /game in your voice room.",
      c.accounts && "/profile · /speaking — your private progress and milestones.",
      staff && ("Staff · " + staffCommands),
    ].filter(Boolean).join("\n"), [settings, link("Speaking Club", c.origin + "/speaking")]);
  }
  if (name === "schedule") return message(c.schedule || "No dates published yet. Check Events in this server for class announcements.");
  const restricted = staffOnly.includes(name) || ["publish", "approve", "close", "finish", "page"].includes(name);
  if (restricted && !staff) {
    return message("Only the instructor or administration can run this command.");
  }
  if (!linked && !restricted) {
    return message("Link your account and sync your roles first.", [settings]);
  }
  if (name === "level") return message(rank ? "Your current Discord practice rank is **" + rank + "**." : "Your level is awaiting sync.", [settings]);
  const topic = lessonById(options.topic ?? (options.lesson?.match(/^\d+$/) ? options.lesson : undefined));
  const rawTitle = cleanText(options.lesson, 120);
  const lessonTitle = topic?.title ?? rawTitle;
  if (["session", "recap"].includes(name) && !topic && /^\d+$/.test(rawTitle)) {
    return message("Choose a topic from 1 to 30.");
  }
  if (name === "question" || name === "phonics") {
    if (!topic) return message("Choose a topic from 1 to 30.");
    const header = "**" + topic.number + " · " + topic.title + "**\n";
    if (name === "phonics") return message(header + topic.sound + "\n" + topic.drill, [], false);
    if (options.number && !/^[1-4]$/.test(options.number)) return message("Choose question 1–4.");
    const prompts = topic.questions.map((q, i) => (i + 1) + ". " + q);
    return message(header + (options.number ? prompts[Number(options.number) - 1] : prompts.join("\n")), [], false);
  }
  if (name === "correction") {
    const before = cleanText(options.before, 180);
    const after = cleanText(options.after, 180);
    if (!before || !after || /<@|https?:|@everyone|@here/i.test(before + after)) return message("Use two anonymous sentences.");
    return message("**Try it again**\n✗ " + before + "\n✓ " + after, [], false);
  }
  if (name === "recap") {
    if (!c.accounts || !cmd.interactionId) return message("Recaps are paused.");
    const grammar = cleanText(options.grammar, 180) || topic?.grammar;
    const sound = cleanText(options.sound, 180) || topic?.sound;
    const correction = cleanText(options.correction, 180) || (topic && topic.before + " → " + topic.after);
    if (!lessonTitle || !grammar || !sound) return message("Enter a topic number or supply a title, grammar and sound.");
    const pack = options.words ? materialWords(options.words) : null;
    if (options.words && !pack) return message("Use word | meaning | Arabic | example | type. Separate entries with ;");
    const material = options.material?.trim();
    const prefix = "https://discord.com/channels/" + c.guildId + "/" + c.materialsChannelId + "/";
    if (material && (!c.materialsChannelId || !material.startsWith(prefix) || !/^[1-9]\d{16,19}$/.test(material.slice(prefix.length)))) {
      return message("Use the original message link from the materials channel.");
    }
    if (/<@|@everyone|@here|https?:|\S+@\S+/i.test([lessonTitle, grammar, sound, correction, pack?.text].join(" "))) {
      return message("Keep the recap anonymous. Use the material field for the PDF link.");
    }
    return { kind: "recap", id: cmd.interactionId, topic: topic?.id, title: lessonTitle, grammar, sound, correction, words: pack?.text, material };
  }
  if (name === "recards" && c.accounts) return { kind: "recards", id: options.id, user };
  if (name === "session") {
    if (!lessonTitle) return message("Provide a lesson title for this session.");
    const level = levels.find(l => l === options.level);
    const notes = cleanText(options.notes, 400, true);
    const header = level ? "**Live Speaking Session · " + level + "**" : "**Live Speaking Session**";
    if (!cmd.interactionId) return message("Please start a new session.");
    return message([
      header,
      "**Lesson:** " + lessonTitle,
      topic && "**Topic #" + topic.number + "**",
      cleanText(options.sound, 180) || topic?.sound,
      notes,
      "Answer first. After practice, try the same questions again.",
    ].filter(Boolean).join("\n\n"), [button("Publish session", "publish:" + cmd.interactionId)]);
  }
  if (name === "publish") {
    const lessonTitle = cmd.original?.match(/\n\n\*\*Lesson:\*\* ([^\n]{1,120})\n/)?.[1];
    if (!lessonTitle || !cmd.original || !cmd.channel) return message("Please preview the session again.");
    const prepare = lessonById(cmd.original.split("\n\n")[2]?.match(/^\*\*Topic #(\d+)\*\*$/)?.[1]);
    const path = "/speaking" + (prepare ? "?topic=" + prepare.id : "");
    if (!c.accounts || !c.attendance) return message(cmd.original, [link("Prepare", c.origin + path)], false);
    return { kind: "classroom", action: "publish", user, channel: cmd.channel, id: options.id,
      announcement: cmd.original, lessonTitle, path };
  }
  if (name === "set-material") {
    if (!c.materialsChannelId) return message("Materials channel is not configured yet.");
    const lessonTitle = cleanText(options.lesson, 120);
    if (!lessonTitle) return message("Provide a lesson title for this material.");
    const invalid = validatePdfAttachment(cmd.attachment);
    if (invalid || !cmd.attachment) return message(invalid ?? "Attach a PDF file to publish.");
    const notes = cleanText(options.notes, 500, true);
    if (options.words !== undefined) {
      if (!c.accounts) return message("Cards are paused. Omit words to publish just the PDF.");
      const pack = materialWords(options.words);
      if (!pack) return message("Use up to 20 entries like chop | cut into pieces | يقطّع | Chop the onion. | Verb\nOnly the first two fields are required. Separate entries with ; or a new line.");
      return { kind: "publish-material", user, lessonTitle, notes, attachment: cmd.attachment, words: pack.text };
    }
    return { kind: "publish-material", user, lessonTitle, notes, attachment: cmd.attachment };
  }
  if (!c.accounts && ["profile", "speaking", "recards", "save", "words", "attendance", "check", "approve", "close", "finish", "page"].includes(name)) {
    return message("Account features are temporarily paused.", [settings]);
  }
  if (name === "profile" || name === "speaking") return { kind: name, user };
  if (name === "words") {
    const text = cmd.original?.split(wordHeader).at(-1);
    const pack = text && cmd.original?.includes(wordHeader) && options.id === wordsId(text) ? materialWords(text) : null;
    if (!c.materialsChannelId || cmd.channel !== c.materialsChannelId || !pack) return message("Open the original PDF in the materials channel.");
    return { kind: "words", user, cards: pack.cards };
  }
  if (name === "check" || name === "approve" || name === "page" || name === "close" || name === "finish" ||
      (name === "attendance" && !options.student)) {
    if (!cmd.channel || !c.attendance) return message("Attendance is unavailable in this channel.");
    return { kind: "classroom", action: name, user, channel: cmd.channel, id: options.id,
      selected: cmd.selected, page: Number(options.page ?? 0) };
  }
  if (name === "attendance") {
    if (!c.attendance || !options.student || options.student === user) {
      return message("Attendance is unavailable or the student selection is invalid.");
    }
    const lessonTitle = cleanText(options.lesson, 80) || "Live speaking session";
    return { kind: "attendance", user: options.student, lessonTitle };
  }
  const selected = lessonById(options.topic);
  if (name === "save" && selected) return { kind: "save", user, lesson: selected };
  if (!["topic", "roleplay", "game", "clue"].includes(name) ||
    (!selected && (options.topic || name === "clue"))) return message("Please choose a current command from /help.");
  const level = levels.find(l => l === options.level) ?? rank ?? "A1";
  return practice(cmd, c, selected ?? pick(lessons.filter(item => item.band.includes(level))), level);
}
