import { z } from 'zod';

// The app ships a strict CSP without 'unsafe-eval'. Zod's JIT probes for
// eval support with `new Function`, and browsers report that probe as a CSP
// violation even though Zod catches the error. Disable the JIT so Zod never
// attempts eval. This module must be imported before any module that
// constructs a Zod schema, because the probe runs at schema construction.
z.config({ jitless: true });
