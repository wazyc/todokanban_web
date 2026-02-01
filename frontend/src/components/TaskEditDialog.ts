/**
 * TODO Kanban Web タスク編集ダイアログ
 *
 * タスクの詳細表示・編集・削除を行うダイアログ。
 */

import { Dialog } from './Dialog';
import { ColorPicker } from './ColorPicker';
import { DatePicker } from './DatePicker';
import { get, put, del } from '../utils/api';
import { Task, Assignee, TaskStatus } from '../types';

/**
 * 担当者一覧APIレスポンス
 */
interface AssigneesResponse {
  assignees: Assignee[];
}

/**
 * TaskEditDialogのオプション
 */
export interface TaskEditDialogOptions {
  /** 編集対象のタスク */
  task: Task;
  /** 保存成功時のコールバック */
  onSave?: () => void;
  /** 削除成功時のコールバック */
  onDelete?: () => void;
  /** ダイアログ閉じる時のコールバック */
  onClose?: () => void;
}

/**
 * タスク編集ダイアログクラス
 */
export class TaskEditDialog {
  private options: TaskEditDialogOptions;
  private dialog: Dialog | null = null;
  private assignees: Assignee[] = [];
  private currentStatus: TaskStatus;
  private statusButton: HTMLSpanElement | null = null;
  private colorPicker: ColorPicker | null = null;
  private datePicker: DatePicker | null = null;
  private completedDateSpan: HTMLSpanElement | null = null;
  private completedDateInput: HTMLInputElement | null = null;
  private editedCompletedDate: string | null = null;

