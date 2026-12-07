import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { APP_FEATURE_MODULES } from './app-feature-modules.js';
import { configModuleOptions } from './config/config-module.options.js';
import { envFilePaths, WORKSPACE_ROOT } from './config/env-file-paths.js';

@Module({
  imports: [
    ConfigModule.forRoot(configModuleOptions(envFilePaths(process.env.NODE_ENV, WORKSPACE_ROOT))),
    ...APP_FEATURE_MODULES,
  ],
})
export class AppModule {}
