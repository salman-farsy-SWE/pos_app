import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();

async function main() {
    console.log('🌱 Seeding database...');

    const sampleProducts = [
        { name: 'Laptop Dell XPS 13', sku: 'DELL-XPS-13', price: 1299.99, stock_quantity: 15 },
        { name: 'MacBook Air M2', sku: 'MACBOOK-AIR-M2', price: 1199.99, stock_quantity: 10 },
        { name: 'MacBook Pro 14" M3', sku: 'MACBOOK-PRO-14', price: 1999.99, stock_quantity: 8 },
        { name: 'HP Pavilion 15', sku: 'HP-PAVILION-15', price: 749.99, stock_quantity: 20 },
        { name: 'Lenovo ThinkPad X1', sku: 'LENOVO-X1', price: 1599.99, stock_quantity: 12 },
        { name: 'ASUS ROG Gaming Laptop', sku: 'ASUS-ROG-G15', price: 1899.99, stock_quantity: 7 },
        { name: 'Microsoft Surface Laptop 5', sku: 'SURFACE-LAP-5', price: 1299.99, stock_quantity: 9 },
        { name: 'Acer Aspire 5', sku: 'ACER-ASPIRE-5', price: 599.99, stock_quantity: 25 },
        { name: 'iPhone 15 Pro', sku: 'IPHONE-15-PRO', price: 999.99, stock_quantity: 25 },
        { name: 'iPhone 15', sku: 'IPHONE-15', price: 799.99, stock_quantity: 30 },
        { name: 'Samsung Galaxy S24', sku: 'SAMSUNG-S24', price: 899.99, stock_quantity: 30 },
        { name: 'Samsung Galaxy S24 Ultra', sku: 'SAMSUNG-S24-ULTRA', price: 1199.99, stock_quantity: 18 },
        { name: 'Google Pixel 8 Pro', sku: 'PIXEL-8-PRO', price: 899.99, stock_quantity: 22 },
        { name: 'OnePlus 12', sku: 'ONEPLUS-12', price: 799.99, stock_quantity: 15 },
        { name: 'Xiaomi 14 Pro', sku: 'XIAOMI-14-PRO', price: 699.99, stock_quantity: 20 },
        { name: 'Sony Xperia 1 V', sku: 'SONY-XPERIA-1V', price: 1099.99, stock_quantity: 10 },
        { name: 'iPad Pro 12.9"', sku: 'IPAD-PRO-129', price: 1099.99, stock_quantity: 20 },
        { name: 'iPad Air', sku: 'IPAD-AIR', price: 599.99, stock_quantity: 25 },
        { name: 'Samsung Galaxy Tab S9', sku: 'GALAXY-TAB-S9', price: 799.99, stock_quantity: 18 },
        { name: 'Microsoft Surface Pro 9', sku: 'SURFACE-PRO-9', price: 999.99, stock_quantity: 12 },
        { name: 'Sony WH-1000XM5', sku: 'SONY-WH1000XM5', price: 399.99, stock_quantity: 50 },
        { name: 'AirPods Pro 2', sku: 'AIRPODS-PRO-2', price: 249.99, stock_quantity: 100 },
        { name: 'Bose QuietComfort 45', sku: 'BOSE-QC45', price: 329.99, stock_quantity: 40 },
        { name: 'JBL Flip 6 Speaker', sku: 'JBL-FLIP-6', price: 129.99, stock_quantity: 60 },
        { name: 'Samsung Galaxy Buds 2 Pro', sku: 'GALAXY-BUDS-2PRO', price: 229.99, stock_quantity: 45 },
        { name: 'Beats Studio Pro', sku: 'BEATS-STUDIO-PRO', price: 349.99, stock_quantity: 35 },
        { name: 'Sennheiser Momentum 4', sku: 'SENN-MOM-4', price: 379.99, stock_quantity: 28 },
        { name: 'Samsung Monitor 27"', sku: 'SAMSUNG-MON-27', price: 329.99, stock_quantity: 35 },
        { name: 'LG UltraWide 34"', sku: 'LG-ULTRA-34', price: 599.99, stock_quantity: 20 },
        { name: 'Dell UltraSharp 32"', sku: 'DELL-ULTRA-32', price: 749.99, stock_quantity: 15 },
        { name: 'ASUS Gaming Monitor 27"', sku: 'ASUS-GAME-27', price: 449.99, stock_quantity: 25 },
        { name: 'BenQ Designer Monitor', sku: 'BENQ-DESIGN', price: 899.99, stock_quantity: 10 },
        { name: 'Logitech MX Master 3', sku: 'LOGITECH-MX3', price: 99.99, stock_quantity: 75 },
        { name: 'Mechanical Keyboard RGB', sku: 'MECH-KB-RGB', price: 149.99, stock_quantity: 40 },
        { name: 'Logitech MX Keys', sku: 'LOGITECH-MXKEYS', price: 119.99, stock_quantity: 50 },
        { name: 'Razer DeathAdder V3', sku: 'RAZER-DA-V3', price: 69.99, stock_quantity: 55 },
        { name: 'Corsair K95 RGB', sku: 'CORSAIR-K95', price: 199.99, stock_quantity: 30 },
        { name: 'Webcam Logitech C920', sku: 'LOGITECH-C920', price: 79.99, stock_quantity: 45 },
        { name: 'Blue Yeti Microphone', sku: 'BLUE-YETI', price: 129.99, stock_quantity: 35 },
        { name: 'Samsung SSD 1TB', sku: 'SAMSUNG-SSD-1TB', price: 89.99, stock_quantity: 80 },
        { name: 'WD External HDD 4TB', sku: 'WD-HDD-4TB', price: 109.99, stock_quantity: 60 },
        { name: 'SanDisk USB 128GB', sku: 'SANDISK-USB-128', price: 19.99, stock_quantity: 150 },
        { name: 'Samsung Micro SD 256GB', sku: 'SAMSUNG-SD-256', price: 34.99, stock_quantity: 120 },
        { name: 'Crucial RAM 16GB DDR4', sku: 'CRUCIAL-RAM-16', price: 59.99, stock_quantity: 70 },
        { name: 'Apple Watch Series 9', sku: 'APPLE-WATCH-9', price: 399.99, stock_quantity: 40 },
        { name: 'Samsung Galaxy Watch 6', sku: 'GALAXY-WATCH-6', price: 299.99, stock_quantity: 35 },
        { name: 'Fitbit Charge 6', sku: 'FITBIT-CHARGE-6', price: 159.99, stock_quantity: 50 },
        { name: 'Garmin Forerunner 265', sku: 'GARMIN-FR-265', price: 449.99, stock_quantity: 25 },
        { name: 'PlayStation 5', sku: 'PS5-CONSOLE', price: 499.99, stock_quantity: 15 },
        { name: 'Xbox Series X', sku: 'XBOX-SERIES-X', price: 499.99, stock_quantity: 12 },
        { name: 'Nintendo Switch OLED', sku: 'SWITCH-OLED', price: 349.99, stock_quantity: 30 },
        { name: 'PS5 DualSense Controller', sku: 'PS5-CONTROLLER', price: 69.99, stock_quantity: 60 },
        { name: 'Xbox Wireless Controller', sku: 'XBOX-CONTROLLER', price: 59.99, stock_quantity: 55 },
        { name: 'TP-Link WiFi 6 Router', sku: 'TPLINK-WIFI6', price: 129.99, stock_quantity: 40 },
        { name: 'Google Nest Hub', sku: 'NEST-HUB', price: 99.99, stock_quantity: 45 },
        { name: 'Amazon Echo Dot', sku: 'ECHO-DOT', price: 49.99, stock_quantity: 80 },
        { name: 'Ring Video Doorbell', sku: 'RING-DOORBELL', price: 99.99, stock_quantity: 35 },
        { name: 'Philips Hue Starter Kit', sku: 'HUE-STARTER', price: 199.99, stock_quantity: 30 },
        { name: 'Canon EOS R6', sku: 'CANON-R6', price: 2499.99, stock_quantity: 8 },
        { name: 'Sony A7 IV', sku: 'SONY-A7-IV', price: 2499.99, stock_quantity: 6 },
        { name: 'GoPro Hero 12', sku: 'GOPRO-HERO-12', price: 399.99, stock_quantity: 25 },
        { name: 'DJI Mini 4 Pro Drone', sku: 'DJI-MINI-4PRO', price: 759.99, stock_quantity: 15 },
        { name: 'Anker PowerBank 20000mAh', sku: 'ANKER-PB-20K', price: 49.99, stock_quantity: 90 },
        { name: 'Belkin Wireless Charger', sku: 'BELKIN-WIRELESS', price: 39.99, stock_quantity: 70 },
        { name: 'USB-C Hub 7-in-1', sku: 'USBC-HUB-7IN1', price: 59.99, stock_quantity: 65 },
        { name: 'Ergonomic Office Chair', sku: 'ERGO-CHAIR', price: 299.99, stock_quantity: 20 },
        { name: 'Standing Desk Converter', sku: 'STAND-DESK', price: 199.99, stock_quantity: 15 },
        { name: 'Document Scanner', sku: 'DOC-SCANNER', price: 249.99, stock_quantity: 18 },
        { name: 'Laser Printer HP', sku: 'HP-LASER-PRINT', price: 179.99, stock_quantity: 22 },
    ];

    let createdCount = 0;
    for (const productData of sampleProducts) {
        const existing = await prisma.product.findUnique({
            where: { sku: productData.sku },
        });

        if (!existing) {
            await prisma.product.create({
                data: productData,
            });
            createdCount++;
        }
    }

    console.log(`✅ Created ${createdCount} sample products (${sampleProducts.length} total in seed)`);
    console.log('🎉 Seeding completed!');
}

main()
    .catch((e) => {
        console.error('❌ Seeding failed:', e);
        process.exit(1);
    })
    .finally(async () => {
        await prisma.$disconnect();
    });
