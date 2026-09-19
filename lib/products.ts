import { getPayload } from 'payload'
import config from '@payload-config'
import type { Product } from '@/payload-types'

export async function getProducts(): Promise<Product[]> {
  const payload = await getPayload({ config })
  const result = await payload.find({
    collection: 'products',
    overrideAccess: false,
    sort: 'name',
    limit: 100,
  })
  return result.docs
}

export async function getProductBySlug(slug: string): Promise<Product | null> {
  const payload = await getPayload({ config })
  const result = await payload.find({
    collection: 'products',
    overrideAccess: false,
    where: {
      slug: {
        equals: slug,
      },
    },
    limit: 1,
  })
  return result.docs[0] ?? null
}

export async function getProductById(id: number): Promise<Product | null> {
  const payload = await getPayload({ config })
  try {
    return await payload.findByID({
      collection: 'products',
      id,
      overrideAccess: false,
      depth: 0,
    })
  } catch {
    // findByID throws NotFound for an unknown id.
    return null
  }
}
