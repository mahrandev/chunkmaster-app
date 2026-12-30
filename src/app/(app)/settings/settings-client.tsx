"use client";

import { useState, useEffect } from "react";
import { useRouter } from "next/navigation";
import {
  fetchUserSettingsCached,
  invalidateUserSettingsCache,
  patchUserSettingsCache,
} from "@/lib/settings-client-cache";
import {
  DISPLAY_NAME_MAX_LENGTH,
  getDisplayNameInitials,
  isValidDisplayName,
  normalizeDisplayNameInput,
} from "@/lib/profile-name";
import { clearKnownGuestFlag } from "@/components/shared/smart-session-provider";
import { DiscordPanel } from "@/components/discord/panel";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Switch } from "@/components/ui/switch";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { cn } from "@/lib/utils";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Settings,
  Moon,
  Sun,
  Bell,
  Database,
  Download,
  Trash2,
  User,
  LogOut,
  Languages,
  Edit3,
  Camera,
  Check,
  X,
  MessageSquarePlus,
  Send,
  AlertCircle,
  Smartphone,
} from "lucide-react";
import { toast } from "sonner";
import { signOut, useSession } from "next-auth/react";
import { useTheme } from "next-themes";
import { useTranslation } from "@/hooks/use-translation";
import { useAuthModal } from "@/components/shared/auth-modal-context";
import { useFeedbackModal } from "@/components/shared/feedback-modal-context";
import { CefrBadge } from "@/components/shared/cefr-badge";
import { ALLOWED_AVATAR_MIME_TYPES } from "@/lib/profile-validation";
import { getTtsAccent, setTtsAccent, type TtsAccent } from "@/lib/tts-accent";
import {
  getCurrentPushSubscription,
  isIosDevice,
  isPushSupported,
  isStandalonePwa,
  subscribeBrowserToPush,
  syncAppBadge,
  unsubscribeBrowserFromPush,
} from "@/lib/push-client";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";

// Preset Avatar Emojis and Gradient configs
const PRESET_AVATARS = {
  lion: "🦁",
  fox: "🦊",
  panda: "🐼",
  koala: "🐨",
  owl: "🦉",
  unicorn: "🦄",
  rocket: "🚀",
  brain: "🧠",
  penguin: "🐧",
  frog: "🐸",
  octopus: "🐙",
  robot: "🤖",
  cat: "🐱",
  ghost: "👻",
  crown: "👑",
  fire: "🔥",
};

const getPresetAvatarUrl = (name: string) => `/avatars/${name}.svg`;

export interface UserProfileData {
  name: string;
  email: string;
  image: string;
  cefrLevel?: string | null;
  cefrUpdatedAt?: string | null;
}

