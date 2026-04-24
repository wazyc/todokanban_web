/**
 * TODO Kanban Web メイン画面エントリーポイント
 *
 * メイン画面のTypeScript処理を管理する。
 * タスク一覧の表示、モード切り替え、フィルタリング、定期ポーリングを実装。
 */

import './styles/main.scss';
import { get, post, put, del } from './utils/api';
import { NormalMode } from './components/NormalMode';
import { KanbanMode } from './components/KanbanMode';
import { Dialog } from './components/Dialog';
import { TaskEditDialog } from './components/TaskEditDialog';
import { TaskGroupCreateDialog } from './components/TaskGroupCreateDialog';
import { TaskGroupEditDialog } from './components/TaskGroupEditDialog';
import { AssigneeDialog } from './components/AssigneeDialog';
import { TaskSetManagementDialog } from './components/TaskSetManagementDialog';
import { SystemSettingsDialog } from './components/SystemSettingsDialog';
import { Task, TaskGroup, ViewMode, FilterSettings } from './types';

/**
 * タスク一覧APIレスポンス
 */
interface TasksResponse {
  tasks: Task[];
}

/**
 * タスクグループ一覧APIレスポンス
 */
interface TaskGroupsResponse {
  groups: TaskGroup[];
}

/**
 * メイン画面コントローラークラス
 */
class MainController {
  /** 現在の表示モード */
  private viewMode: ViewMode = 'normal';
  
  /** フィルター設定 */
  private filterSettings: FilterSettings = {
    showCompleted: true,
    sortOrder: 'group',
  };
  
  /** タスク一覧 */
  private tasks: Task[] = [];
  
  /** タスクグループ一覧 */
  private groups: TaskGroup[] = [];
  
  /** 通常モードコンポーネント */
  private normalMode: NormalMode;
  
  /** かんばんモードコンポーネント */
  private kanbanMode: KanbanMode;
  
  /** ポーリングタイマーID */
  private pollingTimer: number | null = null;
  
  /** ポーリング間隔（ミリ秒） */
  private readonly POLLING_INTERVAL = 30000;
  
  /** ローディング中フラグ */
  private isLoading = false;

  /** ローカルストレージキー（フィルター設定） */
  private readonly STORAGE_KEY_FILTER = 'todokanban-filter-settings';

  /**
   * コンストラクタ
   */
  constructor() {
    // コンポーネント初期化
    this.normalMode = new NormalMode({
      onTaskClick: this.handleTaskClick.bind(this),
      onGroupClick: this.handleGroupClick.bind(this),
      onGroupDelete: this.handleGroupDelete.bind(this),
    });
    
    this.kanbanMode = new KanbanMode({
      onTaskClick: this.handleTaskClick.bind(this),
      onTaskDateChange: this.handleTaskDateChange.bind(this),
      onTaskReorder: this.handleTaskReorder.bind(this),
    });
  }

  /**
   * 初期化
   */
  async init(): Promise<void> {
    console.log('MainController: 初期化開始');
    
    // ローカルストレージからフィルター設定を復元
    this.loadFilterSettingsFromStorage();
    
    // イベントリスナーを設定
    this.setupEventListeners();
    
    // 初期データを読み込み
    await this.loadData();
    
    // 定期ポーリングを開始
    this.startPolling();
    
    console.log('MainController: 初期化完了');
  }

