/**
 * TODO Kanban Web タスクグループ作成ダイアログ
 *
 * 新規タスクグループとタスクを作成するダイアログ。
 */

import { Dialog } from './Dialog';
import { ColorPicker, PRESET_COLORS } from './ColorPicker';
import { DatePicker } from './DatePicker';
import { get, post } from '../utils/api';
import { Assignee, TaskSet, TaskSetItem } from '../types';
import { addBusinessDays } from '../utils/businessDays';

/**
 * 担当者一覧APIレスポンス
 */
interface AssigneesResponse {
  assignees: Assignee[];
}

/**
 * タスクセット一覧APIレスポンス
 */
interface TaskSetsResponse {
  taskSets: TaskSet[];
}

/**
 * タスクセット詳細APIレスポンス
 */
interface TaskSetDetailResponse {
  taskSet: TaskSet;
  items: TaskSetItem[];
}

/**
 * 編集中のタスク
 */
interface EditingTask {
  taskName: string;
  description: string;
  workDate: string;
  assignee: string;
  color: string;
}

/**
 * TaskGroupCreateDialogのオプション
 */
export interface TaskGroupCreateDialogOptions {
  /** 保存成功時のコールバック */
  onSave?: () => void;
  /** ダイアログ閉じる時のコールバック */
  onClose?: () => void;
}

/**
 * タスクグループ作成ダイアログクラス
 */
export class TaskGroupCreateDialog {
  private options: TaskGroupCreateDialogOptions;
  private dialog: Dialog | null = null;
  private assignees: Assignee[] = [];
  private taskSets: TaskSet[] = [];
  private tasks: EditingTask[] = [];
  private tasksContainer: HTMLElement | null = null;
  private groupNameInput: HTMLInputElement | null = null;
  private colorPickers: ColorPicker[] = [];
  private datePickers: DatePicker[] = [];

  /**
   * コンストラクタ
   *
   * @param options - ダイアログオプション
   */
  constructor(options: TaskGroupCreateDialogOptions = {}) {
    this.options = options;
  }

