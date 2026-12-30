import { describe, expect, it } from "vitest";
import { LISTENING_TRACKS, type ListeningSpeaker } from "@/data/listening-tracks";
import {
  inferSpeakerAge,
  inferSpeakerGender,
  resolveSpeakerPersona,
} from "@/lib/listening-speaker-persona";

function speaker(overrides: Partial<ListeningSpeaker> = {}): ListeningSpeaker {
  return {
    id: "A",
    name: "Hana",
    roleEn: "Open-Day Coordinator",
    roleAr: "منسقة اليوم المفتوح",
    voice: "en-US-AvaNeural",
    ...overrides,
  };
}

describe("listening speaker persona resolver", () => {
  it("resolves gender-distinct character personas for the same scene", () => {
    const hana = resolveSpeakerPersona(
      speaker({ id: "A", name: "Hana", roleEn: "Open-Day Coordinator", voice: "en-US-AvaNeural", ageGroup: "adult" })
    );
    const tarek = resolveSpeakerPersona(
      speaker({ id: "B", name: "Tarek", roleEn: "Visiting Researcher", roleAr: "الباحث الزائر", voice: "troy", ageGroup: "young" })
    );

    expect(hana.gender).toBe("female");
    expect(hana.roleId).toBe("coordinator");
    expect(hana.outfit).toBe("suit");
    expect(hana.headwear).toBe("none");

    expect(tarek.gender).toBe("male");
    expect(tarek.age).toBe("young");
    expect(tarek.roleId).toBe("science");
    expect(tarek.outfit).toBe("coat");
    expect(tarek.hairColor).not.toBe(hana.hairColor);
  });

  it("gives chefs/bakers a chef hat + apron and descriptive role id", () => {
    const baker = resolveSpeakerPersona(
      speaker({ name: "Ben", roleEn: "Baker", roleAr: "صاحب المخبز", voice: "Puck", provider: "groq", ageGroup: "young" })
    );
    expect(baker.gender).toBe("male");
    expect(baker.roleId).toBe("chef");
    expect(baker.headwear).toBe("chef");
    expect(baker.outfit).toBe("apron");
  });

  it("infers child and senior traits from ageGroup, voice, name, and role", () => {
    const child = resolveSpeakerPersona(
      speaker({ name: "Maya", roleEn: "Child", roleAr: "طفلة", voice: "en-US-AnaNeural", ageGroup: "child" })
    );
    expect(child.gender).toBe("female");
    expect(child.age).toBe("child");
    expect(["pigtails", "bob"]).toContain(child.hairStyle);

    const grandpa = resolveSpeakerPersona(
      speaker({ name: "Grandpa Sam", roleEn: "Grandfather", roleAr: "الجد", voice: "Orus", provider: "gemini", ageGroup: "senior" })
    );
    expect(grandpa.gender).toBe("male");
    expect(grandpa.age).toBe("senior");
    expect(grandpa.glasses).toBe(true);

    const inferredSenior = resolveSpeakerPersona(
      speaker({ name: "Grandpa Kareem", roleEn: "Grandfather", roleAr: "الجد كريم", voice: "Charon" })
    );
    expect(inferredSenior.age).toBe("senior");
    expect(inferredSenior.glasses).toBe(true);
  });

  it("maps profession and relationship roles to distinct characters", () => {
    const architect = resolveSpeakerPersona(
      speaker({ name: "Sherif", roleEn: "Architect", roleAr: "مهندس معماري", voice: "Puck" })
    );
    expect(architect.roleId).toBe("architecture");
    expect(architect.headwear).toBe("hardhat");
    expect(architect.outfit).toBe("workwear");

    const designer = resolveSpeakerPersona(
      speaker({ name: "Mariam", roleEn: "Designer", roleAr: "مصممة", voice: "Kore" })
    );
    expect(designer.gender).toBe("female");
    expect(designer.roleId).toBe("arts");
    expect(designer.headwear).toBe("beret");

    const host = resolveSpeakerPersona(
      speaker({ name: "Nora", roleEn: "Science Host", roleAr: "مذيعة العلوم", voice: "Kore" })
    );
    expect(host.roleId).toBe("host");
    expect(host.headwear).toBe("headset");

    const labIntern = resolveSpeakerPersona(
      speaker({ name: "Salma", roleEn: "New Lab Intern", roleAr: "متدربة المختبر الجديدة", voice: "diana", provider: "groq", ageGroup: "young" })
    );
    expect(labIntern.gender).toBe("female");
    expect(labIntern.age).toBe("young");
    expect(labIntern.roleId).toBe("lab");
    expect(labIntern.headwear).toBe("grad");
    expect(labIntern.outfit).toBe("coat");

    const studyPartner = resolveSpeakerPersona(
      speaker({ name: "Rana", roleEn: "Study Partner", roleAr: "شريكة الدراسة", voice: "Aoede" })
    );
    expect(studyPartner.roleId).toBe("education");
  });

  it("honors explicit gender overrides and falls back to name/Arabic role clues", () => {
    expect(
      inferSpeakerGender(
        speaker({ name: "Alex", roleEn: "Coordinator", roleAr: "منسق", voice: "unknown-voice", gender: "female" })
      )
    ).toBe("female");

    expect(
      inferSpeakerGender(speaker({ name: "Nour", roleEn: "Student", roleAr: "طالبة", voice: "custom-voice" }))
    ).toBe("female");
    expect(
      inferSpeakerGender(speaker({ name: "Mystery Guest", roleEn: "Teacher", roleAr: "معلمة", voice: "custom-voice" }))
    ).toBe("female");
    expect(
      inferSpeakerAge(speaker({ name: "Kid", roleEn: "Child", roleAr: "طفل", voice: "custom-voice" }))
    ).toBe("child");
  });

  it("resolves every production listening speaker to a gendered, role-aware persona", () => {
    let checked = 0;
    for (const track of LISTENING_TRACKS) {
      for (const trackSpeaker of track.speakers) {
        const persona = resolveSpeakerPersona(trackSpeaker);
        expect(persona.gender, `${track.id} ${trackSpeaker.name}`).not.toBe("neutral");
        expect(persona.roleId).toBeTruthy();
        expect(persona.skinTone).toMatch(/^#[0-9a-f]{6}$/i);
        expect(persona.hairColor).toMatch(/^#[0-9a-f]{6}$/i);
        checked += 1;
      }
    }
    expect(checked).toBeGreaterThanOrEqual(100);
  });

  it("keeps a consistent face for the same character name across tracks", () => {
    const hanaGuide = resolveSpeakerPersona(
      speaker({ name: "Hana", roleEn: "City Guide", roleAr: "مرشدة المدينة", voice: "Kore" })
    );
    const hanaHr = resolveSpeakerPersona(
      speaker({ name: "Hana", roleEn: "HR Partner", roleAr: "شريكة الموارد البشرية", voice: "Aoede" })
    );
    expect(hanaGuide.skinTone).toBe(hanaHr.skinTone);
    expect(hanaGuide.hairColor).toBe(hanaHr.hairColor);
    expect(hanaGuide.roleId).toBe("guide");
    expect(hanaHr.roleId).toBe("hr");
  });

  it("infers gender automatically for Deepgram and Cloudflare Aura-2 voices", () => {
    for (const maleVoice of ["atlas", "apollo", "orion", "draco", "aura-2-apollo-en"]) {
      expect(
        inferSpeakerGender(
          speaker({ name: "Guest", roleEn: "Speaker", roleAr: "متحدث", voice: maleVoice })
        ),
        maleVoice
      ).toBe("male");
    }

    for (const femaleVoice of ["thalia", "helena", "luna", "aura-2-thalia-en"]) {
      expect(
        inferSpeakerGender(
          speaker({ name: "Guest", roleEn: "Speaker", roleAr: "متحدث", voice: femaleVoice })
        ),
        femaleVoice
      ).toBe("female");
    }
  });
});