  /**
   * イベントリスナーを設定
   */
  private setupEventListeners(): void {
    // モード切替ボタン
    const btnNormalMode = document.getElementById('btn-normal-mode');
    const btnKanbanMode = document.getElementById('btn-kanban-mode');
    
    btnNormalMode?.addEventListener('click', () => this.switchMode('normal'));
    btnKanbanMode?.addEventListener('click', () => this.switchMode('kanban'));
    
    // フィルター：完了済み表示
    const chkShowCompleted = document.getElementById('chk-show-completed') as HTMLInputElement;
    chkShowCompleted?.addEventListener('change', () => {
      this.filterSettings.showCompleted = chkShowCompleted.checked;
      this.saveFilterSettingsToStorage();
      this.renderContent();
    });
    
    // フィルター：並び順
    const sortRadios = document.querySelectorAll('input[name="sort-order"]');
    sortRadios.forEach((radio) => {
      radio.addEventListener('change', (e) => {
        const target = e.target as HTMLInputElement;
        this.filterSettings.sortOrder = target.value as 'date' | 'group';
        this.saveFilterSettingsToStorage();
        this.renderContent();
      });
    });
    
    // ヘッダーボタン
    const btnNewTask = document.getElementById('btn-new-task');
    const btnAssigneeMaster = document.getElementById('btn-assignee-master');
    const btnTaskSet = document.getElementById('btn-task-set');
    const btnSettings = document.getElementById('btn-settings');
    const btnLogout = document.getElementById('btn-logout');
    
    btnNewTask?.addEventListener('click', () => this.openNewTaskDialog());
    btnAssigneeMaster?.addEventListener('click', () => this.openAssigneeMasterDialog());
    btnTaskSet?.addEventListener('click', () => this.openTaskSetDialog());
    btnSettings?.addEventListener('click', () => this.openSettingsDialog());
    btnLogout?.addEventListener('click', () => this.handleLogout());
  }

  /**
   * モードを切り替える
   *
   * @param mode - 切り替え先のモード
   */
  private switchMode(mode: ViewMode): void {
    if (this.viewMode === mode) return;
    
    this.viewMode = mode;
    
    // ボタンのスタイルを更新
    const btnNormalMode = document.getElementById('btn-normal-mode');
    const btnKanbanMode = document.getElementById('btn-kanban-mode');
    
    if (mode === 'normal') {
      btnNormalMode?.classList.replace('btn--secondary', 'btn--primary');
      btnKanbanMode?.classList.replace('btn--primary', 'btn--secondary');
    } else {
      btnNormalMode?.classList.replace('btn--primary', 'btn--secondary');
      btnKanbanMode?.classList.replace('btn--secondary', 'btn--primary');
    }
    
    // フィルターオプションの表示切り替え（かんばんモードでは非表示）
    const filterBarLeft = document.querySelector('.filter-bar__left') as HTMLElement;
    const sortOptions = document.getElementById('sort-options');
    if (filterBarLeft) {
      filterBarLeft.style.display = mode === 'kanban' ? 'none' : 'flex';
    }
    if (sortOptions) {
      sortOptions.style.display = mode === 'kanban' ? 'none' : 'flex';
    }
    
    // コンテンツを再レンダリング
    this.renderContent();
  }

  /**
   * データを読み込む
   *
   * @param forceRender - 変更がなくても強制的に再描画するかどうか（デフォルト: false）
   */
  async loadData(forceRender = false): Promise<void> {
    if (this.isLoading) return;
    
    this.isLoading = true;
    // ポーリング時はローディング表示を出さない（初回ロード時のみ表示）
    const isInitialLoad = this.tasks.length === 0 && this.groups.length === 0;
    if (isInitialLoad) {
      this.showLoading(true);
    }
    this.hideError();
    
    try {
      // タスクとグループを並列で取得
      const [tasksResponse, groupsResponse] = await Promise.all([
        get<TasksResponse>('/tasks?status=all'),
        get<TaskGroupsResponse>('/task-groups'),
      ]);
      
      // データに変更があるかチェック
      const hasTasksChanged = this.hasDataChanged(this.tasks, tasksResponse.tasks);
      const hasGroupsChanged = this.hasDataChanged(this.groups, groupsResponse.groups);
      
      if (hasTasksChanged || hasGroupsChanged || forceRender) {
        this.tasks = tasksResponse.tasks;
        this.groups = groupsResponse.groups;
        
        // コンテンツをレンダリング（変更があった場合のみ）
        this.renderContent();
        console.log('データに変更があったため再描画しました');
      }
      
    } catch (error) {
      console.error('データの読み込みに失敗しました:', error);
      this.showError('データの読み込みに失敗しました。再度お試しください。');
    } finally {
      this.isLoading = false;
      if (isInitialLoad) {
        this.showLoading(false);
      }
    }
  }

  /**
   * データが変更されたかどうかをチェック
   *
   * @param oldData - 既存のデータ
   * @param newData - 新しいデータ
   * @returns 変更があればtrue
   */
  private hasDataChanged<T>(oldData: T[], newData: T[]): boolean {
    // 配列の長さが異なれば変更あり
    if (oldData.length !== newData.length) {
      return true;
    }
    
    // JSON文字列で比較（オブジェクトの深い比較）
    return JSON.stringify(oldData) !== JSON.stringify(newData);
  }

