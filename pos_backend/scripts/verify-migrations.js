const { execSync } = require('child_process');
const fs = require('fs');
const path = require('path');

// Log script startup
console.log('═══════════════════════════════════════════════════════');
console.log('🚀 Migration Verification Script Starting');
console.log('═══════════════════════════════════════════════════════');
console.log(`   Working directory: ${process.cwd()}`);
console.log(`   Node version: ${process.version}`);
console.log(`   Script path: ${__filename}`);

// Check if @prisma/client exists
const prismaClientPath = path.join(process.cwd(), 'node_modules', '@prisma', 'client');
console.log('🔍 Checking Prisma Client availability...');
console.log(`   Prisma Client path: ${prismaClientPath}`);
console.log(`   Exists: ${fs.existsSync(prismaClientPath)}`);

// Import PrismaClient from generated client
let PrismaClient;
try {
    const prismaModule = require('@prisma/client');
    PrismaClient = prismaModule.PrismaClient;
    console.log('✅ PrismaClient loaded successfully');
} catch (e) {
    console.error('❌ Failed to load PrismaClient:', e.message);
    console.error('   Error details:', e);
    console.error('⚠️  Make sure prisma generate has been run');
    console.error('⚠️  Attempting to generate Prisma Client...');
    try {
        execSync('npx prisma generate', { stdio: 'inherit' });
        console.log('✅ Prisma Client generated, retrying...');
        PrismaClient = require('@prisma/client').PrismaClient;
    } catch (genError) {
        console.error('❌ Failed to generate Prisma Client:', genError.message);
        process.exit(1);
    }
}

