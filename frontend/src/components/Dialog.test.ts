/**
 * Dialogコンポーネントのテスト
 */

import { Dialog, DialogOptions, DialogButton } from './Dialog';

describe('Dialog', () => {
  let container: HTMLElement;

  beforeEach(() => {
    // DOMをクリア
    document.body.innerHTML = '';
    container = document.body;
  });

  afterEach(() => {
    // ダイアログを閉じる
    const backdrop = document.querySelector('.dialog-backdrop');
    if (backdrop) {
      backdrop.remove();
    }
  });

  describe('表示', () => {
    test('ダイアログを表示できる', () => {
      const dialog = new Dialog({
        title: 'テストダイアログ',
        content: 'テスト本文',
      });

      dialog.show();

      expect(document.querySelector('.dialog-backdrop')).toBeInTheDocument();
      expect(document.querySelector('.dialog')).toBeInTheDocument();
    });

    test('タイトルを表示する', () => {
      const dialog = new Dialog({
        title: 'テストタイトル',
        content: 'テスト本文',
      });

      dialog.show();

      const title = document.querySelector('.dialog__title');
      expect(title).toHaveTextContent('テストタイトル');
    });

    test('コンテンツを表示する', () => {
      const dialog = new Dialog({
        title: 'テスト',
        content: 'これはテスト本文です',
      });

      dialog.show();

      const body = document.querySelector('.dialog__body');
      expect(body).toHaveTextContent('これはテスト本文です');
    });

    test('HTMLコンテンツを表示できる', () => {
      const dialog = new Dialog({
        title: 'テスト',
        content: '<strong>太字テキスト</strong>',
      });

      dialog.show();

      const body = document.querySelector('.dialog__body');
      expect(body?.querySelector('strong')).toHaveTextContent('太字テキスト');
    });

    test('DOM要素をコンテンツとして使用できる', () => {
      const contentEl = document.createElement('div');
      contentEl.id = 'custom-content';
      contentEl.textContent = 'カスタムコンテンツ';

      const dialog = new Dialog({
        title: 'テスト',
        content: contentEl,
      });

      dialog.show();

      const body = document.querySelector('.dialog__body');
      expect(body?.querySelector('#custom-content')).toBeInTheDocument();
    });
  });

  describe('ボタン', () => {
    test('ボタンを表示する', () => {
      const dialog = new Dialog({
        title: 'テスト',
        content: '本文',
        buttons: [
          { label: 'OK', primary: true },
          { label: 'キャンセル' },
        ],
      });

      dialog.show();

      const footer = document.querySelector('.dialog__footer');
      const buttons = footer?.querySelectorAll('button');
      expect(buttons).toHaveLength(2);
      expect(buttons?.[0]).toHaveTextContent('OK');
      expect(buttons?.[1]).toHaveTextContent('キャンセル');
    });

    test('プライマリボタンにスタイルを適用する', () => {
      const dialog = new Dialog({
        title: 'テスト',
        content: '本文',
        buttons: [{ label: 'OK', primary: true }],
      });

      dialog.show();

      const button = document.querySelector('.dialog__footer button');
      expect(button).toHaveClass('btn--primary');
    });

    test('危険ボタンにスタイルを適用する', () => {
      const dialog = new Dialog({
        title: 'テスト',
        content: '本文',
        buttons: [{ label: '削除', danger: true }],
      });

      dialog.show();

      const button = document.querySelector('.dialog__footer button');
      expect(button).toHaveClass('btn--danger');
    });

    test('ボタンクリック時にコールバックを実行する', () => {
      const onClickMock = jest.fn();
      const dialog = new Dialog({
        title: 'テスト',
        content: '本文',
        buttons: [{ label: 'OK', onClick: onClickMock }],
      });

      dialog.show();

      const button = document.querySelector('.dialog__footer button') as HTMLButtonElement;
      button.click();

      expect(onClickMock).toHaveBeenCalled();
    });

    test('ボタンクリック後にダイアログを閉じる（デフォルト）', () => {
      const dialog = new Dialog({
        title: 'テスト',
        content: '本文',
        buttons: [{ label: 'OK' }],
      });

      dialog.show();

      const button = document.querySelector('.dialog__footer button') as HTMLButtonElement;
      button.click();

      expect(document.querySelector('.dialog-backdrop')).not.toBeInTheDocument();
    });

    test('closeOnClick=falseでボタンクリック後もダイアログを維持する', () => {
      const dialog = new Dialog({
        title: 'テスト',
        content: '本文',
        buttons: [{ label: 'OK', closeOnClick: false }],
      });

      dialog.show();

      const button = document.querySelector('.dialog__footer button') as HTMLButtonElement;
      button.click();

      expect(document.querySelector('.dialog-backdrop')).toBeInTheDocument();
    });
  });

  describe('閉じる操作', () => {
    test('閉じるボタンでダイアログを閉じる', () => {
      const dialog = new Dialog({
        title: 'テスト',
        content: '本文',
      });

      dialog.show();

      const closeButton = document.querySelector('.dialog__close') as HTMLButtonElement;
      closeButton.click();

      expect(document.querySelector('.dialog-backdrop')).not.toBeInTheDocument();
    });

    test('close()メソッドでダイアログを閉じる', () => {
      const dialog = new Dialog({
        title: 'テスト',
        content: '本文',
      });

      dialog.show();
      dialog.close();

      expect(document.querySelector('.dialog-backdrop')).not.toBeInTheDocument();
    });

    test('onCloseコールバックを実行する', () => {
      const onCloseMock = jest.fn();
      const dialog = new Dialog({
        title: 'テスト',
        content: '本文',
        onClose: onCloseMock,
      });

      dialog.show();
      dialog.close();

      expect(onCloseMock).toHaveBeenCalled();
    });

    test('バックドロップクリックでダイアログを閉じる', () => {
      const dialog = new Dialog({
        title: 'テスト',
        content: '本文',
        closeOnBackdrop: true,
      });

      dialog.show();

      const backdrop = document.querySelector('.dialog-backdrop') as HTMLElement;
      backdrop.click();

      expect(document.querySelector('.dialog-backdrop')).not.toBeInTheDocument();
    });

    test('closeOnBackdrop=falseでバックドロップクリックでも閉じない', () => {
      const dialog = new Dialog({
        title: 'テスト',
        content: '本文',
        closeOnBackdrop: false,
      });

      dialog.show();

      const backdrop = document.querySelector('.dialog-backdrop') as HTMLElement;
      backdrop.click();

      expect(document.querySelector('.dialog-backdrop')).toBeInTheDocument();
    });
  });

  describe('サイズ', () => {
    test('デフォルトサイズでダイアログを表示する', () => {
      const dialog = new Dialog({
        title: 'テスト',
        content: '本文',
      });

      dialog.show();

      const dialogEl = document.querySelector('.dialog');
      expect(dialogEl).not.toHaveClass('dialog--lg');
      expect(dialogEl).not.toHaveClass('dialog--sm');
    });

    test('ラージサイズでダイアログを表示する', () => {
      const dialog = new Dialog({
        title: 'テスト',
        content: '本文',
        size: 'lg',
      });

      dialog.show();

      const dialogEl = document.querySelector('.dialog');
      expect(dialogEl).toHaveClass('dialog--lg');
    });

    test('スモールサイズでダイアログを表示する', () => {
      const dialog = new Dialog({
        title: 'テスト',
        content: '本文',
        size: 'sm',
      });

      dialog.show();

      const dialogEl = document.querySelector('.dialog');
      expect(dialogEl).toHaveClass('dialog--sm');
    });
  });

  describe('静的メソッド', () => {
    test('alert()で確認ダイアログを表示する', async () => {
      setTimeout(() => {
        const button = document.querySelector('.dialog__footer button') as HTMLButtonElement;
        button.click();
      }, 0);

      await Dialog.alert('アラートメッセージ', 'アラート');

      expect(document.querySelector('.dialog-backdrop')).not.toBeInTheDocument();
    });

    test('confirm()でOKボタンクリック時にtrueを返す', async () => {
      setTimeout(() => {
        const buttons = document.querySelectorAll('.dialog__footer button');
        (buttons[0] as HTMLButtonElement).click(); // OKボタン
      }, 0);

      const result = await Dialog.confirm('確認メッセージ', '確認');

      expect(result).toBe(true);
    });

    test('confirm()でキャンセルボタンクリック時にfalseを返す', async () => {
      setTimeout(() => {
        const buttons = document.querySelectorAll('.dialog__footer button');
        (buttons[1] as HTMLButtonElement).click(); // キャンセルボタン
      }, 0);

      const result = await Dialog.confirm('確認メッセージ', '確認');

      expect(result).toBe(false);
    });
  });
});
