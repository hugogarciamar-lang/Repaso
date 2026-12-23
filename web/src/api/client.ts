// Fetching from the local server. Every request goes to the same origin, which
// is the Python server on 127.0.0.1 (or Vite passing /api through to it).
import { useQuery } from "@tanstack/react-query";
import type { Element, RunDetail, RunRow, Step } from "./types";

export class ApiError extends Error {
  constructor(
    message: string,
    readonly status: number,
  ) {
    super(message);
  }
}

async function get<T>(path: string): Promise<T> {
  let response: Response;
  try {
    response = await fetch(path);
  } catch {
    throw new ApiError("The replay server isn't answering. Start it with replay open.", 0);
  }
  if (!response.ok) {
    const body = (await response.json().catch(() => null)) as { detail?: string } | null;
    throw new ApiError(body?.detail ?? `The server answered ${response.status}.`, response.status);
  }
  return (await response.json()) as T;
}

const run = (id: string) => `/api/runs/${encodeURIComponent(id)}`;
const digest = (ref: string) => ref.replace(/^sha256:/, "");

/** Address of a screenshot or element list. The browser keeps it forever. */
export const blobUrl = (runId: string, ref: string) => `${run(runId)}/blobs/${digest(ref)}`;
/** Address of a small preview of a screenshot. */
export const thumbUrl = (runId: string, ref: string) => `${run(runId)}/thumbs/${digest(ref)}`;

// Runs and steps never change while the page is open, except through edits,
// which arrive in M4 and will refresh the run themselves.
const forever = { staleTime: Infinity, gcTime: Infinity, retry: false } as const;

export const useRuns = () =>
  useQuery({ queryKey: ["runs"], queryFn: () => get<RunRow[]>("/api/runs"), retry: false });

export const useRun = (id: string) =>
  useQuery({ queryKey: ["run", id], queryFn: () => get<RunDetail>(run(id)), ...forever });

export const useSteps = (id: string) =>
  useQuery({ queryKey: ["steps", id], queryFn: () => get<Step[]>(`${run(id)}/steps`), ...forever });

/** The element list of one screen, or null when the step has none. */
export const useElements = (runId: string, ref: string | null) =>
  useQuery({
    queryKey: ["elements", runId, ref],
    queryFn: () => (ref ? get<Element[]>(blobUrl(runId, ref)) : Promise.resolve(null)),
    ...forever,
  });
