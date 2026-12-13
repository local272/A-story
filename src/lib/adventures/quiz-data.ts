import type { QuizContent } from "@/lib/adventures/types";

/**
 * TEMPORARY DEVELOPMENT CONTENT.
 *
 * These questions are samples only. They do not describe real memories,
 * dates or answers. Replace them with your own questions before the quiz
 * is opened to guests.
 */
export const LOVE_QUIZ_CONTENT: QuizContent = {
  eyebrow: "a playful little test",
  title: "How Well Do You Know Us?",
  intro:
    "Six small questions. Choose the answer you think fits, and see how many you keep by heart.",
  closingLine: "Some answers are known. The rest are still ours to discover.",
  isSampleContent: true,
  questions: [
    {
      id: "sample-evening",
      prompt: "A free evening opens up. Where does the little celebration begin?",
      isSample: true,
      correctOptionId: "b",
      options: [
        { id: "a", label: "A candlelit dinner at home" },
        { id: "b", label: "A picnic under blossom trees" },
        { id: "c", label: "A slow wander through a night market" },
        { id: "d", label: "Breakfast in bed, hours too late" },
      ],
    },
    {
      id: "sample-gesture",
      prompt: "Which small gesture says “thinking of you” best?",
      isSample: true,
      correctOptionId: "c",
      options: [
        { id: "a", label: "A pressed flower tucked in a book" },
        { id: "b", label: "A voice note sent past midnight" },
        { id: "c", label: "A cup of tea made just right" },
        { id: "d", label: "A surprise dessert at the door" },
      ],
    },
    {
      id: "sample-sunday",
      prompt: "Pick the soundtrack for a slow Sunday together.",
      isSample: true,
      correctOptionId: "a",
      options: [
        { id: "a", label: "Rain against the window" },
        { id: "b", label: "An old record turning softly" },
        { id: "c", label: "A kettle, and quiet talk" },
        { id: "d", label: "Birds at the open window" },
      ],
    },
    {
      id: "sample-season",
      prompt: "Which season would you wrap up and keep?",
      isSample: true,
      correctOptionId: "d",
      options: [
        { id: "a", label: "The first warm spring" },
        { id: "b", label: "A long summer dusk" },
        { id: "c", label: "Amber autumn light" },
        { id: "d", label: "A quiet, snow-hushed winter" },
      ],
    },
    {
      id: "sample-note",
      prompt: "Where would a note for later be hidden?",
      isSample: true,
      correctOptionId: "b",
      options: [
        { id: "a", label: "Inside a favourite book" },
        { id: "b", label: "Under a pillow" },
        { id: "c", label: "In a coat pocket" },
        { id: "d", label: "Behind a photo frame" },
      ],
    },
    {
      id: "sample-tradition",
      prompt: "Which little tradition should never end?",
      isSample: true,
      correctOptionId: "a",
      options: [
        { id: "a", label: "Sharing one dessert, two spoons" },
        { id: "b", label: "A weekly walk, whatever the weather" },
        { id: "c", label: "One song on repeat" },
        { id: "d", label: "A letter at the start of each month" },
      ],
    },
  ],
};
