/** Shared toast/notice types for shell and workspace call sites. */
export type NoticeTone = "success" | "info" | "neutral" | "danger";

export type NoticeIcon =
  | "info"
  | "plus"
  | "edit"
  | "trash"
  | "reset"
  | "upload"
  | "check"
  | "book"
  | "alert";

export type NoticeAction = {
  label: string;
  onClick: () => void;
};

export type NoticeScope = "workspace";

export type NoticeInput = {
  message: string;
  tone?: NoticeTone;
  icon?: NoticeIcon;
  action?: NoticeAction;
  scope?: NoticeScope;
};
