import { Injectable, BadRequestException } from '@nestjs/common';
import { OrangeMoneyProvider } from './orange-money.provider';
import { MvolaProvider } from './mvola.provider';
import { AirtelMoneyProvider } from './airtel-money.provider';
import { MobileMoneyProvider } from './mobile-money-provider.interface';

@Injectable()
export class MobileMoneyFactory {
  constructor(
    private readonly orange: OrangeMoneyProvider,
    private readonly mvola: MvolaProvider,
    private readonly airtel: AirtelMoneyProvider,
  ) {}

  getProvider(provider: string): MobileMoneyProvider {
    switch (provider) {
      case 'ORANGE_MONEY':
        return this.orange;
      case 'MVOLA':
        return this.mvola;
      case 'AIRTEL_MONEY':
        return this.airtel;
      default:
        throw new BadRequestException(
          `Pas d'intégration directe pour ${provider} (CARD/CASH_ON_DELIVERY suivent un autre chemin)`,
        );
    }
  }
}
