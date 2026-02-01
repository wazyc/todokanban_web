/**
 * API通信モジュールのテスト
 */

import { apiRequest, get, post, put, del, ApiError } from './api';

// fetchをモック
const mockFetch = jest.fn();
global.fetch = mockFetch;

// location.hrefをモック
const originalLocation = window.location;
delete (window as { location?: Location }).location;
window.location = { ...originalLocation, href: '' } as Location;

// DOMのモック
beforeEach(() => {
  document.head.innerHTML = '';
  mockFetch.mockClear();
  window.location.href = '';
});

afterAll(() => {
  window.location = originalLocation;
});

describe('apiRequest', () => {
  test('成功レスポンスを返す', async () => {
    mockFetch.mockResolvedValueOnce({
      json: async () => ({
        success: true,
        data: { message: 'success' },
      }),
    });

    const result = await apiRequest('/test');
    expect(result).toEqual({ message: 'success' });
    expect(mockFetch).toHaveBeenCalledWith('/todokanban/api/test', expect.any(Object));
  });

  test('APP_ROOTをmetaタグから取得する', async () => {
    // metaタグを追加
    const meta = document.createElement('meta');
    meta.name = 'app-root';
    meta.content = 'custom-root';
    document.head.appendChild(meta);

    mockFetch.mockResolvedValueOnce({
      json: async () => ({
        success: true,
        data: {},
      }),
    });

    await apiRequest('/test');
    expect(mockFetch).toHaveBeenCalledWith('/custom-root/api/test', expect.any(Object));
  });

  test('エラーレスポンスでApiErrorをスローする', async () => {
    mockFetch.mockResolvedValue({
      json: async () => ({
        success: false,
        error: {
          code: 'VALIDATION_ERROR',
          message: '入力値が不正です',
        },
      }),
    });

    await expect(apiRequest('/test')).rejects.toThrow(ApiError);
    
    // 2回目のアサーション用にリセット
    mockFetch.mockResolvedValue({
      json: async () => ({
        success: false,
        error: {
          code: 'VALIDATION_ERROR',
          message: '入力値が不正です',
        },
      }),
    });
    
    await expect(apiRequest('/test')).rejects.toMatchObject({
      code: 'VALIDATION_ERROR',
      message: '入力値が不正です',
    });
  });

  test('401エラーでログイン画面にリダイレクトする', async () => {
    mockFetch.mockResolvedValueOnce({
      status: 401,
      json: async () => ({
        success: false,
        error: {
          code: 'UNAUTHORIZED',
          message: '認証が必要です',
        },
      }),
    });

    await expect(apiRequest('/test')).rejects.toThrow(ApiError);
    expect(window.location.href).toContain('/login');
  });

  test('Content-Typeヘッダーを設定する', async () => {
    mockFetch.mockResolvedValueOnce({
      json: async () => ({
        success: true,
        data: {},
      }),
    });

    await apiRequest('/test');
    expect(mockFetch).toHaveBeenCalledWith(
      expect.any(String),
      expect.objectContaining({
        headers: expect.objectContaining({
          'Content-Type': 'application/json',
        }),
      })
    );
  });
});

describe('get', () => {
  test('GETリクエストを送信する', async () => {
    mockFetch.mockResolvedValueOnce({
      json: async () => ({
        success: true,
        data: { items: [1, 2, 3] },
      }),
    });

    const result = await get('/items');
    expect(result).toEqual({ items: [1, 2, 3] });
    expect(mockFetch).toHaveBeenCalledWith(
      expect.any(String),
      expect.objectContaining({
        method: 'GET',
      })
    );
  });
});

describe('post', () => {
  test('POSTリクエストを送信する', async () => {
    mockFetch.mockResolvedValueOnce({
      json: async () => ({
        success: true,
        data: { id: 1 },
      }),
    });

    const result = await post('/items', { name: 'test' });
    expect(result).toEqual({ id: 1 });
    expect(mockFetch).toHaveBeenCalledWith(
      expect.any(String),
      expect.objectContaining({
        method: 'POST',
        body: JSON.stringify({ name: 'test' }),
      })
    );
  });

  test('データなしでPOSTリクエストを送信できる', async () => {
    mockFetch.mockResolvedValueOnce({
      json: async () => ({
        success: true,
        data: null,
      }),
    });

    await post('/action');
    expect(mockFetch).toHaveBeenCalledWith(
      expect.any(String),
      expect.objectContaining({
        method: 'POST',
        body: undefined,
      })
    );
  });
});

describe('put', () => {
  test('PUTリクエストを送信する', async () => {
    mockFetch.mockResolvedValueOnce({
      json: async () => ({
        success: true,
        data: { id: 1, name: 'updated' },
      }),
    });

    const result = await put('/items/1', { name: 'updated' });
    expect(result).toEqual({ id: 1, name: 'updated' });
    expect(mockFetch).toHaveBeenCalledWith(
      expect.any(String),
      expect.objectContaining({
        method: 'PUT',
        body: JSON.stringify({ name: 'updated' }),
      })
    );
  });
});

describe('del', () => {
  test('DELETEリクエストを送信する', async () => {
    mockFetch.mockResolvedValueOnce({
      json: async () => ({
        success: true,
        data: null,
      }),
    });

    const result = await del('/items/1');
    expect(result).toBeNull();
    expect(mockFetch).toHaveBeenCalledWith(
      expect.any(String),
      expect.objectContaining({
        method: 'DELETE',
      })
    );
  });
});
