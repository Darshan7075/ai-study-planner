import { useEffect, useState } from "react";
import { createPortal } from "react-dom";

let _addToast = null;

export function toast(message, type = "info", duration = 4000) {
  if (_addToast) _addToast({ message, type, duration, id: Date.now() });
}

export default function ToastProvider() {
  const [toasts, setToasts] = useState([]);

  useEffect(() => {
    _addToast = (t) => setToasts((prev) => [...prev, t]);
    return () => { _addToast = null; };
  }, []);

  const remove = (id) => setToasts((prev) => prev.filter((t) => t.id !== id));

  useEffect(() => {
    toasts.forEach((t) => {
      const timer = setTimeout(() => remove(t.id), t.duration);
      return () => clearTimeout(timer);
    });
  }, [toasts]);

  const icons = { success: "✅", error: "❌", info: "💡" };

  return createPortal(
    <div className="toast-container">
      {toasts.map((t) => (
        <div
          key={t.id}
          className={`toast toast-${t.type}`}
          onClick={() => remove(t.id)}
          style={{ cursor: "pointer" }}
        >
          <span style={{ fontSize: "1.1rem" }}>{icons[t.type]}</span>
          <span>{t.message}</span>
        </div>
      ))}
    </div>,
    document.body
  );
}
