/**
 * TODO Kanban Web タスクセット編集ダイアログ
 *
 * タスクセットの作成・編集を行うダイアログ。
 */

import { Dialog } from './Dialog';
import { ColorPicker, PRESET_COLORS } from './ColorPicker';
import { get, post, put } from '../utils/api';
import { TaskSet, TaskSetItem } from '../types';

/**
 * タスクセット詳細APIレスポンス
 */
interface TaskSetDetailResponse {
  taskSet: TaskSet;
  items: TaskSetItem[];
}

/**
 * 編集中のアイテム
 */
interface EditingItem {
  taskName: string;
  description: string;
  daysOffset: number;
  color: string;
}

/**
 * TaskSetEditDialogのオプション
 */
export interface TaskSetEditDialogOptions {
  /** 編集対象のタスクセットID（新規作成時はundefined） */
  taskSetId?: number;
  /** 保存成功時のコールバック */
  onSave?: () => void;
  /** ダイアログ閉じる時のコールバック */
  onClose?: () => void;
}

/**
 * タスクセット編集ダイアログクラス
 */
export class TaskSetEditDialog {
  private options: TaskSetEditDialogOptions;
  private dialog: Dialog | null = null;
  private isEditMode: boolean;
  private taskSet: TaskSet | null = null;
  private items: EditingItem[] = [];
  private itemsContainer: HTMLElement | null = null;
  private colorPickers: ColorPicker[] = [];

  /**
   * コンストラクタ
   *
   * @param options - ダイアログオプション
   */
  constructor(options: TaskSetEditDialogOptions = {}) {
    this.options = options;
    this.isEditMode = options.taskSetId !== undefined;
  }