export function SettingsClient({
  isGuest = false,
  userProfile = null,
  discord,
}: {
  discord?: { invite: string | null; drain: boolean } | null;
  isGuest?: boolean;
  userProfile?: UserProfileData | null;
}) {
  const router = useRouter();
  const { theme, setTheme } = useTheme();
  const { locale, setLocale, showArabicAlways, setShowArabicAlways, t, isRTL } = useTranslation();
  const { update } = useSession();
  const { openModal } = useAuthModal();
  const { openFeedbackModal } = useFeedbackModal();
  const [loading, setLoading] = useState(true);
  const [cardCount, setCardCount] = useState(0);
  const [voiceAccent, setVoiceAccent] = useState<TtsAccent>(() => getTtsAccent());

  useEffect(() => {
    const syncAccent = () => setVoiceAccent(getTtsAccent());
    window.addEventListener("chunkmaster-tts-settings-changed", syncAccent);
    return () => window.removeEventListener("chunkmaster-tts-settings-changed", syncAccent);
  }, []);

  // Preference states
  const [reminderEnabled, setReminderEnabled] = useState(false);
  const [reminderTime, setReminderTime] = useState("09:00");
  const [pushStatus, setPushStatus] = useState<
    | "loading"
    | "subscribed"
    | "unsubscribed"
    | "denied"
    | "unsupported"
    | "ios_install_required"
    | "unconfigured"
  >("loading");
  const [vapidPublicKey, setVapidPublicKey] = useState<string | null>(null);
  const [isTogglingPush, setIsTogglingPush] = useState(false);
  const [isSendingTestPush, setIsSendingTestPush] = useState(false);

  // Reset dialog state
  const [resetDialogOpen, setResetDialogOpen] = useState(false);
  const [confirmText, setConfirmText] = useState("");
  const [isWiping, setIsWiping] = useState(false);

  // Profile edit states
  const [isEditingProfile, setIsEditingProfile] = useState(false);
  const [profileName, setProfileName] = useState(userProfile?.name ?? "");
  const [profileImage, setProfileImage] = useState(userProfile?.image ?? "");
  const [isSavingProfile, setIsSavingProfile] = useState(false);
  const [prevUserProfile, setPrevUserProfile] = useState(userProfile);

  // Sync profile details if userProfile changes between renders.
  if (userProfile !== prevUserProfile) {
    setPrevUserProfile(userProfile);
    setProfileName(userProfile?.name ?? "");
    setProfileImage(userProfile?.image ?? "");
  }

  const handleCancelEdit = () => {
    setProfileName(userProfile?.name ?? "");
    setProfileImage(userProfile?.image ?? "");
    setIsEditingProfile(false);
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    if (
      !ALLOWED_AVATAR_MIME_TYPES.includes(
        file.type as (typeof ALLOWED_AVATAR_MIME_TYPES)[number]
      )
    ) {
      toast.error(
        isRTL
          ? "صيغة الصورة غير مدعومة. اختر PNG أو JPG أو WebP أو GIF."
          : "Unsupported image format. Please choose PNG, JPG, WebP, or GIF."
      );
      e.target.value = "";
      return;
    }

    // Check size limit: 500KB
    if (file.size > 500 * 1024) {
      toast.error(t("profile.fileTooLarge") || "File size must be under 500KB");
      return;
    }

    const reader = new FileReader();
    reader.onload = (event) => {
      const base64 = event.target?.result as string;
      setProfileImage(base64);
    };
    reader.readAsDataURL(file);
  };

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isGuest) return;

    const normalizedName = normalizeDisplayNameInput(profileName);
    if (!normalizedName) {
      toast.error(t("cards.requiredFields"));
      return;
    }

    if (!isValidDisplayName(normalizedName)) {
      toast.error(t("profile.nameValidationError"));
      return;
    }

    setIsSavingProfile(true);
    try {
      const payload: Record<string, string | null> = {
        name: normalizedName,
        image: profileImage || null,
      };

      const res = await fetch("/api/user/profile", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });

      const data = (await res.json().catch(() => ({}))) as {
        error?: string;
        details?: { image?: string[]; name?: string[] };
      };

      if (!res.ok) {
        const fieldErr =
          data?.details?.image?.[0] || data?.details?.name?.[0] || data?.error;
        toast.error(fieldErr || t("common.actionFailed"));
        return;
      }

      toast.success(t("profile.profileUpdated"));
      setIsEditingProfile(false);

      // Update NextAuth session cookie with the new profile info
      await update();
      window.dispatchEvent(new Event("chunkmaster-profile-updated"));

      router.refresh();
    } catch {
      toast.error(t("common.actionFailed"));
    } finally {
      setIsSavingProfile(false);
    }
  };

  useEffect(() => {
    let active = true;

    const resolveBrowserPushState = async (configured: boolean) => {
      if (!configured) return "unconfigured" as const;
      if (isIosDevice() && !isStandalonePwa()) return "ios_install_required" as const;
      if (!isPushSupported()) return "unsupported" as const;
      if (typeof Notification !== "undefined" && Notification.permission === "denied") {
        return "denied" as const;
      }
      const existingSub = await getCurrentPushSubscription();
      return existingSub ? ("subscribed" as const) : ("unsubscribed" as const);
    };

    if (isGuest) {
      // Load card count from Dexie for guest
      import("@/lib/db/guest-db").then(({ getGuestDb }) => {
        getGuestDb().guestCards.count().then((count) => {
          if (!active) return;
          setCardCount(count);
          setLoading(false);
        });
      });
      resolveBrowserPushState(true).then((status) => {
        if (active) setPushStatus(status);
      });
      return () => {
        active = false;
      };
    }

    // Fetch current settings (shared cache) and push subscription config for authenticated user
    Promise.all([
      fetchUserSettingsCached(),
      fetch("/api/push/subscribe")
        .then((res) => (res.ok ? res.json() : null))
        .catch(() => null),
    ])
      .then(async ([settingsData, pushData]) => {
        if (!active) return;
        if (!settingsData) {
          throw new Error("Failed to load settings");
        }
        setCardCount(settingsData.cardCount);
        if (settingsData.preferences) {
          setReminderEnabled(settingsData.preferences.reminderEnabled);
          setReminderTime(settingsData.preferences.reminderTime);
        }
        const configured = Boolean(pushData?.configured && pushData?.vapidPublicKey);
        setVapidPublicKey(
          typeof pushData?.vapidPublicKey === "string" ? pushData.vapidPublicKey : null
        );
        const status = await resolveBrowserPushState(configured);
        if (active) {
          setPushStatus(status);
          setLoading(false);
        }
      })
      .catch(() => {
        if (!active) return;
        toast.error(t("common.actionFailed"));
        setPushStatus("unsubscribed");
        setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [isGuest, t]);

  const handleUpdateTheme = async (newTheme: string) => {
    setTheme(newTheme);

    if (isGuest) {
      toast.success(t("common.saved"));
      return;
    }

    try {
      const res = await fetch("/api/settings", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ theme: newTheme }),
      });
      if (!res.ok) throw new Error();
      patchUserSettingsCache({ theme: newTheme });
      toast.success(t("common.saved"));
    } catch {
      toast.error(t("common.actionFailed"));
    }
  };

  const handleToggleDailyReminders = async (enabled: boolean) => {
    if (isGuest) {
      toast.info(t("settings.pushGuestSignInRequired"));
      openModal("signin");
      return;
    }

    if (isTogglingPush) return;
    setIsTogglingPush(true);

    try {
      if (enabled) {
        let publicKey = vapidPublicKey;
        if (!publicKey) {
          const statusRes = await fetch("/api/push/subscribe");
          const statusData = (await statusRes.json().catch(() => null)) as {
            configured?: boolean;
            vapidPublicKey?: string | null;
          } | null;
          if (!statusRes.ok || !statusData?.configured || !statusData.vapidPublicKey) {
            setPushStatus("unconfigured");
            toast.error(t("settings.pushNotConfigured"));
            return;
          }
          publicKey = statusData.vapidPublicKey;
          setVapidPublicKey(publicKey);
        }

        const outcome = await subscribeBrowserToPush(publicKey);
        if (outcome.status === "ios_install_required") {
          setPushStatus("ios_install_required");
          toast.info(t("settings.pushIosInstallHint"));
          return;
        }
        if (outcome.status === "unsupported") {
          setPushStatus("unsupported");
          toast.error(t("settings.pushUnsupported"));
          return;
        }
        if (outcome.status === "denied") {
          setPushStatus("denied");
          toast.error(t("settings.pushBlocked"));
          return;
        }

        const subRes = await fetch("/api/push/subscribe", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(outcome.subscription.toJSON()),
        });
        if (!subRes.ok) throw new Error("Failed to store push subscription");

        setReminderEnabled(true);
        setPushStatus("subscribed");
        toast.success(t("settings.pushEnabledSuccess"));
      } else {
        const { endpoint } = await unsubscribeBrowserFromPush();
        const [delRes, prefRes] = await Promise.all([
          fetch("/api/push/subscribe", {
            method: "DELETE",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              ...(endpoint ? { endpoint } : {}),
              disableReminders: true,
            }),
          }),
          fetch("/api/settings", {
            method: "PUT",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ reminderEnabled: false, reminderTime }),
          }),
        ]);

        if (!delRes.ok || !prefRes.ok) throw new Error("Failed to disable push alerts");
        patchUserSettingsCache({ reminderEnabled: false, reminderTime });
        setReminderEnabled(false);
        setPushStatus("unsubscribed");
        toast.success(t("settings.pushDisabledSuccess"));
      }
    } catch {
      toast.error(t("common.actionFailed"));
    } finally {
      setIsTogglingPush(false);
    }
  };

  const handleUpdateReminderTime = async (time: string) => {
    setReminderTime(time);
    if (isGuest) return;

    try {
      const res = await fetch("/api/settings", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ reminderTime: time }),
      });
      if (!res.ok) throw new Error();
      patchUserSettingsCache({ reminderTime: time });
      toast.success(t("common.saved"));
    } catch {
      toast.error(t("common.actionFailed"));
    }
  };

  const handleSendTestPush = async () => {
    if (isGuest || isSendingTestPush) return;
    setIsSendingTestPush(true);
    try {
      const res = await fetch("/api/push/test", { method: "POST" });
      const data = (await res.json().catch(() => null)) as {
        ok?: boolean;
        dueCount?: number;
      } | null;
      if (!res.ok || !data?.ok) {
        if (res.status === 400) {
          setPushStatus("unsubscribed");
        }
        toast.error(t("settings.pushTestFailed"));
        return;
      }
      if (typeof data.dueCount === "number") {
        await syncAppBadge(data.dueCount);
      }
      toast.success(t("settings.pushTestSent"));
    } catch {
      toast.error(t("settings.pushTestFailed"));
    } finally {
      setIsSendingTestPush(false);
    }
  };

  // Export JSON backup
  const handleExportJSON = async () => {
    toast.loading(t("settings.preparingBackup"), { id: "export" });
    try {
      const res = await fetch("/api/cards?limit=10000"); // Fetch all cards
      const data = await res.json();
      toast.dismiss("export");

      if (!res.ok) throw new Error();

      const blob = new Blob([JSON.stringify(data.cards, null, 2)], {
        type: "application/json",
      });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `chunkmaster-backup-${new Date().toISOString().split("T")[0]}.json`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
      toast.success(t("common.saved"));
    } catch {
      toast.dismiss("export");
      toast.error(t("common.actionFailed"));
    }
  };

  // Trigger dialog opening
  const triggerWipeDialog = () => {
    setConfirmText("");
    setResetDialogOpen(true);
  };

  // Wipe all user data
  const handleWipeData = async () => {
    setIsWiping(true);
    try {
      if (isGuest) {
        // Clear guest database & active level state
        const [{ getGuestDb }, { clearActiveLevelClient }] = await Promise.all([
          import("@/lib/db/guest-db"),
          import("@/lib/active-level"),
        ]);
        const db = getGuestDb();
        await Promise.all([
          db.guestCards.clear(),
          db.guestStats.clear(),
          db.guestJourneyProgress.clear(),
          db.guestReadingProgress.clear(),
          db.guestLessonCompletions.clear(),
        ]);

        clearActiveLevelClient();
      } else {
        const res = await fetch("/api/settings", {
          method: "DELETE",
        });
        if (!res.ok) throw new Error();
        invalidateUserSettingsCache();
        window.dispatchEvent(new Event("chunkmaster-layout-refresh"));
      }

      toast.success(t("settings.dataDeleted"));
      setCardCount(0);
      setResetDialogOpen(false);
      router.refresh();
    } catch {
      toast.error(t("common.actionFailed"));
    } finally {
      setIsWiping(false);
    }
  };

  if (loading) {
    return (
      <div className="flex flex-col items-center justify-center py-20 gap-3 text-muted-foreground">
        <div className="animate-spin rounded-full h-8 w-8 border-t-2 border-b-2 border-primary" />
        <span className="text-xs">{t("common.loading")}</span>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Title */}
      <div>
        <h1 className="text-2xl font-bold text-foreground flex items-center gap-2">
          <Settings className="size-6 text-muted-foreground" />
          <span>{t("settings.title")}</span>
        </h1>
        <p className="text-muted-foreground text-sm mt-0.5">
          {t("settings.titleDesc")}
        </p>
      </div>

      {discord && <DiscordPanel {...discord} guest={isGuest} />}
      {/* Profile Section */}
      <Card className="border-border bg-card">
        <CardContent className="p-5">
          {isGuest ? (
            <div className="flex justify-between items-center w-full">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-full bg-muted flex items-center justify-center border border-border text-muted-foreground">
                  <User className="size-5" />
                </div>
                <div>
                  <span className="text-sm font-semibold text-foreground block">{t("common.guestMode")}</span>
                  <span className="text-xs text-muted-foreground block mt-0.5">{t("nav.guestNudgeDesc")}</span>
                </div>
              </div>
              <Button onClick={openModal}>
                {t("common.createAccount")} ☁️
              </Button>
            </div>
          ) : !isEditingProfile ? (
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 w-full">
              <div className="flex items-center gap-4">
                <Avatar className="size-16 border border-border shrink-0">
                  <AvatarImage src={profileImage || undefined} alt={profileName || "User"} />
                  <AvatarFallback className="bg-muted text-muted-foreground font-semibold text-lg">
                    {getDisplayNameInitials(profileName)}
                  </AvatarFallback>
                </Avatar>
                <div className="space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="text-base font-bold text-foreground">{profileName || "User"}</span>
                    <Badge variant="secondary" className="text-[10px] font-normal py-0 px-1.5 h-4.5 bg-amber-500/10 text-amber-500 hover:bg-amber-500/10 border-0">
                      Google
                    </Badge>
                    <CefrBadge
                      level={userProfile?.cefrLevel}
                      href="/tests"
                      showPlaceholderIfEmpty={true}
                    />
                  </div>
                  <span className="text-xs text-muted-foreground block">{userProfile?.email}</span>
                </div>
              </div>
              <div className="flex items-center gap-2">
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => setIsEditingProfile(true)}
                  className="h-9 text-xs"
                >
                  <Edit3 className="size-3.5 me-1.5" />
                  {t("profile.editProfile")}
                </Button>
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={() => {
                    clearKnownGuestFlag();
                    invalidateUserSettingsCache();
                    signOut({ callbackUrl: "/" });
                  }}
                  className="text-destructive hover:text-destructive hover:bg-destructive/10 h-9 text-xs"
                >
                  <LogOut className="size-3.5 me-1.5" /> {t("common.signOut")}
                </Button>
              </div>
            </div>
          ) : (
            <form onSubmit={handleSaveProfile} className="w-full space-y-5">
              <h3 className="text-sm font-bold text-foreground border-b border-border pb-2 flex items-center gap-2">
                <User className="size-4 text-muted-foreground" />
                {t("profile.editProfile")}
              </h3>

              {/* Avatar selection */}
              <div className="space-y-3">
                <Label className="text-xs font-semibold text-foreground block">
                  {t("profile.avatar")}
                </Label>
                <div className="flex flex-col md:flex-row gap-4 items-start md:items-center">
                  <Avatar className="size-16 border border-border shrink-0">
                    <AvatarImage src={profileImage || undefined} alt="User Avatar" />
                    <AvatarFallback className="bg-muted text-muted-foreground font-semibold text-lg">
                      {getDisplayNameInitials(profileName)}
                    </AvatarFallback>
                  </Avatar>
                  <div className="space-y-3 flex-1 w-full">
                    {/* Preset Avatars Grid */}
                    <div className="flex flex-wrap gap-2">
                      {Object.keys(PRESET_AVATARS).map((name) => {
                        const avatarUrl = getPresetAvatarUrl(name);
                        const isSelected = profileImage === avatarUrl;
                        return (
                          <button
                            key={name}
                            type="button"
                            onClick={() => setProfileImage(avatarUrl)}
                            className={cn(
                              "size-10 rounded-full flex items-center justify-center border text-lg hover:scale-105 transition-all duration-200 cursor-pointer",
                              isSelected ? "border-primary ring-2 ring-primary/20 scale-105 bg-accent" : "border-border hover:border-muted-foreground"
                            )}
                            title={name}
                          >
                            {PRESET_AVATARS[name as keyof typeof PRESET_AVATARS]}
                          </button>
                        );
                      })}
                    </div>
                    {/* Custom File Upload */}
                    <div>
                      <input
                        type="file"
                        id="avatar-upload"
                        accept="image/png,image/jpeg,image/webp,image/gif"
                        onChange={handleFileChange}
                        className="hidden"
                      />
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        onClick={() => document.getElementById("avatar-upload")?.click()}
                        className="h-8 text-xs text-muted-foreground hover:text-foreground cursor-pointer"
                      >
                        <Camera className="size-3.5 me-1.5" />
                        {t("profile.uploadCustom")}
                      </Button>
                    </div>
                  </div>
                </div>
              </div>

              {/* Name field */}
              <div className="space-y-2 max-w-md">
                <div className="flex items-center justify-between gap-2">
                  <Label htmlFor="profile-name" className="text-xs font-semibold text-foreground">
                    {t("profile.fullName")}
                  </Label>
                  <span className="text-[11px] font-medium tabular-nums text-muted-foreground">
                    {normalizeDisplayNameInput(profileName).length}/{DISPLAY_NAME_MAX_LENGTH}
                  </span>
                </div>
                <Input
                  id="profile-name"
                  type="text"
                  dir="ltr"
                  maxLength={DISPLAY_NAME_MAX_LENGTH}
                  value={profileName}
                  onChange={(e) => setProfileName(e.target.value)}
                  placeholder={t("profile.namePlaceholder")}
                  required
                  className="h-9 text-xs"
                />
                <p className="text-[11px] text-muted-foreground">
                  {t("profile.nameRules")}
                </p>
              </div>

              {/* No password change options are available since OAuth is the only method */}

              {/* Form actions */}
              <div className="flex gap-2 border-t border-border pt-4 justify-end">
                <Button
                  type="button"
                  variant="outline"
                  onClick={handleCancelEdit}
                  disabled={isSavingProfile}
                  className="h-9 text-xs cursor-pointer"
                >
                  <X className="size-3.5 me-1.5" />
                  {t("common.cancel")}
                </Button>
                <Button
                  type="submit"
                  disabled={isSavingProfile}
                  className="h-9 text-xs font-semibold cursor-pointer"
                >
                  {isSavingProfile ? (
                    <span className="flex items-center gap-1.5">
                      <span className="animate-spin rounded-full h-3.5 w-3.5 border border-current border-t-transparent" />
                      {t("profile.saving")}
                    </span>
                  ) : (
                    <>
                      <Check className="size-3.5 me-1.5" />
                      {t("profile.saveProfile")}
                    </>
                  )}
                </Button>
              </div>
            </form>
          )}
        </CardContent>
      </Card>

      {/* Appearance Section */}
      <Card className="border-border bg-card">
        <CardContent className="p-5 space-y-4">
          <div className="flex items-center gap-2">
            {theme === "dark" ? (
              <Moon className="size-4.5 text-foreground" />
            ) : (
              <Sun className="size-4.5 text-amber-500" />
            )}
            <h3 className="text-sm font-bold text-foreground">{t("settings.appearance")}</h3>
          </div>

          <div className="flex items-center justify-between gap-4 border-t border-border pt-3">
            <div className="space-y-0.5">
              <span className="text-xs font-semibold text-foreground block">{t("settings.themeMode")}</span>
              <span className="text-[11px] text-muted-foreground block">
                {t("settings.themeModeDesc")}
              </span>
            </div>
            <Select
              value={theme ?? "light"}
              onValueChange={(val) => handleUpdateTheme(val)}
            >
              <SelectTrigger className="w-28 h-9 text-xs">
                <SelectValue />
              </SelectTrigger>
              <SelectContent className="text-xs">
                <SelectItem value="dark">{t("settings.themeDarkLabel")}</SelectItem>
                <SelectItem value="light">{t("settings.themeLightLabel")}</SelectItem>
              </SelectContent>
            </Select>
          </div>
        </CardContent>
      </Card>

      {/* Language Section */}
      <Card className="border-border bg-card">
        <CardContent className="p-5 space-y-4">
          <div className="flex items-center gap-2">
            <Languages className="size-4.5 text-muted-foreground" />
            <h3 className="text-sm font-bold text-foreground">{t("settings.language")}</h3>
          </div>

          <div className="flex items-center justify-between gap-4 border-t border-border pt-3">
            <div className="space-y-0.5">
              <span className="text-xs font-semibold text-foreground block">{t("settings.selectLang")}</span>
              <span className="text-[11px] text-muted-foreground block">
                {t("settings.languageDesc")}
              </span>
            </div>
            <Select
              value={locale}
              onValueChange={(val: "en" | "ar") => setLocale(val)}
            >
              <SelectTrigger className="w-28 h-9 text-xs">
                <SelectValue />
              </SelectTrigger>
              <SelectContent className="text-xs">
                <SelectItem value="en">{t("settings.langEn")}</SelectItem>
                <SelectItem value="ar">{t("settings.langAr")}</SelectItem>
              </SelectContent>
            </Select>
          </div>

          <div className="flex items-center justify-between gap-4 border-t border-border pt-3">
            <div className="space-y-0.5">
              <span className="text-xs font-semibold text-foreground block">
                {t("settings.pronunciationAccent")}
              </span>
              <span className="text-[11px] text-muted-foreground block">
                {t("settings.pronunciationAccentDesc")}
              </span>
            </div>
            <Select
              value={voiceAccent}
              onValueChange={(val: TtsAccent) => {
                setTtsAccent(val);
                setVoiceAccent(val);
                toast.success(t("common.saved"));
              }}
            >
              <SelectTrigger className="w-36 h-9 text-xs">
                <SelectValue />
              </SelectTrigger>
              <SelectContent className="text-xs">
                <SelectItem value="en-US">{t("tts.accentUs")}</SelectItem>
                <SelectItem value="en-GB">{t("tts.accentUk")}</SelectItem>
              </SelectContent>
            </Select>
          </div>

          {(locale === "ar" || showArabicAlways) && (
            <div className="flex items-center justify-between gap-4 border-t border-border pt-3">
              <div className="space-y-0.5">
                <span className="text-xs font-semibold text-foreground block">
                  {t("settings.showArabicAlways")}
                </span>
                <span className="text-[11px] text-muted-foreground block">
                  {t("settings.showArabicAlwaysDesc")}
                </span>
              </div>
              <Switch
                checked={showArabicAlways}
                onCheckedChange={(val) => {
                  setShowArabicAlways(val);
                  toast.success(t("common.saved"));
                }}
              />
            </div>
          )}
        </CardContent>
      </Card>

      {/* Daily Reminders Section */}
      <Card className="border-border bg-card">
        <CardContent className="p-5 space-y-4">
          <div className="flex items-center justify-between gap-2 flex-wrap">
            <div className="flex items-center gap-2">
              <Bell className="size-4.5 text-muted-foreground" />
              <h3 className="text-sm font-bold text-foreground">{t("settings.reminders")}</h3>
            </div>
            {!isGuest && pushStatus !== "loading" && (
              <Badge
                variant={pushStatus === "subscribed" ? "default" : "secondary"}
                className={cn(
                  "text-[11px] font-medium",
                  pushStatus === "subscribed" &&
                    "bg-emerald-600 text-white hover:bg-emerald-600/90"
                )}
              >
                {pushStatus === "subscribed"
                  ? t("settings.pushActiveDevice")
                  : t("settings.pushNotSubscribed")}
              </Badge>
            )}
          </div>

          <div className="space-y-4 border-t border-border pt-3">
            <div className="flex items-center justify-between gap-4">
              <div className="space-y-0.5">
                <span className="text-xs font-semibold text-foreground block">
                  {t("settings.dailyReminders")}
                </span>
                <span className="text-[11px] text-muted-foreground block">
                  {t("settings.dailyRemindersDesc")}
                </span>
              </div>
              <Switch
                checked={reminderEnabled && pushStatus === "subscribed"}
                disabled={isTogglingPush}
                onCheckedChange={(val) => handleToggleDailyReminders(val)}
              />
            </div>

            {pushStatus === "ios_install_required" && (
              <div className="flex items-start gap-2.5 rounded-lg border border-blue-500/20 bg-blue-500/5 p-3 text-xs text-muted-foreground">
                <Smartphone className="size-4 text-blue-500 shrink-0 mt-0.5" />
                <p className="leading-relaxed">{t("settings.pushIosInstallHint")}</p>
              </div>
            )}

            {pushStatus === "denied" && (
              <div className="flex items-start gap-2.5 rounded-lg border border-destructive/25 bg-destructive/5 p-3 text-xs text-destructive">
                <AlertCircle className="size-4 shrink-0 mt-0.5" />
                <p className="leading-relaxed">{t("settings.pushBlocked")}</p>
              </div>
            )}

            {pushStatus === "unsupported" && (
              <div className="flex items-start gap-2.5 rounded-lg border border-border bg-muted/40 p-3 text-xs text-muted-foreground">
                <AlertCircle className="size-4 shrink-0 mt-0.5" />
                <p className="leading-relaxed">{t("settings.pushUnsupported")}</p>
              </div>
            )}

            {isGuest && (
              <p className="text-[11px] text-muted-foreground leading-relaxed">
                {t("settings.pushGuestSignInRequired")}
              </p>
            )}

            {reminderEnabled && (
              <div className="space-y-3 border-t border-border pt-3 animate-fade-in">
                <div className="flex items-center justify-between gap-4">
                  <div className="space-y-0.5">
                    <span className="text-xs font-semibold text-foreground block">
                      {t("settings.reminderTime")}
                    </span>
                    <span className="text-[11px] text-muted-foreground block">
                      {t("settings.reminderTimeDesc")}
                    </span>
                  </div>
                  <Input
                    type="time"
                    value={reminderTime}
                    onChange={(e) => handleUpdateReminderTime(e.target.value)}
                    className="w-24 h-9 text-xs"
                  />
                </div>

                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 pt-1">
                  <span className="text-[11px] text-muted-foreground">
                    {t("settings.pushDailyScheduleNote")}
                  </span>
                  {!isGuest && pushStatus === "subscribed" && (
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      disabled={isSendingTestPush}
                      onClick={handleSendTestPush}
                      className="h-8 text-xs font-semibold gap-1.5 shrink-0 cursor-pointer"
                    >
                      <Send className="size-3.5" />
                      <span>
                        {isSendingTestPush
                          ? t("settings.pushSendingTest")
                          : t("settings.pushSendTest")}
                      </span>
                    </Button>
                  )}
                </div>
              </div>
            )}
          </div>
        </CardContent>
      </Card>

      {/* Feedback & Suggestions Section */}
      <Card className="border-border bg-card">
        <CardContent className="p-5 space-y-4">
          <div className="flex items-center gap-2">
            <MessageSquarePlus className="size-4.5 text-blue-500" />
            <h3 className="text-sm font-bold text-foreground">{t("feedback.settingsTitle")}</h3>
          </div>

          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-t border-border pt-3">
            <p className="text-xs text-muted-foreground leading-relaxed max-w-xl">
              {t("feedback.settingsDesc")}
            </p>
            <Button
              type="button"
              variant="outline"
              onClick={() => openFeedbackModal()}
              className="h-9 text-xs font-semibold gap-1.5 shrink-0 cursor-pointer"
            >
              <MessageSquarePlus className="size-3.5" />
              <span>{t("feedback.openButton")}</span>
            </Button>
          </div>
        </CardContent>
      </Card>

      {/* Data Management Section */}
      <Card className="border-border bg-card">
        <CardContent className="p-5 space-y-4">
          <div className="flex items-center gap-2">
            <Database className="size-4.5 text-muted-foreground" />
            <h3 className="text-sm font-bold text-foreground">{t("settings.dataMgmt")}</h3>
          </div>

          <div className="space-y-4 border-t border-border pt-3">
            <div className="text-xs text-muted-foreground leading-relaxed">
              {isGuest
                ? t("settings.guestDataDesc", { count: cardCount })
                : t("settings.userDataDesc", { count: cardCount })
              }
            </div>

            <div className="flex flex-col sm:flex-row gap-2.5 pt-2">
              <Button
                type="button"
                variant="outline"
                onClick={handleExportJSON}
                className="h-9 text-xs flex-1"
              >
                <Download className="size-3.5 mr-1.5" /> {t("settings.exportBackup")}
              </Button>
              <Button
                type="button"
                variant="ghost"
                onClick={triggerWipeDialog}
                className="text-destructive hover:text-destructive hover:bg-destructive/10 border border-destructive/20 h-9 text-xs flex-1"
              >
                <Trash2 className="size-3.5 mr-1.5" /> {t("settings.wipeDatabase")}
              </Button>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Confirmation Dialog */}
      <Dialog open={resetDialogOpen} onOpenChange={setResetDialogOpen}>
        <DialogContent className="sm:max-w-md border-border bg-card">
          <DialogHeader>
            <DialogTitle className="text-destructive flex items-center gap-2 text-base">
              <Trash2 className="size-5" />
              <span>{t("settings.confirmResetTitle")}</span>
            </DialogTitle>
            <DialogDescription className="text-muted-foreground text-xs leading-relaxed mt-2 block">
              {t("settings.confirmResetDesc", { keyword: "RESET" })}
            </DialogDescription>
          </DialogHeader>

          <div className="py-2">
            <Input
              type="text"
              value={confirmText}
              onChange={(e) => setConfirmText(e.target.value)}
              placeholder={t("settings.confirmResetPlaceholder")}
              className="w-full text-xs font-mono border-destructive/20 focus-visible:ring-destructive"
              autoFocus
            />
          </div>

          <DialogFooter className="flex sm:justify-end gap-2">
            <Button
              variant="outline"
              onClick={() => setResetDialogOpen(false)}
              disabled={isWiping}
              className="text-xs h-9"
            >
              {t("common.cancel")}
            </Button>
            <Button
              variant="destructive"
              onClick={handleWipeData}
              disabled={confirmText.trim().toUpperCase() !== "RESET" || isWiping}
              className="text-xs font-semibold h-9"
            >
              {isWiping ? (
                <span className="flex items-center gap-1.5 justify-center">
                  <span className="animate-spin rounded-full h-3 w-3 border border-current border-t-transparent" />
                  {t("common.loading")}
                </span>
              ) : (
                t("settings.confirmResetButton")
              )}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
