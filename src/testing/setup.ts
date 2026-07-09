jest.mock('react-native-mmkv', () => {
  const instances = new Map<string, Map<string, unknown>>();
  return {
    createMMKV: ({ id = 'default' } = {}) => {
      const data = instances.get(id) ?? new Map<string, unknown>();
      instances.set(id, data);
      return {
        getString: (key: string) => data.get(key),
        getBoolean: (key: string) => data.get(key),
        set: (key: string, value: unknown) => data.set(key, value),
        remove: (key: string) => data.delete(key),
        clearAll: () => data.clear(),
        getAllKeys: () => [...data.keys()],
        contains: (key: string) => data.has(key),
      };
    },
  };
});
