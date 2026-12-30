"use client";

import React, { useId } from "react";
import {
  Briefcase,
  Calculator,
  Car,
  ChartColumn,
  ChefHat,
  ClipboardList,
  Coffee,
  Compass,
  ConciergeBell,
  Cpu,
  DraftingCompass,
  FlaskConical,
  GraduationCap,
  Heart,
  HeartHandshake,
  Home,
  Landmark,
  Leaf,
  Luggage,
  Map,
  MapPin,
  Mic,
  Microscope,
  Palette,
  Phone,
  Plane,
  Presentation,
  ShoppingBag,
  Smile,
  Sparkles,
  Stethoscope,
  Store,
  Users,
  Wrench,
  type LucideIcon,
} from "lucide-react";
import {
  resolveSpeakerPersona,
  type SpeakerHairStyle,
  type SpeakerPersona,
  type SpeakerRoleId,
} from "@/lib/listening-speaker-persona";
import type { ListeningSpeaker } from "@/data/listening-tracks";

export const SPEAKER_ROLE_ICONS: Record<SpeakerRoleId, LucideIcon> = {
  chef: ChefHat,
  coffee: Coffee,
  medical: Stethoscope,
  science: Microscope,
  lab: FlaskConical,
  education: GraduationCap,
  teaching: Presentation,
  driving: Car,
  tech: Cpu,
  analyst: ChartColumn,
  engineering: Wrench,
  architecture: DraftingCompass,
  planning: Map,
  office: Briefcase,
  coordinator: ClipboardList,
  finance: Calculator,
  hr: Users,
  reception: ConciergeBell,
  host: Mic,
  guide: Compass,
  arts: Palette,
  curator: Landmark,
  nature: Leaf,
  travel: Luggage,
  travelAgent: Plane,
  visitor: MapPin,
  shopping: ShoppingBag,
  store: Store,
  volunteer: HeartHandshake,
  phone: Phone,
  team: Users,
  home: Home,
  family: Heart,
  friend: Smile,
  default: Sparkles,
};

function HairBack({
  style,
  color,
  accentHex,
}: {
  style: SpeakerHairStyle;
  color: string;
  accentHex: string;
}) {
  switch (style) {
    case "long":
      return (
        <>
          <ellipse cx="32" cy="26" rx="14.4" ry="15.2" fill={color} />
          <path
            d="M17.5 27 C15.5 36 16.5 43 19.5 47 C23 45 24 41 23.5 36 Z"
            fill={color}
          />
          <path
            d="M46.5 27 C48.5 36 47.5 43 44.5 47 C41 45 40 41 40.5 36 Z"
            fill={color}
          />
        </>
      );
    case "bob":
      return (
        <>
          <ellipse cx="32" cy="26" rx="14.2" ry="15" fill={color} />
          <path
            d="M18 28 C17 36 18 40 20.5 42 C23 40 23.5 36 23 32 Z"
            fill={color}
          />
          <path
            d="M46 28 C47 36 46 40 43.5 42 C41 40 40.5 36 41 32 Z"
            fill={color}
          />
        </>
      );
    case "bun":
      return (
        <>
          <circle cx="32" cy="5.5" r="5.6" fill={color} />
          <ellipse cx="32" cy="26" rx="14" ry="14.8" fill={color} />
        </>
      );
    case "ponytail":
      return (
        <>
          <path
            d="M43 17 C53 17 56.5 29 51 43 C48.5 36 45 30.5 42 26 Z"
            fill={color}
          />
          <circle cx="44.5" cy="21.5" r="1.8" fill={accentHex} />
          <ellipse cx="32" cy="26" rx="14" ry="14.8" fill={color} />
        </>
      );
    case "pigtails":
      return (
        <>
          <ellipse cx="16" cy="28" rx="5.6" ry="6.6" fill={color} />
          <ellipse cx="48" cy="28" rx="5.6" ry="6.6" fill={color} />
          <circle cx="19.2" cy="21.8" r="1.7" fill={accentHex} />
          <circle cx="44.8" cy="21.8" r="1.7" fill={accentHex} />
          <ellipse cx="32" cy="26" rx="13.8" ry="14.6" fill={color} />
        </>
      );
    default:
      return null;
  }
}

