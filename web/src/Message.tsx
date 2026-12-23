import type { ReactNode } from "react";

/** A whole-page state: loading, empty or an error. Says what happened, then what to do. */
export function Message({ title, children }: { title: string; children?: ReactNode }) {
  return (
    <main className="message" role={children ? "alert" : "status"}>
      <h1>{title}</h1>
      {children && <p>{children}</p>}
    </main>
  );
}
