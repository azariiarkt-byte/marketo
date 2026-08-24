import { Resolver, Query, Mutation, Args } from '@nestjs/graphql';
import { UseGuards, ForbiddenException } from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';
import { NotificationObjectType } from './types/notification.type';
import { MarkAsReadInput } from './dto/notification.input';
import { GqlAuthGuard } from '../../common/auth/gql-auth.guard';
import { CurrentUser } from '../../common/auth/current-user.decorator';
import { RequestUser } from '../../common/auth/jwt-payload.interface';

@Resolver(() => NotificationObjectType)
export class NotificationResolver {
  constructor(private readonly prisma: PrismaService) {}

  @Query(() => [NotificationObjectType])
  @UseGuards(GqlAuthGuard)
  async myNotifications(@CurrentUser() user: RequestUser) {
    return this.prisma.notification.findMany({
      where: { userId: user.id },
      orderBy: { createdAt: 'desc' },
      take: 50,
    });
  }

  @Query(() => Number)
  @UseGuards(GqlAuthGuard)
  async unreadNotificationsCount(@CurrentUser() user: RequestUser) {
    return this.prisma.notification.count({ where: { userId: user.id, readAt: null } });
  }

  @Mutation(() => NotificationObjectType)
  @UseGuards(GqlAuthGuard)
  async markAsRead(@CurrentUser() user: RequestUser, @Args('input') input: MarkAsReadInput) {
    const notification = await this.prisma.notification.findUnique({
      where: { id: input.notificationId },
    });
    if (!notification || notification.userId !== user.id) {
      throw new ForbiddenException("Cette notification ne vous appartient pas");
    }

    return this.prisma.notification.update({
      where: { id: input.notificationId },
      data: { readAt: new Date() },
    });
  }
}