function HairFront({
  style,
  color,
}: {
  style: SpeakerHairStyle;
  color: string;
}) {
  switch (style) {
    case "short":
      return (
        <path
          d="M19.6 26 C19 14 26 8.5 33 9 C41 9.5 45.5 15 44.4 25 C42.4 19 38 16.4 33 16.4 C28 16.4 23.2 19.6 21.2 26.6 Z"
          fill={color}
        />
      );
    case "sidePart":
      return (
        <path
          d="M19.6 25.5 C19 13.5 27 8 35 9 C42 10 46 15 44.4 25 C41 18.2 36 15.6 31 16.2 C25.6 16.8 22 20 21.2 26 Z"
          fill={color}
        />
      );
    case "tuft":
      return (
        <path
          d="M23 16.5 C24 8.5 30 6.5 32.5 11.5 C35.5 7.5 41 10.5 40.5 17.5 C37 14 34 14 32 15.5 C29.5 14 26 14.5 23 16.5 Z"
          fill={color}
        />
      );
    case "long":
    case "bob":
    case "bun":
    case "ponytail":
    case "pigtails":
    default:
      return (
        <path
          d="M20 27 C19.4 15 25 8 32 8 C40 8 46 15 44.6 27 C42 20 38 16.8 32 16.8 C26.2 16.8 23 20.4 21.2 27.4 Z"
          fill={color}
        />
      );
  }
}

function OutfitLayer({
  outfit,
  accentHex,
}: {
  outfit: SpeakerPersona["outfit"];
  accentHex: string;
}) {
  if (outfit === "suit") {
    return (
      <>
        <path d="M8 64 C8 52 19 46 32 46 C45 46 56 52 56 64 Z" fill={accentHex} />
        <path d="M25.5 46 L32 55 L38.5 46 Z" fill="#f8fafc" />
        <path
          d="M25.5 46 L32 55 L24.5 57.5 L20.5 49 Z"
          fill="rgba(15,23,42,0.18)"
        />
        <path
          d="M38.5 46 L32 55 L39.5 57.5 L43.5 49 Z"
          fill="rgba(15,23,42,0.18)"
        />
        <path d="M32 51 L33.8 54.2 L32 60 L30.2 54.2 Z" fill="#0f172a" opacity="0.62" />
      </>
    );
  }
  if (outfit === "coat") {
    return (
      <>
        <path
          d="M8 64 C8 52 19 46 32 46 C45 46 56 52 56 64 Z"
          fill="#f8fafc"
          stroke="#dbe3ee"
          strokeWidth="0.8"
        />
        <path d="M26.5 46 L32 54 L37.5 46 Z" fill={accentHex} />
        <path
          d="M25.5 47 L30.5 56 M38.5 47 L33.5 56"
          stroke="#cbd5e1"
          strokeWidth="1.2"
          strokeLinecap="round"
        />
        <path
          d="M36.5 54.5 L36.5 61"
          stroke="#cbd5e1"
          strokeWidth="1"
          strokeLinecap="round"
        />
        <circle cx="36.5" cy="57.2" r="1" fill="#94a3b8" />
      </>
    );
  }
  if (outfit === "apron") {
    return (
      <>
        <path d="M8 64 C8 52 19 46 32 46 C45 46 56 52 56 64 Z" fill={accentHex} />
        <path
          d="M25 47.5 L28 51.5 M39 47.5 L36 51.5"
          stroke="#fffbeb"
          strokeWidth="2.2"
          strokeLinecap="round"
        />
        <path d="M23.5 52 C27.5 50.4 36.5 50.4 40.5 52 L43 64 L21 64 Z" fill="#fffbeb" />
        <path
          d="M27.5 56.5 C30 55.7 34 55.7 36.5 56.5"
          stroke="#e2c9a8"
          strokeWidth="1"
          strokeLinecap="round"
          fill="none"
        />
      </>
    );
  }
  if (outfit === "workwear") {
    return (
      <>
        <path d="M8 64 C8 52 19 46 32 46 C45 46 56 52 56 64 Z" fill={accentHex} />
        <path
          d="M23.5 48.5 L26 52 M40.5 48.5 L38 52"
          stroke="#334155"
          strokeWidth="2.4"
          strokeLinecap="round"
        />
        <path d="M23 51.5 C27 49.8 37 49.8 41 51.5 L43 64 L21 64 Z" fill="#334155" />
        <path
          d="M27 56 L37 56 L37 60.5 L27 60.5 Z"
          fill="none"
          stroke="#64748b"
          strokeWidth="1"
          strokeLinejoin="round"
        />
      </>
    );
  }
  return (
    <>
      <path d="M8 64 C8 52 19 46 32 46 C45 46 56 52 56 64 Z" fill={accentHex} />
      <path
        d="M25 46.5 C27 50.5 37 50.5 39 46.5"
        stroke="rgba(255,255,255,0.6)"
        strokeWidth="1.6"
        strokeLinecap="round"
        fill="none"
      />
      <path
        d="M29 49.5 L29 55.5 M35 49.5 L35 55.5"
        stroke="rgba(255,255,255,0.75)"
        strokeWidth="1.2"
        strokeLinecap="round"
      />
    </>
  );
}

