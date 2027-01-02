"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import {
  Activity,
  ArrowDown,
  ArrowUp,
  CalendarHeart,
  Check,
  Compass,
  Eye,
  Image as ImageIcon,
  Layers,
  LayoutDashboard,
  Plus,
  Save,
  ShieldCheck,
  Trash2,
  Upload,
} from "lucide-react";
import { LogoutButton } from "@/components/auth/LogoutButton";
import { GlassCard } from "@/components/design-system/GlassCard";
import { OwnerActivityHistory } from "@/components/owner/OwnerActivityHistory";
import { OwnerChapterManager } from "@/components/owner/OwnerChapterManager";
import { OwnerDashboardSummary } from "@/components/owner/OwnerDashboardSummary";
import { OwnerDesignStudio } from "@/components/owner/OwnerDesignStudio";
import {
  OwnerBirthdayReadiness,
  OwnerMediaLibrary,
  OwnerSystemHealth,
} from "@/components/owner/OwnerOperationsPanels";
import { OwnerPreviewStudio } from "@/components/owner/OwnerPreviewStudio";
import { OwnerFeedbackInbox } from "@/components/owner/OwnerFeedbackInbox";
import { OwnerPlannedChapterEditor } from "@/components/owner/OwnerPlannedChapterEditor";
import { OwnerGlobalSearch } from "@/components/owner/OwnerGlobalSearch";
import { OwnerJourneySimulator } from "@/components/owner/OwnerJourneySimulator";
import { OwnerPublishingCommandCentre } from "@/components/owner/OwnerPublishingCommandCentre";
import { OwnerQualityChecker } from "@/components/owner/OwnerQualityChecker";
import { OwnerReleaseChecklist } from "@/components/owner/OwnerReleaseChecklist";
import { OwnerVisualQaLab } from "@/components/owner/OwnerVisualQaLab";
import { OwnerWorkspacePanel } from "@/components/owner/OwnerWorkspacePanel";
import { OwnerQuizEditor } from "@/components/owner/OwnerQuizEditor";
import { OwnerStaticChapterEditor } from "@/components/owner/OwnerStaticChapterEditor";
import { APP_ROUTES } from "@/lib/auth/constants";
import type { ChapterDestinationSlug } from "@/lib/garden/types";
import {
  OWNER_CHAPTER_REGISTRY,
  type CmsEditorWorkspace,
  type OwnerActivityEntry,
} from "@/lib/owner/chapter-registry";
import {
  isCmsManagedChapterSlug,
  type CmsManagedChapterSlug,
} from "@/lib/owner/chapter-schemas";
import {
  isPlannedEditableSlug,
  type AnyPlannedChapterPayload,
  type PlannedEditableSlug,
} from "@/lib/owner/planned-chapter-schemas";
import {
  PHOTO_ACCEPT_ATTRIBUTE,
  PHOTO_SIGNATURE_BYTES,
  validatePhotoBytes,
  type PhotoMimeType,
} from "@/lib/media/validate";
import type {
  LoveReasonItem,
  MemoryItem,
  StoryContentBundle,
  TimelineEventItem,
} from "@/lib/story/types";

type StudioTab =
  | "dashboard"
  | "global-search"
  | "workspace-prefs"
  | "chapters"
  | "design-studio"
  | "timeline"
  | "memories"
  | "reasons"
  | "quiz"
  | "static-chapter"
  | "publishing-command"
  | "release-checklist"
  | "preview"
  | "visual-qa-lab"
  | "journey-simulator"
  | "feedback-inbox"
  | "media-library"
  | "system-health"
  | "activity-history"
  | "quality-checker"
  | "birthday-readiness";
type MediaFolder = "timeline" | "memories";

type ConfirmUploadResult =
  | { ok: true; path: string; signedUrl: string | null }
  | { ok: false; retryable: boolean; message: string };

interface OwnerStudioProps {
  initialContent: StoryContentBundle;
  ownerEmail: string | null;
  ownerName?: string | null;
}

function PhotoUploadProgress({
  value,
  onCancel,
}: {
  value: number;
  onCancel: () => void;
}) {
  return (
    <div className="mt-2 flex items-center gap-3">
      <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-blush-100">
        <div
          className="h-full rounded-full bg-rose-400 transition-[width] duration-200"
          style={{ width: `${value}%` }}
        />
      </div>
      <span className="text-[10px] font-medium tabular-nums text-ink-500">
        {value}%
      </span>
      {value < 100 ? (
        <button
          type="button"
          onClick={onCancel}
          className="cursor-pointer text-[10px] font-medium text-rose-600 hover:underline"
        >
          Cancel
        </button>
      ) : null}
    </div>
  );
}

