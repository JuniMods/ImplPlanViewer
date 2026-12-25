import type { ManifestFile } from '../types'

const modules = import.meta.glob<unknown>('../data/**/*.json', { eager: true, import: 'default' })

/** The files of the pipeline. Only import this with `import()`: it contains all plans. */
export const manifestFiles: ManifestFile[] = Object.entries(modules).map(([path, content]) => ({
  file: path.replace('../data/', ''),
  content,
}))
