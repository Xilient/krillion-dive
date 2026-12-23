import type { PromptData } from '../types/game';
import { MOVIES_PROMPTS } from './promptsMovies';
import { WORDS_PROMPTS } from './promptsWords';
import { SPORTS_PROMPTS } from './promptsSports';
import { GEOGRAPHY_PROMPTS } from './promptsGeography';

export { MOVIES_PROMPTS } from './promptsMovies';
export { WORDS_PROMPTS } from './promptsWords';
export { SPORTS_PROMPTS } from './promptsSports';
export { GEOGRAPHY_PROMPTS } from './promptsGeography';

export const PACK_PROMPTS: PromptData[] = [
  ...MOVIES_PROMPTS,
  ...WORDS_PROMPTS,
  ...SPORTS_PROMPTS,
  ...GEOGRAPHY_PROMPTS,
];
