// The layers from the bottom. A layer imports only the layers below it; AGENTS.md tells what goes where.
/** @type {import('dependency-cruiser').IConfiguration} */
export default {
   forbidden: [
      {
         name: 'no-circular',
         severity: 'error',
         from: {},
         to: { circular: true },
      },
      {
         name: 'lib',
         comment: 'Helpers know no state and no views.',
         severity: 'error',
         from: { path: '^app/lib/' },
         to: { path: '^app/(composables|components|layouts|pages|middleware)/' },
      },
      {
         name: 'composables',
         comment: 'Composables hold requests and state and import no views.',
         severity: 'error',
         from: { path: '^app/composables/' },
         to: { path: '^app/(components|layouts|pages|middleware)/' },
      },
      {
         name: 'components',
         comment: 'Components serve layouts and pages.',
         severity: 'error',
         from: { path: '^app/components/' },
         to: { path: '^app/(layouts|pages|middleware)/' },
      },
      {
         name: 'ui-primitives',
         comment: 'The primitives build on each other and on lib only.',
         severity: 'error',
         from: { path: '^app/components/ui/' },
         to: { path: '^app/', pathNot: '^app/(components/ui|lib)/' },
      },
      {
         name: 'views-ask-composables',
         comment: 'Only composables send requests.',
         severity: 'error',
         from: { path: '^app/(components|layouts|pages|middleware)/' },
         to: { path: '^app/lib/(api|auth)\\.ts$' },
      },
      {
         name: 'app-knows-server-types',
         comment: 'The app takes only the type of the API from the server.',
         severity: 'error',
         from: { path: '^app/' },
         to: { path: '^server/', dependencyTypesNot: ['type-only'] },
      },
      {
         name: 'core',
         comment: 'The core of the server knows no features.',
         severity: 'error',
         from: { path: '^server/core/' },
         to: { path: '^server/(features|api|plugins|app\\.ts)' },
      },
      {
         name: 'store-is-private',
         comment: 'The SQL of a feature stays in the feature: others call its service.',
         severity: 'error',
         from: { path: '^server/', pathNot: '^server/features/' },
         to: { path: '^server/features/[^/]+/store\\.ts$' },
      },
      {
         name: 'store-is-private-to-its-feature',
         severity: 'error',
         from: { path: '^server/features/([^/]+)/' },
         to: { path: '^server/features/[^/]+/store\\.ts$', pathNot: '^server/features/$1/' },
      },
   ],
   options: {
      doNotFollow: { path: 'node_modules' },
      tsPreCompilationDeps: true,
      tsConfig: { fileName: '.nuxt/tsconfig.app.json' },
   },
}
