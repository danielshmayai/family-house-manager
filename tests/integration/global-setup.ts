import { execFileSync } from 'child_process'
import { mkdtempSync, rmSync } from 'fs'
import { tmpdir } from 'os'
import path from 'path'

/** Creates one throwaway SQLite database from the real migrations. */
export default function setup() {
  const dir = mkdtempSync(path.join(tmpdir(), 'fhm-test-'))
  process.env.DATABASE_URL = `file:${path.join(dir, 'test.db')}`
  execFileSync(process.execPath, ['node_modules/prisma/build/index.js', 'migrate', 'deploy'], { stdio: 'pipe', env: process.env })
  return () => rmSync(dir, { recursive: true, force: true })
}
