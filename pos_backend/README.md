# POS Backend API

A production-level Point of Sale (POS) backend API built with NestJS, PostgreSQL, Prisma ORM, Redis caching, and JWT authentication. Fully Dockerized for easy deployment.

## 🚀 Features

- **RESTful API** with `/api/v1` prefix
- **JWT Authentication** protecting all product and sales endpoints
- **PostgreSQL Database** with Prisma ORM
- **Redis Caching** (5-hour TTL) for:
  - First 30 products
  - Individual product lookups
  - Recent 30 product searches
  - Recent 30 sales searches
- **Atomic Transactions** for sales with automatic stock management
- **Multi-unit Sales** support
- **Search Functionality** for products (by SKU/name) and sales
- **Full Docker Support** with PostgreSQL, Redis, and app containers

## 📋 Prerequisites

- Docker & Docker Compose
- Node.js 20+ (for local development)
- npm or yarn

## 🛠️ Quick Start with Docker

### 1. Clone and Install Dependencies

```bash
# Navigate to project directory
cd pos_backend

# Copy environment variables
cp .env.example .env

# (Optional) Edit .env to customize configuration
```

### 2. Start with Docker Compose

```bash
# Build and start all services (PostgreSQL, Redis, NestJS app)
docker-compose up --build

# Or run in detached mode
docker-compose up -d --build
```

The application will:
- Run database migrations automatically
- Start on `http://localhost:3000`
- API available at `http://localhost:3000/api/v1`

### 3. Seed the Database

```bash
# Seed admin user and sample products
docker-compose exec app npm run prisma:seed
```

**Default Admin Credentials:**
- Email: `admin@example.com`
- Password: `admin123`

### 4. Stop Services

```bash
docker-compose down

# To remove volumes as well (clears database)
docker-compose down -v
```

## 💻 Local Development (Without Docker)

### 1. Install Dependencies

```bash
npm install
```

### 2. Setup PostgreSQL and Redis

Ensure you have PostgreSQL and Redis running locally, then update `.env`:

```env
DATABASE_URL="postgresql://postgres:password@localhost:5432/pos_db?schema=public"
REDIS_HOST=localhost
REDIS_PORT=6379
```

### 3. Run Migrations and Seed

```bash
# Generate Prisma Client
npm run prisma:generate

# Run migrations
npm run prisma:migrate

# Seed database
npm run prisma:seed
```

### 4. Start Development Server

```bash
npm run start:dev
```

## 🔐 Authentication

### Login

```bash
POST /api/v1/auth/login
Content-Type: application/json

{
  "email": "admin@example.com",
  "password": "admin123"
}
```

**Response:**
```json
{
  "access_token": "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9..."
}
```

### Using the Token

Include the JWT token in the `Authorization` header for all protected endpoints:

```bash
Authorization: Bearer <your_access_token>
```

## 📡 API Endpoints

All endpoints use `/api/v1` prefix.

### Authentication

| Method | Endpoint | Description | Auth Required |
|--------|----------|-------------|---------------|
| POST | `/auth/login` | User login | ❌ |

### Products

| Method | Endpoint | Description | Auth Required |
|--------|----------|-------------|---------------|
| GET | `/products` | List first 30 products | ✅ |
| GET | `/products/search?q=query` | Search products by SKU/name | ✅ |
| GET | `/products/:id` | Get product by ID | ✅ |
| POST | `/products` | Create new product | ✅ |
| PATCH | `/products/:id` | Update product | ✅ |
| DELETE | `/products/:id` | Delete product | ✅ |

### Sales

| Method | Endpoint | Description | Auth Required |
|--------|----------|-------------|---------------|
| POST | `/sales` | Create sale transaction | ✅ |
| GET | `/sales` | List recent sales | ✅ |
| GET | `/sales/search?q=query` | Search sales by product SKU/name | ✅ |

## 📝 API Examples

### Create Product

```bash
curl -X POST http://localhost:3000/api/v1/products \
  -H "Authorization: Bearer <token>" \
  -H "Content-Type: application/json" \
  -d '{
    "name": "Wireless Mouse",
    "sku": "MOUSE-001",
    "price": 29.99,
    "stock_quantity": 100
  }'
```

### Search Products

```bash
curl -X GET "http://localhost:3000/api/v1/products/search?q=laptop" \
  -H "Authorization: Bearer <token>"
```

### Create Sale (Multi-unit)

```bash
curl -X POST http://localhost:3000/api/v1/sales \
  -H "Authorization: Bearer <token>" \
  -H "Content-Type: application/json" \
  -d '{
    "product_sku": "DELL-XPS-13",
    "quantity": 2
  }'
```

