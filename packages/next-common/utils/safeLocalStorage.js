function withLocalStorage(action, fallback) {
  if (typeof window === "undefined") return fallback;

  try {
    // Accessing the getter itself can throw when storage is blocked.
    return action(window.localStorage);
  } catch {
    return fallback;
  }
}

const safeLocalStorage = {
  getItem(key) {
    if (typeof key !== "string") return null;
    return withLocalStorage((storage) => storage.getItem(key), null);
  },

  setItem(key, value) {
    if (typeof key !== "string") return false;
    return withLocalStorage((storage) => {
      storage.setItem(key, String(value));
      return true;
    }, false);
  },

  removeItem(key) {
    if (typeof key !== "string") return false;
    return withLocalStorage((storage) => {
      storage.removeItem(key);
      return true;
    }, false);
  },

  clear() {
    return withLocalStorage((storage) => {
      storage.clear();
      return true;
    }, false);
  },
};

export default safeLocalStorage;
