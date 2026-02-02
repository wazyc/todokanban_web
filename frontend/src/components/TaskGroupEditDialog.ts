/**
 * TODO Kanban Web タスクグループ編集ダイアログ
 *
 * 既存タスクグループとタスクを編集するダイアログ。
 */

import { Dialog } from './Dialog';
import { ColorPicker, PRESET_COLORS } from './ColorPicker';
import { get, post, put, del } from '../utils/api';
import { Task, TaskGroup, Assignee, TaskSet, TaskSetItem } from '../types';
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
  taskSet: TaskSet & { items: TaskSetItem[] };
}

/**
 * 新規タスク
 */
interface NewTask {
  taskName: string;
  description: string;
  workDate: string;
  assignee: string;
  color: string;
}

/**
 * TaskGroupEditDialogのオプション
 */
export interface TaskGroupEditDialogOptions {
  /** 編集対象のグループ */
  group: TaskGroup;
  /** グループ内のタスク一覧 */
  tasks: Task[];
  /** 保存成功時のコールバック */
  onSave?: () => void;
  /** ダイアログ閉じる時のコールバック */
  onClose?: () => void;
}

/**
 * タスクグループ編集ダイアログクラス
 */
export class TaskGroupEditDialog {
  private options: TaskGroupEditDialogOptions;
  private dialog: Dialog | null = null;
  private assignees: Assignee[] = [];
  private taskSets: TaskSet[] = [];
  private existingTasks: Task[] = [];
  private newTasks: NewTask[] = [];
  private editingTaskId: number | null = null;
  private tasksContainer: HTMLElement | null = null;
  private groupNameInput: HTMLInputElement | null = null;
  private colorPickers: ColorPicker[] = [];
  private editingColor: string = '';

  /**
   * コンストラクタ
   *
   * @param options - ダイアログオプション
   */
  constructor(options: TaskGroupEditDialogOptions) {
    this.options = options;
    this.existingTasks = [...options.tasks];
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
      title: 'タスクグループ編集',
      content,
      size: 'xl',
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
    container.className = 'task-group-edit-dialog';

    // グループ名入力
    const groupNameSection = document.createElement('div');
    groupNameSection.className = 'form-group';
    const groupNameLabel = document.createElement('label');
    groupNameLabel.className = 'form-label';
    groupNameLabel.textContent = 'タスクグループ名';
    groupNameSection.appendChild(groupNameLabel);

    const groupNameRow = document.createElement('div');
    groupNameRow.className = 'group-name-row';

    this.groupNameInput = document.createElement('input');
    this.groupNameInput.type = 'text';
    this.groupNameInput.name = 'groupName';
    this.groupNameInput.className = 'form-input';
    this.groupNameInput.value = this.options.group.groupName;
    this.groupNameInput.addEventListener('blur', () => this.handleGroupNameChange());
    groupNameRow.appendChild(this.groupNameInput);

    groupNameSection.appendChild(groupNameRow);
    container.appendChild(groupNameSection);

    // タスク一覧セクション
    const tasksSection = document.createElement('div');
    tasksSection.className = 'tasks-section';

    const tasksHeader = document.createElement('div');
    tasksHeader.className = 'tasks-header';

    const tasksTitle = document.createElement('h4');
    tasksTitle.textContent = 'タスク一覧';
    tasksHeader.appendChild(tasksTitle);

    tasksSection.appendChild(tasksHeader);

    // タスク一覧コンテナ
    this.tasksContainer = document.createElement('div');
    this.tasksContainer.className = 'tasks-container';
    this.renderTasks();
    tasksSection.appendChild(this.tasksContainer);

    // タスク追加ボタン（タスク一覧の下に配置）
    const addButtonContainer = document.createElement('div');
    addButtonContainer.className = 'tasks-add-button-container';

    const addButton = document.createElement('button');
    addButton.type = 'button';
    addButton.className = 'btn btn--primary btn--sm';
    addButton.textContent = 'タスク追加';
    addButton.dataset.testid = 'add-task-button';
    addButton.addEventListener('click', () => this.addNewTask());
    addButtonContainer.appendChild(addButton);

    tasksSection.appendChild(addButtonContainer);

    container.appendChild(tasksSection);

    // タスクセットから追加セクション
    const taskSetSection = this.createTaskSetSection();
    container.appendChild(taskSetSection);

    // グループ削除セクション（未完了タスクがない場合のみ）
    const pendingCount = this.existingTasks.filter(t => t.status === 'pending').length + this.newTasks.length;
    if (pendingCount === 0) {
      const deleteSection = this.createDeleteSection();
      container.appendChild(deleteSection);
    }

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

    const row = document.createElement('div');
    row.className = 'task-set-section__row';

    // タスクセット選択
    const selectGroup = document.createElement('div');
    selectGroup.className = 'form-group';
    const selectLabel = document.createElement('label');
    selectLabel.className = 'form-label';
    selectLabel.textContent = 'タスクセットから追加';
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
    applyButton.textContent = 'タスクセット一式を追加';
    applyButton.dataset.testid = 'apply-task-set-button';
    applyButton.addEventListener('click', async () => {
      await this.applyTaskSet(taskSetSelect.value, baseDateInput.value);
    });
    row.appendChild(applyButton);

    section.appendChild(row);

    return section;
  }

