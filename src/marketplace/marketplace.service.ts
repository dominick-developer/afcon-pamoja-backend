// @ts-nocheck
import { Inject, 
  BadRequestException,
  ForbiddenException,
  Injectable,
  NotFoundException,
 } from '@nestjs/common';
import { PrismaService } from '../database/prisma.service';
import { CreateOrderDto, CreateProductDto } from './dto/marketplace.dto';

@Injectable()
export class MarketplaceService {
  constructor(@Inject(PrismaService) private readonly prisma: any) { }

  // ============ PUBLIC ============

  listCategories() {
    return this.prisma.productCategory.findMany({
      orderBy: { sortOrder: 'asc' },
      include: { children: true },
    });
  }

  async listProducts(query: {
    search?: string;
    categoryId?: string;
    businessId?: string;
  }) {
    const where: any = {
      status: 'ACTIVE',
      business: { status: 'VERIFIED' },
    };
    if (query.categoryId) where.categoryId = query.categoryId;
    if (query.businessId) where.businessId = query.businessId;
    if (query.search)
      where.name = { contains: query.search, mode: 'insensitive' };

    const products = await this.prisma.product.findMany({
      where,
      orderBy: { createdAt: 'desc' },
      include: {
        category: true,
        media: { orderBy: { sortOrder: 'asc' }, take: 1 },
        variants: { include: { inventory: true } },
        business: { select: { id: true, name: true } },
      },
    });

    return products.map((p) => ({
      ...p,
      variants: p.variants.map((v) => ({
        id: v.id,
        sku: v.sku,
        name: v.name,
        priceMinor: v.priceMinor.toString(),
        currency: v.currency,
        inStock:
          (v.inventory?.quantity ?? 0) - (v.inventory?.reservedQuantity ?? 0),
      })),
    }));
  }

  async getProduct(id: string) {
    const p = await this.prisma.product.findUnique({
      where: { id },
      include: {
        category: true,
        media: { orderBy: { sortOrder: 'asc' } },
        variants: { include: { inventory: true } },
        business: { select: { id: true, name: true, status: true } },
      },
    });
    if (!p) throw new NotFoundException('Product not found');
    if (p.status !== 'ACTIVE' || p.business.status !== 'VERIFIED') {
      throw new ForbiddenException('Product not available');
    }
    return {
      ...p,
      variants: p.variants.map((v) => ({
        id: v.id,
        sku: v.sku,
        name: v.name,
        priceMinor: v.priceMinor.toString(),
        currency: v.currency,
        inStock:
          (v.inventory?.quantity ?? 0) - (v.inventory?.reservedQuantity ?? 0),
      })),
    };
  }

  // ============ CART ============

  private async getOrCreateCart(userId: string) {
    return this.prisma.cart.upsert({
      where: { userId },
      update: {},
      create: { userId },
    });
  }

  async getCart(userId: string) {
    const cart = await this.prisma.cart.findUnique({
      where: { userId },
      include: {
        items: {
          include: {
            variant: {
              include: {
                inventory: true,
                product: {
                  include: {
                    media: { take: 1 },
                    business: { select: { id: true, name: true } },
                  },
                },
              },
            },
          },
        },
      },
    });
    if (!cart) return { items: [], subtotalMinor: '0', currency: null };

    let subtotal = 0n;
    let currency: string | null = null;
    const items = cart.items.map((it) => {
      const price = it.variant.priceMinor * BigInt(it.quantity);
      subtotal += price;
      currency = it.variant.currency;
      return {
        id: it.id,
        variantId: it.variantId,
        quantity: it.quantity,
        variant: {
          id: it.variant.id,
          sku: it.variant.sku,
          name: it.variant.name,
          priceMinor: it.variant.priceMinor.toString(),
          currency: it.variant.currency,
          inStock:
            (it.variant.inventory?.quantity ?? 0) -
            (it.variant.inventory?.reservedQuantity ?? 0),
        },
        product: {
          id: it.variant.product.id,
          name: it.variant.product.name,
          imageUrl: it.variant.product.media[0]?.mediaUrl ?? null,
          businessId: it.variant.product.business.id,
          businessName: it.variant.product.business.name,
        },
        lineTotalMinor: price.toString(),
      };
    });
    return { items, subtotalMinor: subtotal.toString(), currency };
  }

