import { sameTag, SheriffConfig } from '@sheriff-arch/sheriff-core';

/**
 * Architecture boundaries. Change only on explicit decision; never relax a rule to silence lint.
 *
 * - features/<domain>/<type>  ->  tags: domain:<domain>, type:<type>
 * - core                      ->  tag: core   (app-wide singletons)
 * - shared                    ->  tag: shared (generic, domain-agnostic)
 *
 * Direction inside a feature: feature -> ui -> data. A feature never imports another feature.
 */
export const config: SheriffConfig = {
  entryFile: 'src/main.ts',
  enableBarrelLess: true,
  modules: {
    'src/app/core': 'core',
    'src/app/shared': 'shared',
    'src/app/features/<domain>/<type>': ['domain:<domain>', 'type:<type>'],
  },
  depRules: {
    // A domain may only touch its own domain, plus core and shared.
    'domain:*': [sameTag, 'core', 'shared'],

    // Layers inside a domain.
    'type:feature': ['type:ui', 'type:data', 'core', 'shared'],
    'type:ui': ['type:data', 'shared'],
    'type:data': ['core', 'shared'],

    // Infrastructure never depends on features.
    core: ['shared'],
    shared: [],

    // The application shell wires everything together.
    root: ['type:feature', 'core', 'shared'],
  },
};
