type EnvValue = string | undefined;

export async function withEnvOverride<T>(
  overrides: Record<string, EnvValue>,
  fn: () => T | Promise<T>
): Promise<T> {
  const previous: Record<string, EnvValue> = {};

  for (const key of Object.keys(overrides)) {
    previous[key] = process.env[key];
    const nextValue = overrides[key];
    if (nextValue === undefined) {
      delete process.env[key];
    } else {
      process.env[key] = nextValue;
    }
  }

  try {
    return await fn();
  } finally {
    for (const key of Object.keys(previous)) {
      const originalValue = previous[key];
      if (originalValue === undefined) {
        delete process.env[key];
      } else {
        process.env[key] = originalValue;
      }
    }
  }
}
