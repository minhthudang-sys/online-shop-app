import { getPayload, NotFound } from 'payload'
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
  } catch (error) {
    // findByID throws NotFound for an unknown id. Anything else is a real
    // failure: log it (never the message, which may carry query params) and
    // still fail closed.
    if (!(error instanceof NotFound)) {
      const err = error as { name?: string; code?: string; cause?: { code?: string } }
      console.error('getProductById failed for id', id, {
        name: err?.name,
        code: err?.code ?? err?.cause?.code,
      })
    }
    return null
  }
}
