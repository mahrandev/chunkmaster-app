import type {
  ListeningSpeaker,
  ListeningSpeakerAgeGroup,
  ListeningSpeakerGender,
} from "@/data/listening-tracks";

export type SpeakerGender = ListeningSpeakerGender;

export type SpeakerRoleId =
  | "chef"
  | "coffee"
  | "medical"
  | "science"
  | "lab"
  | "education"
  | "teaching"
  | "driving"
  | "tech"
  | "analyst"
  | "engineering"
  | "architecture"
  | "planning"
  | "office"
  | "coordinator"
  | "finance"
  | "hr"
  | "reception"
  | "host"
  | "guide"
  | "arts"
  | "curator"
  | "nature"
  | "travel"
  | "travelAgent"
  | "visitor"
  | "shopping"
  | "store"
  | "volunteer"
  | "phone"
  | "team"
  | "home"
  | "family"
  | "friend"
  | "default";

export type SpeakerHeadwear =
  | "chef"
  | "grad"
  | "hardhat"
  | "cap"
  | "beret"
  | "headset"
  | "none";

export type SpeakerOutfit =
  | "suit"
  | "coat"
  | "apron"
  | "workwear"
  | "casual";

export type SpeakerHairStyle =
  | "short"
  | "sidePart"
  | "long"
  | "bob"
  | "bun"
  | "ponytail"
  | "pigtails"
  | "tuft";

export interface SpeakerPersona {
  gender: SpeakerGender;
  age: NonNullable<ListeningSpeakerAgeGroup>;
  roleId: SpeakerRoleId;
  headwear: SpeakerHeadwear;
  outfit: SpeakerOutfit;
  hairStyle: SpeakerHairStyle;
  glasses: boolean;
  skinTone: string;
  skinShade: string;
  hairColor: string;
  /** Deterministic 0-3 variant used for subtle styling differences */
  variant: number;
}

const FEMALE_VOICE_TOKENS = new Set([
  "kore",
  "aoede",
  "leda",
  "zephyr",
  "callirrhoe",
  "autonoe",
  "despina",
  "erinome",
  "achernar",
  "gacrux",
  "pulcherrima",
  "vindemiatrix",
  "sulafat",
  "diana",
  "hannah",
  "autumn",
  "ava",
  "emma",
  "sonia",
  "jenny",
  "aria",
  "ana",
  "maisie",
  "michelle",
  "monica",
  "clara",
  "natasha",
  "libby",
  "sara",
  "nancy",
  "amber",
  "ashley",
  "cora",
  "elizabeth",
  "phoebe",
  "olivia",
  "mia",
  "sophia",
  "lucy",
  // Deepgram / Cloudflare Aura-2 English female voices
  "thalia",
  "luna",
  "athena",
  "aurora",
  "helena",
  "hera",
  "iris",
  "juno",
  "minerva",
  "ophelia",
  "pandora",
  "theia",
  "vesta",
  "asteria",
  "electra",
  "harmonia",
  "delia",
  "cordelia",
  "callista",
  "amalthea",
  "andromeda",
]);

const MALE_VOICE_TOKENS = new Set([
  "charon",
  "puck",
  "fenrir",
  "orus",
  "enceladus",
  "iapetus",
  "umbriel",
  "algieba",
  "algenib",
  "rasalgethi",
  "alnilam",
  "schedar",
  "achird",
  "zubenelgenubi",
  "sadachbia",
  "sadaltager",
  "troy",
  "austin",
  "daniel",
  "andrew",
  "brian",
  "ryan",
  "william",
  "guy",
  "christopher",
  "eric",
  "roger",
  "steffan",
  "thomas",
  "tony",
  "davis",
  "jason",
  "brandon",
  "jacob",
  "noah",
  "liam",
  "ethan",
  "lucas",
  "mark",
  "paul",
  "george",
  "lewis",
  "arthur",
  "albert",
  "michael",
  "david",
  "john",
  "james",
  "robert",
  // Deepgram / Cloudflare Aura-2 English male voices
  "apollo",
  "orion",
  "arcas",
  "aries",
  "atlas",
  "draco",
  "hermes",
  "hyperion",
  "janus",
  "jupiter",
  "mars",
  "neptune",
  "odysseus",
  "orpheus",
  "pluto",
  "saturn",
  "zeus",
]);