  /**
   * コンテンツをレンダリング
   */
  private renderContent(): void {
    const normalContainer = document.getElementById('normal-mode-container');
    const kanbanContainer = document.getElementById('kanban-mode-container');
    
    if (!normalContainer || !kanbanContainer) return;
    
    if (this.viewMode === 'normal') {
      // 通常モード
      normalContainer.style.display = 'block';
      kanbanContainer.style.display = 'none';
      
      // 既存のコンテンツをクリア
      normalContainer.innerHTML = '';
      
      // 通常モードをレンダリング
      const element = this.normalMode.render(this.tasks, this.groups, this.filterSettings);
      normalContainer.appendChild(element);
      
    } else {
      // かんばんモード
      normalContainer.style.display = 'none';
      kanbanContainer.style.display = 'block';
      
      // 既存のコンテンツをクリア
      kanbanContainer.innerHTML = '';
      
      // かんばんモードをレンダリング
      const element = this.kanbanMode.render(this.tasks, this.groups);
      kanbanContainer.appendChild(element);
    }
  }

  /**
   * 定期ポーリングを開始
   */
  private startPolling(): void {
    if (this.pollingTimer !== null) return;
    
    this.pollingTimer = window.setInterval(() => {
      this.loadData();
    }, this.POLLING_INTERVAL);
    
    console.log(`定期ポーリングを開始しました（${this.POLLING_INTERVAL / 1000}秒間隔）`);
  }

  /**
   * 定期ポーリングを停止
   */
  private stopPolling(): void {
    if (this.pollingTimer !== null) {
      window.clearInterval(this.pollingTimer);
      this.pollingTimer = null;
      console.log('定期ポーリングを停止しました');
    }
  }

  /**
   * ローディング表示を切り替え
   *
   * @param show - 表示するかどうか
   */
  private showLoading(show: boolean): void {
    const loadingIndicator = document.getElementById('loading-indicator');
    if (loadingIndicator) {
      loadingIndicator.style.display = show ? 'flex' : 'none';
    }
  }

  /**
   * エラーメッセージを表示
   *
   * @param message - エラーメッセージ
   */
  private showError(message: string): void {
    const errorMessage = document.getElementById('error-message');
    if (errorMessage) {
      errorMessage.textContent = message;
      errorMessage.style.display = 'block';
    }
  }

  /**
   * エラーメッセージを非表示
   */
  private hideError(): void {
    const errorMessage = document.getElementById('error-message');
    if (errorMessage) {
      errorMessage.style.display = 'none';
    }
  }

  /**
   * ローカルストレージからフィルター設定を読み込み
   */
  private loadFilterSettingsFromStorage(): void {
    try {
      const stored = localStorage.getItem(this.STORAGE_KEY_FILTER);
      if (stored) {
        const settings = JSON.parse(stored) as FilterSettings;
        this.filterSettings = settings;
        
        // UIに反映
        const chkShowCompleted = document.getElementById('chk-show-completed') as HTMLInputElement;
        if (chkShowCompleted) {
          chkShowCompleted.checked = settings.showCompleted;
        }
        
        const sortRadios = document.querySelectorAll('input[name="sort-order"]') as NodeListOf<HTMLInputElement>;
        sortRadios.forEach((radio) => {
          if (radio.value === settings.sortOrder) {
            radio.checked = true;
          }
        });
        
        console.log('フィルター設定を復元しました:', settings);
      }
    } catch (error) {
      console.error('フィルター設定の読み込みに失敗しました:', error);
      // エラー時はデフォルト設定を使用
    }
  }

  /**
   * フィルター設定をローカルストレージに保存
   */
  private saveFilterSettingsToStorage(): void {
    try {
      localStorage.setItem(this.STORAGE_KEY_FILTER, JSON.stringify(this.filterSettings));
      console.log('フィルター設定を保存しました:', this.filterSettings);
    } catch (error) {
      console.error('フィルター設定の保存に失敗しました:', error);
    }
  }

