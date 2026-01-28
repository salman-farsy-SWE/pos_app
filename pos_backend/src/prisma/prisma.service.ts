import { Injectable, OnModuleInit, OnModuleDestroy, Logger } from '@nestjs/common';
import { PrismaClient } from '@prisma/client';

@Injectable()
export class PrismaService extends PrismaClient implements OnModuleInit, OnModuleDestroy {
    private readonly logger = new Logger(PrismaService.name);

    async onModuleInit() {
        const dbUrl = process.env.DATABASE_URL || 'NOT SET';
        const maskedUrl = dbUrl.replace(/:[^:@]*@/, ':***@');
        this.logger.log(`Connecting to database: ${maskedUrl}`);
        await this.$connect();
        this.logger.log('Prisma connected successfully');
        
        // Verify tables exist on startup (useful for production monitoring)
        try {
            const tableCheck = await this.$queryRaw`SELECT EXISTS (
                SELECT FROM information_schema.tables 
                WHERE table_schema = 'public' 
                AND table_name = 'users'
            ) as exists`;
            const exists = (tableCheck as any[])[0]?.exists;
            if (!exists) {
                this.logger.error('❌ Users table does not exist! Migrations may not have run.');
                const migrations = await this.$queryRaw`SELECT migration_name, finished_at FROM _prisma_migrations ORDER BY finished_at DESC LIMIT 5`;
                this.logger.warn(`Recent migrations: ${JSON.stringify(migrations)}`);
            } else {
                this.logger.log('✅ Users table exists');
            }
        } catch (error: any) {
            this.logger.error(`Error checking tables: ${error?.message}`);
        }
    }

    async onModuleDestroy() {
        await this.$disconnect();
    }
}