**Response:**
```json
{
  "success": true,
  "message": "Sale completed successfully",
  "data": {
    "sale": {
      "id": 1,
      "user_email": "admin@example.com",
      "product_name": "Laptop Dell XPS 13",
      "product_sku": "DELL-XPS-13",
      "product_price": "1299.99",
      "quantity": 2,
      "total_amount": "2599.98",
      "createdAt": "2026-01-26T00:00:00.000Z"
    },
    "product_updated": {
      "id": 1,
      "name": "Laptop Dell XPS 13",
      "sku": "DELL-XPS-13",
      "remaining_stock": 13
    }
  }
}
```

### Search Sales

```bash
curl -X GET "http://localhost:3000/api/v1/sales/search?q=laptop" \
  -H "Authorization: Bearer <token>"
```

## 🗄️ Database Schema

### Users Table
- `id`: Integer (Primary Key)
- `email`: String (Unique)
- `password`: String (Bcrypt hashed)
- `createdAt`: DateTime
- `updatedAt`: DateTime

### Products Table
- `id`: Integer (Primary Key)
- `name`: String
- `sku`: String (Unique, Indexed)
- `price`: Decimal(10,2)
- `stock_quantity`: Integer
- `createdAt`: DateTime
- `updatedAt`: DateTime

### Sales Table
- `id`: Integer (Primary Key)
- `user_email`: String (Indexed)
- `product_name`: String
- `product_sku`: String (Indexed)
- `product_price`: Decimal(10,2)
- `quantity`: Integer
- `total_amount`: Decimal(10,2)
- `createdAt`: DateTime

## ⚙️ Environment Variables

| Variable | Description | Default |
|----------|-------------|---------|
| `NODE_ENV` | Environment mode | `development` |
| `PORT` | Application port | `3000` |
| `DATABASE_URL` | PostgreSQL connection string | - |
| `REDIS_HOST` | Redis host | `redis` |
| `REDIS_PORT` | Redis port | `6379` |
| `REDIS_CACHE_TTL` | Cache TTL in seconds | `18000` (5 hours) |
| `JWT_SECRET` | JWT signing secret | (change in production!) |
| `JWT_EXPIRES_IN` | JWT expiration | `24h` |

## 💾 Redis Caching Strategy

### Cache Keys
- `products:list:30` - First 30 products
- `product:id:{id}` - Individual product by ID
- `products:search:{query}` - Product search results
- `products:recent_searches` - Sorted set of recent 30 searches
- `sales:search:{query}` - Sales search results
- `sales:recent_searches` - Sorted set of recent 30 sales searches

### Cache Invalidation
- **Product Creation**: Invalidates product list cache
- **Product Update**: Invalidates product ID, list, and all search caches
- **Product Deletion**: Invalidates product ID, list, and all search caches
- **Sale Creation**: Invalidates related product caches and sales searches

### TTL
All cache entries expire after **5 hours (18000 seconds)**.

## 🧪 Verifying Redis Cache

```bash
# Connect to Redis container
docker-compose exec redis redis-cli

# View all cached keys
KEYS *

# View cached products list
GET products:list:30

# View recent product searches
ZRANGE products:recent_searches 0 -1 WITHSCORES
```

## 📊 Database Migrations

```bash
# Create a new migration
docker-compose exec app npx prisma migrate dev --name migration_name

# Apply migrations (production)
docker-compose exec app npx prisma migrate deploy

# Reset database (WARNING: Deletes all data)
docker-compose exec app npx prisma migrate reset
```

## 🐛 Troubleshooting

### Issue: Application won't start

**Solution:** Ensure PostgreSQL and Redis are healthy:
```bash
docker-compose ps
```

### Issue: "Cannot connect to database"

**Solution:** Check DATABASE_URL in `.env` and ensure PostgreSQL is running:
```bash
docker-compose logs postgres
```

### Issue: "Redis connection failed"

**Solution:** Check Redis container status:
```bash
docker-compose logs redis
```

### Issue: Prisma Client errors

**Solution:** Regenerate Prisma Client:
```bash
docker-compose exec app npx prisma generate
```

## 📦 Project Structure

```
pos_backend/
├── src/
│   ├── auth/              # JWT authentication module
│   ├── users/             # User management
│   ├── products/          # Products CRUD + search
│   ├── sales/             # Sales transactions
│   ├── prisma/            # Prisma service
│   ├── redis/             # Redis caching service
│   ├── common/            # Shared decorators
│   ├── app.module.ts      # Root module
│   └── main.ts            # Application bootstrap
├── prisma/
│   ├── schema.prisma      # Database schema
│   └── seed.ts            # Database seeding
├── docker-compose.yml     # Docker services
├── Dockerfile             # App container
├── .env                   # Environment variables
└── README.md              # This file
```

## 🔒 Security Considerations

- **Change JWT_SECRET** in production to a strong random string
- **Use HTTPS** in production
- **Implement rate limiting** for authentication endpoints
- **Add password complexity** requirements
- **Enable CORS** only for trusted origins in production
- **Regular security audits** with `npm audit`

## 📄 License

MIT

## 👤 Author

Built with ❤️ using NestJS, PostgreSQL, Prisma, and Redis
