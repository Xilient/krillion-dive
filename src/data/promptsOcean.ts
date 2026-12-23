import type { PromptData } from '../types/game';
import { OCEAN_PROMPTS_A } from './promptsOceanA';
import { OCEAN_PROMPTS_B } from './promptsOceanB';

export const OCEAN_PROMPTS: PromptData[] = [...OCEAN_PROMPTS_A, ...OCEAN_PROMPTS_B];
