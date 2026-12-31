import { Module } from '@nestjs/common';
import { BusinessesController } from './businesses.controller';
import { BusinessesService } from './businesses.service';
import { DocumentsController } from './documents.controller';
import { DocumentsService } from './documents.service';
import { Module } from '@nestjs/common';
import { BusinessesController } from './businesses.controller';
import { BusinessesService } from './businesses.service';
import { DocumentsController } from './documents.controller';
import { DocumentsService } from './documents.service';
import { BusinessDashboardController } from './dashboard.controller';
import { BusinessDashboardService } from './dashboard.service';
import { Module } from '@nestjs/common';
import { BusinessesController } from './businesses.controller';
import { BusinessesService } from './businesses.service';
import { DocumentsController } from './documents.controller';
import { DocumentsService } from './documents.service';
import { BusinessDashboardController } from './dashboard.controller';
import { BusinessDashboardService } from './dashboard.service';
import { BusinessManageController } from './manage.controller';
import { BusinessManageService } from './manage.service';
import { Module } from '@nestjs/common';
import { BusinessesController } from './businesses.controller';
import { BusinessesService } from './businesses.service';
import { DocumentsController } from './documents.controller';
import { DocumentsService } from './documents.service';
import { BusinessDashboardController } from './dashboard.controller';
import { BusinessDashboardService } from './dashboard.service';
import { ProductsController } from './products.controller';
import { ProductsService } from './products.service';
import { ProductCategoriesController } from './product-categories.controller';
import { ProductCategoriesService } from './product-categories.service';
import { InventoryController } from './inventory.controller';
import { InventoryService } from './inventory.service';
import { OrdersService } from './orders.service';
import { OrdersController } from './orders.controller';

@Module({
    controllers: [
        BusinessesController,
        DocumentsController,
        BusinessDashboardController,
        ProductsController,
        ProductCategoriesController,
        InventoryController,
        OrdersController,
    ],
    providers: [
        BusinessesService,
        DocumentsService,
        BusinessDashboardService,
        ProductsService,
        ProductCategoriesService,
        InventoryService,
        OrdersService,
    ],
    exports: [BusinessesService],
})
export class BusinessesModule { }
@Module({
    controllers: [
        BusinessesController,
        DocumentsController,
        BusinessDashboardController,
        ProductsController,
        ProductCategoriesController,
        InventoryController,
    ],
    providers: [
        BusinessesService,
        DocumentsService,
        BusinessDashboardService,
        ProductsService,
        ProductCategoriesService,
        InventoryService,
    ],
    exports: [BusinessesService],
})
export class BusinessesModule { }
@Module({
    controllers: [
        BusinessesController,
        DocumentsController,
        BusinessDashboardController,
        BusinessManageController,
    ],
    providers: [
        BusinessesService,
        DocumentsService,
        BusinessDashboardService,
        BusinessManageService,
    ],
    exports: [BusinessesService],
})
export class BusinessesModule { }
@Module({
    controllers: [
        BusinessesController,
        DocumentsController,
        BusinessDashboardController,
    ],
    providers: [BusinessesService, DocumentsService, BusinessDashboardService],
    exports: [BusinessesService],
})
export class BusinessesModule { }
@Module({
    controllers: [BusinessesController, DocumentsController],
    providers: [BusinessesService, DocumentsService],
    exports: [BusinessesService],
})
export class BusinessesModule { }