  /**
   * グループ削除セクションを作成
   *
   * @returns セクション要素
   */
  private createDeleteSection(): HTMLElement {
    const section = document.createElement('div');
    section.className = 'delete-section';

    const deleteButton = document.createElement('button');
    deleteButton.type = 'button';
    deleteButton.className = 'btn btn--danger';
    deleteButton.textContent = 'このタスクグループを削除する';
    deleteButton.dataset.testid = 'delete-group-button';
    deleteButton.addEventListener('click', () => this.handleDeleteGroup());

    section.appendChild(deleteButton);

    return section;
  }

  /**
   * タスク一覧をレンダリング
   */
  private renderTasks(): void {
    if (!this.tasksContainer) return;

    this.tasksContainer.innerHTML = '';
    this.colorPickers = [];

    // 既存タスク
    for (const task of this.existingTasks) {
      const row = this.createExistingTaskRow(task);
      this.tasksContainer.appendChild(row);
    }

    // 新規タスク
    for (let i = 0; i < this.newTasks.length; i++) {
      const task = this.newTasks[i];
      const row = this.createNewTaskRow(i, task);
      this.tasksContainer.appendChild(row);
    }

    if (this.existingTasks.length === 0 && this.newTasks.length === 0) {
      const emptyMessage = document.createElement('p');
      emptyMessage.className = 'tasks-empty';
      emptyMessage.textContent = 'タスクがありません。';
      this.tasksContainer.appendChild(emptyMessage);
    }
  }