function HeadwearLayer({
  headwear,
  accentHex,
}: {
  headwear: SpeakerPersona["headwear"];
  accentHex: string;
}) {
  if (headwear === "chef") {
    return (
      <g>
        <circle cx="24.5" cy="11" r="5.4" fill="#ffffff" stroke="#d7e0ea" strokeWidth="1" />
        <circle cx="32" cy="8" r="6" fill="#ffffff" stroke="#d7e0ea" strokeWidth="1" />
        <circle cx="39.5" cy="11" r="5.4" fill="#ffffff" stroke="#d7e0ea" strokeWidth="1" />
        <rect
          x="21"
          y="13.2"
          width="22"
          height="6.8"
          rx="3"
          fill="#ffffff"
          stroke="#d7e0ea"
          strokeWidth="1"
        />
        <rect
          x="23"
          y="15.8"
          width="18"
          height="2"
          rx="1"
          fill={accentHex}
          opacity="0.35"
        />
      </g>
    );
  }
  if (headwear === "grad") {
    return (
      <g>
        <path
          d="M21.5 14.5 L21.5 20.5 C25 23 39 23 42.5 20.5 L42.5 14.5 Z"
          fill="#1f2937"
        />
        <path d="M17 12.5 L32 6 L47 12.5 L32 19 Z" fill="#111827" />
        <path
          d="M32 12.5 L44.5 16 L44.5 21"
          stroke="#f59e0b"
          strokeWidth="1.4"
          strokeLinecap="round"
          fill="none"
        />
        <circle cx="44.5" cy="22.2" r="1.7" fill="#f59e0b" />
      </g>
    );
  }
  if (headwear === "hardhat") {
    return (
      <g>
        <path
          d="M19 21.4 C19 10.8 25 6 32 6 C39 6 45 10.8 45 21.4 Z"
          fill="#f59e0b"
        />
        <path
          d="M32 6 L32 21.4 M24.5 8.4 C24.5 13 24.5 17 24.8 21.4 M39.5 8.4 C39.5 13 39.5 17 39.2 21.4"
          stroke="#d97706"
          strokeWidth="1.1"
          strokeLinecap="round"
          fill="none"
          opacity="0.65"
        />
        <rect x="16" y="19.4" width="32" height="4.4" rx="2.2" fill="#d97706" />
      </g>
    );
  }
  if (headwear === "cap") {
    return (
      <g>
        <path
          d="M20 20.4 C20 11 25.5 7 32 7 C38.5 7 44 11.5 44 20.4 Z"
          fill={accentHex}
        />
        <path
          d="M32 7 C38.5 7 44 11.5 44 20.4 L32 20.4 Z"
          fill="rgba(15,23,42,0.14)"
        />
        <circle cx="32" cy="7.6" r="1.4" fill="rgba(15,23,42,0.3)" />
        <path
          d="M23 19.6 C31 18.2 41 19.2 49 24 C42 26.2 31 25.6 23 23.2 Z"
          fill={accentHex}
        />
        <path
          d="M23 19.6 C31 18.2 41 19.2 49 24 C42 26.2 31 25.6 23 23.2 Z"
          fill="rgba(15,23,42,0.14)"
        />
      </g>
    );
  }
  if (headwear === "beret") {
    return (
      <g transform="rotate(-9 30.5 12.5)">
        <ellipse cx="30.5" cy="12.2" rx="13" ry="6.2" fill={accentHex} />
        <path
          d="M20 15.6 C25.5 13.4 35.5 13.4 41 15.6"
          stroke="rgba(15,23,42,0.28)"
          strokeWidth="1.5"
          strokeLinecap="round"
          fill="none"
        />
        <path
          d="M31 6.2 L32.4 4.2"
          stroke={accentHex}
          strokeWidth="1.6"
          strokeLinecap="round"
        />
      </g>
    );
  }
  if (headwear === "headset") {
    return (
      <g>
        <path
          d="M19.5 26 C19.5 13 25.5 7 32 7 C38.5 7 44.5 13 44.5 26"
          stroke="#1f2937"
          strokeWidth="2.2"
          strokeLinecap="round"
          fill="none"
        />
        <rect x="16.4" y="24" width="5.6" height="9" rx="2.6" fill="#1f2937" />
        <rect x="42" y="24" width="5.6" height="9" rx="2.6" fill="#1f2937" />
        <path
          d="M45 32.5 C45 38.5 41 41 36.5 40"
          stroke="#1f2937"
          strokeWidth="1.8"
          strokeLinecap="round"
          fill="none"
        />
        <circle cx="35.5" cy="40" r="2.1" fill={accentHex} stroke="#1f2937" strokeWidth="0.8" />
      </g>
    );
  }
  return null;
}

export interface SpeakerAvatarProps {
  speaker: ListeningSpeaker;
  accent: { hex: string };
}

