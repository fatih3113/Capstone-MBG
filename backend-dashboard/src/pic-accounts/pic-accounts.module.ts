import { Module } from '@nestjs/common';
import { PicAccountsController } from './pic-accounts.controller';
import { PicAccountsService } from './pic-accounts.service';

@Module({
  controllers: [PicAccountsController],
  providers: [PicAccountsService],
})
export class PicAccountsModule {}
