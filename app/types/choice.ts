import type { Level } from "#shared/types/domain";

export type ChoiceValue = string | number | null;
export interface Choice {
  label: string;
  value: ChoiceValue;
  hint?: string;
  icon?: string;
  group?: string;
  disabled?: boolean;
  avatar?: string | null;
  level?: Level;
  keywords?: string;
}
