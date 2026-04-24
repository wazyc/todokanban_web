/**
 * TODO Kanban Web 型定義
 *
 * アプリケーション全体で使用する型を定義する。
 */

/**
 * ユーザー情報（グローバルオブジェクト）
 */
export interface UserInfo {
  /** ユーザーID */
  userId: number;
  /** ログインID */
  loginId: string;
  /** 表示名 */
  displayName: string;
  /** ロール */
  role: string;
}

declare global {
  interface Window {
    USER_INFO?: UserInfo;
  }
}

/**
 * タスクの状態
 */
export type TaskStatus = 'pending' | 'completed';

/**
 * タスク
 */
export interface Task {
  /** タスクID */
  taskId: number;
  /** タスクグループID */
  groupId: number;
  /** タスク名 */
  taskName: string;
  /** 説明 */
  description: string;
  /** 作業日（YYYY-MM-DD形式） */
  workDate: string;
  /** 担当者 */
  assignee: string;
  /** 状態 */
  status: TaskStatus;
  /** 完了日（YYYY-MM-DD形式、nullの場合は未完了） */
  completedDate: string | null;
  /** タスク色（カラーコード） */
  color: string;
}

/**
 * タスクグループ（ステータス情報付き）
 */
export interface TaskGroup {
  /** グループID */
  groupId: number;
  /** グループ名 */
  groupName: string;
  /** ユーザーID */
  userId: number;
  /** 総タスク数 */
  totalTasks: number;
  /** 未完了タスク数 */
  pendingTasks: number;
  /** 完了タスク数 */
  completedTasks: number;
  /** 作成日時 */
  createdAt: string;
  /** 更新日時 */
  updatedAt: string;
}

/**
 * 担当者
 */
export interface Assignee {
  /** 担当者ID */
  assigneeId: number;
  /** 担当者名 */
  assigneeName: string;
  /** ユーザーID */
  userId: number;
  /** 作成日時 */
  createdAt: string;
  /** 更新日時 */
  updatedAt: string;
}

/**
 * タスクセット
 */
export interface TaskSet {
  /** タスクセットID */
  taskSetId: number;
  /** タスクセット名 */
  taskSetName: string;
  /** 説明 */
  description: string;
  /** ユーザーID */
  userId: number;
  /** 作成日時 */
  createdAt: string;
  /** 更新日時 */
  updatedAt: string;
}

/**
 * タスクセット明細
 */
export interface TaskSetItem {
  /** 明細ID */
  itemId: number;
  /** タスクセットID */
  taskSetId: number;
  /** 順序番号 */
  itemOrder: number;
  /** タスク名 */
  taskName: string;
  /** 説明 */
  description: string;
  /** 日数オフセット */
  daysOffset: number;
  /** タスク色 */
  color: string;
}

/**
 * 表示モード
 */
export type ViewMode = 'normal' | 'kanban';

/**
 * 並び順
 */
export type SortOrder = 'date' | 'group';

/**
 * フィルター設定
 */
export interface FilterSettings {
  /** 完了済みを表示するか */
  showCompleted: boolean;
  /** 並び順 */
  sortOrder: SortOrder;
}

/**
 * グループ別タスク
 * 
 * タスクグループとその配下のタスクをまとめた構造
 */
export interface GroupedTasks {
  /** タスクグループ */
  group: TaskGroup;
  /** タスク一覧 */
  tasks: Task[];
}
