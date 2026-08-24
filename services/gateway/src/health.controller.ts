import { Controller, Get } from '@nestjs/common';

@Controller('health')
export class HealthController {
  @Get()
  check() {
    return {
      status: 'ok',
      service: 'gateway',
      note: 'Fédération GraphQL active — supergraph composé au démarrage depuis les 6 services',
      timestamp: new Date().toISOString(),
    };
  }
}
