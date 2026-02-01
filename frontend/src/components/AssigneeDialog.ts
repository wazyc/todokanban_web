/**
 * TODO Kanban Web 担当者マスタ管理ダイアログ
 *
 * 担当者マスタの追加・編集・削除を行うダイアログ。
 */

import { Dialog } from './Dialog';
import { get, post, put, del } from '../utils/api';
import { Assignee } from '../types';

/**
 * 担当者一覧APIレスポンス
 */
interface AssigneesResponse {
  assignees: Assignee[];
}

/**
 * AssigneeDialogのオプション
 */
export interface AssigneeDialogOptions {
  /** ダイアログ閉じる時のコールバック */
  onClose?: () => void;
}

/**
 * 担当者マスタ管理ダイアログクラス
 */
export class AssigneeDialog {
  private options: AssigneeDialogOptions;
  private dialog: Dialog | null = null;
  private assignees: Assignee[] = [];
  private listContainer: HTMLElement | null = null;
  private newAssigneeInput: HTMLInputElement | null = null;
  private addButton: HTMLButtonElement | null = null;
  private editingId: number | null = null;

  /**
   * コンストラクタ
   *
   * @param options - ダイアログオプション
   */
  constructor(options: AssigneeDialogOptions = {}) {
    this.options = options;
  }