const FEMALE_NAMES = new Set([
  "nora",
  "noura",
  "hana",
  "mariam",
  "maryam",
  "layla",
  "laila",
  "leila",
  "salma",
  "nadia",
  "sara",
  "sarah",
  "maya",
  "lina",
  "amira",
  "dalia",
  "mona",
  "reem",
  "nour",
  "noor",
  "rana",
  "dina",
  "heba",
  "yasmin",
  "yasmine",
  "farida",
  "amina",
  "yara",
  "soha",
  "hend",
  "maha",
  "nermine",
  "nadine",
  "nada",
  "aya",
  "fatima",
  "aisha",
  "zainab",
  "ruba",
  "dana",
  "tala",
  "julia",
  "emma",
  "olivia",
  "sophia",
  "lily",
  "mia",
  "anna",
  "grace",
  "chloe",
  "zoe",
  "lara",
  "huda",
  "rania",
  "hala",
  "rima",
  "malak",
  "nourhan",
  "carol",
  "diana",
  "hannah",
  "ava",
]);

const MALE_NAMES = new Set([
  "tarek",
  "karim",
  "kareem",
  "omar",
  "zaid",
  "ziad",
  "hossam",
  "amin",
  "rami",
  "younes",
  "youssef",
  "hassan",
  "farid",
  "sami",
  "bilal",
  "waleed",
  "walid",
  "adel",
  "hadi",
  "mazen",
  "fady",
  "fadi",
  "kamil",
  "yasser",
  "nader",
  "hazem",
  "sherif",
  "zain",
  "basel",
  "ramzi",
  "hatem",
  "adam",
  "ahmed",
  "mohamed",
  "mahmoud",
  "mostafa",
  "ali",
  "hussein",
  "khaled",
  "amr",
  "yassin",
  "ben",
  "sam",
  "john",
  "james",
  "michael",
  "david",
  "daniel",
  "ethan",
  "noah",
  "liam",
  "lucas",
  "ryan",
  "jacob",
  "william",
  "henry",
  "jack",
  "leo",
]);

const SKIN_TONES: ReadonlyArray<{ base: string; shade: string }> = [
  { base: "#f8dcc7", shade: "#ecc2a6" },
  { base: "#f1c7a6", shade: "#e0ac87" },
  { base: "#dea57c", shade: "#c98c62" },
  { base: "#bd825c", shade: "#a56b47" },
  { base: "#95613f", shade: "#7f4f31" },
];

const HAIR_COLORS = [
  "#1f2937",
  "#2c1f17",
  "#3f2a1d",
  "#553725",
  "#6b4a2f",
  "#3b3340",
] as const;

const SENIOR_HAIR_COLORS = ["#cbd5e1", "#d6d3d1", "#b6c2cf"] as const;

