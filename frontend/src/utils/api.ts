/**
 * TODO Kanban Web API通信モジュール
 *
 * バックエンドAPIとの通信を管理する。
 */

/**
 * APIレスポンスの基本型
 */
export interface ApiResponse<T = unknown> {
  success: boolean;
  data?: T;
  error?: {
    code: string;
    message: string;
    details?: Record<string, string>;
  };
}

/**
 * APIエラークラス
 */
export class ApiError extends Error {
  constructor(
    public code: string,
    message: string,
    public details?: Record<string, string>
  ) {
    super(message);
    this.name = 'ApiError';
  }
}

/**
 * APP_ROOTを取得
 *
 * @returns APP_ROOT値
 */
function getAppRoot(): string {
  // HTMLのmeta tagまたはdata属性から取得
  const appRootMeta = document.querySelector<HTMLMetaElement>('meta[name="app-root"]');
  if (appRootMeta) {
    return appRootMeta.content;
  }
  
  // デフォルト値
  return 'todokanban';
}

/**
 * ログイン画面にリダイレクト
 *
 * @param appRoot - アプリケーションルートパス
 */
function redirectToLogin(appRoot: string): void {
  window.location.href = `/${appRoot}/login`;
}

/**
 * APIリクエストを実行
 *
 * @param endpoint - APIエンドポイント（APP_ROOT以降のパス）
 * @param options - fetchオプション
 * @returns APIレスポンス
 * @throws ApiError - API呼び出しに失敗した場合
 */
export async function apiRequest<T = unknown>(
  endpoint: string,
  options: RequestInit = {}
): Promise<T> {
  const appRoot = getAppRoot();
  const url = `/${appRoot}/api${endpoint}`;

  const defaultHeaders: Record<string, string> = {
    'Content-Type': 'application/json',
  };

  const response = await fetch(url, {
    ...options,
    headers: {
      ...defaultHeaders,
      ...options.headers,
    },
  });

  const json: ApiResponse<T> = await response.json();

  if (!json.success) {
    const error = json.error || { code: 'UNKNOWN_ERROR', message: '不明なエラー' };
    
    // 401エラー（未認証）の場合、ログイン画面にリダイレクト
    if (response.status === 401 || error.code === 'UNAUTHORIZED') {
      redirectToLogin(appRoot);
    }
    
    throw new ApiError(error.code, error.message, error.details);
  }

  return json.data as T;
}

/**
 * GETリクエストを実行
 *
 * @param endpoint - APIエンドポイント
 * @returns APIレスポンスデータ
 */
export async function get<T = unknown>(endpoint: string): Promise<T> {
  return apiRequest<T>(endpoint, { method: 'GET' });
}

/**
 * POSTリクエストを実行
 *
 * @param endpoint - APIエンドポイント
 * @param data - 送信データ
 * @returns APIレスポンスデータ
 */
export async function post<T = unknown>(endpoint: string, data?: unknown): Promise<T> {
  return apiRequest<T>(endpoint, {
    method: 'POST',
    body: data ? JSON.stringify(data) : undefined,
  });
}

/**
 * PUTリクエストを実行
 *
 * @param endpoint - APIエンドポイント
 * @param data - 送信データ
 * @returns APIレスポンスデータ
 */
export async function put<T = unknown>(endpoint: string, data?: unknown): Promise<T> {
  return apiRequest<T>(endpoint, {
    method: 'PUT',
    body: data ? JSON.stringify(data) : undefined,
  });
}

/**
 * DELETEリクエストを実行
 *
 * @param endpoint - APIエンドポイント
 * @returns APIレスポンスデータ
 */
export async function del<T = unknown>(endpoint: string): Promise<T> {
  return apiRequest<T>(endpoint, { method: 'DELETE' });
}

// デフォルトエクスポート
export default {
  get,
  post,
  put,
  del,
};
