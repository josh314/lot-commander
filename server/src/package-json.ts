// Make the contents of package.json available as a module
import { readFileSync } from 'node:fs';
import * as z from 'zod'

export const packageJsonSchema = z.object({
  version: z.string(),
});

export const packageJson = packageJsonSchema.parse( JSON.parse( readFileSync( './package.json', 'utf8' ) ) );
