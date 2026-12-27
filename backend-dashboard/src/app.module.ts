import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { ThrottlerModule, ThrottlerGuard } from '@nestjs/throttler';
import { APP_GUARD, APP_PIPE } from '@nestjs/core';
import { ValidationPipe } from '@nestjs/common';
import { PrismaModule } from './prisma/prisma.module';
import { AuthModule } from './auth/auth.module';
import { DashboardModule } from './dashboard/dashboard.module';
import { MenuRequestsModule } from './menu-requests/menu-requests.module';
import { FoodRatingsModule } from './food-ratings/food-ratings.module';
import { FoodFeedbacksModule } from './food-feedbacks/food-feedbacks.module';
import { NutritionReportsModule } from './nutrition-reports/nutrition-reports.module';
import { DistributionModule } from './distribution/distribution.module';
import { FoodsModule } from './foods/foods.module';
import { SchoolsModule } from './schools/schools.module';
import { SppgModule } from './sppg/sppg.module';
import { UsersModule } from './users/users.module';
import { SppgVerificationModule } from './sppg-verification/sppg-verification.module';
import { AkgModule } from './akg/akg.module';
import { PicAccountsModule } from './pic-accounts/pic-accounts.module';
import { OmprengReportsModule } from './ompreng-reports/ompreng-reports.module';
import { IncidentsModule } from './incidents/incidents.module';

@Module({
  imports: [
    // Load .env
    ConfigModule.forRoot({ isGlobal: true }),

    // Rate limiting: max 500 req per 15 menit per IP (global)
    ThrottlerModule.forRoot([{ ttl: 60000 * 15, limit: 500 }]),

    // Shared Prisma client (global)
    PrismaModule,

    // Feature modules
    AuthModule,
    DashboardModule,
    MenuRequestsModule,
    FoodRatingsModule,
    FoodFeedbacksModule,
    NutritionReportsModule,
    DistributionModule,
    FoodsModule,
    SchoolsModule,
    SppgModule,
    UsersModule,
    SppgVerificationModule,
    AkgModule,
    PicAccountsModule,
    OmprengReportsModule,
    IncidentsModule,
  ],
  providers: [
    // Global rate-limit guard
    { provide: APP_GUARD, useClass: ThrottlerGuard },
    // Global validation pipe
    {
      provide: APP_PIPE,
      useValue: new ValidationPipe({
        whitelist: true,       // strip unknown properties
        transform: true,       // auto-transform types
        forbidNonWhitelisted: true,
        errorHttpStatusCode: 400,
      }),
    },
  ],
})
export class AppModule {}