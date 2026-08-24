import { Injectable, BadRequestException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { CheckoutInput } from '../interfaces/graphql/dto/order.input';

const DELIVERY_FEE_FLAT = 5000; // MGA, à terme calculé selon distance/poids

@Injectable()
export class CheckoutService {
  constructor(private readonly prisma: PrismaService) {}

  async checkout(buyerId: string, input: CheckoutInput) {
    const cart = await this.prisma.cart.findUnique({
      where: { buyerId },
      include: { items: true },
    });

    if (!cart || cart.items.length === 0) {
      throw new BadRequestException('Le panier est vide');
    }

    // Un vendeur peut vendre des produits de plusieurs boutiques différentes ;
    // Marketo crée une commande distincte PAR VENDEUR, comme la plupart des marketplaces
    // (chaque vendeur gère sa propre livraison et son propre paiement).
    const itemsBySeller = new Map<string, typeof cart.items>();
    for (const item of cart.items) {
      const existing = itemsBySeller.get(item.sellerId) ?? [];
      existing.push(item);
      itemsBySeller.set(item.sellerId, existing);
    }

    const orders: Awaited<ReturnType<typeof this.prisma.order.create>>[] = [];
    for (const [sellerId, items] of itemsBySeller) {
      const subtotal = items.reduce((sum, i) => sum + Number(i.unitPrice) * i.quantity, 0);

      const order = await this.prisma.order.create({
        data: {
          orderNumber: this.generateOrderNumber(),
          buyerId,
          sellerId,
          storeId: sellerId, // simplification : à affiner si un vendeur gère plusieurs boutiques
          status: 'PENDING',
          subtotal,
          deliveryFee: DELIVERY_FEE_FLAT,
          total: subtotal + DELIVERY_FEE_FLAT,
          deliveryAddress: input.deliveryAddress,
          deliveryCity: input.deliveryCity,
          deliveryNotes: input.deliveryNotes,
          items: {
            create: items.map((i) => ({
              productId: i.productId,
              productTitle: '', // TODO : dénormaliser depuis catalogue-service au moment du checkout
              quantity: i.quantity,
              unitPrice: i.unitPrice,
              lineTotal: Number(i.unitPrice) * i.quantity,
            })),
          },
        },
        include: { items: true },
      });

      orders.push(order);
    }

    // Panier vidé une fois converti en commande(s)
    await this.prisma.cartItem.deleteMany({ where: { cartId: cart.id } });

    return orders;
  }

  private generateOrderNumber(): string {
    const year = new Date().getFullYear();
    const random = Math.floor(100000 + Math.random() * 900000);
    return `MKT-${year}-${random}`;
  }
}
