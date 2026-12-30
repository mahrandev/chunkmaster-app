// @vitest-environment happy-dom
import React from "react";
import { cleanup, render } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import {
  GrammarFormula,
  splitGrammarFormulaGroups,
} from "@/components/listening/grammar-formula";

afterEach(cleanup);

describe("GrammarFormula", () => {
  it("preserves exact inline color-coded groups in preview variant", () => {
    const formula = "I am | He / She / It is | We / You / They are";
    const { container, getByTestId } = render(
      <GrammarFormula testId="formula" variant="preview" formula={formula} />
    );

    const root = getByTestId("formula");
    expect(root.getAttribute("dir")).toBe("ltr");
    expect(root.textContent).toBe(formula);

    const groups = Array.from(
      container.querySelectorAll<HTMLElement>("[data-formula-group]")
    );
    expect(groups.map((g) => g.textContent)).toEqual([
      "I am",
      "He / She / It is",
      "We / You / They are",
    ]);

    // Each rule group receives its own distinct color tone.
    const toneClasses = groups.map((g) => g.className);
    expect(new Set(toneClasses).size).toBe(3);
    expect(toneClasses[0]).toContain("text-blue-700");
    expect(toneClasses[1]).toContain("text-emerald-700");
    expect(toneClasses[2]).toContain("text-amber-700");
  });

  it("renders stacked visual rows with semantic kinds and extracted example chips in dialog variant", () => {
    const formula =
      "Subject + irregular past (woke, drove, left, took, bought) | Did + subject + base verb?";
    const { container, getByTestId } = render(
      <GrammarFormula testId="formula" variant="dialog" formula={formula} />
    );

    const root = getByTestId("formula");
    expect(root.getAttribute("dir")).toBe("ltr");
    expect(root.className).toContain("whitespace-normal");
    expect(root.className).toContain("break-words");
    expect(root.className).not.toContain("whitespace-nowrap");

    const rows = Array.from(
      container.querySelectorAll<HTMLElement>("[data-formula-group]")
    );
    expect(rows).toHaveLength(2);
    expect(rows[0].getAttribute("data-formula-kind")).toBe("positive");
    expect(rows[1].getAttribute("data-formula-kind")).toBe("question");

    const examplesRow = container.querySelector('[data-formula-examples="0"]');
    expect(examplesRow?.textContent).toContain("woke");
    expect(examplesRow?.textContent).toContain("bought");

    const firstRowTokens = Array.from(
      rows[0].querySelectorAll("[data-formula-token]")
    ).map((el) => el.textContent);
    expect(firstRowTokens).toEqual(["Subject", "irregular past"]);
  });

  it("keeps a single-group formula intact with no separator and wraps long text", () => {
    const formula = "Subject + always/usually/often/sometimes/never + Verb(-s)";
    const { container, getByTestId } = render(
      <GrammarFormula testId="formula" formula={formula} />
    );

    const root = getByTestId("formula");
    expect(root.textContent).toContain(formula);
    expect(root.className).toContain("whitespace-normal");
    expect(root.className).toContain("break-words");
    expect(root.className).not.toContain("whitespace-nowrap");
    expect(
      container.querySelectorAll("[data-formula-group]")
    ).toHaveLength(1);
  });

  it("returns the input untouched when there is no ` | ` separator", () => {
    expect(splitGrammarFormulaGroups("used to + base verb")).toEqual([
      "used to + base verb",
    ]);
  });
});
