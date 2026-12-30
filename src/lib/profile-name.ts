export const DISPLAY_NAME_MIN_LENGTH = 2;
export const DISPLAY_NAME_MAX_LENGTH = 25;
export const DISPLAY_NAME_MAX_WORDS = 2;

/**
 * English letters only (A-Z / a-z), with optional `_` or `-` strictly between
 * letters, and at most two space-separated words.
 */
export const DISPLAY_NAME_REGEX =
  /^[A-Za-z](?:[A-Za-z]|[_-](?=[A-Za-z]))*(?: [A-Za-z](?:[A-Za-z]|[_-](?=[A-Za-z]))*)?$/;

const HONORIFIC_TOKENS = new Set([
  "د",
  "دكتور",
  "دكتوره",
  "م",
  "أ",
  "ا",
  "dr",
  "eng",
  "mr",
  "mrs",
  "ms",
  "prof",
]);

const EMAIL_JUNK_EXACT = new Set(["com", "net", "org", "edu", "gov", "io", "me"]);
const EMAIL_JUNK_PATTERN = /gmail|agmail|yahoo|hotmail|outlook|icloud|proton/i;

const ARABIC_CHAR_REGEX = /[\u0600-\u06FF]/;
const ARABIC_DIACRITICS_REGEX = /[\u064B-\u065F\u0670\u0640]/g;

/**
 * Normalized Arabic key (أإآ -> ا, ة -> ه, ى -> ي, diacritics stripped) -> natural English name.
 */
