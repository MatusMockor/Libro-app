import { Module } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { TypeOrmModule } from '@nestjs/typeorm';
import type { Env } from '../../config/env.schema.js';
import { AddBookService } from './application/add-book.service.js';
import { BookCatalogueService } from './application/book-catalogue.service.js';
import { BOOK_SEARCH_REPOSITORY } from './application/book-search-repository.js';
import { CATALOGUE_IMPORT_REPOSITORY } from './application/catalogue-import-repository.js';
import { CatalogueImportService } from './application/catalogue-import.service.js';
import { CATALOGUE_LANGUAGES } from './application/catalogue-languages.js';
import { CATALOGUE_RECORD_REPOSITORY } from './application/catalogue-record-repository.js';
import { CatalogueRecordStoreService } from './application/catalogue-record-store.service.js';
import {
  CATALOGUE_DUMP_READERS,
  ISBN_LOOKUP_SOURCES,
  TITLE_SEARCH_SOURCES,
  type IsbnLookupSource,
  type TitleSearchSource,
} from './application/catalogue-sources.js';
import { CATALOGUE_KEY_REPOSITORY } from './application/catalogue-key-repository.js';
import { FindBookCandidatesService } from './application/find-book-candidates.service.js';
import { FindBookByIsbnService } from './application/find-book-by-isbn.service.js';
import { SearchBooksService } from './application/search-books.service.js';
import { WORK_REPOSITORY } from './application/work-repository.js';
import { BOOK_CATALOGUE } from './book-catalogue.js';
import { CATALOGUE_IMPORTER } from './catalogue-importer.js';
import { BooksController } from './http/books.controller.js';
import { AuthorSourceEntity } from './persistence/author-source.entity.js';
import { AuthorEntity } from './persistence/author.entity.js';
import { CatalogueImportEntity } from './persistence/catalogue-import.entity.js';
import { EditionEntity } from './persistence/edition.entity.js';
import { TypeOrmBookSearchRepository } from './persistence/typeorm-book-search.repository.js';
import { TypeOrmCatalogueKeyRepository } from './persistence/typeorm-catalogue-key.repository.js';
import { TypeOrmCatalogueImportRepository } from './persistence/typeorm-catalogue-import.repository.js';
import { TypeOrmCatalogueRecordRepository } from './persistence/typeorm-catalogue-record.repository.js';
import { TypeOrmWorkRepository } from './persistence/typeorm-work.repository.js';
import { WorkAuthorEntity } from './persistence/work-author.entity.js';
import { WorkSearchEntity } from './persistence/work-search.entity.js';
import { WorkSourceEntity } from './persistence/work-source.entity.js';
import { WorkEntity } from './persistence/work.entity.js';
import { MarcXmlDumpReader } from './sources/nkp/marc-xml-dump-reader.js';
import {
  globalOpenLibraryFetch,
  OPEN_LIBRARY_FETCH,
} from './sources/open-library/open-library-fetch.js';
import { OpenLibraryClient } from './sources/open-library/open-library-client.js';
import { OpenLibraryIsbnLookup } from './sources/open-library/open-library-isbn-lookup.js';
import { OpenLibraryTitleSearch } from './sources/open-library/open-library-title-search.js';

type LookupSourceName = Env['ISBN_LOOKUP_SOURCES'][number];

function activeSources<T>(
  config: ConfigService<Env, true>,
  available: Readonly<Record<LookupSourceName, T>>,
): readonly T[] {
  return config.get('ISBN_LOOKUP_SOURCES', { infer: true }).map((name) => available[name]);
}

function activeIsbnLookupSources(
  config: ConfigService<Env, true>,
  openLibrary: OpenLibraryIsbnLookup,
): readonly IsbnLookupSource[] {
  return activeSources<IsbnLookupSource>(config, { open_library: openLibrary });
}

function activeTitleSearchSources(
  config: ConfigService<Env, true>,
  openLibrary: OpenLibraryTitleSearch,
): readonly TitleSearchSource[] {
  return activeSources<TitleSearchSource>(config, { open_library: openLibrary });
}

function catalogueLanguages(config: ConfigService<Env, true>): readonly string[] {
  return config.get('CATALOGUE_LANGUAGES', { infer: true });
}

@Module({
  imports: [
    TypeOrmModule.forFeature([
      WorkEntity,
      AuthorEntity,
      WorkAuthorEntity,
      EditionEntity,
      WorkSearchEntity,
      WorkSourceEntity,
      AuthorSourceEntity,
      CatalogueImportEntity,
    ]),
  ],
  controllers: [BooksController],
  providers: [
    AddBookService,
    BookCatalogueService,
    SearchBooksService,
    CatalogueRecordStoreService,
    CatalogueImportService,
    FindBookByIsbnService,
    FindBookCandidatesService,
    MarcXmlDumpReader,
    OpenLibraryClient,
    OpenLibraryIsbnLookup,
    OpenLibraryTitleSearch,
    { provide: OPEN_LIBRARY_FETCH, useFactory: globalOpenLibraryFetch },
    {
      provide: ISBN_LOOKUP_SOURCES,
      inject: [ConfigService, OpenLibraryIsbnLookup],
      useFactory: activeIsbnLookupSources,
    },
    {
      provide: TITLE_SEARCH_SOURCES,
      inject: [ConfigService, OpenLibraryTitleSearch],
      useFactory: activeTitleSearchSources,
    },
    {
      provide: CATALOGUE_LANGUAGES,
      inject: [ConfigService],
      useFactory: catalogueLanguages,
    },
    {
      provide: CATALOGUE_DUMP_READERS,
      inject: [MarcXmlDumpReader],
      useFactory: (marc: MarcXmlDumpReader) => [marc],
    },
    { provide: WORK_REPOSITORY, useClass: TypeOrmWorkRepository },
    { provide: BOOK_SEARCH_REPOSITORY, useClass: TypeOrmBookSearchRepository },
    { provide: CATALOGUE_RECORD_REPOSITORY, useClass: TypeOrmCatalogueRecordRepository },
    { provide: CATALOGUE_KEY_REPOSITORY, useClass: TypeOrmCatalogueKeyRepository },
    { provide: CATALOGUE_IMPORT_REPOSITORY, useClass: TypeOrmCatalogueImportRepository },
    { provide: BOOK_CATALOGUE, useExisting: BookCatalogueService },
    { provide: CATALOGUE_IMPORTER, useExisting: CatalogueImportService },
  ],
  exports: [BOOK_CATALOGUE, CATALOGUE_IMPORTER],
})
export class BooksModule {}
