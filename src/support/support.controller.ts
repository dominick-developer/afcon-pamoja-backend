import { Controller, Get } from '@nestjs/common';

@Controller('support')
export class SupportController {
    @Get('contact')
    contact() {
        return {
            email: 'support@MavoAfrica.com',
            phone: '+255 000 000 000',
            hours: 'Monâ€“Fri, 09:00â€“17:00 EAT',
            whatsapp: null,
        };
    }
}