const ARABIC_NAME_DICTIONARY: Record<string, string> = {
  // Real DB names & words
  بسمه: "Basma",
  عبدالرحيم: "Abdelrahim",
  نصار: "Nassar",
  احمد: "Ahmed",
  السيد: "Elsayed",
  هاجر: "Hagar",
  عبدالعليم: "Abdelalim",
  الشيخ: "Elsheikh",
  سامي: "Samy",
  ابراهيم: "Ibrahim",
  محمد: "Mohamed",
  تسنيم: "Tasneem",
  حسن: "Hassan",
  المحلاوي: "Elmahalawy",
  مشعل: "Meshaal",
  حشاد: "Hashad",
  عثمان: "Othman",
  ميار: "Mayar",
  سعيد: "Saeed",
  الحفناوي: "Elhefnawy",
  عمي: "Ammy",
  عبده: "Abdo",
  عبدالرحمن: "Abdelrahman",
  حسام: "Hossam",
  مرح: "Marah",
  ابوعرقوب: "Aboarqoub",
  رحمه: "Rahma",
  فوادي: "Fouady",
  ياسمين: "Yasmine",
  رمضان: "Ramadan",
  اسر: "Asser",
  ابوالليل: "Abolleil",
  شروق: "Shorouk",
  هند: "Hend",
  البني: "Elbanna",
  عبدالمجيد: "Abdelmagid",
  طارق: "Tarek",
  شاهين: "Shaheen",
  طيف: "Taif",
  ميساء: "Maysaa",
  ثروت: "Tharwat",
  استعاده: "Istiada",
  الدين: "Eldeen",
  النصيحه: "Elnasiha",
  منوعات: "Monawaat",
  اسلاميه: "Eslamia",
  اكتشف: "Ektashef",
  الجديد: "Elgedid",
  محترف: "Mohtaref",
  فري: "Free",
  فاير: "Fire",
  مش: "Mesh",
  بحبك: "Bahebak",
  يا: "Ya",
  عمرو: "Amr",

  // Common Arabic & Egyptian first/family names for future Google sign-ins
  عمر: "Omar",
  علي: "Ali",
  خالد: "Khaled",
  يوسف: "Youssef",
  محمود: "Mahmoud",
  مصطفي: "Mostafa",
  كريم: "Karim",
  ساره: "Sara",
  نور: "Nour",
  مريم: "Mariam",
  فاطمه: "Fatma",
  ايه: "Aya",
  اسراء: "Esraa",
  شهد: "Shahd",
  اسماء: "Asmaa",
  عبدالله: "Abdallah",
  عبدالعزيز: "Abdelaziz",
  عبدالكريم: "Abdelkarim",
  عبدالوهاب: "Abdelwahab",
  عبدالحميد: "Abdelhamid",
  عبدالسلام: "Abdelsalam",
  عبدالفتاح: "Abdelfattah",
  عبدالقادر: "Abdelkader",
  عبدالناصر: "Abdelnasser",
  عبدالغني: "Abdelghany",
  عبدالمحسن: "Abdelmohsen",
  عبدالمنعم: "Abdelmonem",
  عبدالعال: "Abdelaal",
  عبداللطيف: "Abdellatif",
  ابوبكر: "Abobakr",
  سلمي: "Salma",
  ندي: "Nada",
  رنا: "Rana",
  ريم: "Reem",
  مني: "Mona",
  مي: "Mai",
  نهي: "Noha",
  هدي: "Hoda",
  دينا: "Dina",
  دنيا: "Donia",
  دعاء: "Doaa",
  اميره: "Amira",
  ايمان: "Eman",
  امنيه: "Omnia",
  حبيبه: "Habiba",
  حنين: "Hanen",
  جني: "Jana",
  ملك: "Malak",
  ليلي: "Layla",
  لينا: "Lina",
  زينة: "Zeina",
  زينه: "Zeina",
  يارا: "Yara",
  روضه: "Rawda",
  روان: "Rawan",
  فرح: "Farah",
  هبه: "Heba",
  هاله: "Hala",
  شيماء: "Shaimaa",
  عائشه: "Aisha",
  زينب: "Zeinab",
  خديجه: "Khadija",
  حفصه: "Hafsa",
  سميه: "Somaia",
  سهيله: "Sohila",
  آلاء: "Alaa",
  الاء: "Alaa",
  ولاء: "Walaa",
  وفاء: "Wafa",
  صفاء: "Safaa",
  مروه: "Marwa",
  نجلاء: "Naglaa",
  انجي: "Engy",
  نرمين: "Nermin",
  نسرين: "Nesreen",
  صابرين: "Sabreen",
  سمر: "Samar",
  سحر: "Sahar",
  سهي: "Soha",
  غاده: "Ghada",
  فاتن: "Faten",
  امل: "Amal",
  اماني: "Amani",
  تغريد: "Taghrid",
  عبير: "Abeer",
  اروي: "Arwa",
  بوسي: "Bousy",
  تقي: "Toka",
  ياسين: "Yassin",
  يحيي: "Yehia",
  زياد: "Ziad",
  معاذ: "Moaz",
  مالك: "Malek",
  انس: "Anas",
  حمزه: "Hamza",
  بلال: "Bilal",
  ادم: "Adam",
  اياد: "Eyad",
  تميم: "Tamim",
  مازن: "Mazen",
  مروان: "Marwan",
  باسم: "Bassem",
  باسل: "Basel",
  شادي: "Shady",
  فادي: "Fady",
  رامي: "Ramy",
  هاني: "Hany",
  وليد: "Walid",
  خليل: "Khalil",
  جمال: "Gamal",
  كمال: "Kamal",
  جلال: "Galal",
  عادل: "Adel",
  عصام: "Essam",
  هشام: "Hesham",
  حاتم: "Hatem",
  هيثم: "Haitham",
  تامر: "Tamer",
  ثامر: "Thamer",
  سامر: "Samer",
  ناصر: "Nasser",
  ماجد: "Maged",
  نبيل: "Nabil",
  سمير: "Samir",
  منير: "Mounir",
  امين: "Amin",
  ايمن: "Ayman",
  اشرف: "Ashraf",
  اكرم: "Akram",
  انور: "Anwar",
  اسامه: "Osama",
  معتز: "Moataz",
  مصعب: "Mosaab",
  سيف: "Seif",
  صلاح: "Salah",
  فارس: "Fares",
  فيصل: "Faisal",
  سالم: "Salem",
  سليمان: "Soliman",
  داود: "Dawoud",
  اسماعيل: "Ismail",
  اسحاق: "Ishaq",
  يعقوب: "Yacoub",
  زكريا: "Zakaria",
  صالح: "Saleh",
  راشد: "Rashed",
  رشاد: "Rashad",
  منصور: "Mansour",
  شريف: "Sherif",
  مجدي: "Magdy",
  فتحي: "Fathy",
  صبحي: "Sobhy",
  حمدي: "Hamdy",
  رشدي: "Roshdy",
  محسن: "Mohsen",
  سراج: "Serag",
  عماد: "Emad",
  علاء: "Alaa",
  بهاء: "Bahaa",
  ضياء: "Diaa",
  مؤمن: "Momen",
  اسلام: "Islam",
  ايهاب: "Ehab",
  شهاب: "Shehab",
  وائل: "Wael",
  نادر: "Nader",
  بدوي: "Badawy",
  عزت: "Ezzat",
  مدحت: "Medhat",
  ممدوح: "Mamdouh",
  رفعت: "Refaat",
  صفوت: "Safwat",
  فوزي: "Fawzy",
  حسني: "Hosny",
  لطفي: "Lotfy",
  شوقي: "Shawky",
  صدقي: "Sedky",
  مختار: "Mokhtar",
  سعد: "Saad",
  فهد: "Fahad",
  طلال: "Talal",
  مهند: "Mohannad",
  زيّن: "Zein",
  زين: "Zein",
  زيد: "Zaid",
  ادهم: "Adham",
  مراد: "Morad",
  جابر: "Gaber",
  صابر: "Saber",
  ماهر: "Maher",
  زاهر: "Zaher",
  طاهر: "Taher",
  راضي: "Rady",
  هادي: "Hady",
  مهدي: "Mahdy",
  سليم: "Selim",
  نعيم: "Naeem",
  حكيم: "Hakim",
  جميل: "Gamil",
  توفيق: "Tawfik",
  رفيق: "Rafik",
  فريد: "Farid",
  حامد: "Hamed",
  حافظ: "Hafez",
  عاطف: "Atef",
  مينا: "Mina",
  جورج: "George",
  بيتر: "Peter",
  كيرلس: "Kyrollos",
  ابانوب: "Abanoub",
  بولا: "Bola",
  مارك: "Mark",
  فؤاد: "Fouad",
  نبوي: "Nabawy",
  عوض: "Awad",
  مرسي: "Morsy",
  غريب: "Gharib",
  فرج: "Farag",
  جوده: "Gouda",
  بدر: "Badr",
  علام: "Allam",
  حجاج: "Haggag",
  سلطان: "Sultan",
  غنام: "Ghannam",
  عطيه: "Attia",
  سلامه: "Salama",
  خليفه: "Khalifa",
  يونس: "Younes",
  ادريس: "Idris",
  عيسي: "Issa",
  موسي: "Mousa",
  هارون: "Haroun",
};

