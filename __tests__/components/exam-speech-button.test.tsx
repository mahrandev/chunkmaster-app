// @vitest-environment happy-dom
import { useState } from "react";
import { SessionProvider } from "next-auth/react";
import { act, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { expect, it, vi } from "vitest";
import { LanguageProvider } from "@/components/shared/language-context";
import { ExamSpeechButton } from "@/components/tests/exam-speech-button";

function Prompt({ index }: { index: number }) {
  const [plays, setPlays] = useState(0);
  return (
    <ExamSpeechButton text={index ? "ticket" : "station"} seed="abcd" index={index}
      label={index ? "Second" : "First"} plays={plays} onStart={() => setPlays(n => n + 1)} />
  );
}

it("uses preset voices at normal speed, with separate play limits and free pause/resume", async () => {
  localStorage.setItem("chunkmaster_tts_speed", "slow");
  const requests: { voiceGender: string; lang: string }[] = [];
  vi.stubGlobal("fetch", async (_url: string, init: RequestInit) => {
    requests.push(JSON.parse(String(init.body)));
    return Response.json({ audioDataUrl: "data:audio/wav;base64,UklGRg==" });
  });
  vi.spyOn(HTMLMediaElement.prototype, "pause").mockImplementation(() => {});
  const playback = vi.spyOn(HTMLMediaElement.prototype, "play").mockImplementation(async function (this: HTMLMediaElement) {
    if (!this.muted) this.dispatchEvent(new Event("play"));
  });
  render(
    <SessionProvider session={null}>
      <LanguageProvider><Prompt index={0} /><Prompt index={1} /></LanguageProvider>
    </SessionProvider>
  );
  const [first, second] = screen.getAllByRole("button") as HTMLButtonElement[];
  fireEvent.click(first);
  await waitFor(() => expect(first.textContent).toContain("(1)"));
  const audio = playback.mock.contexts.at(-1) as HTMLMediaElement;
  expect(audio.playbackRate).toBe(1);
  fireEvent.click(first);
  expect(first.textContent).toContain("Resume");
  fireEvent.click(first);
  expect(first.textContent).toContain("(1)");
  await act(async () => { audio.dispatchEvent(new Event("ended")); });
  fireEvent.click(first);
  await waitFor(() => expect(first.textContent).toContain("(0)"));
  await act(async () => { audio.dispatchEvent(new Event("ended")); });
  expect(first.disabled).toBe(true);
  fireEvent.click(second);
  await waitFor(() => expect(second.textContent).toContain("(1)"));
  expect(requests[0].voiceGender).not.toEqual(requests.at(-1)?.voiceGender);
  expect(localStorage.getItem("chunkmaster_tts_speed")).toBe("slow");
  localStorage.removeItem("chunkmaster_tts_speed");
});
