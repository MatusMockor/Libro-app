import { setSeederFactory, type FactoryCallback } from 'typeorm-extension';
import { BlockEntity } from '../persistence/block.entity.js';

export interface BlockFactoryMeta {
  blockerId?: string;
  blockedId?: string;
  createdAt?: Date;
}

const FIRST_SERIAL = 1;

const SYNTHETIC_ID_DIGITS = 12;

export function createBlockFactory(): FactoryCallback<BlockEntity, BlockFactoryMeta> {
  let serial = FIRST_SERIAL;

  return (meta) => {
    const current = serial++;

    return Object.assign(new BlockEntity(), {
      blockerId: syntheticId('8004', current),
      blockedId: syntheticId('8005', current),
      ...meta,
    });
  };
}

export default setSeederFactory(BlockEntity, createBlockFactory());

function syntheticId(group: string, serial: number): string {
  return `00000000-0000-4000-${group}-${String(serial).padStart(SYNTHETIC_ID_DIGITS, '0')}`;
}
