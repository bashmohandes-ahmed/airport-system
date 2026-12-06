// Tiny UI helpers: toasts and busy buttons.

function toastRoot() {
  let root = document.getElementById('toast-root');
  if (!root) {
    root = document.createElement('div');
    root.id = 'toast-root';
    root.setAttribute('role', 'status');
    root.setAttribute('aria-live', 'polite');
    document.body.appendChild(root);
  }
  return root;
}

/** type: 'info' | 'success' | 'error' */
export function toast(message, type = 'info', timeout = 4500) {
  const node = document.createElement('div');
  node.className = `toast ${type}`;
  node.textContent = message;
  toastRoot().appendChild(node);
  setTimeout(() => node.remove(), timeout);
}

/** Disables a button and shows a spinner while an async action runs. */
export function setBusy(button, busy, busyLabel = 'Please wait...') {
  if (!button) return;
  if (busy) {
    button.dataset.label = button.innerHTML;
    button.disabled = true;
    button.innerHTML = `<span class="spinner"></span> ${busyLabel}`;
  } else {
    button.disabled = false;
    if (button.dataset.label) button.innerHTML = button.dataset.label;
  }
}
