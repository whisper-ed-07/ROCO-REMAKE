// 必须先于游戏脚本执行。预览只用当前沙盒的内存，重置场景即丢弃。
(() => {
  const data = new Map();
  const memory = {
    get length() { return data.size; },
    key(index) { return [...data.keys()][index] ?? null; },
    getItem(key) { return data.get(String(key)) ?? null; },
    setItem(key, value) { data.set(String(key), String(value)); },
    removeItem(key) { data.delete(String(key)); },
    clear() { data.clear(); }
  };
  Object.defineProperty(window, 'localStorage', { value: memory });
})();