export function SpeakerAvatar({ speaker, accent }: SpeakerAvatarProps) {
  const persona = resolveSpeakerPersona(speaker);
  const rawId = useId();
  const gradientId = `spk-bg-${rawId.replace(/[^a-zA-Z0-9_-]/g, "")}`;
  const RoleIcon = SPEAKER_ROLE_ICONS[persona.roleId];
  const eyeRadius = persona.age === "child" ? 1.8 : 1.55;

  return (
    <div
      data-testid={`speaker-avatar-${speaker.id}`}
      data-persona-role={persona.roleId}
      data-persona-gender={persona.gender}
      data-persona-age={persona.age}
      className="relative w-full h-full"
    >
      <div className="w-full h-full rounded-full overflow-hidden">
        <svg
          viewBox="0 0 64 64"
          aria-hidden="true"
          className="w-full h-full block"
          preserveAspectRatio="xMidYMid slice"
        >
          <defs>
            <linearGradient id={gradientId} x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor={accent.hex} stopOpacity="0.2" />
              <stop offset="100%" stopColor={accent.hex} stopOpacity="0.42" />
            </linearGradient>
          </defs>

          <rect width="64" height="64" fill={`url(#${gradientId})`} />

          <HairBack
            style={persona.hairStyle}
            color={persona.hairColor}
            accentHex={accent.hex}
          />

          <rect
            x="27.4"
            y="37"
            width="9.2"
            height="12"
            rx="4.2"
            fill={persona.skinShade}
          />

          <OutfitLayer outfit={persona.outfit} accentHex={accent.hex} />

          <circle cx="19.6" cy="29.6" r="2.9" fill={persona.skinTone} />
          <circle cx="44.4" cy="29.6" r="2.9" fill={persona.skinTone} />
          <circle cx="19.8" cy="29.8" r="1.2" fill={persona.skinShade} />
          <circle cx="44.2" cy="29.8" r="1.2" fill={persona.skinShade} />

          <ellipse
            cx="32"
            cy="27.4"
            rx="12.4"
            ry="13.4"
            fill={persona.skinTone}
          />

          <HairFront style={persona.hairStyle} color={persona.hairColor} />

          {/* Cheeks */}
          <circle cx="24.4" cy="34" r="2.4" fill="#fb7185" opacity="0.16" />
          <circle cx="39.6" cy="34" r="2.4" fill="#fb7185" opacity="0.16" />

          {/* Eyebrows */}
          <path
            d="M24.4 25.6 Q26.7 24.3 29 25.6 M35 25.6 Q37.3 24.3 39.6 25.6"
            stroke={persona.hairColor}
            strokeWidth="1.15"
            strokeLinecap="round"
            fill="none"
          />

          {/* Eyes */}
          <circle cx="26.8" cy="29.3" r={eyeRadius} fill="#1f2937" />
          <circle cx="37.2" cy="29.3" r={eyeRadius} fill="#1f2937" />
          <circle cx="27.3" cy="28.8" r="0.5" fill="#ffffff" opacity="0.85" />
          <circle cx="37.7" cy="28.8" r="0.5" fill="#ffffff" opacity="0.85" />

          {/* Nose & smile */}
          <path
            d="M32 30.8 Q33 32.6 31.8 33.3"
            stroke={persona.skinShade}
            strokeWidth="1"
            strokeLinecap="round"
            fill="none"
          />
          <path
            d={persona.gender === "female" ? "M28.1 35.6 Q32 38.8 35.9 35.6" : "M28.5 35.7 Q32 38.4 35.5 35.7"}
            stroke="#7f3b2f"
            strokeWidth="1.5"
            strokeLinecap="round"
            fill="none"
          />

          {persona.glasses && (
            <g>
              <circle
                cx="26.8"
                cy="29.3"
                r="4.3"
                fill="rgba(255,255,255,0.2)"
                stroke="#334155"
                strokeWidth="1.25"
              />
              <circle
                cx="37.2"
                cy="29.3"
                r="4.3"
                fill="rgba(255,255,255,0.2)"
                stroke="#334155"
                strokeWidth="1.25"
              />
              <path
                d="M31.1 29.3 L32.9 29.3 M22.5 29.3 L19.6 28.4 M41.5 29.3 L44.4 28.4"
                stroke="#334155"
                strokeWidth="1.2"
                strokeLinecap="round"
              />
            </g>
          )}

          <HeadwearLayer headwear={persona.headwear} accentHex={accent.hex} />
        </svg>
      </div>

      <span
        aria-hidden="true"
        className="absolute -bottom-0.5 -end-0.5 flex size-5 sm:size-[22px] items-center justify-center rounded-full text-white ring-2 ring-card shadow-sm"
        style={{ backgroundColor: accent.hex }}
      >
        <RoleIcon className="size-3 sm:size-3.5" strokeWidth={2.4} />
      </span>
    </div>
  );
}