export function hashSpeakerSeed(input: string): number {
  let hash = 2166136261;
  for (let i = 0; i < input.length; i += 1) {
    hash ^= input.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  return hash >>> 0;
}

function normalizeVoiceTokens(voice: string): string[] {
  return voice
    .toLowerCase()
    .replace(/neural/g, "")
    .split(/[^a-z]+/)
    .filter(Boolean);
}

function inferGenderFromVoice(voice: string): SpeakerGender | null {
  const tokens = normalizeVoiceTokens(voice);
  for (const token of tokens) {
    if (FEMALE_VOICE_TOKENS.has(token)) return "female";
    if (MALE_VOICE_TOKENS.has(token)) return "male";
  }
  return null;
}

function inferGenderFromName(name: string): SpeakerGender | null {
  const tokens = name
    .toLowerCase()
    .replace(/[^a-z\s]/g, " ")
    .split(/\s+/)
    .filter(Boolean)
    .filter(
      (token) =>
        !["dr", "mr", "mrs", "ms", "miss", "grandpa", "grandma", "uncle", "aunt"].includes(
          token
        )
    );
  for (const token of tokens) {
    if (FEMALE_NAMES.has(token)) return "female";
    if (MALE_NAMES.has(token)) return "male";
  }
  return null;
}

function inferGenderFromArabicRole(roleAr: string): SpeakerGender | null {
  const cleaned = roleAr.replace(/[\u064B-\u065F\u0670]/g, "").trim();
  if (!cleaned) return null;
  // Arabic occupational/relational feminine forms usually end in ta marbuta or ات
  if (/(?:ة|ات)(?:\s|$)/.test(cleaned)) return "female";
  return null;
}

export function inferSpeakerGender(speaker: ListeningSpeaker): SpeakerGender {
  if (speaker.gender) return speaker.gender;
  return (
    inferGenderFromVoice(speaker.voice) ??
    inferGenderFromName(speaker.name) ??
    inferGenderFromArabicRole(speaker.roleAr) ??
    "neutral"
  );
}

export function inferSpeakerAge(
  speaker: ListeningSpeaker
): NonNullable<ListeningSpeakerAgeGroup> {
  if (speaker.ageGroup) return speaker.ageGroup;

  const role = speaker.roleEn.toLowerCase();
  const name = speaker.name.toLowerCase();
  const voiceTokens = normalizeVoiceTokens(speaker.voice);

  if (
    /\b(child|kid|boy|girl|toddler|baby|infant)\b/.test(role) ||
    voiceTokens.some((t) => t === "ana" || t === "maisie")
  ) {
    return "child";
  }

  if (
    /\b(grandfather|grandmother|grandpa|grandma|grandparent|elderly|retired)\b/.test(
      role
    ) ||
    /\b(grandpa|grandma)\b/.test(name)
  ) {
    return "senior";
  }

  if (
    /\b(young|teen|teenager|student|learner|intern|trainee|graduate|classmate|grandson|granddaughter|daughter|son)\b/.test(
      role
    )
  ) {
    return "young";
  }

  return "adult";
}

interface RoleRule {
  test: RegExp;
  roleId: SpeakerRoleId;
  headwear: SpeakerHeadwear;
  outfit: SpeakerOutfit;
}

const ROLE_RULES: readonly RoleRule[] = [
  // Food & drink
  {
    test: /\b(chef|cook|baker|bakery|pastry|kitchen|caterer)\b/,
    roleId: "chef",
    headwear: "chef",
    outfit: "apron",
  },
  {
    test: /\b(barista|barista's)\b/,
    roleId: "coffee",
    headwear: "cap",
    outfit: "apron",
  },
  // Health
  {
    test: /\b(doctor|nurse|physician|dentist|surgeon|pharmacist|paramedic|clinic|medical)\b/,
    roleId: "medical",
    headwear: "none",
    outfit: "coat",
  },
  // Driving
  {
    test: /\b(driving|driver)\b/,
    roleId: "driving",
    headwear: "cap",
    outfit: "casual",
  },
  // Media / hosting (before science so "Science Host" is a host)
  {
    test: /\b(host|co-host|presenter|anchor|broadcaster|journalist|reporter)\b/,
    roleId: "host",
    headwear: "headset",
    outfit: "suit",
  },
  {
    test: /\bcaller\b/,
    roleId: "phone",
    headwear: "none",
    outfit: "casual",
  },
  // Research / laboratory (before education so "Lab Intern" is handled distinctly)
  {
    test: /\b(researcher|scientist|chemist|biologist|physicist|science)\b/,
    roleId: "science",
    headwear: "none",
    outfit: "coat",
  },
  {
    test: /\b(lab|laboratory|technician)\b.*\b(intern|student|trainee)\b|\b(intern|student|trainee)\b.*\b(lab|laboratory)\b/,
    roleId: "lab",
    headwear: "grad",
    outfit: "coat",
  },
  {
    test: /\b(lab|laboratory)\b/,
    roleId: "lab",
    headwear: "none",
    outfit: "coat",
  },
  // Education
  {
    test: /\b(teacher|professor|tutor|mentor|lecturer|curriculum|educator)\b/,
    roleId: "teaching",
    headwear: "none",
    outfit: "suit",
  },
  {
    test: /\b(student|learner|intern|trainee|graduate|pupil|classmate)\b/,
    roleId: "education",
    headwear: "grad",
    outfit: "casual",
  },
  // Technology & analytics
  {
    test: /\b(software|developer|programmer|systems engineer|web|cloud|devops|data scientist)\b/,
    roleId: "tech",
    headwear: "none",
    outfit: "casual",
  },
  {
    test: /\b(analyst|data analysis)\b/,
    roleId: "analyst",
    headwear: "none",
    outfit: "suit",
  },
  // Built environment
  {
    test: /\b(architect)\b/,
    roleId: "architecture",
    headwear: "hardhat",
    outfit: "workwear",
  },
  {
    test: /\b(urban planner|planner)\b/,
    roleId: "planning",
    headwear: "none",
    outfit: "suit",
  },
  {
    test: /\b(engineer|engineering|mechanic|electrician|plumber|surveyor)\b/,
    roleId: "engineering",
    headwear: "hardhat",
    outfit: "workwear",
  },
  // Business
  {
    test: /\b(accountant|finance|banker|bookkeeper|auditor|economist|tax)\b/,
    roleId: "finance",
    headwear: "none",
    outfit: "suit",
  },
  {
    test: /\b(hr|human resources|recruiter)\b/,
    roleId: "hr",
    headwear: "none",
    outfit: "suit",
  },
  {
    test: /\b(receptionist|front desk|concierge)\b/,
    roleId: "reception",
    headwear: "none",
    outfit: "suit",
  },
  {
    test: /\b(coordinator|organizer|scheduler)\b/,
    roleId: "coordinator",
    headwear: "none",
    outfit: "suit",
  },
  // Arts & culture
  {
    test: /\b(curator|heritage|museum|librarian)\b/,
    roleId: "curator",
    headwear: "none",
    outfit: "suit",
  },
  {
    test: /\b(designer|artist|painter|musician|writer|photographer|creative)\b/,
    roleId: "arts",
    headwear: "beret",
    outfit: "casual",
  },
  // Nature
  {
    test: /\b(botanist|farmer|gardener|ecologist|environmentalist)\b/,
    roleId: "nature",
    headwear: "none",
    outfit: "casual",
  },
  // Guidance
  {
    test: /\bguide\b/,
    roleId: "guide",
    headwear: "cap",
    outfit: "casual",
  },
  // Travel & visits
  {
    test: /\b(travel agent|tour agent|ticket agent)\b/,
    roleId: "travelAgent",
    headwear: "none",
    outfit: "suit",
  },
  {
    test: /\b(traveler|traveller|tourist)\b/,
    roleId: "travel",
    headwear: "none",
    outfit: "casual",
  },
  {
    test: /\b(visitor|guest|tourist)\b/,
    roleId: "visitor",
    headwear: "none",
    outfit: "casual",
  },
  // Retail
  {
    test: /\b(shopkeeper|store assistant|shop assistant|cashier|seller|retail)\b/,
    roleId: "store",
    headwear: "none",
    outfit: "apron",
  },
  {
    test: /\b(customer|buyer|shopper)\b/,
    roleId: "shopping",
    headwear: "none",
    outfit: "casual",
  },
  // Community
  {
    test: /\b(volunteer|charity)\b/,
    roleId: "volunteer",
    headwear: "none",
    outfit: "casual",
  },
  {
    test: /\b(team member|new member|member)\b/,
    roleId: "team",
    headwear: "none",
    outfit: "casual",
  },
  {
    test: /\bstudy partner\b/,
    roleId: "education",
    headwear: "none",
    outfit: "casual",
  },
  // Office & general occupations
  {
    test: /\b(manager|director|lead|employee|colleague|coworker|partner|assistant|operations|product|consultant|secretary|admin|agent|professional|staff|worker)\b/,
    roleId: "office",
    headwear: "none",
    outfit: "suit",
  },
  // Home & relationships
  {
    test: /\b(neighbor|neighbour|resident|roommate|tenant)\b/,
    roleId: "home",
    headwear: "none",
    outfit: "casual",
  },
  {
    test: /\b(grandfather|grandmother|grandpa|grandma|grandparent|father|mother|parent|husband|wife|sister|brother|daughter|son|grandson|granddaughter|aunt|uncle|cousin|family)\b/,
    roleId: "family",
    headwear: "none",
    outfit: "casual",
  },
  {
    test: /\b(friend|buddy|pal)\b/,
    roleId: "friend",
    headwear: "none",
    outfit: "casual",
  },
];

function resolveRole(speaker: ListeningSpeaker): {
  roleId: SpeakerRoleId;
  headwear: SpeakerHeadwear;
  outfit: SpeakerOutfit;
} {
  const role = speaker.roleEn.toLowerCase();
  for (const rule of ROLE_RULES) {
    if (rule.test.test(role)) {
      return {
        roleId: rule.roleId,
        headwear: rule.headwear,
        outfit: rule.outfit,
      };
    }
  }
  return { roleId: "default", headwear: "none", outfit: "casual" };
}

function pickHairStyle(
  gender: SpeakerGender,
  age: NonNullable<ListeningSpeakerAgeGroup>,
  variant: number
): SpeakerHairStyle {
  if (age === "child") {
    if (gender === "female") return variant % 2 === 0 ? "pigtails" : "bob";
    return "tuft";
  }
  if (gender === "female") {
    const styles: SpeakerHairStyle[] = ["long", "bob", "bun", "ponytail"];
    return styles[variant % styles.length];
  }
  const maleStyles: SpeakerHairStyle[] = ["short", "sidePart"];
  return maleStyles[variant % maleStyles.length];
}

export function resolveSpeakerPersona(
  speaker: ListeningSpeaker
): SpeakerPersona {
  const gender = inferSpeakerGender(speaker);
  const age = inferSpeakerAge(speaker);
  const role = resolveRole(speaker);
  const seed = hashSpeakerSeed(speaker.name);
  const variant = seed % 4;
  const skin = SKIN_TONES[seed % SKIN_TONES.length];
  const hairColor =
    age === "senior"
      ? SENIOR_HAIR_COLORS[seed % SENIOR_HAIR_COLORS.length]
      : HAIR_COLORS[seed % HAIR_COLORS.length];
  const glasses =
    age === "senior" || (age !== "child" && seed % 7 === 0);

  return {
    gender,
    age,
    roleId: role.roleId,
    headwear: role.headwear,
    outfit: role.outfit,
    hairStyle: pickHairStyle(gender, age, variant),
    glasses,
    skinTone: skin.base,
    skinShade: skin.shade,
    hairColor,
    variant,
  };
}
