// One panel: a 32px header with its name on the left and one fact or action on
// the right, then its content. Double-clicking the header fills the window
// with the panel; doing it again puts it back.
import type { ReactNode } from "react";
import { useWorkspace, type PanelId } from "./store";

interface Props {
  id: PanelId;
  label: string; // for screen readers
  title: ReactNode;
  aside?: ReactNode;
  as?: "section" | "aside" | "nav" | "main";
  bodyClass?: string;
  children: ReactNode;
}

export function Panel({ id, label, title, aside, as: Tag = "section", bodyClass, children }: Props) {
  const toggleMaximized = useWorkspace((s) => s.toggleMaximized);
  const maximized = useWorkspace((s) => s.maximized === id);
  return (
    <Tag className="panel" data-panel={id} aria-label={label}>
      <header className="panel-head"
        title={maximized ? "Double-click to restore" : "Double-click to fill the window"}
        onDoubleClick={(e) => {
          // A double-click on a control in the header is for the control.
          if ((e.target as HTMLElement).closest("button, input, a")) return;
          toggleMaximized(id);
        }}>
        <div className="panel-title">{title}</div>
        {aside !== undefined && <div className="panel-aside">{aside}</div>}
      </header>
      <div className={bodyClass ? `panel-body ${bodyClass}` : "panel-body"}>{children}</div>
    </Tag>
  );
}