export function OwnerStudio({
  initialContent,
  ownerEmail,
  ownerName,
}: OwnerStudioProps) {
  const [activeTab, setActiveTab] = useState<StudioTab>("dashboard");
  const [quizDirty, setQuizDirty] = useState(false);
  const [staticChapterSlug, setStaticChapterSlug] = useState<
    CmsManagedChapterSlug | PlannedEditableSlug | null
  >(null);
  const [recentChapters, setRecentChapters] = useState<string[]>([]);
  const [plannedChapters, setPlannedChapters] = useState(
    initialContent.plannedChapters,
  );
  const [plannedChapterDrafts, setPlannedChapterDrafts] = useState(
    initialContent.plannedChapterDrafts,
  );
  const [plannedChapterMeta, setPlannedChapterMeta] = useState(
    initialContent.plannedChapterMeta,
  );
  const [staticChapterDirty, setStaticChapterDirty] = useState(false);
  const [previewTarget, setPreviewTarget] =
    useState<ChapterDestinationSlug | null>(null);

  const canLeaveCurrentTab = (nextTab: StudioTab) => {
    if (
      activeTab === "quiz" &&
      nextTab !== "quiz" &&
      quizDirty &&
      !window.confirm("You have unsaved quiz changes. Leave without saving?")
    ) {
      return false;
    }
    if (
      activeTab === "static-chapter" &&
      nextTab !== "static-chapter" &&
      staticChapterDirty &&
      !window.confirm("You have unsaved chapter changes. Leave without saving?")
    ) {
      return false;
    }
    return true;
  };

  const openEditorWorkspace = (workspace: CmsEditorWorkspace) => {
    setRecentChapters((prev) =>
      [workspace, ...prev.filter((w) => w !== workspace)].slice(0, 6),
    );
    if (isCmsManagedChapterSlug(workspace) || isPlannedEditableSlug(workspace)) {
      if (!canLeaveCurrentTab("static-chapter")) return;
      setStaticChapterSlug(workspace);
      setActiveTab("static-chapter");
      setStatusMessage(null);
    }
  };
  const [hasPublishedQuiz, setHasPublishedQuiz] = useState(false);
  const [liveQuizDraft, setLiveQuizDraft] = useState(initialContent.quiz);
  const [livePublishedQuiz, setLivePublishedQuiz] = useState(
    initialContent.publishedQuiz ?? null,
  );
  const [sessionActivity, setSessionActivity] = useState<OwnerActivityEntry[]>(
    [],
  );
  const [navOpen, setNavOpen] = useState(false);

  const refreshQuizState = async () => {
    try {
      const res = await fetch("/api/owner/quiz/draft");
      const data = (await res.json().catch(() => null)) as {
        ok?: boolean;
        draft?: StoryContentBundle["quiz"];
        published?: StoryContentBundle["quiz"];
        hasPublishedVersion?: boolean;
      } | null;
      if (res.ok && data?.ok) {
        setHasPublishedQuiz(Boolean(data.hasPublishedVersion));
        if (data.draft !== undefined) {
          setLiveQuizDraft(data.draft);
        }
        // Strictly use the independently loaded published version — never fall back to draft.
        setLivePublishedQuiz(data.published ?? null);
      }
    } catch {
      // Preserve previous confirmed state on transient network failure.
    }
  };

  useEffect(() => {
    let active = true;
    fetch("/api/owner/quiz/draft")
      .then(async (res) => {
        const data = (await res.json().catch(() => null)) as {
          ok?: boolean;
          draft?: StoryContentBundle["quiz"];
          published?: StoryContentBundle["quiz"];
          hasPublishedVersion?: boolean;
        } | null;
        if (active && res.ok && data?.ok) {
          setHasPublishedQuiz(Boolean(data.hasPublishedVersion));
          if (data.draft !== undefined) {
            setLiveQuizDraft(data.draft);
          }
          setLivePublishedQuiz(data.published ?? null);
        }
      })
      .catch(() => {
        // Non-blocking status sync
      });
    return () => {
      active = false;
    };
  }, []);

  const recordActivity = (area: string, action: string, detail = "") => {
    setSessionActivity((prev) => [
      {
        id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
        timestamp: new Date().toISOString(),
        area,
        action,
        detail,
      },
      ...prev.slice(0, 29),
    ]);
  };
  const [timeline, setTimeline] = useState<TimelineEventItem[]>(
    initialContent.timeline,
  );
  const [memories, setMemories] = useState<MemoryItem[]>(
    initialContent.memories,
  );
  const [reasons, setReasons] = useState<LoveReasonItem[]>(
    initialContent.reasons,
  );
  const [staticChapters, setStaticChapters] = useState(
    initialContent.staticChapters,
  );
  const [staticChapterDrafts, setStaticChapterDrafts] = useState(
    initialContent.staticChapterDrafts,
  );
  const [staticChapterMeta, setStaticChapterMeta] = useState(
    initialContent.staticChapterMeta,
  );
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  // Synchronous lock. React state updates are not visible to a second
  // change event that starts in the same tick, so a ref guards the upload.
  const uploadLockRef = useRef(false);
  const [uploadProgress, setUploadProgress] = useState<number | null>(null);
  const uploadXhrRef = useRef<XMLHttpRequest | null>(null);
  const uploadCancelledRef = useRef(false);
  // Kept after a temporary confirm failure so the same token can be retried
  // without uploading the photo again.
  const [pendingConfirm, setPendingConfirm] = useState<{
    token: string;
    folder: MediaFolder;
  } | null>(null);

  // Timeline form state
  const [editingTimelineId, setEditingTimelineId] = useState<string | null>(
    null,
  );
  const [tlTitle, setTlTitle] = useState("");
  const [tlDate, setTlDate] = useState("");
  const [tlDesc, setTlDesc] = useState("");
  const [tlImagePath, setTlImagePath] = useState<string | null>(null);
  const [tlImageUrl, setTlImageUrl] = useState<string | null>(null);
  const [tlOrder, setTlOrder] = useState(0);
  const [tlPublished, setTlPublished] = useState(false);

  // Memory form state
  const [editingMemoryId, setEditingMemoryId] = useState<string | null>(null);
  const [memTitle, setMemTitle] = useState("");
  const [memDate, setMemDate] = useState("");
  const [memCaption, setMemCaption] = useState("");
  const [memDesc, setMemDesc] = useState("");
  const [memImagePath, setMemImagePath] = useState("");
  const [memImageUrl, setMemImageUrl] = useState<string | null>(null);
  const [memOrder, setMemOrder] = useState(0);
  const [memPublished, setMemPublished] = useState(false);

  // Reason editor state (slot 1..10)
  const [selectedReasonNum, setSelectedReasonNum] = useState(1);
  const initialReason1 = initialContent.reasons.find(
    (r) => r.reasonNumber === 1,
  );
  const [reasonTitle, setReasonTitle] = useState(initialReason1?.title ?? "");
  const [reasonMessage, setReasonMessage] = useState(
    initialReason1?.message ?? "",
  );
  const [reasonPublished, setReasonPublished] = useState(
    initialReason1?.isPublished ?? false,
  );
  const [reasonErrors, setReasonErrors] = useState<{
    title?: string;
    message?: string;
  }>({});
  const [reasonAction, setReasonAction] = useState<
    "save" | "delete" | "swap" | null
  >(null);
  const [confirmDeleteReason, setConfirmDeleteReason] = useState(false);

  // Preview state


  const notify = (msg: string) => {
    setStatusMessage(msg);
  };

  async function pickPhoto(
    file: File,
    folder: "timeline" | "memories",
  ): Promise<{ path: string; signedUrl: string | null } | null> {
    // Take the lock before any await, so two quick picks cannot overlap.
    if (uploadLockRef.current) return null;
    uploadLockRef.current = true;
    setBusy(true);
    setStatusMessage(null);
    setPendingConfirm(null);
    setUploadProgress(0);

    try {
      const head = new Uint8Array(
        await file.slice(0, PHOTO_SIGNATURE_BYTES).arrayBuffer(),
      );
      const check = validatePhotoBytes({
        bytes: head,
        size: file.size,
        declaredType: file.type,
      });

      if (!check.ok) {
        notify(check.message);
        return null;
      }

      // Use the type detected from the bytes, not the browser label, so the
      // server path and stored type always match the real image.
      return await uploadPhoto(file, folder, check.mimeType);
    } finally {
      uploadLockRef.current = false;
      setUploadProgress(null);
      uploadXhrRef.current = null;
      setBusy(false);
    }
  }

  /**
   * Direct upload: ask for a signed URL and token, send bytes to storage with
   * XHR (so progress works), then confirm the stored bytes on the server.
   * The old photo and its saved path stay until this returns a new path.
   * The multipart route stays as an unused fallback; we do not retry through it.
   */
  async function uploadPhoto(
    file: File,
    folder: "timeline" | "memories",
    contentType: PhotoMimeType,
  ): Promise<{ path: string; signedUrl: string | null } | null> {
    uploadCancelledRef.current = false;

    const target = await requestUploadUrl(file, folder, contentType);
    if (!target) return null;

    // Cancel can arrive while the upload URL request is still running.
    if (uploadCancelledRef.current) {
      await discardUpload(target.token);
      notify("Photo upload cancelled.");
      return null;
    }

    try {
      await putFileToSignedUrl(target.signedUrl, file, contentType);
    } catch {
      await discardUpload(target.token);
      notify(
        uploadCancelledRef.current
          ? "Photo upload cancelled."
          : "Unable to upload the photo right now. Check your connection and try again.",
      );
      return null;
    }

    const confirmed = await confirmUpload(target.token);
    if (confirmed.ok) {
      return { path: confirmed.path, signedUrl: confirmed.signedUrl };
    }

    if (confirmed.retryable) {
      // Keep the token. The user can retry the check without a new upload.
      setPendingConfirm({ token: target.token, folder });
      notify(
        "The photo uploaded but could not be checked. Use Retry to check it again.",
      );
    } else {
      // A definite rejection. The confirm route already removed bad content.
      notify(confirmed.message);
    }
    return null;
  }

  const cancelUpload = () => {
    uploadCancelledRef.current = true;
    uploadXhrRef.current?.abort();
  };

  async function requestUploadUrl(
    file: File,
    folder: "timeline" | "memories",
    contentType: PhotoMimeType,
  ): Promise<{ signedUrl: string; token: string } | null> {
    try {
      const res = await fetch("/api/owner/media/upload-url", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          folder,
          contentType,
          size: file.size,
        }),
      });
      const data = (await res.json().catch(() => null)) as {
        ok?: boolean;
        signedUrl?: string;
        token?: string;
        error?: string;
      } | null;

      if (!res.ok || !data?.ok || !data.signedUrl || !data.token) {
        notify(data?.error ?? "Could not start the photo upload.");
        return null;
      }

      return { signedUrl: data.signedUrl, token: data.token };
    } catch {
      notify(
        "Unable to upload the photo right now. Check your connection and try again.",
      );
      return null;
    }
  }

  function putFileToSignedUrl(
    signedUrl: string,
    file: File,
    contentType: PhotoMimeType,
  ): Promise<void> {
    return new Promise((resolve, reject) => {
      const xhr = new XMLHttpRequest();
      uploadXhrRef.current = xhr;
      xhr.open("PUT", signedUrl);
      xhr.setRequestHeader("Content-Type", contentType);
      // Never overwrite an existing object.
      xhr.setRequestHeader("x-upsert", "false");

      xhr.upload.onprogress = (event) => {
        if (!event.lengthComputable || event.total <= 0) return;
        setUploadProgress(
          Math.min(99, Math.round((event.loaded / event.total) * 100)),
        );
      };

      xhr.onload = () => {
        uploadXhrRef.current = null;
        if (xhr.status >= 200 && xhr.status < 300) {
          setUploadProgress(100);
          resolve();
          return;
        }
        reject(new Error("The storage upload failed."));
      };
      xhr.onerror = () => {
        uploadXhrRef.current = null;
        reject(new Error("The storage upload failed."));
      };
      xhr.onabort = () => {
        uploadXhrRef.current = null;
        reject(new Error("cancelled"));
      };

      xhr.send(file);
    });
  }

  async function confirmUpload(token: string): Promise<ConfirmUploadResult> {
    try {
      const res = await fetch("/api/owner/media/confirm", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ token }),
      });
      const data = (await res.json().catch(() => null)) as {
        ok?: boolean;
        path?: string;
        signedUrl?: string | null;
        error?: string;
      } | null;

      if (res.ok && data?.ok && data.path) {
        return {
          ok: true,
          path: data.path,
          signedUrl: data.signedUrl ?? null,
        };
      }

      return {
        ok: false,
        retryable:
          res.status === 429 || res.status === 503 || res.status >= 500,
        message: data?.error ?? "Could not confirm the uploaded photo.",
      };
    } catch {
      return {
        ok: false,
        retryable: true,
        message:
          "Unable to confirm the photo right now. Check your connection and try again.",
      };
    }
  }

  const handleRetryConfirmation = async () => {
    if (!pendingConfirm || busy || uploadLockRef.current) return;
    uploadLockRef.current = true;
    setBusy(true);
    setStatusMessage(null);

    try {
      const confirmed = await confirmUpload(pendingConfirm.token);
      if (confirmed.ok) {
        if (pendingConfirm.folder === "timeline") {
          setTlImagePath(confirmed.path);
          setTlImageUrl(confirmed.signedUrl);
        } else {
          setMemImagePath(confirmed.path);
          setMemImageUrl(confirmed.signedUrl);
        }
        setPendingConfirm(null);
        notify("Photo checked. Save the entry to keep it.");
        return;
      }

      notify(confirmed.message);
      if (!confirmed.retryable) {
        setPendingConfirm(null);
      }
    } finally {
      uploadLockRef.current = false;
      setBusy(false);
    }
  };

  async function discardUpload(token: string): Promise<void> {
    try {
      await fetch("/api/owner/media/cleanup", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ token }),
      });
    } catch {
      // Best effort. An unused object stays until a later cleanup task.
    }
  }

  // --- Timeline handlers ---
  const resetTimelineForm = () => {
    setEditingTimelineId(null);
    setTlTitle("");
    setTlDate("");
    setTlDesc("");
    setTlImagePath(null);
    setTlImageUrl(null);
    setTlOrder(timeline.length);
    setTlPublished(false);
  };

  const handleSaveTimeline = async (publishOverride?: boolean) => {
    if (busy) return;
    setBusy(true);
    setStatusMessage(null);
    const isPublished =
      typeof publishOverride === "boolean" ? publishOverride : tlPublished;

    try {
      const method = editingTimelineId ? "PATCH" : "POST";
      const editingItem = editingTimelineId
        ? timeline.find((i) => i.id === editingTimelineId)
        : undefined;
      const res = await fetch("/api/owner/timeline", {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          id: editingTimelineId,
          expectedUpdatedAt: editingItem?.updatedAt ?? null,
          title: tlTitle,
          eventDate: tlDate,
          description: tlDesc,
          imagePath: tlImagePath,
          sortOrder: tlOrder,
          isPublished,
        }),
      });
      const data = (await res.json().catch(() => null)) as {
        ok?: boolean;
        item?: TimelineEventItem;
        error?: string;
      } | null;

      if (!res.ok || !data?.ok || !data.item) {
        notify(data?.error ?? "Could not save timeline event.");
        return;
      }

      const saved = data.item;
      setTimeline((prev) => {
        const exists = prev.some((i) => i.id === saved.id);
        const next = exists
          ? prev.map((i) => (i.id === saved.id ? saved : i))
          : [...prev, saved];
        return [...next].sort((a, b) => a.sortOrder - b.sortOrder);
      });
      resetTimelineForm();
      notify(
        saved.isPublished
          ? "Timeline milestone published."
          : "Timeline draft saved.",
      );
    } catch {
      notify(
        "Unable to save the milestone right now. Check your connection and try again.",
      );
    } finally {
      setBusy(false);
    }
  };

  const handleDeleteTimeline = async (id: string) => {
    if (busy) return;
    if (
      !window.confirm(
        "Delete this milestone? Its photo will also be removed. This cannot be undone.",
      )
    ) {
      return;
    }
    setBusy(true);
    try {
      const res = await fetch("/api/owner/timeline", {
        method: "DELETE",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id }),
      });
      const data = (await res.json().catch(() => null)) as {
        ok?: boolean;
        error?: string;
      } | null;

      if (!res.ok || !data?.ok) {
        notify(data?.error ?? "Could not delete this milestone.");
        return;
      }

      setTimeline((prev) => prev.filter((i) => i.id !== id));
      if (editingTimelineId === id) resetTimelineForm();
      notify("Timeline milestone deleted.");
    } catch {
      notify(
        "Unable to delete the milestone right now. Check your connection and try again.",
      );
    } finally {
      setBusy(false);
    }
  };

  // --- Memory handlers ---
  const resetMemoryForm = () => {
    setEditingMemoryId(null);
    setMemTitle("");
    setMemDate("");
    setMemCaption("");
    setMemDesc("");
    setMemImagePath("");
    setMemImageUrl(null);
    setMemOrder(memories.length);
    setMemPublished(false);
  };

  const handleSaveMemory = async (publishOverride?: boolean) => {
    if (busy) return;
    setBusy(true);
    setStatusMessage(null);
    const isPublished =
      typeof publishOverride === "boolean" ? publishOverride : memPublished;

    try {
      const method = editingMemoryId ? "PATCH" : "POST";
      const editingItem = editingMemoryId
        ? memories.find((i) => i.id === editingMemoryId)
        : undefined;
      const res = await fetch("/api/owner/memories", {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          id: editingMemoryId,
          expectedUpdatedAt: editingItem?.updatedAt ?? null,
          title: memTitle,
          memoryDate: memDate,
          caption: memCaption,
          description: memDesc,
          imagePath: memImagePath,
          sortOrder: memOrder,
          isPublished,
        }),
      });
      const data = (await res.json().catch(() => null)) as {
        ok?: boolean;
        item?: MemoryItem;
        error?: string;
      } | null;

      if (!res.ok || !data?.ok || !data.item) {
        notify(data?.error ?? "Could not save memory.");
        return;
      }

      const saved = data.item;
      setMemories((prev) => {
        const exists = prev.some((i) => i.id === saved.id);
        const next = exists
          ? prev.map((i) => (i.id === saved.id ? saved : i))
          : [...prev, saved];
        return [...next].sort((a, b) => a.sortOrder - b.sortOrder);
      });
      resetMemoryForm();
      notify(saved.isPublished ? "Memory published." : "Memory draft saved.");
    } catch {
      notify(
        "Unable to save the memory right now. Check your connection and try again.",
      );
    } finally {
      setBusy(false);
    }
  };

  const handleDeleteMemory = async (id: string) => {
    if (busy) return;
    if (
      !window.confirm(
        "Delete this memory? Its photograph will also be removed. This cannot be undone.",
      )
    ) {
      return;
    }
    setBusy(true);
    try {
      const res = await fetch("/api/owner/memories", {
        method: "DELETE",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id }),
      });
      const data = (await res.json().catch(() => null)) as {
        ok?: boolean;
        error?: string;
      } | null;

      if (!res.ok || !data?.ok) {
        notify(data?.error ?? "Could not delete this memory.");
        return;
      }

      setMemories((prev) => prev.filter((i) => i.id !== id));
      if (editingMemoryId === id) resetMemoryForm();
      notify("Memory removed.");
    } catch {
      notify(
        "Unable to delete the memory right now. Check your connection and try again.",
      );
    } finally {
      setBusy(false);
    }
  };

  // --- Ten Reasons handlers ---
  const selectReasonSlot = (num: number, list: LoveReasonItem[] = reasons) => {
    setSelectedReasonNum(num);
    const found = list.find((r) => r.reasonNumber === num);
    setReasonTitle(found?.title ?? "");
    setReasonMessage(found?.message ?? "");
    setReasonPublished(found?.isPublished ?? false);
    setReasonErrors({});
    setConfirmDeleteReason(false);
  };

  const handleNewReason = () => {
    const emptySlot = Array.from({ length: 10 }, (_, idx) => idx + 1).find(
      (num) => !reasons.some((r) => r.reasonNumber === num),
    );
    if (!emptySlot) {
      notify("All ten slots are filled. Edit a slot or delete one first.");
      return;
    }
    setStatusMessage(null);
    selectReasonSlot(emptySlot);
  };

  const handleSaveReason = async (publishOverride?: boolean) => {
    if (busy) return;

    const title = reasonTitle.trim();
    const message = reasonMessage.trim();
    const errors: { title?: string; message?: string } = {};
    if (!title) {
      errors.title = "Add a short heading.";
    } else if (title.length > 120) {
      errors.title = "Keep the heading to 120 characters or fewer.";
    }
    if (!message) {
      errors.message = "Write the love note message.";
    } else if (message.length > 2000) {
      errors.message = "Keep the message to 2000 characters or fewer.";
    }
    setReasonErrors(errors);
    if (Object.keys(errors).length > 0) {
      notify("Please fix the highlighted fields.");
      return;
    }

    setBusy(true);
    setReasonAction("save");
    setStatusMessage(null);
    const isPublished =
      typeof publishOverride === "boolean" ? publishOverride : reasonPublished;

    try {
      const existingReason = reasons.find(
        (r) => r.reasonNumber === selectedReasonNum,
      );
      const res = await fetch("/api/owner/reasons", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          reasonNumber: selectedReasonNum,
          expectedUpdatedAt: existingReason?.updatedAt ?? null,
          title,
          message,
          isPublished,
        }),
      });
      const data = (await res.json().catch(() => null)) as {
        ok?: boolean;
        item?: LoveReasonItem;
        error?: string;
      } | null;

      if (!res.ok || !data?.ok || !data.item) {
        notify(data?.error ?? "Could not save reason.");
        return;
      }

      const saved = data.item;
      setReasons((prev) => {
        const filtered = prev.filter(
          (r) => r.reasonNumber !== saved.reasonNumber,
        );
        return [...filtered, saved].sort(
          (a, b) => a.reasonNumber - b.reasonNumber,
        );
      });
      setReasonTitle(saved.title);
      setReasonMessage(saved.message);
      setReasonPublished(saved.isPublished);
      setReasonErrors({});
      notify(
        saved.isPublished
          ? `Reason ${saved.reasonNumber} published.`
          : `Reason ${saved.reasonNumber} saved as draft.`,
      );
    } catch {
      notify(
        "Unable to save the reason right now. Check your connection and try again.",
      );
    } finally {
      setBusy(false);
      setReasonAction(null);
    }
  };

  const handleSwapReason = async (fromNum: number, toNum: number) => {
    if (busy || toNum < 1 || toNum > 10) return;
    setBusy(true);
    setReasonAction("swap");
    setStatusMessage(null);
    try {
      const res = await fetch("/api/owner/reasons", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ fromNumber: fromNum, toNumber: toNum }),
      });
      const data = (await res.json().catch(() => null)) as {
        ok?: boolean;
        error?: string;
      } | null;
      if (!res.ok || !data?.ok) {
        notify(data?.error ?? "Could not reorder reason.");
        return;
      }

      const a = reasons.find((r) => r.reasonNumber === fromNum);
      const b = reasons.find((r) => r.reasonNumber === toNum);
      if (!a) return;
      const others = reasons.filter(
        (r) => r.reasonNumber !== fromNum && r.reasonNumber !== toNum,
      );
      const updated: LoveReasonItem[] = [
        ...others,
        { ...a, reasonNumber: toNum },
        ...(b ? [{ ...b, reasonNumber: fromNum }] : []),
      ].sort((x, y) => x.reasonNumber - y.reasonNumber);

      setReasons(updated);
      selectReasonSlot(toNum, updated);
      notify(`Moved reason to slot ${toNum}.`);
    } catch {
      notify(
        "Unable to reorder the reason right now. Check your connection and try again.",
      );
    } finally {
      setBusy(false);
      setReasonAction(null);
    }
  };

  const handleDeleteReason = async (reasonNumber: number) => {
    if (busy) return;
    setConfirmDeleteReason(false);
    setBusy(true);
    setReasonAction("delete");
    setStatusMessage(null);
    try {
      const target = reasons.find((r) => r.reasonNumber === reasonNumber);
      const res = await fetch("/api/owner/reasons", {
        method: "DELETE",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          reasonNumber,
          expectedUpdatedAt: target?.updatedAt ?? null,
        }),
      });
      const data = (await res.json().catch(() => null)) as {
        ok?: boolean;
        error?: string;
      } | null;

      if (!res.ok || !data?.ok) {
        notify(data?.error ?? "Could not delete this reason.");
        return;
      }

      const remaining = reasons.filter((r) => r.reasonNumber !== reasonNumber);
      setReasons(remaining);
      selectReasonSlot(reasonNumber, remaining);
      notify(`Reason ${reasonNumber} deleted.`);
    } catch {
      notify(
        "Unable to delete the reason right now. Check your connection and try again.",
      );
    } finally {
      setBusy(false);
      setReasonAction(null);
    }
  };

  const existingReason = reasons.find(
    (r) => r.reasonNumber === selectedReasonNum,
  );

  type NavSectionId =
    | "overview"
    | "chapters-design"
    | "content-studio"
    | "media-library"
    | "guest-birthday"
    | "system-audit";

  const activeSection: NavSectionId =
    activeTab === "dashboard" ||
    activeTab === "global-search" ||
    activeTab === "workspace-prefs"
      ? "overview"
      : activeTab === "chapters" || activeTab === "design-studio"
        ? "chapters-design"
        : activeTab === "timeline" ||
            activeTab === "memories" ||
            activeTab === "reasons" ||
            activeTab === "quiz" ||
            activeTab === "static-chapter" ||
            activeTab === "publishing-command" ||
            activeTab === "release-checklist"
          ? "content-studio"
          : activeTab === "media-library"
            ? "media-library"
            : activeTab === "preview" ||
                activeTab === "visual-qa-lab" ||
                activeTab === "birthday-readiness" ||
                activeTab === "journey-simulator" ||
                activeTab === "feedback-inbox"
              ? "guest-birthday"
              : "system-audit";

  const primarySections: Array<{
    id: NavSectionId;
    label: string;
    defaultTab: StudioTab;
    icon: typeof LayoutDashboard;
  }> = [
    { id: "overview", label: "Overview", defaultTab: "dashboard", icon: LayoutDashboard },
    { id: "chapters-design", label: "Chapters & Design", defaultTab: "chapters", icon: Layers },
    { id: "content-studio", label: "Content Studio", defaultTab: "timeline", icon: CalendarHeart },
    { id: "media-library", label: "Media Library", defaultTab: "media-library", icon: ImageIcon },
    { id: "guest-birthday", label: "Guest & Birthday Preview", defaultTab: "preview", icon: Eye },
    { id: "system-audit", label: "System & Audit", defaultTab: "system-health", icon: Activity },
  ];

  const switchTab = (nextTab: StudioTab) => {
    if (!canLeaveCurrentTab(nextTab)) return;
    setActiveTab(nextTab);
    setStatusMessage(null);
    setNavOpen(false);
  };

  const renderNavigation = () => (
    <div className="space-y-2">
      <p className="mb-2 px-1 text-[11px] font-semibold uppercase tracking-[0.2em] text-rose-500/80">
        Control Centre
      </p>
      {primarySections.map((section) => {
        const Icon = section.icon;
        const active = activeSection === section.id;
        return (
          <button
            key={section.id}
            type="button"
            onClick={() => switchTab(section.defaultTab)}
            className={`flex min-h-[44px] w-full cursor-pointer items-center gap-3 rounded-2xl px-3 py-2 text-left text-sm font-medium transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-rose-400/60 ${
              active
                ? "border border-rose-400/50 bg-white text-rose-600 shadow-sm"
                : "border border-transparent bg-white/45 text-ink-700 hover:bg-white/80"
            }`}
          >
            <Icon className="h-4 w-4 shrink-0" />
            <span className="min-w-0 flex-1">{section.label}</span>
          </button>
        );
      })}
    </div>
  );

  const liveStoryContent: StoryContentBundle = {
    timeline,
    memories,
    reasons,
    quiz: liveQuizDraft,
    quizError: initialContent.quizError,
    publishedQuiz: livePublishedQuiz,
    staticChapters,
    staticChapterDrafts,
    staticChapterMeta,
    plannedChapters,
    plannedChapterDrafts,
    plannedChapterMeta,
  };

  const handlePlannedChapterSync = useCallback(
    (
      slug: PlannedEditableSlug,
      draft: AnyPlannedChapterPayload,
      published: AnyPlannedChapterPayload | null,
    ) => {
      setPlannedChapterDrafts((prev) =>
        prev ? { ...prev, [slug]: draft } : prev,
      );
      if (published) {
        setPlannedChapters((prev) =>
          prev ? { ...prev, [slug]: published } : prev,
        );
      }
      setPlannedChapterMeta((prev) =>
        prev
          ? {
              ...prev,
              [slug]: {
                state: published ? "published" : "draft-only",
                draftVersion: (prev[slug]?.draftVersion ?? 0) + 1,
                publishedVersion: published
                  ? (prev[slug]?.publishedVersion ?? 1)
                  : null,
                isSampleContent: published
                  ? published.isSampleContent
                  : draft.isSampleContent,
              },
            }
          : prev,
      );
    },
    [],
  );

  const handleStaticChapterSync = useCallback(
    (
      slug: CmsManagedChapterSlug,
      draft: unknown,
      published: unknown | null,
    ) => {
      setStaticChapterDrafts((prev) =>
        prev ? { ...prev, [slug]: draft } : prev,
      );
      if (published) {
        setStaticChapters((prev) =>
          prev ? { ...prev, [slug]: published } : prev,
        );
        setStaticChapterMeta((prev) =>
          prev
            ? {
                ...prev,
                [slug]: {
                  state: "published",
                  version: prev[slug]?.version ?? 1,
                  isSampleContent: false,
                  error: null,
                },
              }
            : prev,
        );
      }
    },
    [],
  );

  return (
    <div className="relative z-10 mx-auto flex min-h-dvh w-full max-w-6xl flex-col overflow-x-hidden px-4 py-6 sm:px-8 sm:py-8">
      {/* Studio Header */}
      <header className="silk-panel mb-6 flex flex-wrap items-center justify-between gap-4 rounded-[1.75rem] px-5 py-4 sm:px-7">
        <div className="flex min-w-0 items-center gap-3.5">
          <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl border border-rose-400/25 bg-cream-50 text-rose-500 shadow-[0_10px_24px_-12px_rgba(196,84,120,0.35)]">
            <ShieldCheck className="h-5 w-5" />
          </div>
          <div className="min-w-0">
            <p className="text-[11px] font-semibold uppercase tracking-[0.24em] text-rose-500/85">
              Owner Content Studio
            </p>
            <h1 className="break-words font-display text-2xl font-medium tracking-tight text-ink-900 sm:text-3xl">
              {ownerName ?? ownerEmail ?? "Verified Owner"}
            </h1>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <Link
            href={APP_ROUTES.garden}
            className="inline-flex min-h-[44px] items-center gap-2 rounded-full bg-gradient-to-r from-rose-500 via-rose-400 to-warm-300 px-5 py-2 text-sm font-medium text-cream-50 shadow-[0_12px_28px_-10px_rgba(196,84,120,0.48)] transition hover:brightness-105 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-rose-400/70"
          >
            <Compass className="h-4 w-4" />
            Open Garden
          </Link>
          <LogoutButton
            scope="owner"
            label="Sign Out"
            redirectTo={APP_ROUTES.ownerLogin}
          />
        </div>
      </header>

      {/* Grouped navigation */}
      <div className="mb-6 lg:hidden">
        <button
          type="button"
          onClick={() => setNavOpen((value) => !value)}
          aria-expanded={navOpen}
          className="silk-panel inline-flex min-h-[44px] w-full cursor-pointer items-center justify-between rounded-2xl px-4 py-3 text-sm font-semibold text-ink-900"
        >
          Workspaces
          <span className="text-xs font-medium text-rose-500">
            {navOpen ? "Hide" : "Show"}
          </span>
        </button>
        {navOpen ? (
          <nav
            aria-label="Owner Studio Sections"
            className="silk-panel mt-3 space-y-5 rounded-3xl p-4"
          >
            {renderNavigation()}
          </nav>
        ) : null}
      </div>

      <div className="grid min-w-0 gap-6 lg:grid-cols-[280px_1fr]">
        <aside className="hidden min-w-0 lg:block">
          <div className="silk-panel sticky top-8 rounded-3xl p-4">
            <nav aria-label="Owner Studio Sections">{renderNavigation()}</nav>
          </div>
        </aside>
        <main className="min-w-0 space-y-6">
          {activeSection === "overview" ? (
            <div className="flex flex-wrap gap-2 rounded-2xl border border-rose-400/20 bg-white/75 p-2 shadow-sm">
              {(
                [
                  { id: "dashboard", label: "Dashboard" },
                  { id: "global-search", label: "Global Search" },
                  { id: "workspace-prefs", label: "Workspace" },
                ] as const
              ).map((sub) => (
                <button
                  key={sub.id}
                  type="button"
                  onClick={() => switchTab(sub.id)}
                  className={`min-h-[40px] cursor-pointer rounded-xl px-3.5 py-1.5 text-xs font-semibold transition ${
                    activeTab === sub.id
                      ? "bg-rose-500 text-cream-50 shadow-sm"
                      : "text-ink-700 hover:bg-blush-100/80"
                  }`}
                >
                  {sub.label}
                </button>
              ))}
            </div>
          ) : null}

          {activeSection === "chapters-design" ? (
            <div className="flex flex-wrap gap-2 rounded-2xl border border-rose-400/20 bg-white/75 p-2 shadow-sm">
              {(
                [
                  { id: "chapters", label: "Chapter Manager" },
                  { id: "design-studio", label: "Visual Design Studio" },
                ] as const
              ).map((sub) => (
                <button
                  key={sub.id}
                  type="button"
                  onClick={() => switchTab(sub.id)}
                  className={`min-h-[40px] cursor-pointer rounded-xl px-3.5 py-1.5 text-xs font-semibold transition ${
                    activeTab === sub.id
                      ? "bg-rose-500 text-cream-50 shadow-sm"
                      : "text-ink-700 hover:bg-blush-100/80"
                  }`}
                >
                  {sub.label}
                </button>
              ))}
            </div>
          ) : null}

          {activeSection === "content-studio" ? (
            <div className="flex flex-wrap gap-2 rounded-2xl border border-rose-400/20 bg-white/75 p-2 shadow-sm">
              {(
                [
                  { id: "timeline", label: "Timeline" },
                  { id: "memories", label: "Memories Gallery" },
                  { id: "reasons", label: "Ten Reasons" },
                  { id: "quiz", label: "Chapter 4 Quiz" },
                  { id: "publishing-command", label: "Publishing Command" },
                  { id: "release-checklist", label: "Release Checklist" },
                ] as const
              ).map((sub) => (
                <button
                  key={sub.id}
                  type="button"
                  onClick={() => switchTab(sub.id)}
                  className={`min-h-[40px] cursor-pointer rounded-xl px-3.5 py-1.5 text-xs font-semibold transition ${
                    activeTab === sub.id
                      ? "bg-rose-500 text-cream-50 shadow-sm"
                      : "text-ink-700 hover:bg-blush-100/80"
                  }`}
                >
                  {sub.label}
                </button>
              ))}
              {activeTab === "static-chapter" && staticChapterSlug ? (
                <span className="inline-flex min-h-[40px] items-center rounded-xl bg-rose-500 px-3.5 py-1.5 text-xs font-semibold text-cream-50">
                  Chapter: {staticChapterSlug}
                </span>
              ) : null}
              <select
                aria-label="Jump to chapter editor"
                value={
                  activeTab === "static-chapter" && staticChapterSlug
                    ? staticChapterSlug
                    : activeTab === "timeline" ||
                        activeTab === "memories" ||
                        activeTab === "reasons" ||
                        activeTab === "quiz"
                      ? activeTab
                      : ""
                }
                onChange={(e) => {
                  const val = e.target.value as CmsEditorWorkspace | "";
                  if (val) openEditorWorkspace(val);
                }}
                className="ml-auto min-h-[40px] rounded-xl border border-rose-400/25 bg-cream-50 px-3 py-1.5 text-xs font-semibold text-ink-900 focus:border-rose-400/60 focus:outline-none"
              >
                <option value="" disabled>
                  Jump to any chapter (1–17)…
                </option>
                {OWNER_CHAPTER_REGISTRY.filter(
                  (ch) => ch.editorWorkspace !== null,
                ).map((ch) => (
                  <option
                    key={ch.slug}
                    value={ch.editorWorkspace as CmsEditorWorkspace}
                  >
                    Ch {ch.order}: {ch.title}
                  </option>
                ))}
              </select>
            </div>
          ) : null}

          {activeSection === "guest-birthday" ? (
            <div className="flex flex-wrap gap-2 rounded-2xl border border-rose-400/20 bg-white/75 p-2 shadow-sm">
              {(
                [
                  { id: "preview", label: "Responsive & Guest Preview" },
                  { id: "visual-qa-lab", label: "Visual QA Lab" },
                  { id: "journey-simulator", label: "Journey Simulator" },
                  { id: "feedback-inbox", label: "Feedback Inbox" },
                  { id: "birthday-readiness", label: "Birthday Readiness" },
                ] as const
              ).map((sub) => (
                <button
                  key={sub.id}
                  type="button"
                  onClick={() => switchTab(sub.id)}
                  className={`min-h-[40px] cursor-pointer rounded-xl px-3.5 py-1.5 text-xs font-semibold transition ${
                    activeTab === sub.id
                      ? "bg-rose-500 text-cream-50 shadow-sm"
                      : "text-ink-700 hover:bg-blush-100/80"
                  }`}
                >
                  {sub.label}
                </button>
              ))}
            </div>
          ) : null}

          {activeSection === "system-audit" ? (
            <div className="flex flex-wrap gap-2 rounded-2xl border border-rose-400/20 bg-white/75 p-2 shadow-sm">
              {(
                [
                  { id: "system-health", label: "System Health" },
                  { id: "activity-history", label: "Activity History" },
                  { id: "quality-checker", label: "Quality Checker" },
                ] as const
              ).map((sub) => (
                <button
                  key={sub.id}
                  type="button"
                  onClick={() => switchTab(sub.id)}
                  className={`min-h-[40px] cursor-pointer rounded-xl px-3.5 py-1.5 text-xs font-semibold transition ${
                    activeTab === sub.id
                      ? "bg-rose-500 text-cream-50 shadow-sm"
                      : "text-ink-700 hover:bg-blush-100/80"
                  }`}
                >
                  {sub.label}
                </button>
              ))}
            </div>
          ) : null}

      {activeTab === "dashboard" ? (
        <OwnerDashboardSummary
          timeline={timeline}
          memories={memories}
          reasons={reasons}
          storyContent={liveStoryContent}
          hasPublishedQuiz={hasPublishedQuiz}
          recentActivity={sessionActivity}
          onOpenWorkspace={(workspace) => {
            setActiveTab(workspace as StudioTab);
            setStatusMessage(null);
          }}
        />
      ) : null}

      {activeTab === "chapters" ? (
        <OwnerChapterManager
          storyContent={liveStoryContent}
          hasPublishedQuiz={hasPublishedQuiz}
          onOpenEditor={openEditorWorkspace}
          onOpenPreview={(slug) => {
            if (!canLeaveCurrentTab("preview")) return;
            setPreviewTarget(slug);
            setActiveTab("preview");
            setStatusMessage(null);
          }}
        />
      ) : null}

      {statusMessage ? (
        <div
          role="status"
          className="mb-5 rounded-2xl border border-rose-400/25 bg-white/90 px-4 py-3 text-xs font-medium text-rose-600 shadow-sm"
        >
          {statusMessage}
        </div>
      ) : null}

      {pendingConfirm ? (
        <div
          role="status"
          className="mb-5 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-rose-400/25 bg-white/90 px-4 py-3 text-xs font-medium text-ink-700 shadow-sm"
        >
          <span>One photo is uploaded but not checked yet.</span>
          <button
            type="button"
            disabled={busy}
            onClick={handleRetryConfirmation}
            className="inline-flex cursor-pointer items-center gap-1.5 rounded-full border border-rose-400/35 bg-white px-4 py-2 text-xs font-semibold text-rose-600 transition hover:bg-cream-100 disabled:opacity-50"
          >
            <Check className="h-3.5 w-3.5" />
            Retry photo check
          </button>
        </div>
      ) : null}

      {/* TAB 1: TIMELINE */}
      {activeTab === "design-studio" ? <OwnerDesignStudio /> : null}
      {activeTab === "timeline" ? (
        <div className="grid gap-6 lg:grid-cols-5">
          <GlassCard variant="rose" className="p-6 lg:col-span-2">
            <h2 className="font-display text-2xl font-medium text-ink-900">
              {editingTimelineId ? "Edit Milestone" : "New Milestone"}
            </h2>
            <div className="mt-4 space-y-3.5 text-sm">
              <div>
                <label className="mb-1 block text-xs font-medium text-ink-700">
                  Date Label
                </label>
                <input
                  type="text"
                  value={tlDate}
                  onChange={(e) => setTlDate(e.target.value)}
                  placeholder="e.g. October 14, 2025"
                  className="w-full rounded-2xl border border-rose-400/25 bg-white/90 px-4 py-2.5 text-sm focus:border-rose-400/60 focus:outline-none"
                />
              </div>

              <div>
                <label className="mb-1 block text-xs font-medium text-ink-700">
                  Milestone Title
                </label>
                <input
                  type="text"
                  value={tlTitle}
                  onChange={(e) => setTlTitle(e.target.value)}
                  placeholder="Title of this moment"
                  className="w-full rounded-2xl border border-rose-400/25 bg-white/90 px-4 py-2.5 text-sm focus:border-rose-400/60 focus:outline-none"
                />
              </div>

              <div>
                <label className="mb-1 block text-xs font-medium text-ink-700">
                  Description
                </label>
                <textarea
                  rows={3}
                  value={tlDesc}
                  onChange={(e) => setTlDesc(e.target.value)}
                  placeholder="Write the memory..."
                  className="w-full rounded-2xl border border-rose-400/25 bg-white/90 px-4 py-2.5 text-sm focus:border-rose-400/60 focus:outline-none"
                />
              </div>

              <div className="flex items-center gap-3">
                <div className="flex-1">
                  <label className="mb-1 block text-xs font-medium text-ink-700">
                    Sort Order
                  </label>
                  <input
                    type="number"
                    value={tlOrder}
                    onChange={(e) => setTlOrder(Number(e.target.value))}
                    className="w-full rounded-2xl border border-rose-400/25 bg-white/90 px-4 py-2 text-sm focus:border-rose-400/60 focus:outline-none"
                  />
                </div>
                <label className="mt-5 inline-flex cursor-pointer items-center gap-2 text-xs font-medium text-ink-700">
                  <input
                    type="checkbox"
                    checked={tlPublished}
                    onChange={(e) => setTlPublished(e.target.checked)}
                    className="h-4 w-4 accent-rose-500"
                  />
                  Published
                </label>
              </div>

              {/* Optional Milestone Photo */}
              <div>
                <label className="mb-1 block text-xs font-medium text-ink-700">
                  Milestone Photograph (Optional)
                </label>
                {tlImageUrl ? (
                  <div className="mb-2 flex items-center gap-3 rounded-2xl border border-rose-400/20 bg-white/80 p-2">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={tlImageUrl}
                      alt="Milestone preview"
                      className="h-14 w-14 rounded-xl object-cover"
                    />
                    <button
                      type="button"
                      onClick={() => {
                        setTlImagePath(null);
                        setTlImageUrl(null);
                      }}
                      className="cursor-pointer text-xs font-medium text-rose-600 hover:underline"
                    >
                      Remove photo
                    </button>
                  </div>
                ) : null}
                <label className="inline-flex cursor-pointer items-center gap-2 rounded-full border border-rose-400/30 bg-white px-4 py-2 text-xs font-medium text-rose-600 transition hover:border-rose-400/60">
                  <Upload className="h-3.5 w-3.5" />
                  {tlImagePath ? "Replace Photo" : "Upload Photo"}
                  <input
                    type="file"
                    accept={PHOTO_ACCEPT_ATTRIBUTE}
                    className="hidden"
                    onChange={async (e) => {
                      const input = e.currentTarget;
                      const file = input.files?.[0];
                      // Reset so the same file can be picked again after a failure.
                      input.value = "";
                      if (!file) return;
                      const uploaded = await pickPhoto(file, "timeline");
                      if (uploaded) {
                        setTlImagePath(uploaded.path);
                        setTlImageUrl(uploaded.signedUrl);
                      }
                    }}
                  />
                </label>
                {uploadProgress !== null ? (
                  <PhotoUploadProgress
                    value={uploadProgress}
                    onCancel={cancelUpload}
                  />
                ) : null}
              </div>

              <div className="flex flex-wrap gap-2 pt-2">
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => handleSaveTimeline(false)}
                  className="inline-flex cursor-pointer items-center gap-1.5 rounded-full border border-rose-400/35 bg-white px-4 py-2.5 text-xs font-semibold text-rose-600 transition hover:bg-cream-100 disabled:opacity-50"
                >
                  <Save className="h-3.5 w-3.5" />
                  Save Draft
                </button>
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => handleSaveTimeline(true)}
                  className="inline-flex cursor-pointer items-center gap-1.5 rounded-full bg-gradient-to-r from-rose-500 to-rose-400 px-5 py-2.5 text-xs font-semibold text-cream-50 shadow-sm transition hover:brightness-105 disabled:opacity-50"
                >
                  <Check className="h-3.5 w-3.5" />
                  Publish
                </button>
                {editingTimelineId ? (
                  <button
                    type="button"
                    onClick={resetTimelineForm}
                    className="cursor-pointer px-3 py-2 text-xs text-ink-500 hover:text-rose-600"
                  >
                    Cancel
                  </button>
                ) : null}
              </div>
            </div>
          </GlassCard>

          <div className="space-y-3 lg:col-span-3">
            {timeline.length === 0 ? (
              <GlassCard className="p-6 text-center text-sm text-ink-500">
                No timeline events yet. Create your first milestone on the left.
              </GlassCard>
            ) : (
              timeline.map((item) => (
                <GlassCard
                  key={item.id}
                  className="flex items-start justify-between gap-4 p-4"
                >
                  <div className="flex items-start gap-3">
                    {item.imageUrl ? (
                      /* eslint-disable-next-line @next/next/no-img-element */
                      <img
                        src={item.imageUrl}
                        alt={item.title}
                        className="h-16 w-16 shrink-0 rounded-xl object-cover"
                      />
                    ) : null}
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="text-[11px] font-semibold uppercase tracking-wider text-rose-500">
                          {item.eventDate}
                        </span>
                        <span
                          className={`rounded-full px-2 py-0.5 text-[10px] font-semibold uppercase ${
                            item.isPublished
                              ? "bg-rose-400/15 text-rose-600"
                              : "bg-ink-500/10 text-ink-500"
                          }`}
                        >
                          {item.isPublished ? "Published" : "Draft"}
                        </span>
                      </div>
                      <h3 className="font-display text-xl font-medium text-ink-900">
                        {item.title}
                      </h3>
                      {item.description ? (
                        <p className="mt-1 line-clamp-2 text-xs text-ink-700">
                          {item.description}
                        </p>
                      ) : null}
                    </div>
                  </div>
                  <div className="flex shrink-0 items-center gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        setEditingTimelineId(item.id);
                        setTlTitle(item.title);
                        setTlDate(item.eventDate);
                        setTlDesc(item.description);
                        setTlImagePath(item.imagePath);
                        setTlImageUrl(item.imageUrl);
                        setTlOrder(item.sortOrder);
                        setTlPublished(item.isPublished);
                      }}
                      className="cursor-pointer rounded-full border border-rose-400/25 bg-white px-3 py-1.5 text-xs font-medium text-ink-700 hover:text-rose-600"
                    >
                      Edit
                    </button>
                    <button
                      type="button"
                      aria-label={`Delete ${item.title}`}
                      onClick={() => handleDeleteTimeline(item.id)}
                      className="cursor-pointer rounded-full border border-rose-400/20 bg-white p-1.5 text-ink-500 hover:text-rose-600"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </GlassCard>
              ))
            )}
          </div>
        </div>
      ) : null}

      {/* TAB 2: MEMORIES GALLERY */}
      {activeTab === "memories" ? (
        <div className="grid gap-6 lg:grid-cols-5">
          <GlassCard variant="rose" className="p-6 lg:col-span-2">
            <h2 className="font-display text-2xl font-medium text-ink-900">
              {editingMemoryId ? "Edit Photograph" : "Upload Photograph"}
            </h2>
            <div className="mt-4 space-y-3.5 text-sm">
              <div>
                <label className="mb-1 block text-xs font-medium text-ink-700">
                  Photograph
                </label>
                {memImageUrl ? (
                  <div className="mb-2 overflow-hidden rounded-2xl border border-rose-400/20 bg-white/80 p-1.5">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={memImageUrl}
                      alt="Memory preview"
                      className="aspect-[4/3] w-full rounded-xl object-cover"
                    />
                  </div>
                ) : null}
                <label className="inline-flex cursor-pointer items-center gap-2 rounded-full border border-rose-400/30 bg-white px-4 py-2 text-xs font-medium text-rose-600 transition hover:border-rose-400/60">
                  <Upload className="h-3.5 w-3.5" />
                  {memImagePath ? "Replace Photo" : "Choose Photo"}
                  <input
                    type="file"
                    accept={PHOTO_ACCEPT_ATTRIBUTE}
                    className="hidden"
                    onChange={async (e) => {
                      const input = e.currentTarget;
                      const file = input.files?.[0];
                      // Reset so the same file can be picked again after a failure.
                      input.value = "";
                      if (!file) return;
                      const uploaded = await pickPhoto(file, "memories");
                      if (uploaded) {
                        setMemImagePath(uploaded.path);
                        setMemImageUrl(uploaded.signedUrl);
                      }
                    }}
                  />
                </label>
                {uploadProgress !== null ? (
                  <PhotoUploadProgress
                    value={uploadProgress}
                    onCancel={cancelUpload}
                  />
                ) : null}
              </div>

              <div>
                <label className="mb-1 block text-xs font-medium text-ink-700">
                  Title
                </label>
                <input
                  type="text"
                  value={memTitle}
                  onChange={(e) => setMemTitle(e.target.value)}
                  placeholder="Short title"
                  className="w-full rounded-2xl border border-rose-400/25 bg-white/90 px-4 py-2.5 text-sm focus:border-rose-400/60 focus:outline-none"
                />
              </div>

              <div>
                <label className="mb-1 block text-xs font-medium text-ink-700">
                  Polaroid Caption
                </label>
                <input
                  type="text"
                  value={memCaption}
                  onChange={(e) => setMemCaption(e.target.value)}
                  placeholder="Handwritten-style caption"
                  className="w-full rounded-2xl border border-rose-400/25 bg-white/90 px-4 py-2.5 text-sm focus:border-rose-400/60 focus:outline-none"
                />
              </div>

              <div>
                <label className="mb-1 block text-xs font-medium text-ink-700">
                  Date Label (Optional)
                </label>
                <input
                  type="text"
                  value={memDate}
                  onChange={(e) => setMemDate(e.target.value)}
                  placeholder="e.g. Summer 2025"
                  className="w-full rounded-2xl border border-rose-400/25 bg-white/90 px-4 py-2.5 text-sm focus:border-rose-400/60 focus:outline-none"
                />
              </div>

              <div>
                <label className="mb-1 block text-xs font-medium text-ink-700">
                  Description (Shown in Lightbox)
                </label>
                <textarea
                  rows={2}
                  value={memDesc}
                  onChange={(e) => setMemDesc(e.target.value)}
                  placeholder="Story behind this photo..."
                  className="w-full rounded-2xl border border-rose-400/25 bg-white/90 px-4 py-2.5 text-sm focus:border-rose-400/60 focus:outline-none"
                />
              </div>

              <div className="flex items-center gap-3">
                <div className="flex-1">
                  <label className="mb-1 block text-xs font-medium text-ink-700">
                    Sort Order
                  </label>
                  <input
                    type="number"
                    value={memOrder}
                    onChange={(e) => setMemOrder(Number(e.target.value))}
                    className="w-full rounded-2xl border border-rose-400/25 bg-white/90 px-4 py-2 text-sm focus:border-rose-400/60 focus:outline-none"
                  />
                </div>
                <label className="mt-5 inline-flex cursor-pointer items-center gap-2 text-xs font-medium text-ink-700">
                  <input
                    type="checkbox"
                    checked={memPublished}
                    onChange={(e) => setMemPublished(e.target.checked)}
                    className="h-4 w-4 accent-rose-500"
                  />
                  Published
                </label>
              </div>

              <div className="flex flex-wrap gap-2 pt-2">
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => handleSaveMemory(false)}
                  className="inline-flex cursor-pointer items-center gap-1.5 rounded-full border border-rose-400/35 bg-white px-4 py-2.5 text-xs font-semibold text-rose-600 transition hover:bg-cream-100 disabled:opacity-50"
                >
                  <Save className="h-3.5 w-3.5" />
                  Save Draft
                </button>
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => handleSaveMemory(true)}
                  className="inline-flex cursor-pointer items-center gap-1.5 rounded-full bg-gradient-to-r from-rose-500 to-rose-400 px-5 py-2.5 text-xs font-semibold text-cream-50 shadow-sm transition hover:brightness-105 disabled:opacity-50"
                >
                  <Check className="h-3.5 w-3.5" />
                  Publish
                </button>
                {editingMemoryId ? (
                  <button
                    type="button"
                    onClick={resetMemoryForm}
                    className="cursor-pointer px-3 py-2 text-xs text-ink-500 hover:text-rose-600"
                  >
                    Cancel
                  </button>
                ) : null}
              </div>
            </div>
          </GlassCard>

          <div className="grid gap-4 sm:grid-cols-2 lg:col-span-3">
            {memories.length === 0 ? (
              <GlassCard className="p-6 text-center text-sm text-ink-500 sm:col-span-2">
                No photographs uploaded yet. Upload your first photo on the left.
              </GlassCard>
            ) : (
              memories.map((item) => (
                <GlassCard key={item.id} className="flex flex-col p-3.5">
                  <div className="relative aspect-[4/3] overflow-hidden rounded-xl bg-cream-100">
                    {item.imageUrl ? (
                      /* eslint-disable-next-line @next/next/no-img-element */
                      <img
                        src={item.imageUrl}
                        alt={item.caption || item.title}
                        className="h-full w-full object-cover"
                      />
                    ) : null}
                    <span
                      className={`absolute left-2 top-2 rounded-full px-2.5 py-0.5 text-[10px] font-semibold uppercase ${
                        item.isPublished
                          ? "bg-white/90 text-rose-600"
                          : "bg-ink-900/70 text-white"
                      }`}
                    >
                      {item.isPublished ? "Published" : "Draft"}
                    </span>
                  </div>
                  <p className="mt-2.5 font-display text-lg font-medium text-ink-900">
                    {item.caption || item.title || "Untitled"}
                  </p>
                  <div className="mt-auto flex items-center justify-between pt-3">
                    <button
                      type="button"
                      onClick={() => {
                        setEditingMemoryId(item.id);
                        setMemTitle(item.title);
                        setMemDate(item.memoryDate);
                        setMemCaption(item.caption);
                        setMemDesc(item.description);
                        setMemImagePath(item.imagePath);
                        setMemImageUrl(item.imageUrl);
                        setMemOrder(item.sortOrder);
                        setMemPublished(item.isPublished);
                      }}
                      className="cursor-pointer rounded-full border border-rose-400/25 bg-white px-3 py-1 text-xs font-medium text-ink-700 hover:text-rose-600"
                    >
                      Edit
                    </button>
                    <button
                      type="button"
                      aria-label={`Delete ${item.title || "memory"}`}
                      onClick={() => handleDeleteMemory(item.id)}
                      className="cursor-pointer rounded-full border border-rose-400/20 bg-white p-1.5 text-ink-500 hover:text-rose-600"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </GlassCard>
              ))
            )}
          </div>
        </div>
      ) : null}

      {/* TAB 3: TEN REASONS */}
      {activeTab === "reasons" ? (
        <div className="grid gap-6 lg:grid-cols-5">
          <div className="space-y-2 lg:col-span-2">
            <div className="flex items-center justify-between pb-1">
              <p className="text-xs font-medium text-ink-700">
                {reasons.length} of 10 love notes filled
              </p>
              <button
                type="button"
                disabled={busy || reasons.length >= 10}
                onClick={handleNewReason}
                className="inline-flex cursor-pointer items-center gap-1 rounded-full border border-rose-400/35 bg-white px-3 py-1.5 text-xs font-semibold text-rose-600 transition hover:bg-cream-100 disabled:opacity-50"
              >
                <Plus className="h-3.5 w-3.5" />
                New Reason
              </button>
            </div>
            {Array.from({ length: 10 }, (_, idx) => idx + 1).map((num) => {
              const existing = reasons.find((r) => r.reasonNumber === num);
              const selected = selectedReasonNum === num;
            
  return (
                <div
                  key={num}
                  className={`flex items-center justify-between rounded-2xl border px-3.5 py-2.5 transition ${
                    selected
                      ? "border-rose-400/60 bg-white shadow-sm"
                      : "border-rose-400/15 bg-white/65"
                  }`}
                >
                  <button
                    type="button"
                    onClick={() => selectReasonSlot(num)}
                    className="flex flex-1 cursor-pointer items-center gap-2.5 text-left"
                  >
                    <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-blush-100 text-xs font-semibold text-rose-600">
                      {num}
                    </span>
                    <div className="min-w-0">
                      <p className="truncate text-sm font-medium text-ink-900">
                        {existing?.title || `Empty Reason Slot ${num}`}
                      </p>
                      <p className="text-[10px] uppercase tracking-wider text-ink-500">
                        {existing
                          ? existing.isPublished
                            ? "Published"
                            : "Draft"
                          : "Unfilled"}
                      </p>
                    </div>
                  </button>

                  {existing ? (
                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        disabled={num === 1 || busy}
                        aria-label={`Move reason ${num} up`}
                        onClick={() => handleSwapReason(num, num - 1)}
                        className="cursor-pointer rounded-full p-1 text-ink-500 hover:text-rose-600 disabled:opacity-30"
                      >
                        <ArrowUp className="h-3.5 w-3.5" />
                      </button>
                      <button
                        type="button"
                        disabled={num === 10 || busy}
                        aria-label={`Move reason ${num} down`}
                        onClick={() => handleSwapReason(num, num + 1)}
                        className="cursor-pointer rounded-full p-1 text-ink-500 hover:text-rose-600 disabled:opacity-30"
                      >
                        <ArrowDown className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  ) : null}
                </div>
              );
            })}
          </div>

          <GlassCard variant="rose" className="p-6 lg:col-span-3">
            <div className="flex items-center justify-between">
              <h2 className="font-display text-2xl font-medium text-ink-900">
                Reason {String(selectedReasonNum).padStart(2, "0")}
              </h2>
              <div className="flex items-center gap-2">
                <span className="rounded-full bg-white/80 px-3 py-1 text-xs font-medium text-rose-500">
                  {reasonPublished ? "Published" : "Draft"}
                </span>
                {existingReason ? (
                  <button
                    type="button"
                    disabled={busy}
                    aria-label={`Delete reason ${selectedReasonNum}`}
                    onClick={() => setConfirmDeleteReason(true)}
                    className="cursor-pointer rounded-full border border-rose-400/20 bg-white/80 p-2 text-ink-500 transition hover:text-rose-600 disabled:opacity-50"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                ) : null}
              </div>
            </div>

            {confirmDeleteReason ? (
              <div
                role="alertdialog"
                aria-label={`Confirm delete reason ${selectedReasonNum}`}
                className="mt-4 rounded-2xl border border-rose-400/35 bg-white/90 p-4 text-sm text-ink-700"
              >
                <p>
                  Delete reason {selectedReasonNum}? This cannot be undone.
                </p>
                <div className="mt-3 flex flex-wrap gap-2">
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => handleDeleteReason(selectedReasonNum)}
                    className="inline-flex cursor-pointer items-center gap-1.5 rounded-full bg-rose-500 px-4 py-2 text-xs font-semibold text-cream-50 transition hover:brightness-105 disabled:opacity-50"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                    {reasonAction === "delete" ? "Deleting…" : "Yes, delete"}
                  </button>
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => setConfirmDeleteReason(false)}
                    className="inline-flex cursor-pointer items-center rounded-full border border-rose-400/25 bg-white px-4 py-2 text-xs font-semibold text-ink-700 transition hover:bg-cream-100 disabled:opacity-50"
                  >
                    Cancel
                  </button>
                </div>
              </div>
            ) : null}

            <div className="mt-4 space-y-4">
              <div>
                <label className="mb-1 block text-xs font-medium text-ink-700">
                  Short Heading
                </label>
                <input
                  type="text"
                  value={reasonTitle}
                  disabled={busy}
                  aria-invalid={Boolean(reasonErrors.title)}
                  onChange={(e) => {
                    setReasonTitle(e.target.value);
                    if (reasonErrors.title) {
                      setReasonErrors((prev) => ({ ...prev, title: undefined }));
                    }
                  }}
                  placeholder="e.g. Your gentle laugh"
                  className="w-full rounded-2xl border border-rose-400/25 bg-white/90 px-4 py-2.5 text-sm focus:border-rose-400/60 focus:outline-none disabled:opacity-60"
                />
                <p className="mt-1 text-right text-[10px] text-ink-500">
                  {reasonTitle.trim().length} / 120
                </p>
                {reasonErrors.title ? (
                  <p role="alert" className="text-xs font-medium text-rose-600">
                    {reasonErrors.title}
                  </p>
                ) : null}
              </div>

              <div>
                <label className="mb-1 block text-xs font-medium text-ink-700">
                  Love Note Message
                </label>
                <textarea
                  rows={5}
                  value={reasonMessage}
                  disabled={busy}
                  aria-invalid={Boolean(reasonErrors.message)}
                  onChange={(e) => {
                    setReasonMessage(e.target.value);
                    if (reasonErrors.message) {
                      setReasonErrors((prev) => ({
                        ...prev,
                        message: undefined,
                      }));
                    }
                  }}
                  placeholder="Write what unfolds when she touches this petal..."
                  className="w-full rounded-2xl border border-rose-400/25 bg-white/90 px-4 py-2.5 text-sm focus:border-rose-400/60 focus:outline-none disabled:opacity-60"
                />
                <p className="mt-1 text-right text-[10px] text-ink-500">
                  {reasonMessage.trim().length} / 2000
                </p>
                {reasonErrors.message ? (
                  <p role="alert" className="text-xs font-medium text-rose-600">
                    {reasonErrors.message}
                  </p>
                ) : null}
              </div>

              <div className="flex flex-wrap gap-2 pt-2">
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => handleSaveReason(false)}
                  className="inline-flex cursor-pointer items-center gap-1.5 rounded-full border border-rose-400/35 bg-white px-4 py-2.5 text-xs font-semibold text-rose-600 transition hover:bg-cream-100 disabled:opacity-50"
                >
                  <Plus className="h-3.5 w-3.5" />
                  {reasonAction === "save" ? "Saving…" : "Save Draft"}
                </button>
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => handleSaveReason(true)}
                  className="inline-flex cursor-pointer items-center gap-1.5 rounded-full bg-gradient-to-r from-rose-500 to-rose-400 px-5 py-2.5 text-xs font-semibold text-cream-50 shadow-sm transition hover:brightness-105 disabled:opacity-50"
                >
                  <Check className="h-3.5 w-3.5" />
                  {reasonAction === "save" ? "Saving…" : "Publish Reason"}
                </button>
              </div>
            </div>
          </GlassCard>
        </div>
      ) : null}

      {activeTab === "quiz" ? (
        <OwnerQuizEditor
          onDirtyChange={setQuizDirty}
          onActivity={(action, detail) => {
            recordActivity("Chapter 4 Quiz", action, detail);
            if (action === "Published quiz") {
              setHasPublishedQuiz(true);
            }
            void refreshQuizState();
          }}
        />
      ) : null}

      {activeTab === "static-chapter" && staticChapterSlug ? (
        isPlannedEditableSlug(staticChapterSlug) ? (
          <OwnerPlannedChapterEditor
            key={staticChapterSlug}
            slug={staticChapterSlug}
            onBack={() => {
              if (!canLeaveCurrentTab("chapters")) return;
              setStaticChapterDirty(false);
              setActiveTab("chapters");
            }}
            onDirtyChange={setStaticChapterDirty}
            onSaved={handlePlannedChapterSync}
            onActivity={(action, detail) => {
              recordActivity("chapter", action, detail);
            }}
          />
        ) : (
          <OwnerStaticChapterEditor
            key={staticChapterSlug}
            slug={staticChapterSlug}
            onBack={() => {
              if (!canLeaveCurrentTab("chapters")) return;
              setStaticChapterDirty(false);
              setActiveTab("chapters");
            }}
            onDirtyChange={setStaticChapterDirty}
            onContentSync={handleStaticChapterSync}
            onActivity={(action, area, detail) => {
              recordActivity(area, action, detail);
            }}
          />
        )
      ) : null}

      {activeTab === "media-library" ? <OwnerMediaLibrary /> : null}
      {activeTab === "system-health" ? <OwnerSystemHealth /> : null}
      {activeTab === "birthday-readiness" ? (
        <OwnerBirthdayReadiness
          storyContent={liveStoryContent}
          hasPublishedQuiz={hasPublishedQuiz}
          onOpenEditor={openEditorWorkspace}
        />
      ) : null}
      {activeTab === "activity-history" ? (
        <OwnerActivityHistory sessionEvents={sessionActivity} />
      ) : null}

      {activeTab === "preview" ? (
        <OwnerPreviewStudio
          storyContent={liveStoryContent}
          initialTarget={previewTarget}
        />
      ) : null}

      {activeTab === "global-search" ? (
        <OwnerGlobalSearch
          storyContent={liveStoryContent}
          onOpenEditor={openEditorWorkspace}
        />
      ) : null}

      {activeTab === "publishing-command" ? (
        <OwnerPublishingCommandCentre
          storyContent={liveStoryContent}
          hasPublishedQuiz={hasPublishedQuiz}
          onOpenEditor={openEditorWorkspace}
        />
      ) : null}

      {activeTab === "journey-simulator" ? (
        <OwnerJourneySimulator
          onOpenPreview={(slug) => {
            if (!canLeaveCurrentTab("preview")) return;
            setPreviewTarget(slug);
            setActiveTab("preview");
            setStatusMessage(null);
          }}
        />
      ) : null}

      {activeTab === "quality-checker" ? (
        <OwnerQualityChecker
          storyContent={liveStoryContent}
          hasPublishedQuiz={hasPublishedQuiz}
          onOpenEditor={openEditorWorkspace}
        />
      ) : null}

      {activeTab === "visual-qa-lab" ? (
        <OwnerVisualQaLab
          storyContent={liveStoryContent}
          onOpenEditor={openEditorWorkspace}
        />
      ) : null}

      {activeTab === "feedback-inbox" ? <OwnerFeedbackInbox /> : null}

      {activeTab === "release-checklist" ? (
        <OwnerReleaseChecklist
          storyContent={liveStoryContent}
          hasPublishedQuiz={hasPublishedQuiz}
          onOpenEditor={openEditorWorkspace}
        />
      ) : null}

      {activeTab === "workspace-prefs" ? (
        <OwnerWorkspacePanel
          recentChapters={recentChapters}
          onOpenEditor={openEditorWorkspace}
          onOpenTab={(tab) => switchTab(tab as StudioTab)}
        />
      ) : null}
    </main>
  </div>
</div>
  );
}