async function verifyMigrations() {
    console.log('🔄 Running database migrations...');

    // Check DATABASE_URL
    if (!process.env.DATABASE_URL) {
        console.error('❌ DATABASE_URL not set!');
        process.exit(1);
    }

    // Show masked DATABASE_URL for debugging
    const maskedUrl = process.env.DATABASE_URL.replace(/:[^:@]*@/, ':***@');
    console.log(`📋 DATABASE_URL: ${maskedUrl}`);

    // Extract host from DATABASE_URL to verify it's correct
    const urlMatch = process.env.DATABASE_URL.match(/@([^:]+):/);
    if (urlMatch) {
        const host = urlMatch[1];
        console.log(`📡 Database host: ${host}`);
        if (host === 'localhost' || host.includes('127.0.0.1')) {
            console.warn('⚠️  WARNING: Using localhost - this may not work in Railway!');
            console.warn('⚠️  Should use service name (e.g., "postgres") instead');
        }
    }

    try {
        // Run migrations with explicit output
        console.log('🔧 Executing: npx prisma migrate deploy');
        console.log('--- Migration Output Start ---');
        execSync('npx prisma migrate deploy', { 
            stdio: 'inherit',
            env: { ...process.env }
        });
        console.log('--- Migration Output End ---');
        console.log('✅ Migrations command completed');
        
    } catch (error) {
        console.error('--- Migration Error Start ---');
        console.error(`❌ Migration command failed!`);
        console.error(`Error message: ${error.message}`);
        if (error.stdout) console.error(`Stdout: ${error.stdout.toString()}`);
        if (error.stderr) console.error(`Stderr: ${error.stderr.toString()}`);
        console.error('--- Migration Error End ---');
        process.exit(1);
    }

    // Verify tables actually exist
    console.log('🔍 Verifying tables exist...');
    console.log('   Creating PrismaClient instance...');
    const prisma = new PrismaClient({
        log: ['query', 'info', 'warn', 'error'],
    });
    
    try {
        console.log('   Attempting to connect to database...');
        console.log(`   DATABASE_URL host: ${process.env.DATABASE_URL ? process.env.DATABASE_URL.match(/@([^:]+):/)?.[1] : 'NOT SET'}`);
        await prisma.$connect();
        console.log('✅ Connected to database successfully');
        
        // First, check what schema we're connected to
        console.log('   Checking current database schema...');
        try {
            const schemaCheck = await prisma.$queryRaw`SELECT current_schema() as schema`;
            console.log(`   Current schema: ${schemaCheck[0]?.schema || 'unknown'}`);
        } catch (e) {
            console.warn(`   Could not check schema: ${e.message}`);
        }
        
        // Check if users table exists
        console.log('   Checking if users table exists...');
        let result;
        try {
            result = await prisma.$queryRaw`
                SELECT EXISTS (
                    SELECT FROM information_schema.tables 
                    WHERE table_schema = 'public' 
                    AND table_name = 'users'
                ) as "exists"
            `;
        } catch (queryError) {
            console.error(`❌ Error querying for users table: ${queryError.message}`);
            console.error('   This might indicate a connection or permission issue');
            throw queryError;
        }
        
        const tableExists = result && result[0] && result[0].exists;
        console.log(`📊 Users table exists: ${tableExists}`);
        console.log(`   Query result: ${JSON.stringify(result)}`);
        
        if (!tableExists) {
            console.error('❌ CRITICAL: Users table does not exist after migrations!');
            console.error('⚠️  This means migrations did not actually create tables.');
            
            // List all tables in the database for debugging
            console.log('🔍 Listing all tables in public schema...');
            let allTables = [];
            try {
                allTables = await prisma.$queryRaw`
                    SELECT table_name 
                    FROM information_schema.tables 
                    WHERE table_schema = 'public'
                    ORDER BY table_name
                `;
                console.log(`   Found ${allTables.length} tables:`, JSON.stringify(allTables, null, 2));
            } catch (listError) {
                console.error('   Could not list tables:', listError.message);
            }
            
            // Check migration status
            console.log('🔍 Checking migration history...');
            let migrations = [];
            let migrationsTableExists = false;
            try {
                migrations = await prisma.$queryRaw`
                    SELECT migration_name, finished_at, applied_steps_count 
                    FROM _prisma_migrations 
                    ORDER BY finished_at DESC 
                    LIMIT 5
                `;
                migrationsTableExists = true;
                console.log(`   Found ${migrations.length} migration records:`, JSON.stringify(migrations, null, 2));
            } catch (migrationError) {
                console.error('   Could not check migration history:', migrationError.message);
                console.error('   This might mean the _prisma_migrations table does not exist');
            }
            
            // Attempt recovery: if migrations are marked as applied but tables don't exist
            if (migrationsTableExists && migrations.length > 0 && allTables.length === 0) {
                console.log('🔧 Attempting recovery: Migrations marked as applied but no tables exist');
                console.log('   This suggests migrations were marked complete but never actually ran');
                console.log('   Attempting to reset migration state and re-apply...');
                
                await prisma.$disconnect();
                
                try {
                    // Try to delete migration records and re-run
                    console.log('   Step 1: Resetting migration state...');
                    const prisma2 = new PrismaClient();
                    await prisma2.$connect();
                    
                    // Delete migration records
                    await prisma2.$executeRaw`DELETE FROM _prisma_migrations`;
                    console.log('   ✅ Migration records cleared');
                    await prisma2.$disconnect();
                    
                    // Re-run migrations
                    console.log('   Step 2: Re-running migrations...');
                    execSync('npx prisma migrate deploy', { 
                        stdio: 'inherit',
                        env: { ...process.env }
                    });
                    
                    // Verify again - reconnect and re-check
                    console.log('   Step 3: Verifying tables after recovery...');
                    await prisma.$connect(); // Reuse original prisma instance
                    const recoveryCheck = await prisma.$queryRaw`
                        SELECT EXISTS (
                            SELECT FROM information_schema.tables 
                            WHERE table_schema = 'public' 
                            AND table_name = 'users'
                        ) as "exists"
                    `;
                    
                    if (recoveryCheck[0]?.exists) {
                        console.log('   ✅ Recovery successful! Users table now exists.');
                        // Continue to check other tables below
                    } else {
                        console.error('   ❌ Recovery failed - tables still missing');
                        console.log('   🔄 Attempting final fallback: prisma db push...');
                        
                        // Final fallback: use db push to sync schema directly
                        try {
                            execSync('npx prisma db push --accept-data-loss', { 
                                stdio: 'inherit',
                                env: { ...process.env }
                            });
                            
                            // Verify again
                            const pushCheck = await prisma.$queryRaw`
                                SELECT EXISTS (
                                    SELECT FROM information_schema.tables 
                                    WHERE table_schema = 'public' 
                                    AND table_name = 'users'
                                ) as "exists"
                            `;
                            
                            if (pushCheck[0]?.exists) {
                                console.log('   ✅ db push successful! Tables now exist.');
                            } else {
                                console.error('   ❌ db push also failed - tables still missing');
                                await prisma.$disconnect();
                                process.exit(1);
                            }
                        } catch (pushError) {
                            console.error('   ❌ db push failed:', pushError.message);
                            await prisma.$disconnect();
                            process.exit(1);
                        }
                    }
                } catch (recoveryError) {
                    console.error('   ❌ Recovery attempt failed:', recoveryError.message);
                    console.error('   Stack:', recoveryError.stack);
                    
                    // Try db push as last resort
                    console.log('   🔄 Attempting final fallback: prisma db push...');
                    try {
                        await prisma.$disconnect();
                        execSync('npx prisma db push --accept-data-loss', { 
                            stdio: 'inherit',
                            env: { ...process.env }
                        });
                        
                        // Reconnect and verify
                        await prisma.$connect();
                        const pushCheck = await prisma.$queryRaw`
                            SELECT EXISTS (
                                SELECT FROM information_schema.tables 
                                WHERE table_schema = 'public' 
                                AND table_name = 'users'
                            ) as "exists"
                        `;
                        
                        if (pushCheck[0]?.exists) {
                            console.log('   ✅ db push successful! Tables now exist.');
                        } else {
                            console.error('   ❌ db push also failed');
                            await prisma.$disconnect();
                            process.exit(1);
                        }
                    } catch (pushError) {
                        console.error('   ❌ db push failed:', pushError.message);
                        await prisma.$disconnect();
                        process.exit(1);
                    }
                }
            } else {
                // No recovery possible - try db push as fallback
                console.log('🔧 Attempting fallback: prisma db push (syncs schema directly)...');
                await prisma.$disconnect();
                
                try {
                    execSync('npx prisma db push --accept-data-loss', { 
                        stdio: 'inherit',
                        env: { ...process.env }
                    });
                    
                    // Reconnect and verify
                    await prisma.$connect();
                    const pushCheck = await prisma.$queryRaw`
                        SELECT EXISTS (
                            SELECT FROM information_schema.tables 
                            WHERE table_schema = 'public' 
                            AND table_name = 'users'
                        ) as "exists"
                    `;
                    
                    if (pushCheck[0]?.exists) {
                        console.log('✅ db push successful! Tables now exist.');
                        // Continue to check other tables below
                    } else {
                        console.error('❌ db push failed - tables still missing');
                        console.error('⚠️  Possible causes:');
                        console.error('   1. Wrong database connection (check DATABASE_URL)');
                        console.error('   2. Database permissions issue');
                        console.error('   3. Database schema mismatch');
                        await prisma.$disconnect();
                        process.exit(1);
                    }
                } catch (pushError) {
                    console.error('❌ db push failed:', pushError.message);
                    console.error('⚠️  Possible causes:');
                    console.error('   1. Wrong database connection (check DATABASE_URL)');
                    console.error('   2. Database permissions issue');
                    console.error('   3. Migration files are missing or corrupted');
                    await prisma.$disconnect();
                    process.exit(1);
                }
            }
        }
        
        // Also check other required tables
        const productsCheck = await prisma.$queryRaw`
            SELECT EXISTS (
                SELECT FROM information_schema.tables 
                WHERE table_schema = 'public' 
                AND table_name = 'products'
            ) as "exists"
        `;
        
        const salesCheck = await prisma.$queryRaw`
            SELECT EXISTS (
                SELECT FROM information_schema.tables 
                WHERE table_schema = 'public' 
                AND table_name = 'sales'
            ) as "exists"
        `;
        
        if (!productsCheck[0]?.exists || !salesCheck[0]?.exists) {
            console.error('❌ CRITICAL: Required tables missing!');
            console.error(`   Products table: ${productsCheck[0]?.exists}`);
            console.error(`   Sales table: ${salesCheck[0]?.exists}`);
            await prisma.$disconnect();
            process.exit(1);
        }
        
        console.log('✅ All required tables exist:');
        console.log('   ✓ users');
        console.log('   ✓ products');
        console.log('   ✓ sales');
        
        await prisma.$disconnect();
        
    } catch (error) {
        console.error(`❌ Error verifying tables: ${error.message}`);
        console.error('Stack:', error.stack);
        await prisma.$disconnect().catch(() => {});
        process.exit(1);
    }

    console.log('✅ All migrations verified successfully');
    console.log('═══════════════════════════════════════════════════════');
    console.log('🚀 Ready to start application...');
    console.log('═══════════════════════════════════════════════════════');
}

// Wrap in try-catch with detailed error reporting
verifyMigrations()
    .then(() => {
        console.log('✅ Migration verification script completed successfully');
        process.exit(0);
    })
    .catch((error) => {
        console.error('═══════════════════════════════════════════════════════');
        console.error('❌ FATAL ERROR in migration verification script');
        console.error('═══════════════════════════════════════════════════════');
        console.error(`Error message: ${error.message}`);
        console.error(`Error stack: ${error.stack}`);
        console.error('═══════════════════════════════════════════════════════');
        process.exit(1);
    });
