import { defineField, defineType } from 'sanity'

export const experience = defineType({
  name: 'experience',
  title: 'Experience',
  type: 'document',
  fields: [
    defineField({ name: 'role', type: 'string', validation: (r) => r.required() }),
    defineField({ name: 'company', type: 'string', validation: (r) => r.required() }),
    defineField({ name: 'url', title: 'Company URL', type: 'url' }),
    defineField({ name: 'location', type: 'string' }),
    defineField({ name: 'startDate', type: 'date', options: { dateFormat: 'MMM YYYY' }, validation: (r) => r.required() }),
    defineField({ name: 'endDate', type: 'date', options: { dateFormat: 'MMM YYYY' }, description: 'Leave empty for current role' }),
    defineField({ name: 'summary', type: 'text', rows: 4 }),
  ],
  preview: { select: { title: 'role', subtitle: 'company' } },
})
