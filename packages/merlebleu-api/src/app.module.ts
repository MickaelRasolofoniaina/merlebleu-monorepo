import { Module } from '@nestjs/common';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { TypeOrmModule } from '@nestjs/typeorm';
import { AppController } from './app.controller';
import { AppService } from './app.service';
import { SaleModule } from './features/sale/sale.module';
import { IdentityModule } from './features/identity/identity.module';
import { ItemModule } from './features/inventory/item/item.module';
import { IngredientModule } from './features/ingredient/ingredient.module';
import { ShopModule } from './features/shop/shop.module';
import { NotificationModule } from './features/notification/notification.module';
import { ExpenseModule } from './features/expense/expense.module';
import { TreasuryModule } from './features/treasury/treasury.module';
import { ChatModule } from './features/chat/chat.module';

@Module({
  imports: [
    ConfigModule.forRoot({
      isGlobal: true,
    }),
    TypeOrmModule.forRootAsync({
      inject: [ConfigService],
      useFactory: (config: ConfigService) => ({
        type: 'postgres',
        host: config.get<string>('DB_HOST'),
        port: config.get<number>('DB_PORT'),
        username: config.get<string>('DB_USER'),
        password: config.get<string>('DB_PASSWORD'),
        database: config.get<string>('DB_NAME'),
        entities: [],
        synchronize: true, // Note: Set to false in production,
        autoLoadEntities: true,
      }),
    }),
    SaleModule,
    IdentityModule,
    ItemModule,
    IngredientModule,
    ShopModule,
    NotificationModule,
    ExpenseModule,
    TreasuryModule,
    ChatModule,
  ],
  controllers: [AppController],
  providers: [AppService],
})
export class AppModule {}
