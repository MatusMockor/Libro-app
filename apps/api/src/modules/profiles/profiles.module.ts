import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { BooksModule } from '../books/index.js';
import { MediaModule } from '../media/index.js';
import { BLOCK_REPOSITORY } from './application/block-repository.js';
import { BlockListService } from './application/block-list.service.js';
import { BlockService } from './application/block.service.js';
import { CreateProfileOnRegistrationHandler } from './application/create-profile-on-registration.handler.js';
import { EraseProfileHandler } from './application/erase-profile.handler.js';
import { FOLLOW_REPOSITORY } from './application/follow-repository.js';
import { FollowService } from './application/follow.service.js';
import { HANDLE_SUFFIX_SOURCE } from './application/handle-suffix-source.js';
import { OFFICIAL_ACCOUNT_REPOSITORY } from './application/official-account-repository.js';
import { OfficialAccountsService } from './application/official-accounts.service.js';
import { OwnProfileService } from './application/own-profile.service.js';
import { ProfileAssemblerService } from './application/profile-assembler.service.js';
import { ProfileDirectoryService } from './application/profile-directory.service.js';
import { ProfileListsService } from './application/profile-lists.service.js';
import { ProfileLookupService } from './application/profile-lookup.service.js';
import { ProfileProvisioningService } from './application/profile-provisioning.service.js';
import { ProfileReferencesService } from './application/profile-references.service.js';
import { PROFILE_REPOSITORY } from './application/profile-repository.js';
import { PROFILE_SUMMARY_REPOSITORY } from './application/profile-summary-repository.js';
import { SocialGraphService } from './application/social-graph.service.js';
import { BlocksController } from './http/blocks.controller.js';
import { FollowsController } from './http/follows.controller.js';
import { MeProfileController } from './http/me-profile.controller.js';
import { ProfilesController } from './http/profiles.controller.js';
import { BlockEntity } from './persistence/block.entity.js';
import { FollowEntity } from './persistence/follow.entity.js';
import { ProfileEntity } from './persistence/profile.entity.js';
import { TopBookEntity } from './persistence/top-book.entity.js';
import { TypeOrmBlockRepository } from './persistence/typeorm-block.repository.js';
import { TypeOrmFollowRepository } from './persistence/typeorm-follow.repository.js';
import { TypeOrmOfficialAccountRepository } from './persistence/typeorm-official-account.repository.js';
import { TypeOrmProfileSummaryRepository } from './persistence/typeorm-profile-summary.repository.js';
import { TypeOrmProfileRepository } from './persistence/typeorm-profile.repository.js';
import { BLOCK_LIST } from './block-list.js';
import { OFFICIAL_ACCOUNTS } from './official-accounts.js';
import { PROFILE_DIRECTORY } from './profile-directory.js';
import { RandomHandleSuffixSource } from './security/random-handle-suffix.source.js';
import { SOCIAL_GRAPH } from './social-graph.js';
import { AvatarMediaReferencesService } from './application/avatar-media-references.service.js';
import { AVATAR_MEDIA_REFERENCES } from './avatar-media-references.js';

@Module({
  imports: [
    TypeOrmModule.forFeature([ProfileEntity, TopBookEntity, FollowEntity, BlockEntity]),
    BooksModule,
    MediaModule,
  ],
  controllers: [MeProfileController, ProfilesController, FollowsController, BlocksController],
  providers: [
    AvatarMediaReferencesService,
    { provide: AVATAR_MEDIA_REFERENCES, useExisting: AvatarMediaReferencesService },
    ProfileProvisioningService,
    CreateProfileOnRegistrationHandler,
    EraseProfileHandler,
    ProfileAssemblerService,
    ProfileReferencesService,
    OwnProfileService,
    ProfileLookupService,
    ProfileListsService,
    FollowService,
    BlockService,
    BlockListService,
    SocialGraphService,
    ProfileDirectoryService,
    OfficialAccountsService,
    { provide: PROFILE_REPOSITORY, useClass: TypeOrmProfileRepository },
    { provide: PROFILE_SUMMARY_REPOSITORY, useClass: TypeOrmProfileSummaryRepository },
    { provide: FOLLOW_REPOSITORY, useClass: TypeOrmFollowRepository },
    { provide: BLOCK_REPOSITORY, useClass: TypeOrmBlockRepository },
    { provide: OFFICIAL_ACCOUNT_REPOSITORY, useClass: TypeOrmOfficialAccountRepository },
    { provide: HANDLE_SUFFIX_SOURCE, useClass: RandomHandleSuffixSource },
    { provide: SOCIAL_GRAPH, useExisting: SocialGraphService },
    { provide: PROFILE_DIRECTORY, useExisting: ProfileDirectoryService },
    { provide: OFFICIAL_ACCOUNTS, useExisting: OfficialAccountsService },
    { provide: BLOCK_LIST, useExisting: BlockListService },
  ],
  exports: [
    AVATAR_MEDIA_REFERENCES,
    SOCIAL_GRAPH,
    PROFILE_DIRECTORY,
    OFFICIAL_ACCOUNTS,
    BLOCK_LIST,
  ],
})
export class ProfilesModule {}
