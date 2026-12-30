import type { ListeningQuizQuestion } from "@/data/listening-tracks";

function shuffled<T>(values: T[]): T[] {
  for (let i = values.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [values[i], values[j]] = [values[j], values[i]];
  }
  return values;
}

/** Balance the four answer positions for a single guided-listening attempt. */
export function prepareListeningQuiz(questions: readonly ListeningQuizQuestion[]) {
  const positions = shuffled([0, 1, 2, 3]);
  const slots = shuffled(questions.map((_, i) => positions[i % positions.length]));
  return questions.map((question, i) => {
    const correctIndex = slots[i];
    const options = shuffled(question.options.filter((_, j) => j !== question.correctIndex));
    options.splice(correctIndex, 0, question.options[question.correctIndex]);
    return { ...question, options, correctIndex };
  });
}
