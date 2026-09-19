import type { CollectionConfig } from 'payload'

const readOnly = { readOnly: true }

export const Orders: CollectionConfig = {
  slug: 'orders',
  admin: {
    useAsTitle: 'stripeSessionId',
    defaultColumns: [
      'stripeSessionId',
      'productName',
      'amountTotal',
      'customerEmail',
      'createdAt',
    ],
  },
  // Orders are written only by the signature-verified Stripe webhook, which
  // uses the Local API with overrideAccess: true. Nobody can create or edit
  // an order through the REST/GraphQL API or the admin UI.
  access: {
    read: ({ req }) => Boolean(req.user),
    create: () => false,
    update: () => false,
    delete: ({ req }) => Boolean(req.user),
  },
  fields: [
    {
      name: 'stripeSessionId',
      type: 'text',
      required: true,
      unique: true,
      index: true,
      admin: readOnly,
    },
    {
      name: 'status',
      type: 'select',
      required: true,
      defaultValue: 'paid',
      options: [{ label: 'Paid', value: 'paid' }],
      admin: readOnly,
    },
    { name: 'productId', type: 'text', required: true, admin: readOnly },
    { name: 'productName', type: 'text', required: true, admin: readOnly },
    { name: 'quantity', type: 'number', required: true, admin: readOnly },
    {
      name: 'amountTotal',
      type: 'number',
      required: true,
      admin: { readOnly: true, description: 'Cents, as charged by Stripe' },
    },
    { name: 'currency', type: 'text', required: true, admin: readOnly },
    // Snapshot of Stripe's value, deliberately not validated as an email: a
    // validation failure would lose an order the customer has already paid for.
    { name: 'customerEmail', type: 'text', admin: readOnly },
  ],
}
