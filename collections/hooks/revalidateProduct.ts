import type { CollectionAfterChangeHook, CollectionAfterDeleteHook } from 'payload'
import { revalidatePath } from 'next/cache'

export const revalidateProduct: CollectionAfterChangeHook = ({ doc }) => {
  revalidatePath('/')
  revalidatePath(`/products/${doc.slug}`)
  return doc
}

export const revalidateProductDelete: CollectionAfterDeleteHook = ({ doc }) => {
  revalidatePath('/')
  if (doc?.slug) {
    revalidatePath(`/products/${doc.slug}`)
  }
  return doc
}
