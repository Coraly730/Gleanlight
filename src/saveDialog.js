// 存檔碼的匯出與匯入對話框。Canvas 無法貼上文字，所以這裡用 DOM。
import { clearHeld } from './input.js';

const dialog = document.getElementById('save-dialog');
const title = document.getElementById('save-title');
const note = document.getElementById('save-note');
const code = document.getElementById('save-code');
const error = document.getElementById('save-error');
const confirm = document.getElementById('save-confirm');
const close = document.getElementById('save-close');

let onConfirm = null;

confirm.addEventListener('click', () => onConfirm?.());
close.addEventListener('click', () => dialog.close());

function open(texts, value, readOnly, handler) {
  title.textContent = texts.title;
  note.textContent = texts.note;
  confirm.textContent = texts.confirm;
  code.value = value;
  code.readOnly = readOnly;
  error.textContent = '';
  onConfirm = handler;
  clearHeld();
  dialog.showModal();
}

export const isDialogOpen = () => dialog.open;

export function openExportDialog(saveCode) {
  const texts = {
    title: '匯出存檔碼',
    note: '把這段文字貼到另一台裝置或瀏覽器，就能從現在這個時刻接著玩。',
    confirm: '複製'
  };
  open(texts, saveCode, true, async () => {
    try {
      await navigator.clipboard.writeText(saveCode);
      confirm.textContent = '已複製';
    } catch {
      code.select();
      error.textContent = '無法自動複製，請按 Ctrl+C 手動複製。';
    }
  });
  code.select();
}

// onImport 收到貼上的文字，失敗時回傳錯誤訊息，成功時回傳 null。
export function openImportDialog(onImport) {
  const texts = {
    title: '匯入存檔碼',
    note: '貼上存檔碼。匯入後會先存成一筆自動存檔，再從那裡接著玩。',
    confirm: '匯入'
  };
  open(texts, '', false, () => {
    const message = onImport(code.value);
    if (message) error.textContent = message;
    else dialog.close();
  });
  code.focus();
}
