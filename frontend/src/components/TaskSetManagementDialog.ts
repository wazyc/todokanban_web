/**
 * TODO Kanban Web タスクセット管理ダイアログ
 *
 * タスクセット一覧の表示と管理を行うダイアログ。
 */

import { Dialog } from './Dialog';
import { TaskSetEditDialog } from './TaskSetEditDialog';
import { get, del } from '../utils/api';
import { TaskSet } from '../types';

/**
 * タスクセット一覧APIレスポンス
 */
interface TaskSetsResponse {
  taskSets: TaskSet[];
}

/**
 * TaskSetManagementDialogのオプション
 */
export interface TaskSetManagementDialogOptions {
  /** ダイアログ閉じる時のコールバック */
  onClose?: () => void;
}

/**
 * タスクセット管理ダイアログクラス
 */
export class TaskSetManagementDialog {
  private options: TaskSetManagementDialogOptions;
  private dialog: Dialog | null = null;
  private taskSets: TaskSet[] = [];
  private listContainer: HTMLElement | null = null;

  /**
   * コンストラクタ
   *
   * @param options - ダイアログオプション
   */
  constructor(options: TaskSetManagementDialogOptions = {}) {
    this.options = options;
  }

  /**
   * ダイアログを表示
   */
  async show(): Promise<void> {
    // タスクセット一覧を読み込み
    await this.loadTaskSets();

    // ダイアログコンテンツを作成
    const content = this.createContent();

    // ダイアログを作成
    this.dialog = new Dialog({
      title: 'タスクセット管理',
      content,
      size: 'lg',
      showCloseButton: true,
      buttons: [
        {
          label: '閉じる',
          onClick: () => {
            if (this.options.onClose) {
              this.options.onClose();
            }
          },
        },
      ],
      onClose: () => {
        if (this.options.onClose) {
          this.options.onClose();
        }
      },
    });

    this.dialog.show();
  }

  /**
   * ダイアログを閉じる
   */
  close(): void {
    this.dialog?.close();
  }

  /**
   * タスクセット一覧を読み込み
   */
  private async loadTaskSets(): Promise<void> {
    try {
      const response = await get<TaskSetsResponse>('/task-sets');
      this.taskSets = response.taskSets;
    } catch (error) {
      console.error('タスクセット一覧の取得に失敗しました:', error);
      this.taskSets = [];
    }
  }

  /**
   * ダイアログコンテンツを作成
   *
   * @returns コンテンツ要素
   */
  private createContent(): HTMLElement {
    const container = document.createElement('div');
    container.className = 'task-set-management-dialog';

    // 新規作成ボタン
    const headerSection = document.createElement('div');
    headerSection.className = 'task-set-management-header';

    const createButton = document.createElement('button');
    createButton.type = 'button';
    createButton.className = 'btn btn--primary';
    createButton.textContent = '新規タスクセット作成';
    createButton.dataset.testid = 'create-task-set-button';
    createButton.addEventListener('click', () => this.openEditDialog());
    headerSection.appendChild(createButton);

    container.appendChild(headerSection);

    // タスクセット一覧
    this.listContainer = document.createElement('div');
    this.listContainer.className = 'task-set-list';
    this.renderTaskSetList();
    container.appendChild(this.listContainer);

    return container;
  }

  /**
   * タスクセット一覧をレンダリング
   */
  private renderTaskSetList(): void {
    if (!this.listContainer) return;

    this.listContainer.innerHTML = '';

    if (this.taskSets.length === 0) {
      const emptyMessage = document.createElement('p');
      emptyMessage.className = 'task-set-list__empty';
      emptyMessage.textContent = 'タスクセットが登録されていません';
      this.listContainer.appendChild(emptyMessage);
      return;
    }

    for (const taskSet of this.taskSets) {
      const item = this.createTaskSetItem(taskSet);
      this.listContainer.appendChild(item);
    }
  }

  /**
   * タスクセット項目を作成
   *
   * @param taskSet - タスクセットデータ
   * @returns 項目要素
   */
  private createTaskSetItem(taskSet: TaskSet): HTMLElement {
    const item = document.createElement('div');
    item.className = 'task-set-list__item';
    item.dataset.taskSetId = String(taskSet.taskSetId);

    // 情報部分
    const infoSection = document.createElement('div');
    infoSection.className = 'task-set-list__info';

    const nameSpan = document.createElement('span');
    nameSpan.className = 'task-set-list__name';
    nameSpan.textContent = taskSet.taskSetName;
    infoSection.appendChild(nameSpan);

    if (taskSet.description) {
      const descSpan = document.createElement('span');
      descSpan.className = 'task-set-list__description';
      descSpan.textContent = taskSet.description;
      infoSection.appendChild(descSpan);
    }

    item.appendChild(infoSection);

    // 操作ボタン
    const actions = document.createElement('div');
    actions.className = 'task-set-list__actions';

    const editButton = document.createElement('button');
    editButton.type = 'button';
    editButton.className = 'btn btn--sm btn--secondary';
    editButton.textContent = '編集';
    editButton.dataset.testid = `edit-task-set-${taskSet.taskSetId}`;
    editButton.addEventListener('click', () => this.openEditDialog(taskSet.taskSetId));
    actions.appendChild(editButton);

    const deleteButton = document.createElement('button');
    deleteButton.type = 'button';
    deleteButton.className = 'btn btn--sm btn--danger btn--icon';
    deleteButton.innerHTML = '<svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polyline points="3 6 5 6 21 6"></polyline><path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"></path></svg>';
    deleteButton.title = '削除';
    deleteButton.dataset.testid = `delete-task-set-${taskSet.taskSetId}`;
    deleteButton.addEventListener('click', () => this.handleDelete(taskSet));
    actions.appendChild(deleteButton);

    item.appendChild(actions);

    return item;
  }

  /**
   * 編集ダイアログを開く
   *
   * @param taskSetId - 編集対象のタスクセットID（新規作成時はundefined）
   */
  private async openEditDialog(taskSetId?: number): Promise<void> {
    const editDialog = new TaskSetEditDialog({
      taskSetId,
      onSave: async () => {
        // 一覧を再読み込み
        await this.loadTaskSets();
        this.renderTaskSetList();
      },
    });

    await editDialog.show();
  }

  /**
   * 削除処理
   *
   * @param taskSet - 削除対象のタスクセット
   */
  private async handleDelete(taskSet: TaskSet): Promise<void> {
    const confirmed = await Dialog.confirm(
      `タスクセット「${taskSet.taskSetName}」を削除しますか？\nこの操作は取り消せません。`,
      'タスクセット削除の確認'
    );

    if (!confirmed) return;

    try {
      await del(`/task-sets/${taskSet.taskSetId}`);

      // 一覧を再読み込み
      await this.loadTaskSets();
      this.renderTaskSetList();

    } catch (error) {
      console.error('タスクセットの削除に失敗しました:', error);
      await Dialog.alert('タスクセットの削除に失敗しました。');
    }
  }

  /**
   * タスクセット一覧を取得
   *
   * @returns タスクセット一覧
   */
  getTaskSets(): TaskSet[] {
    return this.taskSets;
  }
}

export default TaskSetManagementDialog;
