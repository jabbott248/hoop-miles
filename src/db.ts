import * as duckdb from '@duckdb/duckdb-wasm'
import mvpWasm from '@duckdb/duckdb-wasm/dist/duckdb-mvp.wasm?url'
import mvpWorker from '@duckdb/duckdb-wasm/dist/duckdb-browser-mvp.worker.js?url'
import ehWasm from '@duckdb/duckdb-wasm/dist/duckdb-eh.wasm?url'
import ehWorker from '@duckdb/duckdb-wasm/dist/duckdb-browser-eh.worker.js?url'
import schemaSql from './sql/schema.sql?raw'

// GitHub Pages can't send cross-origin isolation headers, so only the
// single-threaded bundles (mvp / eh) are offered here.
const BUNDLES: duckdb.DuckDBBundles = {
  mvp: { mainModule: mvpWasm, mainWorker: mvpWorker },
  eh: { mainModule: ehWasm, mainWorker: ehWorker },
}

const DATA_FILES = ['teams.csv', 'venues.csv', 'airports.csv', 'games.csv']

/** Split a .sql file into statements (our files never put ';' inside strings). */
function statements(sql: string): string[] {
  return sql
    .split(/;\s*$/m)
    .map((s) => s.trim())
    .filter((s) => s.replace(/--.*$/gm, '').trim() !== '')
}

let dbPromise: Promise<duckdb.AsyncDuckDB> | null = null

/** Start DuckDB once, load the season's data, and create the views. */
export function getDb(): Promise<duckdb.AsyncDuckDB> {
  dbPromise ??= (async () => {
    const bundle = await duckdb.selectBundle(BUNDLES)
    const worker = new Worker(bundle.mainWorker!)
    const db = new duckdb.AsyncDuckDB(new duckdb.VoidLogger(), worker)
    await db.instantiate(bundle.mainModule, bundle.pthreadWorker)

    await Promise.all(
      DATA_FILES.map(async (name) => {
        const res = await fetch(`${import.meta.env.BASE_URL}data/${name}?v=${__BUILD_ID__}`)
        if (!res.ok) throw new Error(`Could not load ${name} (${res.status})`)
        await db.registerFileText(name, await res.text())
      }),
    )

    const conn = await db.connect()
    try {
      for (const stmt of statements(schemaSql)) await conn.query(stmt)
    } finally {
      await conn.close()
    }
    return db
  })()
  return dbPromise
}

/** Run a SQL query, with optional ? parameters, and return the rows as plain objects. */
export async function query<T = Record<string, unknown>>(sql: string, ...params: unknown[]): Promise<T[]> {
  const db = await getDb()
  const conn = await db.connect()
  sql = sql.trim().replace(/;$/, '')
  try {
    let result
    if (params.length === 0) {
      result = await conn.query(sql)
    } else {
      const stmt = await conn.prepare(sql)
      result = await stmt.query(...params)
      await stmt.close()
    }
    return result.toArray().map((row) => row.toJSON() as T)
  } finally {
    await conn.close()
  }
}
