import * as z from 'zod'

export const envs = ['development', 'production'] as const

const mongoSchema = z.object({
  host: z.string(),
  port: z.number(),
  db: z.string(),
  auth: z.object({
    user: z.string(),
    pwd: z.string(),
  }).optional(),
  atlas: z.boolean().optional(),
  options: z.unknown().optional()
})

const baseShopifyStoreSchema = z.object({
  name: z.string(),
  id: z.string(),
  auth: z.object({
    apiKey: z.string(),
    password: z.string().optional(),
    accessToken: z.string().optional(),
  })
})
  .refine( data => {
    if( !data.auth.password && !data.auth.accessToken ) {
      return false
    }
    return true
  }, {
    message: 'Either password or accessToken must be provided for Shopify stores'
  })

const productionShopifyStoreSchema = baseShopifyStoreSchema.extend({
  locationId: z.string()
})

const stagingShopifyStoreSchema = baseShopifyStoreSchema

export const configSchema = z.object({

  env: z.enum(envs),
  port: z.number(),

  dbHosts: z.object({
    mongo: mongoSchema
  }),

  shopify: z.object({
    stores: z.object({
      prod: productionShopifyStoreSchema,
      staging: stagingShopifyStoreSchema
    })
  }),

  upcItemDb: z.object({
    userKey: z.string()
  }),

  fnskuToAsin: z.object({
    apiKey: z.string()
  }),

  traject: z.object({
    asindataapi: z.object({
      apiKey: z.string()
    })
  }),

  s3: z.object({

    media: z.object({
      buckets: z.object({
        images: z.string(),
        videos: z.string()
      }),
      cloudfrontDomains: z.object({
        images: z.string(),
        videos: z.string()
      })
    }),

    manifests: z.object({
      bucket: z.string(),
      cloudfrontDomain: z.string()
    }),

    documents: z.object({
      bucket: z.string()
    }),

    productDataJobs: z.object({
      bucket: z.string()
    })

  }),

  aiBackfill: z.object({
    jobsBucket: z.string(),
    aggregateStateMachineArn: z.string()
  }).optional()

})


export type Config = z.infer<typeof configSchema>