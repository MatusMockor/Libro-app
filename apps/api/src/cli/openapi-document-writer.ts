import { writeFile } from 'node:fs/promises';
import { Module } from '@nestjs/common';
import { ConfigModule, type ConfigModuleOptions } from '@nestjs/config';
import { NestFactory } from '@nestjs/core';
import { APP_FEATURE_MODULES } from '../app-feature-modules.js';
import { enableUriVersioning } from '../app.setup.js';
import { envSchema } from '../config/env.schema.js';
import {
  TEST_JWT_ACCESS_SECRET,
  TEST_MEDIA_URL_SIGNING_SECRET,
} from '../config/non-secret-values.js';
import { createOpenApiDocument } from '../http/openapi/setup-openapi.js';

const OPENAPI_ENV = {
  NODE_ENV: 'test',
  DATABASE_URL: 'postgres://openapi@localhost/openapi',
  JWT_ACCESS_SECRET: TEST_JWT_ACCESS_SECRET,
  MEDIA_URL_SIGNING_SECRET: TEST_MEDIA_URL_SIGNING_SECRET,
};

const OPENAPI_CONFIG: ConfigModuleOptions = {
  isGlobal: true,
  ignoreEnvFile: true,
  validatePredefined: false,
  skipProcessEnv: true,
  override: true,
  validate: () => envSchema.parse(OPENAPI_ENV),
};

@Module({ imports: [ConfigModule.forRoot(OPENAPI_CONFIG), ...APP_FEATURE_MODULES] })
class OpenApiDocumentModule {}

export async function writeOpenApiDocument(outputPath: string): Promise<void> {
  const app = enableUriVersioning(
    await NestFactory.create(OpenApiDocumentModule, {
      preview: true,
      abortOnError: false,
      logger: false,
    }),
  );

  try {
    await writeFile(outputPath, `${JSON.stringify(createOpenApiDocument(app), null, 2)}\n`);
  } finally {
    await app.close();
  }
}
