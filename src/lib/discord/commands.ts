import { levels } from "./lessons";

export const games = {
  guess: "Guess the phrase", choice: "Would you rather?", truth: "Two truths and a lie",
  story: "Story chain", challenge: "Word challenge", debate: "Debate",
  picture: "Describe the scene", taboo: "Taboo",
};

const topic = {
  type: 3, name: "topic", description: "Topic number 1–30 from Speaking Club, or leave blank for a surprise", max_length: 20,
};
const level = {
  type: 3, name: "level", description: "Practice difficulty only. This does not change your rank.",
  choices: levels.map(value => ({ name: value, value })),
};
const partner = (name: string) => ({ type: 6, name, description: "Invite this player to take a part without pinging them" });

export const staffCommands = ["session", "attendance", "set-material", "question", "phonics", "correction", "recap"];
export const wordsLimit = 1200;
const focus = { ...topic, description: "Speaking Club topic number (1–30)", required: true };
const lesson = { type: 3, name: "lesson", description: "Topic number 1–30 or your own lesson title", required: true, max_length: 120 };
const words = { type: 3, name: "words", description: "Up to 20 cards: word | meaning | Arabic | example | type. Separate with ; or a new line", max_length: wordsLimit };
const textOption = (name: string, description: string, required = false) =>
  ({ type: 3, name, description, required, max_length: 180 });

export const commands = [
  { name: "question", default_member_permissions: "0", description: "Instructor · ask the same question before and after teaching", options: [
    focus, { type: 3, name: "number", description: "Question number, or omit for all four",
      choices: ["1", "2", "3", "4"].map(value => ({ name: value, value })) },
  ] },
  { name: "phonics", default_member_permissions: "0", description: "Instructor · share one pronunciation focus and drill", options: [focus] },
  { name: "correction", default_member_permissions: "0", description: "Instructor · model an anonymous correction", options: [
    textOption("before", "Original sentence without names", true), textOption("after", "Natural version", true),
  ] },
  { name: "recap", default_member_permissions: "0", description: "Instructor · publish a class summary to this channel and linked club members", options: [
    lesson, textOption("grammar", "One rule, required for custom lessons"),
    textOption("sound", "One pronunciation focus, required for custom lessons"),
    textOption("correction", "Anonymous correction, no student names or personal details"),
    words, textOption("material", "Discord message link from /set-material"),
  ] },
  { name: "help", description: "See the ChunkMaster commands and how to start" },
  { name: "link", description: "Connect your ChunkMaster account privately" },
  { name: "level", description: "Check the practice rank currently on your Discord account" },
  { name: "profile", description: "View your own XP, streak, saved cards and speaking progress privately" },
  { name: "topic", description: "Start a peer conversation with a question and useful English", options: [topic, level] },
  { name: "roleplay", description: "Act out a situation with two or three players", options: [topic, level, partner("partner"), partner("third")] },
  { name: "game", description: "Play a speaking game with your group", options: [
    { type: 3, name: "game", description: "Pick a game or get a surprise", choices: Object.entries(games).map(([value, name]) => ({ name, value })) },
    topic, level,
  ] },
  { name: "session", default_member_permissions: "0", description: "Instructor · preview and publish a speaking session", options: [
    lesson,
    level,
    textOption("sound", "Pronunciation focus for a custom topic"),
    { type: 3, name: "notes", description: "Optional focus points or reminder for students", max_length: 400 },
  ] },
  { name: "set-material", default_member_permissions: "0", description: "Instructor · publish a session PDF to the materials channel", options: [
    { type: 3, name: "lesson", description: "Lesson title", required: true, max_length: 120 },
    { type: 11, name: "file", description: "Session PDF file (max 10 MB)", required: true },
    { type: 3, name: "notes", description: "Optional short summary for students", max_length: 500 },
    words,
  ] },
  { name: "schedule", description: "See upcoming classes and where to find updates" },
  { name: "attendance", default_member_permissions: "0", description: "Instructor · review check-ins privately or confirm one student", options: [
    { type: 6, name: "student", description: "Optional manual confirmation for one student" },
    { type: 3, name: "lesson", description: "Optional lesson title for the XP log", max_length: 80 },
  ] },
  { name: "speaking", description: "Check your participation milestones and anonymous speaking leaderboard" },
];
