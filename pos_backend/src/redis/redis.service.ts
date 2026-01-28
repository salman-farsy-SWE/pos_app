import { Injectable, OnModuleInit, OnModuleDestroy, Logger } from '@nestjs/common';
import Redis from 'ioredis';

@Injectable()
export class RedisService implements OnModuleInit, OnModuleDestroy {
    private client: Redis;
    private readonly logger = new Logger(RedisService.name);
    private readonly ttl: number;

    constructor() {
        const host = process.env.REDIS_HOST || 'localhost';
        const port = parseInt(process.env.REDIS_PORT || '6379', 10);
        const password = process.env.REDIS_PASSWORD;
        const redisUrl = process.env.REDIS_URL;
        this.ttl = parseInt(process.env.REDIS_CACHE_TTL || '18000', 10);

        // Use REDIS_URL if provided (Railway often provides this with auth included)
        // ioredis accepts URL string directly, or options object
        if (redisUrl) {
            this.client = new Redis(redisUrl, {
                retryStrategy: (times: number) => {
                    const delay = Math.min(times * 50, 2000);
                    return delay;
                },
            });
        } else {
            this.client = new Redis({
                host,
                port,
                ...(password && { password }),
                retryStrategy: (times: number) => {
                    const delay = Math.min(times * 50, 2000);
                    return delay;
                },
            });
        }
    }

    async onModuleInit() {
        this.client.on('connect', () => {
            this.logger.log('Redis connected successfully');
        });

        this.client.on('error', (error: Error) => {
            this.logger.error('Redis connection error:', error.message);
        });
    }

    async onModuleDestroy() {
        await this.client.quit();
    }

    async get(key: string): Promise<string | null> {
        return await this.client.get(key);
    }

    async set(key: string, value: string, customTtl?: number): Promise<void> {
        const ttlToUse = customTtl || this.ttl;
        await this.client.set(key, value, 'EX', ttlToUse);
    }

    async del(key: string): Promise<void> {
        await this.client.del(key);
    }

    async delPattern(pattern: string): Promise<void> {
        const keys = await this.client.keys(pattern);
        if (keys.length > 0) {
            await this.client.del(...keys);
        }
    }

    async zadd(key: string, score: number, member: string): Promise<void> {
        await this.client.zadd(key, score, member);
    }

    async zrevrange(key: string, start: number, stop: number): Promise<string[]> {
        return await this.client.zrevrange(key, start, stop);
    }

    async ztrim(key: string, keepCount: number): Promise<void> {
        const count = await this.client.zcard(key);
        if (count > keepCount) {
            await this.client.zremrangebyrank(key, 0, count - keepCount - 1);
        }
    }

    getClient(): Redis {
        return this.client;
    }
}
