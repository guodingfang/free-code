export function debounce(callback: () => void, delay: number) {
  let timer: ReturnType<typeof setTimeout> | null = null;
  return () => {
    if (timer) clearTimeout(timer);
    timer = setTimeout(callback, delay);
  };
}

export function omit<T extends Record<string, any>, K extends string>(source: T, keys: K[]): Omit<T, K> {
  const result = { ...source };
  keys.forEach((key) => delete result[key]);
  return result as Omit<T, K>;
}