  /**
   * コンストラクタ
   *
   * @param options - ダイアログオプション
   */
  constructor(options: TaskEditDialogOptions) {
    this.options = options;
    this.currentStatus = options.task.status;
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
      title: 'タスク編集',
      content,
      size: 'md',
      showCloseButton: true,
      buttons: [
        {
          label: '保存',
          primary: true,
          closeOnClick: false,
          onClick: () => this.handleSave(),
        },
        {
          label: 'キャンセル',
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

    // 保存・キャンセルボタンにdata-testidを追加
    this.dialog.show();
    
    // ボタンにテスト用IDを追加
    const buttons = document.querySelectorAll('.dialog__footer .btn');
    if (buttons.length >= 2) {
      (buttons[0] as HTMLElement).dataset.testid = 'save-button';
      (buttons[1] as HTMLElement).dataset.testid = 'cancel-button';
    }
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
    const { task } = this.options;
    const container = document.createElement('div');
    container.className = 'task-edit-dialog';

    // フォーム
    const form = document.createElement('form');
    form.className = 'task-edit-form';

    // タスク名
    const nameGroup = this.createFormGroup('タスク名', 'taskName');
    const nameInput = document.createElement('input');
    nameInput.type = 'text';
    nameInput.name = 'taskName';
    nameInput.className = 'form-input';
    nameInput.value = task.taskName;
    nameInput.required = true;
    nameGroup.appendChild(nameInput);
    form.appendChild(nameGroup);

    // 説明
    const descGroup = this.createFormGroup('説明', 'description');
    const descInput = document.createElement('textarea');
    descInput.name = 'description';
    descInput.className = 'form-input';
    descInput.rows = 2;
    descInput.value = task.description || '';
    descGroup.appendChild(descInput);
    form.appendChild(descGroup);

    // 作業日
    const dateGroup = this.createFormGroup('作業日', 'workDate');
    this.datePicker = new DatePicker({
      name: 'workDate',
      value: task.workDate,
      required: true,
    });
    dateGroup.appendChild(this.datePicker.render());
    form.appendChild(dateGroup);

    // 担当者
    const assigneeGroup = this.createFormGroup('担当者', 'assignee');
    const assigneeSelect = document.createElement('select');
    assigneeSelect.name = 'assignee';
    assigneeSelect.className = 'form-select';
    
    // 空のオプション
    const emptyOption = document.createElement('option');
    emptyOption.value = '';
    emptyOption.textContent = '-- 選択してください --';
    assigneeSelect.appendChild(emptyOption);
    
    // 担当者オプション
    for (const assignee of this.assignees) {
      const option = document.createElement('option');
      option.value = assignee.assigneeName;
      option.textContent = assignee.assigneeName;
      if (assignee.assigneeName === task.assignee) {
        option.selected = true;
      }
      assigneeSelect.appendChild(option);
    }
    
    // 担当者マスタにない場合でも既存値を表示
    if (task.assignee && !this.assignees.find(a => a.assigneeName === task.assignee)) {
      const option = document.createElement('option');
      option.value = task.assignee;
      option.textContent = task.assignee;
      option.selected = true;
      assigneeSelect.appendChild(option);
    }
    
    assigneeGroup.appendChild(assigneeSelect);
    form.appendChild(assigneeGroup);

    // 色
    const colorGroup = this.createFormGroup('色', 'color');
    this.colorPicker = new ColorPicker({
      name: 'color',
      value: task.color,
    });
    colorGroup.appendChild(this.colorPicker.render());
    form.appendChild(colorGroup);

    // 状態（トグルスイッチ）
    const statusGroup = this.createFormGroup('状態', 'status');
    const statusContainer = document.createElement('div');
    statusContainer.className = 'status-toggle-container';

    const toggleLabel = document.createElement('label');
    toggleLabel.className = 'toggle-switch';
    toggleLabel.dataset.testid = 'status-toggle';

    const toggleInput = document.createElement('input');
    toggleInput.type = 'checkbox';
    toggleInput.className = 'toggle-switch__input';
    toggleInput.checked = this.currentStatus === 'completed';
    toggleInput.addEventListener('change', () => {
      this.currentStatus = toggleInput.checked ? 'completed' : 'pending';
      this.updateStatusLabel();
    });

    const toggleSlider = document.createElement('span');
    toggleSlider.className = 'toggle-switch__slider';

    toggleLabel.appendChild(toggleInput);
    toggleLabel.appendChild(toggleSlider);
    statusContainer.appendChild(toggleLabel);

    // 状態ラベル
    this.statusButton = document.createElement('span');
    this.statusButton.className = 'status-toggle-label';
    this.updateStatusLabel();
    statusContainer.appendChild(this.statusButton);

    // 完了日（完了時のみ表示）
    if (task.status === 'completed' && task.completedDate) {
      const completedDateLabel = document.createElement('span');
      completedDateLabel.className = 'status-completed-date-label';
      completedDateLabel.textContent = '完了日:';
      statusContainer.appendChild(completedDateLabel);

      // 完了日表示（ダブルクリックで編集可能）
      this.completedDateSpan = document.createElement('span');
      this.completedDateSpan.className = 'status-completed-date-value';
      this.completedDateSpan.textContent = task.completedDate;
      this.completedDateSpan.title = 'ダブルクリックで編集';
      this.completedDateSpan.style.cursor = 'pointer';
      
      // 完了日入力フィールド（初期は非表示）
      this.completedDateInput = document.createElement('input');
      this.completedDateInput.type = 'date';
      this.completedDateInput.className = 'status-completed-date-input';
      this.completedDateInput.value = task.completedDate;
      this.completedDateInput.style.display = 'none';
      
      // ダブルクリックで編集モードに切り替え
      this.completedDateSpan.addEventListener('dblclick', () => {
        if (this.completedDateSpan && this.completedDateInput) {
          this.completedDateSpan.style.display = 'none';
          this.completedDateInput.style.display = 'inline-block';
          this.completedDateInput.focus();
        }
      });
      
      // 入力フィールドからフォーカスが外れたら表示モードに戻す
      this.completedDateInput.addEventListener('blur', () => {
        if (this.completedDateSpan && this.completedDateInput) {
          const newDate = this.completedDateInput.value;
          if (newDate) {
            this.completedDateSpan.textContent = newDate;
            this.editedCompletedDate = newDate;
          }
          this.completedDateInput.style.display = 'none';
          this.completedDateSpan.style.display = 'inline';
        }
      });
      
      // Enterキーで確定
      this.completedDateInput.addEventListener('keydown', (e) => {
        if (e.key === 'Enter' && this.completedDateInput) {
          this.completedDateInput.blur();
        }
      });
      
      statusContainer.appendChild(this.completedDateSpan);
      statusContainer.appendChild(this.completedDateInput);
    }

    statusGroup.appendChild(statusContainer);
    form.appendChild(statusGroup);

    container.appendChild(form);

    // 削除ボタン
    const deleteSection = document.createElement('div');
    deleteSection.className = 'task-edit-dialog__delete-section';
    
    const deleteButton = document.createElement('button');
    deleteButton.type = 'button';
    deleteButton.className = 'btn btn--danger';
    deleteButton.textContent = 'このタスクを削除';
    deleteButton.dataset.testid = 'delete-button';
    deleteButton.addEventListener('click', () => this.handleDelete());
    deleteSection.appendChild(deleteButton);
    
    container.appendChild(deleteSection);

    return container;
  }

  /**
   * フォームグループを作成
   *
   * @param labelText - ラベルテキスト
   * @param fieldName - フィールド名
   * @returns フォームグループ要素
   */
  private createFormGroup(labelText: string, fieldName: string): HTMLElement {
    const group = document.createElement('div');
    group.className = 'form-group';

    const label = document.createElement('label');
    label.className = 'form-label';
    label.htmlFor = fieldName;
    label.textContent = labelText;
    group.appendChild(label);

    return group;
  }

  /**
   * 状態ラベルの表示を更新
   */
  private updateStatusLabel(): void {
    if (!this.statusButton) return;

    if (this.currentStatus === 'completed') {
      this.statusButton.textContent = '完了';
      this.statusButton.classList.add('status-toggle-label--completed');
    } else {
      this.statusButton.textContent = '未実施';
      this.statusButton.classList.remove('status-toggle-label--completed');
    }
  }

  /**
   * 保存処理
   */
  private async handleSave(): Promise<void> {
    const dialogBody = this.dialog?.getBodyElement();
    if (!dialogBody) return;

    const form = dialogBody.querySelector('form') as HTMLFormElement;
    const formData = new FormData(form);

    const taskName = (formData.get('taskName') as string)?.trim();
    const workDate = this.datePicker?.getValue();

    // バリデーション
    if (!taskName) {
      await Dialog.alert('タスク名を入力してください。');
      return;
    }

    if (!workDate) {
      await Dialog.alert('作業日を選択してください。');
      return;
    }

    // 更新データを作成
    const updateData: any = {
      taskName,
      description: (formData.get('description') as string) || '',
      workDate,
      assignee: (formData.get('assignee') as string) || '',
      color: this.colorPicker?.getValue() || '#3b82f6',
      status: this.currentStatus,
    };

    // 完了日が編集されている場合は含める
    if (this.editedCompletedDate !== null) {
      updateData.completedDate = this.editedCompletedDate;
    }

    try {
      await put(`/tasks/${this.options.task.taskId}`, updateData);

      // 成功コールバック
      if (this.options.onSave) {
        this.options.onSave();
      }

      // ダイアログを閉じる
      this.close();

    } catch (error) {
      console.error('タスクの更新に失敗しました:', error);
      await Dialog.alert('タスクの更新に失敗しました。');
    }
  }

  /**
   * 削除処理
   */
  private async handleDelete(): Promise<void> {
    const confirmed = await Dialog.confirm(
      `タスク「${this.options.task.taskName}」を削除しますか？\nこの操作は取り消せません。`,
      'タスク削除の確認'
    );

    if (!confirmed) return;

    try {
      await del(`/tasks/${this.options.task.taskId}`);

      // 成功コールバック
      if (this.options.onDelete) {
        this.options.onDelete();
      }

      // ダイアログを閉じる
      this.close();

    } catch (error) {
      console.error('タスクの削除に失敗しました:', error);
      await Dialog.alert('タスクの削除に失敗しました。');
    }
  }
}

export default TaskEditDialog;
