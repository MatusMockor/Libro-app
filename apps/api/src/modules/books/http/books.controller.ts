import { Body, Controller, Get, Param, Post, Query, UseGuards } from '@nestjs/common';
import { ApiCreatedResponse, ApiOkResponse, ApiTags } from '@nestjs/swagger';
import { ThrottlerGuard } from '@nestjs/throttler';
import { ApiProblemResponses } from '../../../http/openapi/problem-responses.js';
import { AddBookService } from '../application/add-book.service.js';
import { BookCatalogueService } from '../application/book-catalogue.service.js';
import { FindBookByIsbnService } from '../application/find-book-by-isbn.service.js';
import { FindBookCandidatesService } from '../application/find-book-candidates.service.js';
import { SearchBooksService } from '../application/search-books.service.js';
import { addBookSchema, type AddBookRequest } from './add-book.request.js';
import { bookCandidatesQuerySchema, type BookCandidatesQuery } from './book-candidates.request.js';
import {
  bookCandidatesSchema,
  toBookCandidatesResponse,
  type BookCandidatesResponse,
} from './book-candidates.response.js';
import { bookParamsSchema, type BookParams } from './book-params.request.js';
import {
  bookSearchSchema,
  toBookSearchResponse,
  type BookSearchResponse,
} from './book-search.response.js';
import { bookSchema, toBookResponse, type BookResponse } from './book.response.js';
import { isbnParamsSchema, type IsbnParams } from './isbn-params.request.js';
import { searchBooksQuerySchema, type SearchBooksQuery } from './search-books.request.js';

@ApiTags('books')
@Controller('books')
export class BooksController {
  constructor(
    private readonly addBook: AddBookService,
    private readonly catalogue: BookCatalogueService,
    private readonly searchBooks: SearchBooksService,
    private readonly findByIsbn: FindBookByIsbnService,
    private readonly findCandidates: FindBookCandidatesService,
  ) {}

  @Post()
  @ApiCreatedResponse({
    description: 'The book was added. A duplicate ISBN-13 answers 409 isbn_already_exists',
    standardSchema: bookSchema,
  })
  async add(@Body({ schema: addBookSchema }) book: AddBookRequest): Promise<BookResponse> {
    return toBookResponse(await this.addBook.add(book));
  }

  @Get()
  @ApiOkResponse({
    description:
      'Books whose title, edition titles or author names contain every word of q, ignoring case and diacritics, or whose edition has the ISBN in q. Best match first',
    standardSchema: bookSearchSchema,
  })
  async search(
    @Query({ schema: searchBooksQuerySchema }) { q, limit, offset }: SearchBooksQuery,
  ): Promise<BookSearchResponse> {
    return toBookSearchResponse(await this.searchBooks.search({ text: q, limit, offset }));
  }

  @Get('candidates')
  @UseGuards(ThrottlerGuard)
  @ApiOkResponse({
    description:
      'Books of the catalogue sources (Open Library) whose title or authors match q, in an edition of a catalogue language and not in the catalogue yet. Meant to follow GET /v1/books when it finds few books; a picked candidate is stored by GET /v1/books/by-isbn/{isbn13}',
    standardSchema: bookCandidatesSchema,
  })
  @ApiProblemResponses(
    { status: 400, description: 'Invalid q or limit (code validation_failed)' },
    {
      status: 429,
      description: 'Too many lookups from this client (code too_many_requests)',
      retryAfter: true,
    },
    {
      status: 503,
      description:
        'Every source failed, timed out or was busy (code catalogue_source_unavailable), or no source is configured (code no_active_catalogue_sources)',
      retryAfter: true,
    },
  )
  async candidates(
    @Query({ schema: bookCandidatesQuerySchema }) { q, limit }: BookCandidatesQuery,
  ): Promise<BookCandidatesResponse> {
    return toBookCandidatesResponse(await this.findCandidates.find({ text: q, limit }));
  }

  @Get('by-isbn/:isbn')
  @UseGuards(ThrottlerGuard)
  @ApiOkResponse({
    description:
      'The book with an edition of this ISBN-10 or ISBN-13. A book missing from the catalogue is looked up in the configured sources (Open Library) and stored first',
    standardSchema: bookSchema,
  })
  @ApiProblemResponses(
    { status: 400, description: 'Not a valid ISBN-10 or ISBN-13 (code validation_failed)' },
    {
      status: 404,
      description: 'Neither the catalogue nor any source has the ISBN (code book_not_found)',
    },
    {
      status: 409,
      description:
        'Another edition of the found book was added at the same time; try again (code catalogue_write_conflict)',
    },
    {
      status: 429,
      description: 'Too many lookups from this client (code too_many_requests)',
      retryAfter: true,
    },
    {
      status: 503,
      description:
        'A source failed and none found the ISBN (code catalogue_source_unavailable), or no source is configured (code no_active_catalogue_sources)',
      retryAfter: true,
    },
  )
  async findIsbn(@Param({ schema: isbnParamsSchema }) { isbn }: IsbnParams): Promise<BookResponse> {
    return toBookResponse(await this.findByIsbn.find(isbn));
  }

  @Get(':workId')
  @ApiOkResponse({
    description: 'The book with its authors and editions. An unknown id answers 404 book_not_found',
    standardSchema: bookSchema,
  })
  async find(@Param({ schema: bookParamsSchema }) { workId }: BookParams): Promise<BookResponse> {
    return toBookResponse(await this.catalogue.getWork(workId));
  }
}
