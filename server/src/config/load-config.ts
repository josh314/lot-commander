import * as fs from 'node:fs'
import * as path from 'node:path'
import { SSMClient, GetParameterCommand } from '@aws-sdk/client-ssm'

import { configSchema, type Config } from './config'
import { ConfigurationError } from '../errors'
import { ZodError } from 'zod'

const LOCAL_CONFIG_PATH = path.join(__dirname, '../../config.local.json')

export function isLocal() {
  return fs.existsSync(LOCAL_CONFIG_PATH)
}

export async function loadConfig(): Promise<Config> {
  if (isLocal()) {
    console.log('Loading config from config.local.json')
    return configSchema.parse(JSON.parse(fs.readFileSync(LOCAL_CONFIG_PATH, 'utf8')))
  }

  const appEnv = process.env.APP_ENV
  if (!appEnv) {
    throw new ConfigurationError('APP_ENV must be set when no config.local.json is present')
  }

  const parameterName = `/lot-commander/${appEnv}/config`
  console.log(`Loading config from SSM: ${parameterName}`)

  let response;
  try {

    const client = new SSMClient({})
    response = await client.send(new GetParameterCommand({
      Name: parameterName,
      WithDecryption: true,
    }))

    if( !response?.Parameter?.Value ) {
      throw new Error(`SSM parameter ${parameterName} not found or empty`)
    }

    return configSchema.parse(JSON.parse(response.Parameter.Value))

  } catch (err) {

    if( err instanceof ZodError ) {
      throw new ConfigurationError(`Config failed Zod validation - ${err.message}`)
    }

    throw new ConfigurationError(`Failed to load config from SSM - ${err instanceof Error ? err.message : String(err)}`)

  }

}
