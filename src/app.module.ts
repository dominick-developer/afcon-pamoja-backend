import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { APP_GUARD } from '@nestjs/core';
import { ThrottlerGuard, ThrottlerModule } from '@nestjs/throttler';
import { ProfilesModule } from './profiles/profiles.module';
import configuration from './config/configuration';
import { validateEnv } from './config/validation';
import { PrismaModule } from './database';
import { NewsModule } from './news/news.module';
import { LocationsModule } from './locations/locations.module';
import { TouristModule } from './tourist/tourist.module';
import { ScheduleModule } from '@nestjs/schedule';
import { TeamsModule } from './teams/teams.module';
import { NotificationsModule } from './notifications/notifications.module';
// Core
import { HealthModule } from './health/health.module';
import { AuthenticationModule } from './authentication/authentication.module';
import { CountriesModule } from './countries/countries.module';

// Sprint 3
import { FootballModule } from './football/football.module';

//added spint [explore module]
import { ExploreModule } from './explore/explore.module';

// Sprint 4
import { TourismModule } from './tourism/tourism.module';
import { BusinessesModule } from './businesses/businesses.module';

// Sprint 5
import { MarketplaceModule } from './marketplace/marketplace.module';

// Sprint 6
import { PaymentsModule } from './payments/payments.module';
import { SubscriptionsModule } from './subscriptions/subscriptions.module';

// Sprint 7
import { AccommodationModule } from './accommodation/accommodation.module';
import { BookingsModule } from './bookings/bookings.module';
import { TransportModule } from './transport/transport.module';

// Sprint 8
import { CommunityModule } from './community/community.module';
import { EventsModule } from './events/events.module';
import { ModerationModule } from './moderation/moderation.module';

// Sprint 9
import { AdminModule } from './admin/admin.module';
import { AuditModule } from './audit/audit.module';

// Guards
import { JwtAuthGuard } from './common/guards/jwt-auth.guard';
import { RolesGuard } from './common/guards/roles.guard';

import { CustomersModule } from './customers/customers.module';
import { ReviewsModule } from './reviews/reviews.module';
import { MarketingModule } from './marketing/marketing.module';
import { AnalyticsModule } from './analytics/analytics.module';
import { SupportModule } from './support/support.module';
@Module({
  imports: [
    ConfigModule.forRoot({
      isGlobal: true,
      load: [configuration],
      validate: validateEnv,
      envFilePath: ['.env'],
    }),
    ThrottlerModule.forRoot([{ ttl: 60000, limit: 100 }]),
    PrismaModule,
    AuditModule,
    HealthModule,
    AuthenticationModule,
    ProfilesModule,
    CountriesModule,
    LocationsModule,
    FootballModule,
    TourismModule,
    ExploreModule,
    TouristModule,
    BusinessesModule,
    MarketplaceModule,
    PaymentsModule,
    SubscriptionsModule,
    AccommodationModule,
    BookingsModule,
    TransportModule,
    CommunityModule,
    EventsModule,
    ModerationModule,
    AdminModule,
    CustomersModule,
    ReviewsModule,
    MarketingModule,
    AnalyticsModule,
    SupportModule,
    NewsModule,
    NotificationsModule,
    ScheduleModule.forRoot(),

    TeamsModule,
  ],
  providers: [
    { provide: APP_GUARD, useClass: ThrottlerGuard },
    { provide: APP_GUARD, useClass: JwtAuthGuard },
    { provide: APP_GUARD, useClass: RolesGuard },
  ],
})
export class AppModule {}
