import { Module } from '@nestjs/common';
import { BusinessesController } from './businesses.controller';
import { BusinessesService } from './businesses.service';
import { DocumentsController } from './documents.controller';
import { DocumentsService } from './documents.service';
import { BusinessDashboardController } from './dashboard.controller';
import { BusinessDashboardService } from './dashboard.service';
import { BusinessManageController } from './manage.controller';
import { BusinessManageService } from './manage.service';
import { ProductsController } from './products.controller';
import { ProductsService } from './products.service';
import { ProductCategoriesController } from './product-categories.controller';
import { ProductCategoriesService } from './product-categories.service';
import { InventoryController } from './inventory.controller';
import { InventoryService } from './inventory.service';
import { OrdersController } from './orders.controller';
import { OrdersService } from './orders.service';

@Module({
  controllers: [
    BusinessesController,
    DocumentsController,
    BusinessDashboardController,
    BusinessManageController,
    ProductsController,
    ProductCategoriesController,
    InventoryController,
    OrdersController,
  ],
  providers: [
    BusinessesService,
    DocumentsService,
    BusinessDashboardService,
    BusinessManageService,
    ProductsService,
    ProductCategoriesService,
    InventoryService,
    OrdersService,
  ],
  exports: [BusinessesService],
})
export class BusinessesModule {}
