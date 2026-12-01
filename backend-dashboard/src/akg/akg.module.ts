import { Module } from '@nestjs/common';
import { AkgService } from './akg.service';
import { AkgController, MenusController } from './akg.controller';

@Module({
  controllers: [AkgController, MenusController],
  providers: [AkgService],
  exports: [AkgService],
})
export class AkgModule {}