const ARABIC_CHAR_MAP: Record<string, string> = {
  ا: "a",
  أ: "a",
  إ: "e",
  آ: "a",
  ٱ: "a",
  ء: "",
  ؤ: "o",
  ئ: "e",
  ب: "b",
  ت: "t",
  ة: "a",
  ث: "th",
  ج: "g",
  ح: "h",
  خ: "kh",
  د: "d",
  ذ: "z",
  ر: "r",
  ز: "z",
  س: "s",
  ش: "sh",
  ص: "s",
  ض: "d",
  ط: "t",
  ظ: "z",
  ع: "a",
  غ: "gh",
  ف: "f",
  ق: "q",
  ك: "k",
  ل: "l",
  م: "m",
  ن: "n",
  ه: "h",
  و: "w",
  ي: "y",
  ى: "a",
};

export function normalizeDisplayNameInput(raw: string): string {
  return raw.trim().replace(/\s+/g, " ");
}

export function isValidDisplayName(raw: string): boolean {
  const normalized = normalizeDisplayNameInput(raw);
  return (
    normalized.length >= DISPLAY_NAME_MIN_LENGTH &&
    normalized.length <= DISPLAY_NAME_MAX_LENGTH &&
    DISPLAY_NAME_REGEX.test(normalized)
  );
}

