import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { BooksModule } from '../books/index.js';
import { ReadingSessionsModule } from '../reading-sessions/index.js';
import { EraseLibraryHandler } from './application/erase-library.handler.js';
import { LibraryShelvesService } from './application/library-shelves.service.js';
import { RemoveStartedBookHandler } from './application/remove-started-book.handler.js';
import { WANT_TO_READ_REPOSITORY } from './application/want-to-read-repository.js';
import { WantToReadService } from './application/want-to-read.service.js';
import { LibraryController } from './http/library.controller.js';
import { TypeOrmWantToReadRepository } from './persistence/typeorm-want-to-read.repository.js';
import { WantToReadEntity } from './persistence/want-to-read.entity.js';

@Module({
  imports: [TypeOrmModule.forFeature([WantToReadEntity]), BooksModule, ReadingSessionsModule],
  controllers: [LibraryController],
  providers: [
    LibraryShelvesService,
    WantToReadService,
    RemoveStartedBookHandler,
    EraseLibraryHandler,
    { provide: WANT_TO_READ_REPOSITORY, useClass: TypeOrmWantToReadRepository },
  ],
})
export class LibraryModule {}
