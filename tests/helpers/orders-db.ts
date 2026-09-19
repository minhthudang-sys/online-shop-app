import { Client } from 'pg'

// Reads/cleans `orders` rows directly, bypassing Payload. Only ever used with
// test session ids that start with cs_test_e2e_.
async function withClient<T>(fn: (client: Client) => Promise<T>): Promise<T> {
  const client = new Client({
    connectionString: process.env.DATABASE_URL,
    ssl: { rejectUnauthorized: false },
  })
  await client.connect()
  try {
    return await fn(client)
  } finally {
    await client.end()
  }
}

export async function countOrders(sessionId: string): Promise<number> {
  return withClient(async (client) => {
    const result = await client.query(
      'select count(*)::int as n from public.orders where stripe_session_id = $1',
      [sessionId],
    )
    return result.rows[0].n as number
  })
}

export async function getOrder(sessionId: string) {
  return withClient(async (client) => {
    const result = await client.query(
      'select * from public.orders where stripe_session_id = $1',
      [sessionId],
    )
    return result.rows[0] as
      | {
          stripe_session_id: string
          status: string
          product_id: string
          product_name: string
          quantity: string
          amount_total: string
          currency: string
          customer_email: string | null
        }
      | undefined
  })
}

export async function deleteOrders(sessionIds: string[]): Promise<void> {
  if (sessionIds.length === 0) return
  await withClient((client) =>
    client.query(
      "delete from public.orders where stripe_session_id = any($1) and stripe_session_id like 'cs\\_test\\_e2e\\_%'",
      [sessionIds],
    ),
  )
}