export function formatTwoPartDisplayName(
  name: string | null | undefined,
  fallback = "Learner"
): string {
  if (!name) return fallback;
  const parts = normalizeDisplayNameInput(name).split(" ").filter(Boolean);
  if (parts.length === 0) return fallback;
  return parts.slice(0, DISPLAY_NAME_MAX_WORDS).join(" ");
}

export function getDisplayNameInitials(name: string | null | undefined): string {
  if (!name) return "U";
  const parts = normalizeDisplayNameInput(name).split(" ").filter(Boolean);
  if (parts.length >= 2) {
    const first = parts[0].replace(/[^A-Za-z0-9]/g, "")[0] ?? parts[0][0] ?? "";
    const second = parts[1].replace(/[^A-Za-z0-9]/g, "")[0] ?? parts[1][0] ?? "";
    const pair = `${first}${second}`.toUpperCase();
    if (pair) return pair;
  }
  const compact = name.replace(/[^A-Za-z0-9]/g, "").slice(0, 2).toUpperCase();
  if (compact) return compact;
  return name.trim().slice(0, 2).toUpperCase() || "U";
}

function normalizeArabicKey(token: string): string {
  return token
    .replace(ARABIC_DIACRITICS_REGEX, "")
    .replace(/[أإآٱ]/g, "ا")
    .replace(/ة/g, "ه")
    .replace(/ى/g, "ي")
    .replace(/[^ابتثجحخدذرزسشصضطظعغفقكلمنهويءؤئ]/g, "");
}

function transliterateArabicPhonetic(word: string): string {
  const cleaned = word.replace(ARABIC_DIACRITICS_REGEX, "");
  let rest = cleaned;
  let prefix = "";

  if (rest.startsWith("ال") && rest.length > 3) {
    prefix = "El";
    rest = rest.slice(2);
  }

  let out = "";
  for (let i = 0; i < rest.length; i += 1) {
    const ch = rest[i];
    out += ARABIC_CHAR_MAP[ch] ?? "";
  }

  const combined = `${prefix}${out}`.replace(/[^A-Za-z]/g, "");
  if (!combined) return "";
  return combined[0].toUpperCase() + combined.slice(1).toLowerCase();
}

function transliterateArabicToken(token: string): string {
  const key = normalizeArabicKey(token);
  if (!key) return "";
  const exact = ARABIC_NAME_DICTIONARY[key];
  if (exact) return exact;

  // Handle "عبد..." compounds not explicitly listed in the dictionary
  if (key.startsWith("عبد") && key.length > 4) {
    const suffix = key.slice(3);
    const suffixMatch = ARABIC_NAME_DICTIONARY[suffix];
    if (suffixMatch) {
      return `Abdel${suffixMatch.replace(/^(El|Al)/i, "").toLowerCase()}`;
    }
    const phoneticSuffix = transliterateArabicPhonetic(suffix);
    if (phoneticSuffix) {
      return `Abdel${phoneticSuffix.replace(/^(El|Al)/i, "").toLowerCase()}`;
    }
  }

  // Handle "ابو..." compounds not explicitly listed in the dictionary
  if (key.startsWith("ابو") && key.length > 4) {
    const suffix = key.slice(3);
    const suffixMatch = ARABIC_NAME_DICTIONARY[suffix];
    if (suffixMatch) {
      return `Abo${suffixMatch.toLowerCase()}`;
    }
    const phoneticSuffix = transliterateArabicPhonetic(suffix);
    if (phoneticSuffix) {
      return `Abo${phoneticSuffix.toLowerCase()}`;
    }
  }

  return transliterateArabicPhonetic(token);
}