  async addToCart(userId: string, variantId: string, quantity: number) {
    const variant = await this.prisma.productVariant.findUnique({
      where: { id: variantId },
      include: { inventory: true, product: { include: { business: true } } },
    });
    if (!variant) throw new NotFoundException('Variant not found');
    if (variant.product.status !== 'ACTIVE')
      throw new BadRequestException('Product not active');
    if (variant.product.business.status !== 'VERIFIED')
      throw new BadRequestException('Seller not verified');

    const available =
      (variant.inventory?.quantity ?? 0) -
      (variant.inventory?.reservedQuantity ?? 0);
    if (quantity > available)
      throw new BadRequestException(`Stock haitoshi (available: ${available})`);

    const cart = await this.getOrCreateCart(userId);
    await this.prisma.cartItem.upsert({
      where: { cartId_variantId: { cartId: cart.id, variantId } },
      update: { quantity: { increment: quantity } },
      create: { cartId: cart.id, variantId, quantity },
    });
    return this.getCart(userId);
  }

  async updateCartItem(userId: string, itemId: string, quantity: number) {
    const item = await this.prisma.cartItem.findUnique({
      where: { id: itemId },
      include: { cart: true, variant: { include: { inventory: true } } },
    });
    if (!item || item.cart.userId !== userId)
      throw new NotFoundException('Cart item not found');

    const available =
      (item.variant.inventory?.quantity ?? 0) -
      (item.variant.inventory?.reservedQuantity ?? 0);
    if (quantity > available)
      throw new BadRequestException(`Stock haitoshi (available: ${available})`);

    await this.prisma.cartItem.update({
      where: { id: itemId },
      data: { quantity },
    });
    return this.getCart(userId);
  }

  async removeCartItem(userId: string, itemId: string) {
    const item = await this.prisma.cartItem.findUnique({
      where: { id: itemId },
      include: { cart: true },
    });
    if (!item || item.cart.userId !== userId)
      throw new NotFoundException('Cart item not found');
    await this.prisma.cartItem.delete({ where: { id: itemId } });
    return this.getCart(userId);
  }

  async clearCart(userId: string) {
    const cart = await this.prisma.cart.findUnique({ where: { userId } });
    if (cart)
      await this.prisma.cartItem.deleteMany({ where: { cartId: cart.id } });
    return { cleared: true };
  }

  // ============ ORDERS ============

