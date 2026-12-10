import { describe, test, expect, beforeEach, afterEach, vi } from 'vitest'
import * as fs from 'node:fs'

import { loadConfig } from './load-config'
import type { Config } from './config'

// server/config.local.json genuinely exists on dev machines, so every test
// here must stub `existsSync`/`readFileSync` rather than relying on (or
// risking touching) the real file. vi.spyOn can't redefine an ESM module's
// exports, so the whole module is mocked instead.
vi.mock('node:fs', () => ({
  existsSync: vi.fn(),
  readFileSync: vi.fn(),
}))

const validConfig: Config = {
  env: 'development',
  port: 8080,
  dbHosts: {
    mongo: { host: '127.0.0.1', port: 27017, db: 'ehdb' },
  },
  shopify: {
    stores: {
      prod: {
        name: 'store', id: 'gid://shopify/Shop/1', locationId: 'gid://shopify/Location/1',
        auth: { apiKey: 'key', accessToken: 'token' },
      },
      staging: {
        name: 'staging-store', id: 'gid://shopify/Shop/2',
        auth: { apiKey: 'key', accessToken: 'token' },
      },
    },
  },
  upcItemDb: { userKey: 'key' },
  fnskuToAsin: { apiKey: 'key' },
  traject: { asindataapi: { apiKey: 'key' } },
  s3: {
    media: {
      buckets: { images: 'images', videos: 'videos' },
      cloudfrontDomains: { images: 'images.example.com', videos: 'videos.example.com' },
    },
    manifests: { bucket: 'manifests', cloudfrontDomain: 'manifests.example.com' },
    documents: { bucket: 'documents' },
    productDataJobs: { bucket: 'jobs' },
  },
}

describe('loadConfig', () => {

  const originalAppEnv = process.env.APP_ENV

  beforeEach(() => {
    delete process.env.APP_ENV
  })

  afterEach(() => {
    vi.restoreAllMocks()
    process.env.APP_ENV = originalAppEnv
  })

  test('throws when no local config exists and APP_ENV is unset', async () => {
    vi.mocked(fs.existsSync).mockReturnValue(false)

    await expect(loadConfig()).rejects.toThrow('APP_ENV must be set when no config.local.json is present')
  })

  test('local config is parsed and validated against configSchema', async () => {
    vi.mocked(fs.existsSync).mockReturnValue(true)
    vi.mocked(fs.readFileSync).mockReturnValue(JSON.stringify(validConfig))

    await expect(loadConfig()).resolves.toEqual(validConfig)
  })

  test('an invalid local config is rejected via configSchema, not just malformed JSON', async () => {
    const invalidConfig = {
      ...validConfig,
      shopify: {
        stores: {
          ...validConfig.shopify.stores,
          prod: {
            ...validConfig.shopify.stores.prod,
            auth: { apiKey: 'key' }, // neither password nor accessToken
          },
        },
      },
    }

    vi.mocked(fs.existsSync).mockReturnValue(true)
    vi.mocked(fs.readFileSync).mockReturnValue(JSON.stringify(invalidConfig))

    await expect(loadConfig()).rejects.toThrow(/password or accessToken/i)
  })

})