function cleanAsciiToken(token: string): string {
  return token
    .replace(/[^A-Za-z_-]/g, "")
    .replace(/[_-]{2,}/g, (match) => match[0])
    .replace(/^[_-]+|[_-]+$/g, "");
}

function smartCaseToken(token: string): string {
  const isAllUpper = token.length >= 2 && token === token.toUpperCase();
  const isAllLower = token === token.toLowerCase();
  if (!isAllUpper && !isAllLower) return token;

  return token
    .split(/([_-])/)
    .map((segment) => {
      if (segment === "_" || segment === "-" || !segment) return segment;
      return segment[0].toUpperCase() + segment.slice(1).toLowerCase();
    })
    .join("");
}

function clampTwoWords(words: string[]): string {
  if (words.length === 0) return "";
  const w1 = words[0];
  if (words.length === 1) {
    return w1.slice(0, DISPLAY_NAME_MAX_LENGTH).replace(/[_-]+$/g, "");
  }

  const w2 = words[1];
  const joined = `${w1} ${w2}`;
  if (joined.length <= DISPLAY_NAME_MAX_LENGTH) return joined;

  const remaining = DISPLAY_NAME_MAX_LENGTH - w1.length - 1;
  if (remaining >= 2) {
    const trimmedW2 = w2.slice(0, remaining).replace(/[_-]+$/g, "");
    if (trimmedW2.length >= 2) {
      return `${w1} ${trimmedW2}`;
    }
  }

  return w1.slice(0, DISPLAY_NAME_MAX_LENGTH).replace(/[_-]+$/g, "");
}

function extractNameFromEmail(email: string | null | undefined): string {
  if (!email) return "";
  const local = email.split("@")[0] ?? "";
  const normalized = local
    .replace(/\u0131/g, "i")
    .replace(/\u0130/g, "I")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "");

  const tokens = normalized
    .split(/[._-]+|\s+/)
    .map((part) => part.replace(/[^A-Za-z]/g, ""))
    .filter(Boolean)
    .map((part) => part[0].toUpperCase() + part.slice(1).toLowerCase());

  return clampTwoWords(tokens.slice(0, DISPLAY_NAME_MAX_WORDS));
}

/**
 * Fail-safe English display name sanitizer used during Google OAuth sign-in
 * and one-time legacy DB migrations. Never throws.
 */
