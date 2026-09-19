import type { CollectionConfig } from 'payload'
import { slugField } from 'payload'
import { revalidateProduct, revalidateProductDelete } from './hooks/revalidateProduct'

export const Products: CollectionConfig = {
  slug: 'products',
  admin: {
    useAsTitle: 'name',
  },
  access: {
    read: () => true,
  },
  hooks: {
    afterChange: [revalidateProduct],
    afterDelete: [revalidateProductDelete],
  },
  fields: [
    {
      name: 'name',
      type: 'text',
      required: true,
    },
    slugField({ useAsSlug: 'name' }),
    {
      name: 'priceInCents',
      type: 'number',
      required: true,
      min: 0,
      admin: {
        description: 'Price in whole cents, e.g. 1250 for $12.50',
      },
    },
    {
      name: 'description',
      type: 'textarea',
      required: true,
    },
    {
      name: 'image',
      type: 'upload',
      relationTo: 'media',
      required: true,
    },
    {
      name: 'origin',
      type: 'text',
      admin: {
        description: 'e.g. "Tulio Mambrini, Brasil"',
      },
    },
    {
      name: 'tastingNotes',
      type: 'text',
      admin: {
        description: 'e.g. "Chocolate Truffle, Dark Cherry"',
      },
    },
    {
      name: 'process',
      type: 'select',
      options: [
        { label: 'Washed', value: 'washed' },
        { label: 'Natural', value: 'natural' },
        { label: 'Honey', value: 'honey' },
        { label: 'Other', value: 'other' },
      ],
    },
    {
      name: 'roastLevel',
      type: 'select',
      options: [
        { label: 'Light', value: 'light' },
        { label: 'Medium', value: 'medium' },
        { label: 'Dark', value: 'dark' },
      ],
    },
    {
      name: 'inStock',
      type: 'checkbox',
      required: true,
      defaultValue: true,
    },
  ],
}
