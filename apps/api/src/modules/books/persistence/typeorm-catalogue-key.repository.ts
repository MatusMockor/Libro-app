import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { In, Repository } from 'typeorm';
import {
  workSourceKeyOf,
  type CatalogueKeyRepository,
  type WorkSourceKey,
} from '../application/catalogue-key-repository.js';
import { EditionEntity } from './edition.entity.js';
import { WorkSourceEntity } from './work-source.entity.js';

@Injectable()
export class TypeOrmCatalogueKeyRepository implements CatalogueKeyRepository {
  constructor(
    @InjectRepository(EditionEntity) private readonly editions: Repository<EditionEntity>,
    @InjectRepository(WorkSourceEntity) private readonly workSources: Repository<WorkSourceEntity>,
  ) {}

  async knownIsbns(isbn13s: readonly string[]): Promise<ReadonlySet<string>> {
    if (isbn13s.length === 0) {
      return new Set();
    }

    const editions = await this.editions.find({
      where: { isbn13: In([...new Set(isbn13s)]) },
      select: { id: true, isbn13: true },
    });

    return new Set(editions.flatMap(({ isbn13 }) => (isbn13 === null ? [] : [isbn13])));
  }

  async knownWorkSources(keys: readonly WorkSourceKey[]): Promise<ReadonlySet<string>> {
    if (keys.length === 0) {
      return new Set();
    }

    const wanted = new Set(keys.map(workSourceKeyOf));
    const rows = await this.workSources.find({
      where: {
        source: In([...new Set(keys.map(({ source }) => source))]),
        externalId: In([...new Set(keys.map(({ externalId }) => externalId))]),
      },
      select: { source: true, externalId: true },
    });

    return new Set(rows.map(workSourceKeyOf).filter((key) => wanted.has(key)));
  }
}
