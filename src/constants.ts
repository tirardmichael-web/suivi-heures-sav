
export const CONTRACT_RULES = {
  NORMAL_DAY_MINUTES: 7 * 60 + 15, // 7h15 (Mon-Thu)
  FRIDAY_MINUTES: 6 * 60, // 6h00
  TRAVEL_THRESHOLD_MINUTES: 45,
  LUNCH_BREAK_DEFAULT_MINUTES: 120, // 2h00
};

export const COLORS = {
  PRIMARY: '#2563eb',
  SUCCESS: '#10b981',
  DANGER: '#ef4444',
};

export const AVAILABLE_AI_MODELS = [
  { id: 'nvidia/nemotron-3-super-120b-a12b:free', label: 'Nvidia Nemotron 3 Super (120B) - Free' },
  { id: 'nvidia/nemotron-3-ultra-550b-a55b:free', label: 'Nvidia Nemotron 3 Ultra (550B) - Free' },
  { id: 'qwen/qwen3.7-flash', label: 'Qwen 3.7 Flash' },
  { id: 'deepseek/deepseek-v4-flash', label: 'DeepSeek V4 Flash' },
] as const;

export const DEFAULT_AI_MODEL = 'nvidia/nemotron-3-super-120b-a12b:free';