export function sanitizeEnglishDisplayName(
  rawName: string | null | undefined,
  fallbackEmail?: string | null
): string {
  try {
    const source = (rawName ?? "")
      .replace(/[\u0000-\u001F\u007F]/g, " ")
      .replace(/\u0131/g, "i")
      .replace(/\u0130/g, "I")
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "")
      .replace(ARABIC_DIACRITICS_REGEX, "");

    // Split on whitespace & punctuation; keep _ / - when between letters
    const rawTokens = source
      .replace(/(?<![A-Za-z\u0600-\u06FF])[_-]+|[_-]+(?![A-Za-z\u0600-\u06FF])/g, " ")
      .split(/[\s.,;:!?()[\]{}<>"'`“”‘’/\\|@#$%^&*+=~]+/)
      .map((token) => token.trim())
      .filter(Boolean);

    // Drop leading honorifics if more tokens follow
    let startIdx = 0;
    while (startIdx < rawTokens.length - 1) {
      const candidate = rawTokens[startIdx];
      const normalizedKey = ARABIC_CHAR_REGEX.test(candidate)
        ? normalizeArabicKey(candidate)
        : candidate.toLowerCase();
      if (HONORIFIC_TOKENS.has(normalizedKey)) {
        startIdx += 1;
      } else {
        break;
      }
    }
    const trimmedRaw = rawTokens.slice(startIdx);

    // Merge Arabic compound tokens before transliteration
    const mergedArabic: string[] = [];
    for (let i = 0; i < trimmedRaw.length; i += 1) {
      const cur = trimmedRaw[i];
      const next = trimmedRaw[i + 1];
      if (next && ARABIC_CHAR_REGEX.test(cur) && ARABIC_CHAR_REGEX.test(next)) {
        const curKey = normalizeArabicKey(cur);
        if (curKey === "عبد" || curKey === "ابو" || curKey === "ال") {
          mergedArabic.push(`${cur}${next}`);
          i += 1;
          continue;
        }
      }
      mergedArabic.push(cur);
    }

    // Transliterate Arabic tokens, clean ASCII tokens, and strip email junk
    const asciiTokens: string[] = [];
    for (const token of mergedArabic) {
      if (ARABIC_CHAR_REGEX.test(token)) {
        // Handle mixed tokens like "girl-شروق" or "عبدالرحمن2"
        const parts = token.split(/([A-Za-z_-]+)/).filter(Boolean);
        for (const part of parts) {
          if (ARABIC_CHAR_REGEX.test(part)) {
            const transliterated = cleanAsciiToken(transliterateArabicToken(part));
            if (transliterated) asciiTokens.push(transliterated);
          } else {
            const cleaned = cleanAsciiToken(part);
            if (cleaned) asciiTokens.push(cleaned);
          }
        }
      } else {
        const cleaned = cleanAsciiToken(token);
        if (!cleaned) continue;
        const lower = cleaned.toLowerCase();
        if (EMAIL_JUNK_EXACT.has(lower) || EMAIL_JUNK_PATTERN.test(lower)) {
          continue;
        }
        asciiTokens.push(cleaned);
      }
    }

    // Merge English compound prefixes before slicing to 2 words
    const mergedEnglish: string[] = [];
    for (let i = 0; i < asciiTokens.length; i += 1) {
      const cur = asciiTokens[i];
      const next = asciiTokens[i + 1];
      const curLower = cur.toLowerCase();
      const nextLower = next?.toLowerCase() ?? "";

      if (next && curLower === "abd" && (nextLower.startsWith("el") || nextLower.startsWith("al"))) {
        mergedEnglish.push(`Abdel${next.slice(2).toLowerCase()}`);
        i += 1;
        continue;
      }

      if (next && (curLower === "el" || curLower === "al")) {
        mergedEnglish.push(`${curLower === "el" ? "El" : "Al"}${next.toLowerCase()}`);
        i += 1;
        continue;
      }

      if (next && i === 0 && (curLower === "ben" || curLower === "bin")) {
        mergedEnglish.push(`${curLower === "ben" ? "Ben" : "Bin"}${next.toLowerCase()}`);
        i += 1;
        continue;
      }

      if (
        next &&
        i === 1 &&
        asciiTokens.length >= 3 &&
        (curLower === "abu" || curLower === "abo" || curLower === "apo")
      ) {
        mergedEnglish.push(`${curLower === "abu" ? "Abu" : "Abo"}${next.toLowerCase()}`);
        i += 1;
        continue;
      }

      mergedEnglish.push(cur);
    }

    // Smart casing + adjacent case-insensitive deduplication
    const casedDeduped: string[] = [];
    for (const token of mergedEnglish) {
      const cased = smartCaseToken(token);
      if (
        casedDeduped.length > 0 &&
        casedDeduped[casedDeduped.length - 1].toLowerCase() === cased.toLowerCase()
      ) {
        continue;
      }
      casedDeduped.push(cased);
    }

    const fromName = clampTwoWords(casedDeduped.slice(0, DISPLAY_NAME_MAX_WORDS));
    if (isValidDisplayName(fromName)) {
      return fromName;
    }

    const fromEmail = extractNameFromEmail(fallbackEmail);
    if (isValidDisplayName(fromEmail)) {
      return fromEmail;
    }

    return "Learner";
  } catch {
    return "Learner";
  }
}