  /**
   * タスククリック時のハンドラ
   *
   * @param task - クリックされたタスク
   */
  private handleTaskClick(task: Task): void {
    console.log('タスクがクリックされました:', task);
    
    const dialog = new TaskEditDialog({
      task,
      onSave: () => this.loadData(true),
      onDelete: () => this.loadData(true),
    });
    dialog.show();
  }

  /**
   * タスク日付変更時のハンドラ（かんばんモードのドラッグ＆ドロップ）
   *
   * @param taskId - タスクID
   * @param newDate - 新しい作業日（YYYY-MM-DD形式）
   * @param insertOrder - 移動先での挿入位置（省略時は末尾）
   */
  private async handleTaskDateChange(
    taskId: number,
    newDate: string,
    insertOrder?: number
  ): Promise<void> {
    console.log(`タスク日付変更: taskId=${taskId}, newDate=${newDate}, insertOrder=${insertOrder}`);
    
    // 対象タスクを取得
    const task = this.tasks.find(t => t.taskId === taskId);
    if (!task) {
      console.error('タスクが見つかりません:', taskId);
      return;
    }
    
    const oldDate = task.workDate;
    
    // 同じ日付への移動は何もしない
    if (oldDate === newDate) {
      return;
    }
    
    try {
      // 1. タスクの日付を更新
      await put(`/tasks/${taskId}`, {
        taskName: task.taskName,
        workDate: newDate,
        description: task.description,
        assignee: task.assignee,
        color: task.color,
        status: task.status,
      });
      
      // 2. 移動先の日付で順序を設定
      const targetDateTasks = this.tasks.filter(t => 
        t.workDate === newDate && t.taskId !== taskId
      );
      
      // 挿入位置が指定されている場合は、その位置に挿入
      const newOrderTasks: Array<{taskId: number; order: number}> = [];
      let order = 0;
      
      if (insertOrder !== undefined) {
        // 既存のタスクを順番に配置し、指定位置に移動したタスクを挿入
        for (let i = 0; i < targetDateTasks.length; i++) {
          if (i === insertOrder) {
            newOrderTasks.push({ taskId, order: order++ });
          }
          newOrderTasks.push({ taskId: targetDateTasks[i].taskId, order: order++ });
        }
        // 末尾への挿入の場合
        if (insertOrder >= targetDateTasks.length) {
          newOrderTasks.push({ taskId, order: order++ });
        }
      } else {
        // 挿入位置が指定されていない場合は末尾に追加
        targetDateTasks.forEach(t => {
          newOrderTasks.push({ taskId: t.taskId, order: order++ });
        });
        newOrderTasks.push({ taskId, order: order++ });
      }
      
      await put('/tasks/reorder', {
        workDate: newDate,
        tasks: newOrderTasks,
      });
      
      // 3. 移動元の日付で順序を詰める
      const sourceDateTasks = this.tasks.filter(t => 
        t.workDate === oldDate && t.taskId !== taskId
      );
      
      if (sourceDateTasks.length > 0) {
        const sourceOrderTasks = sourceDateTasks.map((t, index) => ({
          taskId: t.taskId,
          order: index
        }));
        
        await put('/tasks/reorder', {
          workDate: oldDate,
          tasks: sourceOrderTasks,
        });
      }
      
      // 4. データを再読み込みして画面を更新
      await this.loadData();
      
      console.log('タスクの日付変更と順序更新が完了しました');
    } catch (error) {
      console.error('タスクの日付変更に失敗しました:', error);
      // エラー時は最新データを取得して再描画
      await this.loadData(true);
    }
  }

  /**
   * タスク並び替えハンドラ
   *
   * @param workDate - 作業日
   * @param tasksData - タスク情報の配列（taskId, order）
   */
  private async handleTaskReorder(
    workDate: string,
    tasksData: Array<{taskId: number; order: number}>
  ): Promise<void> {
    console.log(`タスク並び替え: workDate=${workDate}, tasksData=`, tasksData);

    try {
      await put('/tasks/reorder', {
        workDate: workDate,
        tasks: tasksData,
      });

      console.log('タスクの並び順を更新しました');

      // データを再読み込みして画面を更新
      await this.loadData();
    } catch (error) {
      console.error('タスク並び替えエラー:', error);
      alert('タスクの並び替えに失敗しました');

      // エラー時は画面をリロードして元に戻す
      await this.loadData();
    }
  }