  /**
   * ダイアログを表示
   */
  async show(): Promise<void> {
    // 担当者一覧を読み込み
    await this.loadAssignees();

    // ダイアログコンテンツを作成
    const content = this.createContent();

    // ダイアログを作成
    this.dialog = new Dialog({
      title: '担当者マスタ',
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
   * 担当者一覧を読み込み
   */
  private async loadAssignees(): Promise<void> {
    try {
      const response = await get<AssigneesResponse>('/assignees');
      this.assignees = response.assignees;
    } catch (error) {
      console.error('担当者一覧の取得に失敗しました:', error);
      this.assignees = [];
    }
  }

  /**
   * ダイアログコンテンツを作成
   *
   * @returns コンテンツ要素
   */
  private createContent(): HTMLElement {
    const container = document.createElement('div');
    container.className = 'assignee-dialog';

    // 新規追加フォーム
    const addForm = document.createElement('div');
    addForm.className = 'assignee-dialog__add-form';

    this.newAssigneeInput = document.createElement('input');
    this.newAssigneeInput.type = 'text';
    this.newAssigneeInput.className = 'form-input';
    this.newAssigneeInput.placeholder = '新規担当者名を入力';
    this.newAssigneeInput.dataset.testid = 'new-assignee-input';
    this.newAssigneeInput.addEventListener('input', () => this.updateAddButtonState());

    this.addButton = document.createElement('button');
    this.addButton.type = 'button';
    this.addButton.className = 'btn btn--primary';
    this.addButton.textContent = '追加';
    this.addButton.disabled = true;
    this.addButton.dataset.testid = 'add-assignee-button';
    this.addButton.addEventListener('click', () => this.handleAddAssignee());

    addForm.appendChild(this.newAssigneeInput);
    addForm.appendChild(this.addButton);
    container.appendChild(addForm);

    // 担当者一覧
    this.listContainer = document.createElement('div');
    this.listContainer.className = 'assignee-list';
    this.renderAssigneeList();
    container.appendChild(this.listContainer);

    return container;
  }

  /**
   * 担当者一覧をレンダリング
   */
  private renderAssigneeList(): void {
    if (!this.listContainer) return;

    this.listContainer.innerHTML = '';

    if (this.assignees.length === 0) {
      const emptyMessage = document.createElement('p');
      emptyMessage.className = 'assignee-list__empty';
      emptyMessage.textContent = '担当者が登録されていません';
      this.listContainer.appendChild(emptyMessage);
      return;
    }

    for (const assignee of this.assignees) {
      const item = this.createAssigneeItem(assignee);
      this.listContainer.appendChild(item);
    }
  }

  /**
   * 担当者項目を作成
   *
   * @param assignee - 担当者データ
   * @returns 項目要素
   */
  private createAssigneeItem(assignee: Assignee): HTMLElement {
    const item = document.createElement('div');
    item.className = 'assignee-list__item';
    item.dataset.assigneeId = String(assignee.assigneeId);

    if (this.editingId === assignee.assigneeId) {
      // 編集モード
      const editInput = document.createElement('input');
      editInput.type = 'text';
      editInput.className = 'form-input';
      editInput.value = assignee.assigneeName;
      editInput.dataset.testid = `edit-input-${assignee.assigneeId}`;

      const actions = document.createElement('div');
      actions.className = 'assignee-list__actions';

      const saveButton = document.createElement('button');
      saveButton.type = 'button';
      saveButton.className = 'btn btn--sm btn--primary';
      saveButton.textContent = '保存';
      saveButton.dataset.testid = `save-assignee-${assignee.assigneeId}`;
      saveButton.addEventListener('click', () => this.handleSaveAssignee(assignee.assigneeId, editInput.value));

      const cancelButton = document.createElement('button');
      cancelButton.type = 'button';
      cancelButton.className = 'btn btn--sm btn--secondary';
      cancelButton.textContent = 'キャンセル';
      cancelButton.addEventListener('click', () => {
        this.editingId = null;
        this.renderAssigneeList();
      });

      actions.appendChild(saveButton);
      actions.appendChild(cancelButton);

      item.appendChild(editInput);
      item.appendChild(actions);

    } else {
      // 表示モード
      const nameSpan = document.createElement('span');
      nameSpan.className = 'assignee-list__name';
      nameSpan.textContent = assignee.assigneeName;

      const actions = document.createElement('div');
      actions.className = 'assignee-list__actions';

      const editButton = document.createElement('button');
      editButton.type = 'button';
      editButton.className = 'btn btn--sm btn--secondary';
      editButton.textContent = '編集';
      editButton.dataset.testid = `edit-assignee-${assignee.assigneeId}`;
      editButton.addEventListener('click', () => {
        this.editingId = assignee.assigneeId;
        this.renderAssigneeList();
      });

      const deleteButton = document.createElement('button');
      deleteButton.type = 'button';
      deleteButton.className = 'btn btn--sm btn--danger btn--icon';
      deleteButton.innerHTML = '<svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polyline points="3 6 5 6 21 6"></polyline><path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"></path></svg>';
      deleteButton.title = '削除';
      deleteButton.dataset.testid = `delete-assignee-${assignee.assigneeId}`;
      deleteButton.addEventListener('click', () => this.handleDeleteAssignee(assignee.assigneeId));

      actions.appendChild(editButton);
      actions.appendChild(deleteButton);

      item.appendChild(nameSpan);
      item.appendChild(actions);
    }

    return item;
  }

  /**
   * 追加ボタンの状態を更新
   */
  private updateAddButtonState(): void {
    if (this.newAssigneeInput && this.addButton) {
      this.addButton.disabled = this.newAssigneeInput.value.trim() === '';
    }
  }

  /**
   * 担当者追加ハンドラ
   */
  private async handleAddAssignee(): Promise<void> {
    if (!this.newAssigneeInput || !this.newAssigneeInput.value.trim()) return;

    const assigneeName = this.newAssigneeInput.value.trim();

    try {
      await post('/assignees', { assigneeName });

      // 入力欄をクリア
      this.newAssigneeInput.value = '';
      this.updateAddButtonState();

      // 一覧を再読み込み
      await this.loadAssignees();
      this.renderAssigneeList();

    } catch (error) {
      console.error('担当者の追加に失敗しました:', error);
      await Dialog.alert('担当者の追加に失敗しました。');
    }
  }

  /**
   * 担当者保存ハンドラ
   *
   * @param assigneeId - 担当者ID
   * @param newName - 新しい名前
   */
  private async handleSaveAssignee(assigneeId: number, newName: string): Promise<void> {
    if (!newName.trim()) {
      await Dialog.alert('担当者名を入力してください。');
      return;
    }

    try {
      await put(`/assignees/${assigneeId}`, { assigneeName: newName.trim() });

      // 編集モードを終了
      this.editingId = null;

      // 一覧を再読み込み
      await this.loadAssignees();
      this.renderAssigneeList();

    } catch (error) {
      console.error('担当者の更新に失敗しました:', error);
      await Dialog.alert('担当者の更新に失敗しました。');
    }
  }

  /**
   * 担当者削除ハンドラ
   *
   * @param assigneeId - 担当者ID
   */
  private async handleDeleteAssignee(assigneeId: number): Promise<void> {
    try {
      await del(`/assignees/${assigneeId}`);

      // 一覧を再読み込み
      await this.loadAssignees();
      this.renderAssigneeList();

    } catch (error) {
      console.error('担当者の削除に失敗しました:', error);
      await Dialog.alert('担当者の削除に失敗しました。');
    }
  }

  /**
   * 担当者一覧を取得
   *
   * @returns 担当者一覧
   */
  getAssignees(): Assignee[] {
    return this.assignees;
  }
}

export default AssigneeDialog;
