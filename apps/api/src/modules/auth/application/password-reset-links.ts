import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { PASSWORD_RESET_TOKEN_PLACEHOLDER, type Env } from '../../../config/env.schema.js';

@Injectable()
export class PasswordResetLinks {
  private readonly template: string;

  constructor(config: ConfigService<Env, true>) {
    this.template = config.get('PASSWORD_RESET_URL', { infer: true });
  }

  linkFor(token: string): string {
    const encoded = encodeURIComponent(token);

    return this.template.replaceAll(PASSWORD_RESET_TOKEN_PLACEHOLDER, () => encoded);
  }
}
