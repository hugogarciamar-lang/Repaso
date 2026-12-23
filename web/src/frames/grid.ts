// Where each frame goes in the Frames panel: 3 across, each picture keeping
// the screen's proportions, with the step number under it.
export const COLUMNS = 3;
export const PAD_X = 12; // panel edge to the first column
export const PAD_TOP = 8;
export const GAP_X = 8;
export const GAP_Y = 2;
export const LABEL = 19; // 3px gap and a 16px line under each picture

export interface Grid {
  tileWidth: number;
  tileHeight: number;
  rowHeight: number; // a picture, its label and the gap under them
  rows: number;
}

/** The grid for count frames in a panel width wide, for screens of the given size. */
export function frameGrid(count: number, width: number, screen: { width: number; height: number }): Grid {
  const tileWidth = Math.max(0, Math.floor((width - 2 * PAD_X - (COLUMNS - 1) * GAP_X) / COLUMNS));
  const tileHeight = screen.width > 0 ? Math.round((tileWidth * screen.height) / screen.width) : 0;
  return {
    tileWidth,
    tileHeight,
    rowHeight: tileHeight + LABEL + GAP_Y,
    rows: Math.ceil(count / COLUMNS),
  };
}

/** The row that holds a step, counted from 0. */
export const rowOf = (index: number) => Math.floor(index / COLUMNS);
