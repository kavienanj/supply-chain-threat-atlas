import { readFileSync } from 'node:fs'
import { parseCsv, type Issue } from '../../src/core'

export const CSV_PATH = 'data/incidents.csv'
export const SOURCES_PATH = 'data/sources.json'
export const OUT_DIR = 'public/data'

export interface SourceInfo {
  name: string
  url: string
}

export const readCsv = (path = CSV_PATH) => parseCsv(readFileSync(path, 'utf8'))
export const readSources = (): SourceInfo[] => JSON.parse(readFileSync(SOURCES_PATH, 'utf8')).sources

const c = (code: number) => (s: string) => (process.stdout.isTTY ? `\x1b[${code}m${s}\x1b[0m` : s)
export const red = c(31)
export const yellow = c(33)
export const green = c(32)
export const dim = c(2)
export const bold = c(1)

export function printIssues(issues: Issue[], file = CSV_PATH) {
  for (const i of issues) {
    const where = i.line ? `${file}:${i.line}` : file
    const tag = i.level === 'error' ? red('error') : yellow('warn ')
    console.log(`${tag} ${dim(where)} ${i.field ? bold(i.field) + ' ' : ''}${i.message}`)
  }
}