  async createOrder(userId: string, dto: CreateOrderDto) {
    if (!dto.items || dto.items.length === 0)
      throw new BadRequestException('Cart is empty');

    const variantIds = dto.items.map((i) => i.variantId);
    const variants = await this.prisma.productVariant.findMany({
      where: { id: { in: variantIds } },
      include: { inventory: true, product: { include: { business: true } } },
    });
    if (variants.length !== variantIds.length)
      throw new BadRequestException('Some items not found');

    const businessIds = new Set(variants.map((v) => v.product.businessId));
    if (businessIds.size > 1) {
      throw new BadRequestException(
        'Mechi moja kwa seller mmoja tu. Tafadhali checkout tofauti.',
      );
    }
    const businessId = variants[0].product.businessId;
    const business = variants[0].product.business;
    if (business.status !== 'VERIFIED')
      throw new BadRequestException('Seller hajathibitishwa');
    if (variants.some((v) => v.product.status !== 'ACTIVE')) {
      throw new BadRequestException('Bidhaa zingine hazipo kwenye soko');
    }

    let subtotalMinor = 0n;
    const currencyCode = variants[0].currency;
    if (variants.some((v) => v.currency !== currencyCode)) {
      throw new BadRequestException('Currencies tofauti. Checkout tofauti.');
    }

    const orderItems: {
      variantId: string;
      quantity: number;
      unitPriceMinor: bigint;
      subtotalMinor: bigint;
    }[] = [];
    for (const item of dto.items) {
      const v = variants.find((x) => x.id === item.variantId)!;
      const available =
        (v.inventory?.quantity ?? 0) - (v.inventory?.reservedQuantity ?? 0);
      if (item.quantity > available)
        throw new BadRequestException(`Stock haitoshi: ${v.name}`);

      const lineTotal = v.priceMinor * BigInt(item.quantity);
      subtotalMinor += lineTotal;
      orderItems.push({
        variantId: item.variantId,
        quantity: item.quantity,
        unitPriceMinor: v.priceMinor,
        subtotalMinor: lineTotal,
      });
    }

    const deliveryMinor = 0n;
    const totalMinor = subtotalMinor + deliveryMinor;
    const orderNumber = `PAM-${Date.now()}-${Math.floor(Math.random() * 9999)
      .toString()
      .padStart(4, '0')}`;

    return this.prisma.$transaction(async (tx: any) => {
      for (const item of dto.items) {
        const inv = await tx.inventory.findUnique({
          where: { variantId: item.variantId },
        });
        if (!inv) throw new BadRequestException('Inventory record haipo');
        const newQty = inv.quantity - item.quantity;
        if (newQty < 0) throw new BadRequestException('Stock cannot go negative');
        await tx.inventory.update({
          where: { variantId: item.variantId },
          data: { quantity: newQty },
        });
      }

      const order = await tx.order.create({
        data: {
          userId,
          businessId,
          orderNumber,
          currencyCode,
          subtotalMinor,
          deliveryMinor,
          totalMinor,
          status: 'PENDING',
          deliveryAddress: dto.deliveryAddress,
          notes: dto.notes,
          items: {
            create: orderItems.map((oi) => ({
              variantId: oi.variantId,
              quantity: oi.quantity,
              unitPriceMinor: oi.unitPriceMinor,
              currencyCode,
              subtotalMinor: oi.subtotalMinor,
            })),
          },
          history: {
            create: { newStatus: 'PENDING', changedBy: userId },
          },
        },
        include: { items: true },
      });

      const cart = await tx.cart.findUnique({ where: { userId } });
      if (cart) {
        await tx.cartItem.deleteMany({
          where: {
            cartId: cart.id,
            variantId: { in: orderItems.map((i) => i.variantId) },
          },
        });
      }

      return order;
    });
  }

  async listMyOrders(userId: string) {
    const orders = await this.prisma.order.findMany({
      where: { userId },
      orderBy: { createdAt: 'desc' },
      include: {
        business: { select: { id: true, name: true } },
        items: {
          include: {
            variant: { include: { product: { select: { name: true } } } },
          },
        },
      },
    });
    return orders.map(this.serializeOrder);
  }

  async getOrder(userId: string, orderId: string) {
    const o = await this.prisma.order.findUnique({
      where: { id: orderId },
      include: {
        business: { select: { id: true, name: true } },
        items: {
          include: {
            variant: { include: { product: { select: { name: true } } } },
          },
        },
        history: { orderBy: { createdAt: 'asc' } },
      },
    });
    if (!o) throw new NotFoundException('Order not found');
    if (o.userId !== userId && !o.business) throw new ForbiddenException();
    return this.serializeOrder(o);
  }

  private serializeOrder(o: any) {
    return {
      ...o,
      subtotalMinor: o.subtotalMinor.toString(),
      deliveryMinor: o.deliveryMinor.toString(),
      totalMinor: o.totalMinor.toString(),
      items: o.items.map((it: any) => ({
        ...it,
        unitPriceMinor: it.unitPriceMinor.toString(),
        subtotalMinor: it.subtotalMinor.toString(),
      })),
    };
  }

