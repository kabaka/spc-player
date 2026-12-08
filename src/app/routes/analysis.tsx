import { createFileRoute } from '@tanstack/react-router';
import { z } from 'zod';

import { AnalysisView } from '@/features/analysis/AnalysisView';

const analysisSearchSchema = z.object({
  track: z.string().optional().default(''),
  tab: z
    .enum(['memory', 'registers', 'voices', 'echo'])
    .optional()
    .default('voices'),
});

export const Route = createFileRoute('/analysis')({
  validateSearch: analysisSearchSchema,
  component: AnalysisView,
});
