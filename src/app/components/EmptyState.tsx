import type { ReactNode } from "react";

interface EmptyStateProps {
  /** Small pill above the title — a reward hook, a count, a status. */
  eyebrow?: ReactNode;
  title: string;
  body: string;
  /** Buttons. Lay them out with the shared `btn()` styles. */
  actions?: ReactNode;
  /**
   * The skeleton shown on the right. Defaults to a ride card; pass
   * <EventPreview /> or <MemberPreview /> on pages that list something else,
   * or `null` for no preview at all. Showing a ghost of the thing that's
   * missing beats a centred icon describing its absence.
   */
  preview?: ReactNode;
  className?: string;
}

/**
 * The app's empty state. Asymmetric on purpose — the centred
 * icon-heading-paragraph-button stack is the most generic layout there is,
 * and it leaves a lot of dead space in a wide container.
 */
export function EmptyState({
  eyebrow,
  title,
  body,
  actions,
  preview = <RoutePreview />,
  className = "",
}: EmptyStateProps) {
  return (
    <div
      className={`relative overflow-hidden rounded-lg border border-dashed border-border-strong bg-card p-6 sm:p-8 md:p-10 ${className}`}
    >
      <div className="relative flex flex-col gap-8 md:flex-row md:items-center md:justify-between md:gap-12">
        <div className="min-w-0 md:max-w-md">
          {eyebrow}
          <h3
            className={`text-2xl font-black tracking-[-0.03em] md:text-[28px] ${eyebrow ? "mt-4" : ""}`}
          >
            {title}
          </h3>
          <p className="mt-2 text-ink-2/75 text-pretty">{body}</p>
          {actions && <div className="mt-6 flex flex-wrap items-center gap-3">{actions}</div>}
        </div>

        {preview}
      </div>
    </div>
  );
}

/** The card every preview sits in. */
function PreviewShell({ children }: { children: ReactNode }) {
  return (
    <div
      aria-hidden="true"
      className="w-full shrink-0 rounded-lg border border-border bg-paper p-4 md:w-80 opacity-80"
    >
      {children}
    </div>
  );
}

/** A grey placeholder bar. */
function Bar({ className = "" }: { className?: string }) {
  return <div className={`rounded-sm bg-border ${className}`} />;
}

/** A ride card reduced to its skeleton, with the connector still animating. */
export function RoutePreview() {
  return (
    <PreviewShell>
      <div className="flex items-start gap-4">
        <div className="space-y-1.5 border-r border-border pr-4">
          <div className="tnum text-xl font-bold text-ink/30">--:--</div>
          <Bar className="h-2 w-10" />
        </div>
        <div className="relative grid flex-1 grid-cols-[12px_1fr] gap-x-2.5 gap-y-3">
          <span className="lane-v absolute left-[5px] top-[8px] bottom-[8px]" />
          <span className="relative z-10 mt-0.5 h-3 w-3 rounded-full border-[3px] border-ink/40 bg-paper" />
          <Bar className="mt-1 h-2.5 w-28" />
          <span className="relative z-10 mt-0.5 h-3 w-3 rounded-[2px] bg-ink/40" />
          <Bar className="mt-1 h-2.5 w-20" />
        </div>
      </div>
      <div className="mt-4 flex items-center justify-between border-t border-border pt-3">
        <Bar className="h-2 w-16" />
        <span className="flex gap-1">
          {[0, 1, 2].map((i) => (
            <span key={i} className="h-2.5 w-2.5 rounded-[2px] border border-ink/40 bg-sign/70" />
          ))}
        </span>
      </div>
    </PreviewShell>
  );
}

/** An event row reduced to its skeleton — date badge, title, venue. */
export function EventPreview() {
  return (
    <PreviewShell>
      <div className="flex items-center gap-4">
        <div className="shrink-0 border-r border-border/60 pr-4 text-center">
          <div className="text-[13px] font-bold text-ink/40">
            Soon
          </div>
          <Bar className="mx-auto mt-1.5 h-2 w-10" />
        </div>
        <div className="min-w-0 flex-1 space-y-2">
          <Bar className="h-2.5 w-28" />
          <Bar className="h-2 w-20 opacity-70" />
        </div>
      </div>
      <div className="mt-4 flex items-center gap-2">
        <Bar className="h-2 w-14 opacity-70" />
        <span className="ml-auto rounded-full bg-sign/60 px-3 py-1 text-[13px] font-bold text-ink/40">
          Carpool
        </span>
      </div>
    </PreviewShell>
  );
}

/** A directory card reduced to its skeleton — avatar, name, ID, actions. */
export function MemberPreview() {
  return (
    <PreviewShell>
      <div className="flex items-center gap-3.5">
        <span className="h-11 w-11 shrink-0 rounded-full bg-muted ring-2 ring-border ring-offset-2 ring-offset-card" />
        <div className="min-w-0 flex-1 space-y-2">
          <Bar className="h-2.5 w-24" />
          <Bar className="h-2 w-16 opacity-70" />
        </div>
      </div>
      <div className="mt-4 flex items-center gap-2 border-t border-border/60 pt-3">
        <Bar className="h-6 flex-1 opacity-60" />
        <Bar className="h-6 flex-1 opacity-60" />
      </div>
    </PreviewShell>
  );
}
