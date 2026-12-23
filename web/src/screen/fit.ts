/** The largest size with the image's proportions that fits in the space. */
export function fit(
  image: { width: number; height: number },
  space: { width: number; height: number },
): { width: number; height: number } {
  if (space.width <= 0 || space.height <= 0) return { width: 0, height: 0 };
  const scale = Math.min(space.width / image.width, space.height / image.height);
  return { width: Math.floor(image.width * scale), height: Math.floor(image.height * scale) };
}
