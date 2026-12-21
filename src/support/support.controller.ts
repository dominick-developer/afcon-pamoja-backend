import { Controller, Get } from '@nestjs/common';

@Controller('support')
export class SupportController {
    @Get('contact')
    contact() {
        return {
            email: 'support@afconpamoja.com',
            phone: '+255 000 000 000',
            hours: 'Mon–Fri, 09:00–17:00 EAT',
            whatsapp: null,
        };
    }
}