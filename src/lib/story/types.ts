import type { QuizContent } from "@/lib/adventures/types";

export interface TimelineEventItem {
  id: string;
  title: string;
  eventDate: string;
  description: string;
  imagePath: string | null;
  imageUrl: string | null;
  sortOrder: number;
  isPublished: boolean;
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
  isPlaceholder?: boolean;
}

export interface LoveReasonItem {
  id: string;
  reasonNumber: number;
  title: string;
  message: string;
  isPublished: boolean;
  isPlaceholder?: boolean;
}

export interface StoryContentBundle {
  timeline: TimelineEventItem[];
  memories: MemoryItem[];
  reasons: LoveReasonItem[];
  quiz: QuizContent | null;
  quizError: string | null;
}