  /**
   * ダイアログを表示
   */
  async show(): Promise<void> {
    // 編集モードの場合は既存データを読み込み
    if (this.isEditMode && this.options.taskSetId) {
      await this.loadTaskSet();
    }

    // ダイアログコンテンツを作成
    const content = this.createContent();

    // ダイアログを作成
    this.dialog = new Dialog({
      title: this.isEditMode ? 'タスクセット編集' : 'タスクセット作成',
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
   * タスクセットを読み込み
   */
  private async loadTaskSet(): Promise<void> {
    try {
      const response = await get<{ taskSet: TaskSet & { items: TaskSetItem[] } }>(`/task-sets/${this.options.taskSetId}`);
      this.taskSet = response.taskSet;
      const items = response.taskSet.items || [];
      this.items = items.map(item => ({
        taskName: item.taskName,
        description: item.description,
        daysOffset: item.daysOffset,
        color: item.color,
      }));
    } catch (error) {
      console.error('タスクセットの取得に失敗しました:', error);
    }
  }

  /**
   * ダイアログコンテンツを作成
   *
   * @returns コンテンツ要素
   */
  private createContent(): HTMLElement {
    const container = document.createElement('div');
    container.className = 'task-set-edit-dialog';

    // フォーム
    const form = document.createElement('form');
    form.className = 'task-set-edit-form';

    // タスクセット名
    const nameGroup = this.createFormGroup('タスクセット名', 'taskSetName');
    const nameInput = document.createElement('input');
    nameInput.type = 'text';
    nameInput.name = 'taskSetName';
    nameInput.className = 'form-input';
    nameInput.value = this.taskSet?.taskSetName || '';
    nameInput.required = true;
    nameGroup.appendChild(nameInput);
    form.appendChild(nameGroup);

    // 説明
    const descGroup = this.createFormGroup('説明', 'description');
    const descInput = document.createElement('textarea');
    descInput.name = 'description';
    descInput.className = 'form-input';
    descInput.rows = 2;
    descInput.value = this.taskSet?.description || '';
    descGroup.appendChild(descInput);
    form.appendChild(descGroup);

    container.appendChild(form);

    // アイテム一覧セクション
    const itemsSection = document.createElement('div');
    itemsSection.className = 'task-set-items-section';

    const itemsHeader = document.createElement('div');
    itemsHeader.className = 'task-set-items-header';

    const itemsTitle = document.createElement('h4');
    itemsTitle.textContent = 'タスクアイテム';
    itemsHeader.appendChild(itemsTitle);

    const addButton = document.createElement('button');
    addButton.type = 'button';
    addButton.className = 'btn btn--primary btn--sm';
    addButton.textContent = 'アイテム追加';
    addButton.dataset.testid = 'add-item-button';
    addButton.addEventListener('click', () => this.addItem());
    itemsHeader.appendChild(addButton);

    itemsSection.appendChild(itemsHeader);

    // アイテム一覧コンテナ
    this.itemsContainer = document.createElement('div');
    this.itemsContainer.className = 'task-set-items';
    this.renderItems();
    itemsSection.appendChild(this.itemsContainer);

    container.appendChild(itemsSection);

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
   * アイテム一覧をレンダリング
   */
  private renderItems(): void {
    if (!this.itemsContainer) return;

    this.itemsContainer.innerHTML = '';
    this.colorPickers = [];

    if (this.items.length === 0) {
      const emptyMessage = document.createElement('p');
      emptyMessage.className = 'task-set-items__empty';
      emptyMessage.textContent = 'アイテムがありません。「アイテム追加」ボタンをクリックして追加してください。';
      this.itemsContainer.appendChild(emptyMessage);
      return;
    }

    for (let i = 0; i < this.items.length; i++) {
      const item = this.items[i];
      const itemEl = this.createItemElement(i, item);
      this.itemsContainer.appendChild(itemEl);
    }
  }

  /**
   * アイテム要素を作成
   *
   * @param index - アイテムのインデックス
   * @param item - アイテムデータ
   * @returns アイテム要素
   */
  private createItemElement(index: number, item: EditingItem): HTMLElement {
    const itemEl = document.createElement('div');
    itemEl.className = 'task-set-item';
    itemEl.dataset.index = String(index);

    // 順序表示
    const orderNumber = document.createElement('span');
    orderNumber.className = 'task-set-item__order-number';
    orderNumber.textContent = String(index + 1);
    itemEl.appendChild(orderNumber);

    // タスク名
    const nameInput = document.createElement('input');
    nameInput.type = 'text';
    nameInput.className = 'form-input';
    nameInput.value = item.taskName;
    nameInput.placeholder = 'タスク名';
    nameInput.dataset.testid = `item-name-${index}`;
    nameInput.addEventListener('input', (e) => {
      this.items[index].taskName = (e.target as HTMLInputElement).value;
    });
    itemEl.appendChild(nameInput);

    // 説明
    const descInput = document.createElement('input');
    descInput.type = 'text';
    descInput.className = 'form-input form-input--desc';
    descInput.value = item.description;
    descInput.placeholder = '説明';
    descInput.dataset.testid = `item-desc-${index}`;
    descInput.addEventListener('input', (e) => {
      this.items[index].description = (e.target as HTMLInputElement).value;
    });
    itemEl.appendChild(descInput);

    // 日数オフセット
    const offsetInput = document.createElement('input');
    offsetInput.type = 'number';
    offsetInput.className = 'form-input task-set-item__offset-input';
    offsetInput.value = String(item.daysOffset);
    offsetInput.min = '-99';
    offsetInput.max = '99';
    offsetInput.title = '基準日からの営業日オフセット';
    offsetInput.dataset.testid = `item-offset-${index}`;
    offsetInput.addEventListener('input', (e) => {
      this.items[index].daysOffset = parseInt((e.target as HTMLInputElement).value) || 0;
    });
    itemEl.appendChild(offsetInput);

    // 色
    const colorPicker = new ColorPicker({
      value: item.color,
      onChange: (color) => {
        this.items[index].color = color;
      },
    });
    this.colorPickers.push(colorPicker);
    itemEl.appendChild(colorPicker.render());

    // 移動ボタン
    const moveUpButton = document.createElement('button');
    moveUpButton.type = 'button';
    moveUpButton.className = 'btn btn--sm btn--icon';
    moveUpButton.textContent = '↑';
    moveUpButton.disabled = index === 0;
    moveUpButton.dataset.testid = `move-up-${index}`;
    moveUpButton.addEventListener('click', () => this.moveItem(index, -1));
    itemEl.appendChild(moveUpButton);

    const moveDownButton = document.createElement('button');
    moveDownButton.type = 'button';
    moveDownButton.className = 'btn btn--sm btn--icon';
    moveDownButton.textContent = '↓';
    moveDownButton.disabled = index === this.items.length - 1;
    moveDownButton.dataset.testid = `move-down-${index}`;
    moveDownButton.addEventListener('click', () => this.moveItem(index, 1));
    itemEl.appendChild(moveDownButton);

    // 削除ボタン
    const deleteButton = document.createElement('button');
    deleteButton.type = 'button';
    deleteButton.className = 'btn btn--sm btn--danger btn--icon';
    deleteButton.innerHTML = '<svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polyline points="3 6 5 6 21 6"></polyline><path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"></path></svg>';
    deleteButton.title = '削除';
    deleteButton.dataset.testid = `delete-item-${index}`;
    deleteButton.addEventListener('click', () => this.removeItem(index));
    itemEl.appendChild(deleteButton);

    return itemEl;
  }

  /**
   * アイテムを追加
   */
  private addItem(): void {
    this.items.push({
      taskName: '',
      description: '',
      daysOffset: 0,
      color: PRESET_COLORS[0].color,
    });
    this.renderItems();
  }

  /**
   * アイテムを削除
   *
   * @param index - 削除するアイテムのインデックス
   */
  private removeItem(index: number): void {
    this.items.splice(index, 1);
    this.renderItems();
  }

  /**
   * アイテムを移動
   *
   * @param index - 移動するアイテムのインデックス
   * @param direction - 移動方向（-1: 上、1: 下）
   */
  private moveItem(index: number, direction: number): void {
    const newIndex = index + direction;
    if (newIndex < 0 || newIndex >= this.items.length) return;

    // 入力値を保存
    this.saveCurrentInputValues();

    // 順序を入れ替え
    const temp = this.items[index];
    this.items[index] = this.items[newIndex];
    this.items[newIndex] = temp;

    this.renderItems();
  }

  /**
   * 現在の入力値を保存
   */
  private saveCurrentInputValues(): void {
    if (!this.itemsContainer) return;

    const itemElements = this.itemsContainer.querySelectorAll('.task-set-item');
    itemElements.forEach((itemEl, index) => {
      const nameInput = itemEl.querySelector(`input[data-testid="item-name-${index}"]`) as HTMLInputElement;
      const descInput = itemEl.querySelector(`input[data-testid="item-desc-${index}"]`) as HTMLInputElement;
      const offsetInput = itemEl.querySelector(`input[data-testid="item-offset-${index}"]`) as HTMLInputElement;

      if (nameInput && this.items[index]) {
        this.items[index].taskName = nameInput.value;
      }
      if (descInput && this.items[index]) {
        this.items[index].description = descInput.value;
      }
      if (offsetInput && this.items[index]) {
        this.items[index].daysOffset = parseInt(offsetInput.value) || 0;
      }
    });
  }

  /**
   * 保存処理
   */
  private async handleSave(): Promise<void> {
    const dialogBody = this.dialog?.getBodyElement();
    if (!dialogBody) return;

    // 入力値を保存
    this.saveCurrentInputValues();

    const form = dialogBody.querySelector('form') as HTMLFormElement;
    const formData = new FormData(form);

    const taskSetName = (formData.get('taskSetName') as string)?.trim();

    // バリデーション
    if (!taskSetName) {
      await Dialog.alert('タスクセット名を入力してください。');
      return;
    }

    if (this.items.length === 0) {
      await Dialog.alert('タスクアイテムを1つ以上追加してください。');
      return;
    }

    // 空のタスク名をチェック
    const emptyItems = this.items.filter(item => !item.taskName.trim());
    if (emptyItems.length > 0) {
      await Dialog.alert('タスク名が入力されていないアイテムがあります。');
      return;
    }

    // 保存データを作成
    const saveData = {
      taskSetName,
      description: (formData.get('description') as string) || '',
      items: this.items.map((item, index) => ({
        itemOrder: index + 1,
        taskName: item.taskName.trim(),
        description: item.description,
        daysOffset: item.daysOffset,
        color: item.color,
      })),
    };

    try {
      if (this.isEditMode && this.options.taskSetId) {
        await put(`/task-sets/${this.options.taskSetId}`, saveData);
      } else {
        await post('/task-sets', saveData);
      }

      // 成功コールバック
      if (this.options.onSave) {
        this.options.onSave();
      }

      // ダイアログを閉じる
      this.close();

    } catch (error) {
      console.error('タスクセットの保存に失敗しました:', error);
      await Dialog.alert('タスクセットの保存に失敗しました。');
    }
  }
}

export default TaskSetEditDialog;
