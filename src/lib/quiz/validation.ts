const OPTION_KEYS = new Set(["a", "b", "c", "d"]);

export interface QuizOptionInput {
  key: string;
  label: string;
  isCorrect: boolean;
}

export interface QuizQuestionInput {
  prompt: string;
  options: QuizOptionInput[];
  isActive?: boolean;
}

export interface QuizDraftSaveRequest {
  quizContentId: string;
  expectedVersion: number;
  eyebrow: string;
  title: string;
  intro: string;
  closingLine: string;
  questions: QuizQuestionInput[];
}

export interface QuizPublishRequest {
  quizContentId: string;
  expectedVersion: number;
}

export interface QuizRestoreRequest {
  sourceId: string;
  expectedVersion: number;
}

export interface ValidationResult<T> {
  ok: boolean;
  data: T | null;
  errors: string[];
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function isUuid(value: string): boolean {
  return /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(
    value,
  );
}

function trimString(value: unknown): string {
  return typeof value === "string" ? value.trim() : "";
}

function validateOption(
  value: unknown,
  index: number,
): { option: QuizOptionInput | null; errors: string[] } {
  const errors: string[] = [];

  if (!isRecord(value)) {
    return { option: null, errors: [`Option ${index + 1} is invalid.`] };
  }

  const key = trimString(value.key);
  const label = trimString(value.label);
  const isCorrect = value.isCorrect === true;

  if (!OPTION_KEYS.has(key)) {
    errors.push(`Option ${index + 1} must use key a, b, c, or d.`);
  }

  if (label === "") {
    errors.push(`Option ${index + 1} label is required.`);
  }

  if (typeof value.isCorrect !== "boolean") {
    errors.push(`Option ${index + 1} correct flag must be true or false.`);
  }

  if (errors.length > 0) {
    return { option: null, errors };
  }

  return {
    option: { key, label, isCorrect },
    errors: [],
  };
}

function validateQuestion(
  value: unknown,
  index: number,
): { question: QuizQuestionInput | null; errors: string[] } {
  const errors: string[] = [];

  if (!isRecord(value)) {
    return { question: null, errors: [`Question ${index + 1} is invalid.`] };
  }

  const prompt = trimString(value.prompt);
  if (prompt === "") {
    errors.push(`Question ${index + 1} prompt is required.`);
  }

  if (!Array.isArray(value.options) || value.options.length !== 4) {
    errors.push(`Question ${index + 1} must have exactly 4 options.`);
    return { question: null, errors };
  }

  const options: QuizOptionInput[] = [];
  const keys = new Set<string>();
  let correctCount = 0;

  value.options.forEach((optionValue, optionIndex) => {
    const result = validateOption(optionValue, optionIndex);
    errors.push(...result.errors);

    if (result.option) {
      if (keys.has(result.option.key)) {
        errors.push(
          `Question ${index + 1} has a duplicate option key.`,
        );
      }
      keys.add(result.option.key);
      if (result.option.isCorrect) {
        correctCount += 1;
      }
      options.push(result.option);
    }
  });

  if (correctCount !== 1) {
    errors.push(`Question ${index + 1} must have exactly one correct option.`);
  }

  if (errors.length > 0) {
    return { question: null, errors };
  }

  const isActive =
    typeof value.isActive === "boolean" ? value.isActive : true;

  return {
    question: {
      prompt,
      options,
      isActive,
    },
    errors: [],
  };
}

export function validateQuizDraftSave(
  value: unknown,
): ValidationResult<QuizDraftSaveRequest> {
  const errors: string[] = [];

  if (!isRecord(value)) {
    return { ok: false, data: null, errors: ["Request body must be an object."] };
  }

  const quizContentId = trimString(value.quizContentId);
  const expectedVersion = value.expectedVersion;
  const eyebrow = trimString(value.eyebrow);
  const title = trimString(value.title);
  const intro = trimString(value.intro);
  const closingLine = trimString(value.closingLine);

  if (!isUuid(quizContentId)) {
    errors.push("quizContentId must be a valid UUID.");
  }

  if (
    typeof expectedVersion !== "number" ||
    !Number.isInteger(expectedVersion) ||
    expectedVersion < 1
  ) {
    errors.push("expectedVersion must be a positive integer.");
  }

  if (title === "") {
    errors.push("title is required.");
  }

  if (intro === "") {
    errors.push("intro is required.");
  }

  if (closingLine === "") {
    errors.push("closingLine is required.");
  }

  if (!Array.isArray(value.questions)) {
    errors.push("questions must be an array.");
    return { ok: false, data: null, errors };
  }

  if (value.questions.length < 1 || value.questions.length > 10) {
    errors.push("questions must contain 1 to 10 items.");
  }

  const questions: QuizQuestionInput[] = [];
  value.questions.forEach((questionValue, index) => {
    const result = validateQuestion(questionValue, index);
    errors.push(...result.errors);
    if (result.question) {
      questions.push(result.question);
    }
  });

  if (errors.length > 0) {
    return { ok: false, data: null, errors };
  }

  return {
    ok: true,
    data: {
      quizContentId,
      expectedVersion: expectedVersion as number,
      eyebrow,
      title,
      intro,
      closingLine,
      questions,
    },
    errors: [],
  };
}

export function validateQuizPublish(
  value: unknown,
): ValidationResult<QuizPublishRequest> {
  if (!isRecord(value)) {
    return { ok: false, data: null, errors: ["Request body must be an object."] };
  }

  const quizContentId = trimString(value.quizContentId);
  const expectedVersion = value.expectedVersion;
  const errors: string[] = [];

  if (!isUuid(quizContentId)) {
    errors.push("quizContentId must be a valid UUID.");
  }

  if (
    typeof expectedVersion !== "number" ||
    !Number.isInteger(expectedVersion) ||
    expectedVersion < 1
  ) {
    errors.push("expectedVersion must be a positive integer.");
  }

  if (errors.length > 0) {
    return { ok: false, data: null, errors };
  }

  return {
    ok: true,
    data: {
      quizContentId,
      expectedVersion: expectedVersion as number,
    },
    errors: [],
  };
}

export function validateQuizRestore(
  value: unknown,
): ValidationResult<QuizRestoreRequest> {
  if (!isRecord(value)) {
    return { ok: false, data: null, errors: ["Request body must be an object."] };
  }

  const sourceId = trimString(value.sourceId);
  const expectedVersion = value.expectedVersion;
  const errors: string[] = [];

  if (!isUuid(sourceId)) {
    errors.push("sourceId must be a valid UUID.");
  }

  if (
    typeof expectedVersion !== "number" ||
    !Number.isInteger(expectedVersion) ||
    expectedVersion < 1
  ) {
    errors.push("expectedVersion must be a positive integer.");
  }

  if (errors.length > 0) {
    return { ok: false, data: null, errors };
  }

  return {
    ok: true,
    data: {
      sourceId,
      expectedVersion: expectedVersion as number,
    },
    errors: [],
  };
}