  /**
   * 既存タスク行を作成
   *
   * @param task - タスクデータ
   * @returns タスク行要素
   */
  private createExistingTaskRow(task: Task): HTMLElement {
    const row = document.createElement('div');
    row.className = 'task-row';
    row.dataset.taskId = String(task.taskId);

    if (this.editingTaskId === task.taskId) {
      // 編集モード
      return this.createEditingTaskRow(task);
    }

    // 表示モード
    const nameCell = document.createElement('div');
    nameCell.className = 'task-row__name';
    nameCell.textContent = task.taskName;
    row.appendChild(nameCell);

    const descCell = document.createElement('div');
    descCell.className = 'task-row__description';
    descCell.textContent = task.description || '-';
    row.appendChild(descCell);

    const dateCell = document.createElement('div');
    dateCell.className = 'task-row__date';
    dateCell.textContent = task.workDate;
    row.appendChild(dateCell);

    const assigneeCell = document.createElement('div');
    assigneeCell.className = 'task-row__assignee';
    assigneeCell.textContent = task.assignee || '-';
    row.appendChild(assigneeCell);

    // 色表示
    const colorCell = document.createElement('div');
    colorCell.className = 'task-row__color';
    const colorIndicator = document.createElement('span');
    colorIndicator.className = 'task-row__color-indicator';
    colorIndicator.style.backgroundColor = task.color;
    colorCell.appendChild(colorIndicator);
    row.appendChild(colorCell);

    // 状態表示
    const statusCell = document.createElement('div');
    statusCell.className = 'task-row__status';
    if (task.status === 'completed') {
      statusCell.textContent = `完了 ${task.completedDate || ''}`;
    } else {
      statusCell.textContent = '未実施';
    }
    row.appendChild(statusCell);

    const actionsCell = document.createElement('div');
    actionsCell.className = 'task-row__actions';

    const editButton = document.createElement('button');
    editButton.type = 'button';
    editButton.className = 'btn btn--sm btn--secondary';
    editButton.textContent = '編集';
    editButton.dataset.testid = `edit-task-${task.taskId}`;
    editButton.addEventListener('click', () => {
      this.editingTaskId = task.taskId;
      this.renderTasks();
    });
    actionsCell.appendChild(editButton);

    const deleteButton = document.createElement('button');
    deleteButton.type = 'button';
    deleteButton.className = 'btn btn--sm btn--danger btn--icon';
    deleteButton.innerHTML = '<svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polyline points="3 6 5 6 21 6"></polyline><path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"></path></svg>';
    deleteButton.title = '削除';
    deleteButton.dataset.testid = `delete-task-${task.taskId}`;
    deleteButton.addEventListener('click', async () => {
      await this.handleDeleteTask(task.taskId);
    });
    actionsCell.appendChild(deleteButton);

    row.appendChild(actionsCell);

    return row;
  }

  /**
   * 編集中タスク行を作成
   *
   * @param task - タスクデータ
   * @returns タスク行要素
   */
  private createEditingTaskRow(task: Task): HTMLElement {
    const row = document.createElement('div');
    row.className = 'task-row task-row--editing';
    row.dataset.taskId = String(task.taskId);

    // 編集中の色を初期化
    this.editingColor = task.color;

    // タスク名
    const nameInput = document.createElement('input');
    nameInput.type = 'text';
    nameInput.className = 'form-input';
    nameInput.value = task.taskName;
    nameInput.dataset.testid = `task-name-${task.taskId}`;
    row.appendChild(nameInput);

    // 説明
    const descInput = document.createElement('input');
    descInput.type = 'text';
    descInput.className = 'form-input form-input--desc';
    descInput.value = task.description;
    descInput.placeholder = '説明';
    descInput.dataset.testid = `task-desc-${task.taskId}`;
    row.appendChild(descInput);

    // 作業日
    const dateInput = document.createElement('input');
    dateInput.type = 'date';
    dateInput.className = 'form-input';
    dateInput.value = task.workDate;
    dateInput.dataset.testid = `work-date-${task.taskId}`;
    row.appendChild(dateInput);

    // 担当者
    const assigneeSelect = document.createElement('select');
    assigneeSelect.className = 'form-select';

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
    row.appendChild(assigneeSelect);

    // 色選択
    const colorPicker = new ColorPicker({
      value: task.color,
      onChange: (color) => {
        this.editingColor = color;
      },
    });
    this.colorPickers.push(colorPicker);
    row.appendChild(colorPicker.render());

    // 操作ボタン
    const actionsCell = document.createElement('div');
    actionsCell.className = 'task-row__actions';

    const saveButton = document.createElement('button');
    saveButton.type = 'button';
    saveButton.className = 'btn btn--sm btn--primary';
    saveButton.textContent = '保存';
    saveButton.dataset.testid = `save-task-${task.taskId}`;
    saveButton.addEventListener('click', async () => {
      await this.saveExistingTask(task.taskId, nameInput.value, descInput.value, dateInput.value, assigneeSelect.value, this.editingColor);
    });
    actionsCell.appendChild(saveButton);

    const cancelButton = document.createElement('button');
    cancelButton.type = 'button';
    cancelButton.className = 'btn btn--sm btn--secondary';
    cancelButton.textContent = 'キャンセル';
    cancelButton.addEventListener('click', () => {
      this.editingTaskId = null;
      this.editingColor = '';
      this.renderTasks();
    });
    actionsCell.appendChild(cancelButton);

    row.appendChild(actionsCell);

    return row;
  }

