import { useEffect, useRef, useSyncExternalStore } from "react";
import { btn } from "../lib/ui";

// In-app replacements for the browser's alert() and confirm() boxes.
//   notify("Ride published");                     — a short message strip
//   notify("Could not save", "error");
//   if (!(await confirmAction({ title: "Remove this ride?", danger: true }))) return;
// <FeedbackHost /> is mounted once in Root.

type Tone = "info" | "success" | "error";
type Notice = { id: number; text: string; tone: Tone };
type Ask = {
  title: string;
  body?: string;
  confirmLabel?: string;
  cancelLabel?: string;
  danger?: boolean;
  resolve: (ok: boolean) => void;
};

let notices: Notice[] = [];
let ask: Ask | null = null;
let snapshot: { notices: Notice[]; ask: Ask | null } = { notices, ask };
const listeners = new Set<() => void>();
const emit = () => {
  snapshot = { notices, ask };
  listeners.forEach((l) => l());
};
let nextId = 1;

/** Show a short message at the bottom of the screen. Errors stay a little longer. */
export function notify(text: string, tone: Tone = "info") {
  const id = nextId++;
  notices = [...notices.slice(-2), { id, text, tone }];
  emit();
  window.setTimeout(() => dismiss(id), tone === "error" ? 7000 : 4500);
}

/** Show an error from a caught value, with a fallback message. */
export function notifyError(err: unknown, fallback: string) {
  notify(err instanceof Error && err.message ? err.message : fallback, "error");
}

function dismiss(id: number) {
  notices = notices.filter((n) => n.id !== id);
  emit();
}

/** Ask a yes/no question in the app's own dialog. Resolves true on confirm. */
export function confirmAction(opts: Omit<Ask, "resolve">): Promise<boolean> {
  ask?.resolve(false);
  return new Promise((resolve) => {
    ask = { ...opts, resolve };
    emit();
  });
}

function answer(ok: boolean) {
  const a = ask;
  ask = null;
  emit();
  a?.resolve(ok);
}

const subscribe = (l: () => void) => {
  listeners.add(l);
  return () => listeners.delete(l);
};

export function FeedbackHost() {
  const { notices: list, ask: question } = useSyncExternalStore(subscribe, () => snapshot);
  const confirmRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (!question) return;
    confirmRef.current?.focus();
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") answer(false);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [question]);

  return (
    <>
      <div className="pointer-events-none fixed inset-x-0 bottom-4 z-[70] flex flex-col items-center gap-2 px-4">
        {list.map((n) => (
          <div
            key={n.id}
            role={n.tone === "error" ? "alert" : "status"}
            className={`fb-in pointer-events-auto flex w-full max-w-md items-start gap-3 rounded-lg border-l-4 bg-ink px-4 py-3 text-sm text-paper shadow-lg ${
              n.tone === "error" ? "border-destructive" : n.tone === "success" ? "border-go" : "border-sign"
            }`}
          >
            <p className="min-w-0 flex-1 whitespace-pre-line">{n.text}</p>
            <button
              onClick={() => dismiss(n.id)}
              className="-my-1 -mr-2 shrink-0 rounded px-2 py-1 text-[13px] font-bold text-paper/70 hover:text-paper"
            >
              Close
            </button>
          </div>
        ))}
      </div>

      {question && (
        <div className="fixed inset-0 z-[80] flex items-end justify-center bg-ink/50 p-4 backdrop-blur-[2px] sm:items-center" onClick={() => answer(false)}>
          <div
            role="alertdialog"
            aria-modal="true"
            aria-labelledby="fb-title"
            onClick={(e) => e.stopPropagation()}
            className="fb-in w-full max-w-sm rounded-lg border-2 border-ink bg-card p-5 shadow-xl sm:p-6"
          >
            <h2 id="fb-title" className="text-lg font-extrabold">
              {question.title}
            </h2>
            {question.body && <p className="mt-2 whitespace-pre-line text-sm text-muted-foreground">{question.body}</p>}
            <div className="mt-5 grid grid-cols-2 gap-2.5">
              <button onClick={() => answer(false)} className={btn("secondary")}>
                {question.cancelLabel ?? "Cancel"}
              </button>
              <button ref={confirmRef} onClick={() => answer(true)} className={
                  question.danger
                    ? `${btn("danger")} border-destructive bg-destructive text-white hover:bg-destructive/90`
                    : btn("primary")
                }>
                {question.confirmLabel ?? "Confirm"}
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
