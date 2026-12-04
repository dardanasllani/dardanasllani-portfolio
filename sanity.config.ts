'use client'

import { defineConfig } from 'sanity'
import { structureTool } from 'sanity/structure'
import { dataset, projectId } from './sanity/env'
import { schemaTypes } from './sanity/schemas'
import { structure } from './sanity/structure'

export default defineConfig({
  basePath: '/studio',
  title: 'Dardan Asllani — Portfolio',
  projectId,
  dataset,
  schema: {
    types: schemaTypes,
    // Profile is a single document, so hide it from "create new".
    templates: (templates) => templates.filter((t) => t.schemaType !== 'profile'),
  },
  document: {
    actions: (actions, { schemaType }) =>
      schemaType === 'profile'
        ? actions.filter((a) => !['duplicate', 'delete', 'unpublish'].includes(a.action ?? ''))
        : actions,
  },
  plugins: [structureTool({ structure })],
})
