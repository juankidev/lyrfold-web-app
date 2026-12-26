import { InjectionToken } from '@angular/core';

import { SpellChecker } from './spell-checker';

/** Kept apart from the contract, so the worker never pulls Angular into its bundle. */
export const SPELL_CHECKER = new InjectionToken<SpellChecker>('SpellChecker');