  /**
   * ダイアログを表示
   */
  async show(): Promise<void> {
    // データを読み込み
    await Promise.all([
      this.loadAssignees(),
      this.loadTaskSets(),
    ]);

    // ダイアログコンテンツを作成
    const content = this.createContent();

    // ダイアログを作成
    this.dialog = new Dialog({
      title: 'タスク登録',
      content,
      size: 'lg',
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
    container.className = 'task-group-create-dialog';

    // グループ名入力
    const groupNameSection = document.createElement('div');
    groupNameSection.className = 'form-group';
    const groupNameLabel = document.createElement('label');
    groupNameLabel.className = 'form-label';
    groupNameLabel.textContent = 'タスクグループ名（任意）';
    groupNameSection.appendChild(groupNameLabel);

    this.groupNameInput = document.createElement('input');
    this.groupNameInput.type = 'text';
    this.groupNameInput.name = 'groupName';
    this.groupNameInput.className = 'form-input';
    this.groupNameInput.placeholder = 'グループ名を入力';
    groupNameSection.appendChild(this.groupNameInput);

    container.appendChild(groupNameSection);

    // タスク一覧セクション
    const tasksSection = document.createElement('div');
    tasksSection.className = 'tasks-section';

    const tasksHeader = document.createElement('div');
    tasksHeader.className = 'tasks-header';

    const tasksTitle = document.createElement('h4');
    tasksTitle.textContent = 'タスク一覧';
    tasksHeader.appendChild(tasksTitle);

    const addButton = document.createElement('button');
    addButton.type = 'button';
    addButton.className = 'btn btn--primary btn--sm';
    addButton.textContent = 'タスク追加';
    addButton.dataset.testid = 'add-task-button';
    addButton.addEventListener('click', () => this.addTask());
    tasksHeader.appendChild(addButton);

    tasksSection.appendChild(tasksHeader);

    // タスク一覧コンテナ
    this.tasksContainer = document.createElement('div');
    this.tasksContainer.className = 'tasks-container';
    this.renderTasks();
    tasksSection.appendChild(this.tasksContainer);

    container.appendChild(tasksSection);

    // タスクセットから追加セクション
    const taskSetSection = this.createTaskSetSection();
    container.appendChild(taskSetSection);

    return container;
  }

  /**
   * タスクセットから追加セクションを作成
   *
   * @returns セクション要素
   */
  private createTaskSetSection(): HTMLElement {
    const section = document.createElement('div');
    section.className = 'task-set-section';

    const sectionTitle = document.createElement('h4');
    sectionTitle.textContent = 'タスクセットから追加';
    section.appendChild(sectionTitle);

    const row = document.createElement('div');
    row.className = 'task-set-section__row';

    // タスクセット選択
    const selectGroup = document.createElement('div');
    selectGroup.className = 'form-group';
    const selectLabel = document.createElement('label');
    selectLabel.className = 'form-label';
    selectLabel.textContent = 'タスクセット';
    selectGroup.appendChild(selectLabel);

    const taskSetSelect = document.createElement('select');
    taskSetSelect.className = 'form-select';
    taskSetSelect.dataset.testid = 'task-set-select';

    const emptyOption = document.createElement('option');
    emptyOption.value = '';
    emptyOption.textContent = '-- 選択してください --';
    taskSetSelect.appendChild(emptyOption);

    for (const taskSet of this.taskSets) {
      const option = document.createElement('option');
      option.value = String(taskSet.taskSetId);
      option.textContent = taskSet.taskSetName;
      taskSetSelect.appendChild(option);
    }

    selectGroup.appendChild(taskSetSelect);
    row.appendChild(selectGroup);

    // 基準日
    const dateGroup = document.createElement('div');
    dateGroup.className = 'form-group';
    const dateLabel = document.createElement('label');
    dateLabel.className = 'form-label';
    dateLabel.textContent = '基準日';
    dateGroup.appendChild(dateLabel);

    const baseDateInput = document.createElement('input');
    baseDateInput.type = 'date';
    baseDateInput.className = 'form-input';
    baseDateInput.dataset.testid = 'base-date-input';
    baseDateInput.value = this.formatDate(new Date());
    dateGroup.appendChild(baseDateInput);

    row.appendChild(dateGroup);

    // まとめて追加ボタン
    const applyButton = document.createElement('button');
    applyButton.type = 'button';
    applyButton.className = 'btn btn--secondary';
    applyButton.textContent = 'まとめて追加';
    applyButton.dataset.testid = 'apply-task-set-button';
    applyButton.addEventListener('click', async () => {
      await this.applyTaskSet(taskSetSelect.value, baseDateInput.value);
    });
    row.appendChild(applyButton);

    section.appendChild(row);

    return section;
  }

  /**
   * タスク一覧をレンダリング
   */
  private renderTasks(): void {
    if (!this.tasksContainer) return;

    this.tasksContainer.innerHTML = '';
    this.colorPickers = [];
    this.datePickers = [];

    if (this.tasks.length === 0) {
      const emptyMessage = document.createElement('p');
      emptyMessage.className = 'tasks-empty';
      emptyMessage.textContent = 'タスクがありません。「タスク追加」ボタンをクリックして追加してください。';
      this.tasksContainer.appendChild(emptyMessage);
      return;
    }

    for (let i = 0; i < this.tasks.length; i++) {
      const task = this.tasks[i];
      const row = this.createTaskRow(i, task);
      this.tasksContainer.appendChild(row);
    }
  }

  /**
   * タスク行を作成
   *
   * @param index - タスクのインデックス
   * @param task - タスクデータ
   * @returns タスク行要素
   */
  private createTaskRow(index: number, task: EditingTask): HTMLElement {
    const row = document.createElement('div');
    row.className = 'task-row task-row--create';
    row.dataset.index = String(index);

    // タスク名
    const nameInput = document.createElement('input');
    nameInput.type = 'text';
    nameInput.className = 'form-input';
    nameInput.value = task.taskName;
    nameInput.placeholder = 'タスク名';
    nameInput.dataset.testid = `task-name-${index}`;
    nameInput.addEventListener('input', (e) => {
      this.tasks[index].taskName = (e.target as HTMLInputElement).value;
    });
    row.appendChild(nameInput);

    // 説明
    const descInput = document.createElement('input');
    descInput.type = 'text';
    descInput.className = 'form-input form-input--desc';
    descInput.value = task.description;
    descInput.placeholder = '説明';
    descInput.dataset.testid = `task-desc-${index}`;
    descInput.addEventListener('input', (e) => {
      this.tasks[index].description = (e.target as HTMLInputElement).value;
    });
    row.appendChild(descInput);

    // 作業日
    const dateInput = document.createElement('input');
    dateInput.type = 'date';
    dateInput.className = 'form-input';
    dateInput.value = task.workDate;
    dateInput.dataset.testid = `work-date-${index}`;
    dateInput.addEventListener('change', (e) => {
      this.tasks[index].workDate = (e.target as HTMLInputElement).value;
    });
    row.appendChild(dateInput);

    // 担当者
    const assigneeSelect = document.createElement('select');
    assigneeSelect.className = 'form-select';
    assigneeSelect.dataset.testid = `task-assignee-${index}`;

    const emptyOption = document.createElement('option');
    emptyOption.value = '';
    emptyOption.textContent = '担当者';
    assigneeSelect.appendChild(emptyOption);

    for (const assignee of this.assignees) {
      const option = document.createElement('option');
      option.value = assignee.assigneeName;
      option.textContent = assignee.assigneeName;
      if (assignee.assigneeName === task.assignee) {
        option.selected = true;
      }
      assigneeSelect.appendChild(option);
    }

    assigneeSelect.addEventListener('change', (e) => {
      this.tasks[index].assignee = (e.target as HTMLSelectElement).value;
    });
    row.appendChild(assigneeSelect);

    // 色
    const colorPicker = new ColorPicker({
      value: task.color,
      onChange: (color) => {
        this.tasks[index].color = color;
      },
    });
    this.colorPickers.push(colorPicker);
    row.appendChild(colorPicker.render());

    // 削除ボタン
    const deleteButton = document.createElement('button');
    deleteButton.type = 'button';
    deleteButton.className = 'btn btn--sm btn--danger btn--icon';
    deleteButton.innerHTML = '<svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polyline points="3 6 5 6 21 6"></polyline><path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"></path></svg>';
    deleteButton.title = '削除';
    deleteButton.dataset.testid = `delete-task-${index}`;
    deleteButton.addEventListener('click', () => this.removeTask(index));
    row.appendChild(deleteButton);

    return row;
  }

  /**
   * タスクを追加
   */
  private addTask(): void {
    this.saveCurrentInputValues();
    this.tasks.push({
      taskName: '',
      description: '',
      workDate: this.formatDate(new Date()),
      assignee: '',
      color: PRESET_COLORS[0].color,
    });
    this.renderTasks();
  }

  /**
   * タスクを削除
   *
   * @param index - 削除するタスクのインデックス
   */
  private removeTask(index: number): void {
    this.saveCurrentInputValues();
    this.tasks.splice(index, 1);
    this.renderTasks();
  }

  /**
   * タスクセットを適用
   *
   * @param taskSetId - タスクセットID
   * @param baseDate - 基準日
   */
  private async applyTaskSet(taskSetId: string, baseDate: string): Promise<void> {
    if (!taskSetId || !baseDate) {
      await Dialog.alert('タスクセットと基準日を選択してください。');
      return;
    }

    try {
      const response = await get<{ taskSet: TaskSet & { items: TaskSetItem[] } }>(`/task-sets/${taskSetId}`);
      const { taskSet } = response;
      const items = taskSet.items || [];

      // 現在の入力値を保存
      this.saveCurrentInputValues();

      // グループ名が空の場合はタスクセット名を設定
      if (this.groupNameInput && !this.groupNameInput.value.trim()) {
        this.groupNameInput.value = taskSet.taskSetName;
      } else if (this.groupNameInput && this.groupNameInput.value.trim()) {
        // 既に入力がある場合は上書き確認
        const confirmed = await Dialog.confirm(
          `グループ名を「${taskSet.taskSetName}」に上書きしますか？`,
          '確認'
        );
        if (confirmed) {
          this.groupNameInput.value = taskSet.taskSetName;
        }
      }

      // タスクを追加
      const baseDateObj = this.parseDate(baseDate);
      for (const item of items) {
        const workDate = addBusinessDays(baseDateObj, item.daysOffset);
        this.tasks.push({
          taskName: item.taskName,
          description: item.description,
          workDate: this.formatDate(workDate),
          assignee: '',
          color: item.color,
        });
      }

      this.renderTasks();

    } catch (error) {
      console.error('タスクセットの取得に失敗しました:', error);
      await Dialog.alert('タスクセットの取得に失敗しました。');
    }
  }

  /**
   * 現在の入力値を保存
   */
  private saveCurrentInputValues(): void {
    if (!this.tasksContainer) return;

    const rows = this.tasksContainer.querySelectorAll('.task-row');
    rows.forEach((row, index) => {
      const nameInput = row.querySelector(`input[data-testid="task-name-${index}"]`) as HTMLInputElement;
      const descInput = row.querySelector(`input[data-testid="task-desc-${index}"]`) as HTMLInputElement;
      const dateInput = row.querySelector(`input[data-testid="work-date-${index}"]`) as HTMLInputElement;
      const assigneeSelect = row.querySelector(`select[data-testid="task-assignee-${index}"]`) as HTMLSelectElement;

      if (this.tasks[index]) {
        if (nameInput) this.tasks[index].taskName = nameInput.value;
        if (descInput) this.tasks[index].description = descInput.value;
        if (dateInput) this.tasks[index].workDate = dateInput.value;
        if (assigneeSelect) this.tasks[index].assignee = assigneeSelect.value;
      }
    });
  }

  /**
   * 保存処理
   */
  private async handleSave(): Promise<void> {
    // 入力値を保存
    this.saveCurrentInputValues();

    // バリデーション
    if (this.tasks.length === 0) {
      await Dialog.alert('タスクを1つ以上追加してください。');
      return;
    }

    // 空のタスク名をチェック
    const emptyTasks = this.tasks.filter(task => !task.taskName.trim());
    if (emptyTasks.length > 0) {
      await Dialog.alert('タスク名が入力されていないタスクがあります。');
      return;
    }

    // 作業日未入力をチェック
    const noDateTasks = this.tasks.filter(task => !task.workDate);
    if (noDateTasks.length > 0) {
      await Dialog.alert('作業日が入力されていないタスクがあります。');
      return;
    }

    // 保存データを作成
    const saveData = {
      groupName: this.groupNameInput?.value?.trim() || '',
      tasks: this.tasks.map(task => ({
        taskName: task.taskName.trim(),
        description: task.description,
        workDate: task.workDate,
        assignee: task.assignee,
        color: task.color,
      })),
    };

    try {
      await post('/tasks/batch', saveData);

      // 成功コールバック
      if (this.options.onSave) {
        this.options.onSave();
      }

      // ダイアログを閉じる
      this.close();

    } catch (error) {
      console.error('タスクの登録に失敗しました:', error);
      await Dialog.alert('タスクの登録に失敗しました。');
    }
  }

  /**
   * 日付をYYYY-MM-DD形式に変換
   *
   * @param date - 日付
   * @returns YYYY-MM-DD形式の文字列
   */
  private formatDate(date: Date): string {
    const year = date.getFullYear();
    const month = String(date.getMonth() + 1).padStart(2, '0');
    const day = String(date.getDate()).padStart(2, '0');
    return `${year}-${month}-${day}`;
  }

  /**
   * YYYY-MM-DD形式の文字列をDateに変換
   *
   * @param dateStr - YYYY-MM-DD形式の文字列
   * @returns Date
   */
  private parseDate(dateStr: string): Date {
    const [year, month, day] = dateStr.split('-').map(Number);
    return new Date(year, month - 1, day);
  }
}

export default TaskGroupCreateDialog;