  /**
   * グループクリック時のハンドラ
   *
   * @param group - クリックされたグループ
   */
  private handleGroupClick(group: TaskGroup): void {
    console.log('グループがクリックされました:', group);
    
    // グループに属するタスクを取得
    const groupTasks = this.tasks.filter(t => t.groupId === group.groupId);
    
    const dialog = new TaskGroupEditDialog({
      group,
      tasks: groupTasks,
      onSave: () => this.loadData(true),
    });
    dialog.show();
  }

  /**
   * グループ削除時のハンドラ
   *
   * @param group - 削除対象のグループ
   */
  private async handleGroupDelete(group: TaskGroup): Promise<void> {
    console.log('グループ削除がクリックされました:', group);
    
    const confirmed = await Dialog.confirm(
      `タスクグループ「${group.groupName}」を削除しますか？\nこの操作は取り消せません。`,
      'グループ削除の確認'
    );
    
    if (!confirmed) return;
    
    try {
      await del(`/task-groups/${group.groupId}`);
      await this.loadData(true);
    } catch (error) {
      console.error('グループの削除に失敗しました:', error);
      await Dialog.alert('グループの削除に失敗しました。');
    }
  }

  /**
   * 新規タスク登録ダイアログを開く
   */
  private openNewTaskDialog(): void {
    const dialog = new TaskGroupCreateDialog({
      onSave: () => this.loadData(true),
    });
    dialog.show();
  }

  /**
   * 担当者マスタダイアログを開く
   */
  private openAssigneeMasterDialog(): void {
    const dialog = new AssigneeDialog({});
    dialog.show();
  }

  /**
   * タスクセット管理ダイアログを開く
   */
  private openTaskSetDialog(): void {
    const dialog = new TaskSetManagementDialog({});
    dialog.show();
  }

  /**
   * 設定ダイアログを開く
   */
  private openSettingsDialog(): void {
    const dialog = new SystemSettingsDialog({
      onResetSuccess: () => this.loadData(true),
      onDisplayNameChanged: (newDisplayName: string) => this.updateHeaderUserInfo(newDisplayName),
    });
    dialog.show();
  }

  /**
   * ヘッダーのユーザー情報表示を更新
   */
  private updateHeaderUserInfo(displayName: string): void {
    const userInfoEl = document.querySelector('.main-header__user-info');
    if (userInfoEl && window.USER_INFO) {
      userInfoEl.textContent = `${window.USER_INFO.loginId} / ${displayName}`;
    }
  }

  /**
   * ログアウト処理
   */
  private async handleLogout(): Promise<void> {
    const confirmed = await Dialog.confirm('ログアウトしますか？', 'ログアウト確認');
    
    if (confirmed) {
      try {
        // ポーリングを停止
        this.stopPolling();
        
        // ログアウトAPI呼び出し
        await post('/auth/logout');
        
        // ログイン画面にリダイレクト
        const appRoot = document.querySelector<HTMLMetaElement>('meta[name="app-root"]')?.content || 'todokanban';
        window.location.href = `/${appRoot}/login`;
        
      } catch (error) {
        console.error('ログアウトに失敗しました:', error);
        Dialog.alert('ログアウトに失敗しました。', 'エラー');
      }
    }
  }

  /**
   * データを再読み込み（外部から呼び出し用）
   */
  async refresh(): Promise<void> {
    await this.loadData();
  }
}

/**
 * メインコントローラーのインスタンス
 */
let mainController: MainController | null = null;

/**
 * アプリケーション初期化
 */
function init(): void {
  console.log('TODO Kanban Web メイン画面を初期化しました');

  // DOMContentLoadedイベントで初期化
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', onDOMReady);
  } else {
    onDOMReady();
  }
}

/**
 * DOM準備完了時の処理
 */
async function onDOMReady(): Promise<void> {
  console.log('DOM準備完了');
  
  // メインコントローラーを初期化
  mainController = new MainController();
  await mainController.init();
}

// 初期化実行
init();

// モジュールエクスポート（テスト用）
export { init, onDOMReady, MainController };
