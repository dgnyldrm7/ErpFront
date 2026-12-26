type BeforeLogoutHook = () => Promise<void> | void;

const hooks = new Set<BeforeLogoutHook>();

export function registerBeforeLogoutHook(hook: BeforeLogoutHook): () => void {
  hooks.add(hook);
  return () => {
    hooks.delete(hook);
  };
}

export async function runBeforeLogoutHooks(): Promise<void> {
  const activeHooks = Array.from(hooks);
  await Promise.allSettled(
    activeHooks.map(async (hook) => {
      await hook();
    }),
  );
}

