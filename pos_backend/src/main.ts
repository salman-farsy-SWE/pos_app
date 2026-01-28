import { NestFactory } from '@nestjs/core';
import { ValidationPipe } from '@nestjs/common';
import { AppModule } from './app.module';

async function bootstrap() {
    const app = await NestFactory.create(AppModule);

    // CORS configuration - allow all origins in development, restrict in production
    // In production, set ALLOWED_ORIGINS env var with comma-separated domains
    // Example: ALLOWED_ORIGINS=https://myapp.com,https://www.myapp.com
    const allowedOrigins = process.env.ALLOWED_ORIGINS
        ? process.env.ALLOWED_ORIGINS.split(',').map(origin => origin.trim())
        : process.env.NODE_ENV === 'production'
        ? [] // Production: no origins allowed by default (must set ALLOWED_ORIGINS)
        : ['*']; // Development: allow all origins

    app.enableCors({
        origin: allowedOrigins.length === 1 && allowedOrigins[0] === '*' ? true : allowedOrigins,
        credentials: true,
        methods: ['GET', 'POST', 'PATCH', 'DELETE', 'PUT', 'OPTIONS'],
        allowedHeaders: ['Content-Type', 'Authorization'],
    });

    app.useGlobalPipes(
        new ValidationPipe({
            whitelist: true,
            forbidNonWhitelisted: true,
            transform: true,
            transformOptions: {
                enableImplicitConversion: true,
            },
        }),
    );

    app.setGlobalPrefix('api/v1');

    const port = process.env.PORT || 3000;

    await app.listen(port);
    console.log(`🚀 Application is running on: http://localhost:${port}/api/v1`);
    console.log(`📡 API available at: http://localhost:${port}/api/v1`);
    if (process.env.NODE_ENV === 'production') {
        console.log(`🔒 Production mode enabled`);
    }
}

bootstrap();
