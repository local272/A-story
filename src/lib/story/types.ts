import type { QuizContent } from "@/lib/adventures/types";
import type {
  StaticChapterContentBundle,
  StaticChapterMetaBundle,
} from "@/lib/story/chapter-content";
import type {
  PlannedChapterContentBundle,
  PlannedChapterMetaBundle,
} from "@/lib/owner/planned-chapters-store";

export interface TimelineEventItem {
  id: string;
  title: string;
  eventDate: string;
  description: string;
  imagePath: string | null;
  imageUrl: string | null;
  sortOrder: number;
  isPublished: boolean;
  updatedAt?: string | null;
  isPlaceholder?: boolean;
}

export interface MemoryItem {
  id: string;
  title: string;
  caption: string;
  description: string;
  memoryDate: string;
  imagePath: string;
  imageUrl: string | null;
  sortOrder: number;
  isPublished: boolean;
  updatedAt?: string | null;
  isPlaceholder?: boolean;
}

export interface LoveReasonItem {
  id: string;
  reasonNumber: number;
  title: string;
  message: string;
  isPublished: boolean;
  updatedAt?: string | null;
  isPlaceholder?: boolean;
}

export interface StoryContentBundle {
  timeline: TimelineEventItem[];
  memories: MemoryItem[];
  reasons: LoveReasonItem[];
  quiz: QuizContent | null;
  quizError: string | null;
  publishedQuiz?: QuizContent | null;
  staticChapters?: StaticChapterContentBundle;
  staticChapterDrafts?: StaticChapterContentBundle;
  staticChapterMeta?: StaticChapterMetaBundle;
  plannedChapters?: PlannedChapterContentBundle;
  plannedChapterDrafts?: PlannedChapterContentBundle;
  plannedChapterMeta?: PlannedChapterMetaBundle;
}