  // ============ SELLER ============

  private async assertBusinessOwner(userId: string, businessId: string) {
    const biz = await this.prisma.business.findUnique({
      where: { id: businessId },
    });
    if (!biz) throw new NotFoundException('Business not found');
    if (biz.ownerId !== userId) throw new ForbiddenException('Not your business');
    return biz;
  }

  async listMyBusinesses(userId: string) {
    return this.prisma.business.findMany({ where: { ownerId: userId } });
  }

  async sellerListProducts(userId: string, businessId: string) {
    await this.assertBusinessOwner(userId, businessId);
    return this.prisma.product.findMany({
      where: { businessId },
      orderBy: { createdAt: 'desc' },
      include: {
        variants: { include: { inventory: true } },
        category: true,
      },
    });
  }

  async sellerCreateProduct(
    userId: string,
    businessId: string,
    dto: CreateProductDto,
  ) {
    const biz = await this.assertBusinessOwner(userId, businessId);

    // Business PENDING → DRAFT (haiwezi ku-publish)
    // Business VERIFIED → ACTIVE (inaweza ku-publish)
    const productStatus = biz.status === 'VERIFIED' ? 'ACTIVE' : 'DRAFT';

    return this.prisma.product.create({
      data: {
        businessId,
        name: dto.name,
        description: dto.description,
        categoryId: dto.categoryId,
        status: productStatus,
        variants: {
          create: {
            sku: dto.sku ?? `SKU-${Date.now()}`,
            name: dto.variantName ?? 'Standard',
            priceMinor: dto.priceMinor,
            currency: dto.currency,
            inventory: {
              create: {
                quantity: dto.initialStock ?? 0,
                reservedQuantity: 0,
              },
            },
          },
        },
      },
    });
  }
  async sellerUpdateInventory(
    userId: string,
    variantId: string,
    quantity: number,
  ) {
    const v = await this.prisma.productVariant.findUnique({
      where: { id: variantId },
      include: { product: { include: { business: true } } },
    });
    if (!v) throw new NotFoundException('Variant not found');
    if (v.product.business.ownerId !== userId) throw new ForbiddenException();

    return this.prisma.inventory.upsert({
      where: { variantId },
      update: { quantity },
      create: { variantId, quantity },
    });
  }

  async sellerListOrders(userId: string, businessId: string) {
    await this.assertBusinessOwner(userId, businessId);
    const orders = await this.prisma.order.findMany({
      where: { businessId },
      orderBy: { createdAt: 'desc' },
      include: {
        user: { select: { email: true, phone: true } },
        items: {
          include: {
            variant: { include: { product: { select: { name: true } } } },
          },
        },
      },
    });
    return orders.map(this.serializeOrder);
  }

  async sellerUpdateOrderStatus(
    userId: string,
    orderId: string,
    status: string,
  ) {
    const o = await this.prisma.order.findUnique({
      where: { id: orderId },
      include: { business: true },
    });
    if (!o) throw new NotFoundException('Order not found');
    if (o.business.ownerId !== userId) throw new ForbiddenException();

    const validStatuses = [
      'PENDING',
      'CONFIRMED',
      'PROCESSING',
      'SHIPPED',
      'DELIVERED',
      'CANCELLED',
      'REFUNDED',
    ];
    if (!validStatuses.includes(status))
      throw new BadRequestException('Invalid status');

    return this.prisma.$transaction(async (tx: any) => {
      await tx.order.update({
        where: { id: orderId },
        data: { status: status as any },
      });
      await tx.orderStatusHistory.create({
        data: {
          orderId,
          previousStatus: o.status,
          newStatus: status,
          changedBy: userId,
        },
      });
      return tx.order.findUnique({ where: { id: orderId } });
    });
  }
}