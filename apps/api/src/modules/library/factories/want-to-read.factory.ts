import { setSeederFactory, type FactoryCallback } from 'typeorm-extension';
import { WantToReadEntity } from '../persistence/want-to-read.entity.js';

export interface WantToReadFactoryMeta {
  userId?: string;
  workId?: string;
  createdAt?: Date;
}

const FIRST_SERIAL = 1;

const SYNTHETIC_ID_DIGITS = 12;

export function createWantToReadFactory(): FactoryCallback<
  WantToReadEntity,
  WantToReadFactoryMeta
> {
  let serial = FIRST_SERIAL;

  return (meta) => {
    const current = serial++;

    return Object.assign(new WantToReadEntity(), {
      userId: syntheticId('9301', current),
      workId: syntheticId('9302', current),
      ...meta,
    });
  };
}

export default setSeederFactory(WantToReadEntity, createWantToReadFactory());

function syntheticId(group: string, serial: number): string {
  return `00000000-0000-4000-${group}-${String(serial).padStart(SYNTHETIC_ID_DIGITS, '0')}`;
}