  /**
   * 新規タスク行を作成
   *
   * @param index - インデックス
   * @param task - タスクデータ
   * @returns タスク行要素
   */
  private createNewTaskRow(index: number, task: NewTask): HTMLElement {
    const row = document.createElement('div');
    row.className = 'task-row task-row--new';
    row.dataset.index = String(index);

    // タスク名
    const nameInput = document.createElement('input');
    nameInput.type = 'text';
    nameInput.className = 'form-input';
    nameInput.value = task.taskName;
    nameInput.placeholder = 'タスク名';
    nameInput.dataset.testid = `task-name-new-${index}`;
    nameInput.addEventListener('input', (e) => {
      this.newTasks[index].taskName = (e.target as HTMLInputElement).value;
    });
    row.appendChild(nameInput);

    // 説明
    const descInput = document.createElement('input');
    descInput.type = 'text';
    descInput.className = 'form-input form-input--desc';
    descInput.value = task.description;
    descInput.placeholder = '説明';
    descInput.dataset.testid = `task-desc-new-${index}`;
    descInput.addEventListener('input', (e) => {
      this.newTasks[index].description = (e.target as HTMLInputElement).value;
    });
    row.appendChild(descInput);

    // 作業日
    const dateInput = document.createElement('input');
    dateInput.type = 'date';
    dateInput.className = 'form-input';
    dateInput.value = task.workDate;
    dateInput.dataset.testid = `work-date-new-${index}`;
    dateInput.addEventListener('change', (e) => {
      this.newTasks[index].workDate = (e.target as HTMLInputElement).value;
    });
    row.appendChild(dateInput);

    // 担当者
    const assigneeSelect = document.createElement('select');
    assigneeSelect.className = 'form-select';
    assigneeSelect.dataset.testid = `assignee-new-${index}`;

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
      this.newTasks[index].assignee = (e.target as HTMLSelectElement).value;
    });
    row.appendChild(assigneeSelect);

    // 色選択
    const colorPicker = new ColorPicker({
      value: task.color,
      onChange: (color) => {
        this.newTasks[index].color = color;
      },
    });
    this.colorPickers.push(colorPicker);
    row.appendChild(colorPicker.render());

    // 操作ボタン
    const actionsCell = document.createElement('div');
    actionsCell.className = 'task-row__actions';

    const saveButton = document.createElement('button');
    saveButton.type = 'button';
    saveButton.className = 'btn btn--sm btn--primary';
    saveButton.textContent = '保存';
    saveButton.dataset.testid = `save-new-${index}`;
    saveButton.addEventListener('click', async () => {
      await this.saveNewTask(index);
    });
    actionsCell.appendChild(saveButton);

    const cancelButton = document.createElement('button');
    cancelButton.type = 'button';
    cancelButton.className = 'btn btn--sm btn--secondary';
    cancelButton.textContent = 'キャンセル';
    cancelButton.addEventListener('click', () => {
      this.newTasks.splice(index, 1);
      this.renderTasks();
    });
    actionsCell.appendChild(cancelButton);

    row.appendChild(actionsCell);

    return row;
  }

  /**
   * グループ名変更ハンドラ
   */
  private async handleGroupNameChange(): Promise<void> {
    if (!this.groupNameInput) return;

    const newName = this.groupNameInput.value.trim();
    if (newName === this.options.group.groupName) return;

    try {
      await put(`/task-groups/${this.options.group.groupId}`, { groupName: newName });
      this.options.group.groupName = newName;

      if (this.options.onSave) {
        this.options.onSave();
      }
    } catch (error) {
      console.error('グループ名の更新に失敗しました:', error);
      await Dialog.alert('グループ名の更新に失敗しました。');
    }
  }

  /**
   * 新規タスクを追加
   */
  private addNewTask(): void {
    this.newTasks.push({
      taskName: '',
      description: '',
      workDate: this.formatDate(new Date()),
      assignee: '',
      color: PRESET_COLORS[0].color,
    });
    this.renderTasks();
  }

  /**
   * 既存タスクを保存
   *
   * @param taskId - タスクID
   * @param taskName - タスク名
   * @param description - 説明
   * @param workDate - 作業日
   * @param assignee - 担当者
   * @param color - 色
   */
  private async saveExistingTask(taskId: number, taskName: string, description: string, workDate: string, assignee: string, color: string): Promise<void> {
    if (!taskName.trim()) {
      await Dialog.alert('タスク名を入力してください。');
      return;
    }

    try {
      await put(`/tasks/${taskId}`, {
        taskName: taskName.trim(),
        description,
        workDate,
        assignee,
        color,
      });

      // ローカルデータを更新
      const task = this.existingTasks.find(t => t.taskId === taskId);
      if (task) {
        task.taskName = taskName.trim();
        task.description = description;
        task.workDate = workDate;
        task.assignee = assignee;
        task.color = color;
      }

      this.editingTaskId = null;
      this.editingColor = '';
      this.renderTasks();

      if (this.options.onSave) {
        this.options.onSave();
      }
    } catch (error) {
      console.error('タスクの更新に失敗しました:', error);
      await Dialog.alert('タスクの更新に失敗しました。');
    }
  }

  /**
   * 新規タスクを保存
   *
   * @param index - インデックス
   */
  private async saveNewTask(index: number): Promise<void> {
    const task = this.newTasks[index];

    if (!task.taskName.trim()) {
      await Dialog.alert('タスク名を入力してください。');
      return;
    }

    if (!task.workDate) {
      await Dialog.alert('作業日を入力してください。');
      return;
    }

    try {
      const response = await post<{ task: Task }>('/tasks', {
        groupId: this.options.group.groupId,
        taskName: task.taskName.trim(),
        description: task.description,
        workDate: task.workDate,
        assignee: task.assignee,
        color: task.color,
      });

      // 新規タスクを既存タスクに移動
      this.existingTasks.push(response.task);
      this.newTasks.splice(index, 1);
      this.renderTasks();

      if (this.options.onSave) {
        this.options.onSave();
      }
    } catch (error) {
      console.error('タスクの登録に失敗しました:', error);
      await Dialog.alert('タスクの登録に失敗しました。');
    }
  }

  /**
   * タスク削除ハンドラ
   *
   * @param taskId - タスクID
   */
  private async handleDeleteTask(taskId: number): Promise<void> {
    const task = this.existingTasks.find(t => t.taskId === taskId);
    const taskName = task?.taskName || '';

    const confirmed = await Dialog.confirm(
      `タスク「${taskName}」を削除しますか？\nこの操作は取り消せません。`,
      'タスク削除の確認'
    );

    if (!confirmed) return;

    try {
      await del(`/tasks/${taskId}`);

      // ローカルデータから削除
      this.existingTasks = this.existingTasks.filter(t => t.taskId !== taskId);
      this.renderTasks();

      if (this.options.onSave) {
        this.options.onSave();
      }
    } catch (error) {
      console.error('タスクの削除に失敗しました:', error);
      await Dialog.alert('タスクの削除に失敗しました。');
    }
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
      const response = await get<TaskSetDetailResponse>(`/task-sets/${taskSetId}`);
      const items = response.taskSet?.items || [];

      // タスクを追加
      const baseDateObj = this.parseDate(baseDate);
      for (const item of items) {
        const workDate = addBusinessDays(baseDateObj, item.daysOffset);
        this.newTasks.push({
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
   * グループ削除ハンドラ
   */
  private async handleDeleteGroup(): Promise<void> {
    const confirmed = await Dialog.confirm(
      `タスクグループ「${this.options.group.groupName}」を削除しますか？\nこの操作は取り消せません。`,
      'グループ削除の確認'
    );

    if (!confirmed) return;

    try {
      await del(`/task-groups/${this.options.group.groupId}`);

      if (this.options.onSave) {
        this.options.onSave();
      }

      this.close();
    } catch (error) {
      console.error('グループの削除に失敗しました:', error);
      await Dialog.alert('グループの削除に失敗しました。');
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

export default TaskGroupEditDialog;
