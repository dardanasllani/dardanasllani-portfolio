import { defineArrayMember, defineField, defineType } from 'sanity'

export const profile = defineType({
  name: 'profile',
  title: 'Profile',
  type: 'document',
  fields: [
    defineField({ name: 'name', type: 'string', validation: (r) => r.required() }),
    defineField({ name: 'role', type: 'string', description: 'e.g. Software Engineer' }),
    defineField({ name: 'headline', type: 'string', description: 'Big line in the hero' }),
    defineField({ name: 'intro', type: 'text', rows: 3, description: 'Short paragraph under the headline' }),
    defineField({
      name: 'about',
      type: 'text',
      rows: 8,
      description: 'About section. Leave an empty line between paragraphs.',
    }),
    defineField({ name: 'location', type: 'string' }),
    defineField({ name: 'available', title: 'Open to work', type: 'boolean', initialValue: true }),
    defineField({
      name: 'availabilityText',
      type: 'string',
      initialValue: 'Open to new opportunities',
      hidden: ({ document }) => !document?.available,
    }),
    defineField({ name: 'email', type: 'email', description: 'Shown publicly on the site' }),
    defineField({ name: 'avatar', type: 'image', options: { hotspot: true } }),
    defineField({
      name: 'socials',
      type: 'array',
      of: [
        defineArrayMember({
          type: 'object',
          name: 'social',
          fields: [
            defineField({ name: 'label', type: 'string', validation: (r) => r.required() }),
            defineField({ name: 'url', type: 'url', validation: (r) => r.required() }),
          ],
        }),
      ],
    }),
    defineField({
      name: 'skills',
      type: 'array',
      of: [defineArrayMember({ type: 'string' })],
      options: { layout: 'tags' },
    }),
  ],
  preview: { select: { title: 'name', subtitle: 'role', media: 'avatar' } },
})
