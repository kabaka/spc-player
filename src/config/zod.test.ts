import './zod';

import { describe, expect, it } from 'vitest';
import { z } from 'zod';

describe('zod config', () => {
  it('disables the eval-based JIT so the CSP is never violated', () => {
    expect(z.config().jitless).toBe(true);
  });
});
