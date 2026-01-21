# Microservices DevOps Boilerplate

Production-ready microservices template with complete DevOps pipeline. Built for hackathons, designed for scale.

## 🏗️ Architecture

```
Client → Nginx (Gateway) → Microservices → RabbitMQ (Events)
                ↓                  ↓
         PostgreSQL/MongoDB      Redis
                ↓
    Prometheus + Grafana (Metrics)
    Elasticsearch + Kibana (Logs)
```

## 🚀 One-Command Startup

```bash
# Clone and start everything
docker-compose up -d

# Verify all services are healthy
docker-compose ps
```

**That's it.** All services will be available within 60 seconds.

## 📍 Service Endpoints

| Service                  | URL                                | Description                     |
| ------------------------ | ---------------------------------- | ------------------------------- |
| **API Gateway**          | http://localhost                   | Nginx reverse proxy             |
| **User Service**         | http://localhost/api/users         | User management                 |
| **Order Service**        | http://localhost/api/orders        | Order management                |
| **Notification Service** | http://localhost/api/notifications | Event-driven notifications      |
| **RabbitMQ Dashboard**   | http://localhost:15672             | Message broker UI (guest/guest) |
| **Prometheus**           | http://localhost:9090              | Metrics collection              |
| **Grafana**              | http://localhost:3000              | Dashboards (admin/admin)        |
| **Kibana**               | http://localhost:5601              | Log visualization               |
| **Elasticsearch**        | http://localhost:9200              | Search & analytics              |

## 📁 Project Structure

```
microservice_template/
├── docker-compose.yml          # Full stack orchestration
├── .env.example                # Environment template
├── .github/
│   └── workflows/
│       └── ci.yml              # GitHub Actions CI/CD
├── gateway/
│   └── nginx.conf              # API Gateway config
├── services/
│   ├── user-service/           # User microservice
│   ├── order-service/          # Order microservice
│   └── notification-service/   # Event consumer service
├── shared/
│   └── lib/                    # Shared utilities
├── monitoring/
│   ├── prometheus/             # Metrics config
│   └── grafana/                # Dashboard provisioning
├── logging/
│   ├── logstash/               # Log pipeline
│   └── filebeat/               # Log shipper
└── scripts/
    └── init.sh                 # Initialization scripts
```

## 🔧 Local Development

### Prerequisites

- Docker & Docker Compose v2+
- Node.js 20+ (for local development)
- Git

### Environment Setup

```bash
# Copy environment template
cp .env.example .env

# Edit with your values (Docker Hub credentials for CI)
vim .env
```

### Development Commands

```bash
# Start all services
docker-compose up -d

# Start with rebuild
docker-compose up -d --build

# View logs (all services)
docker-compose logs -f

# View logs (specific service)
docker-compose logs -f user-service

# Stop all services
docker-compose down

# Stop and remove volumes (clean slate)
docker-compose down -v

# Restart single service
docker-compose restart user-service

# Scale a service
docker-compose up -d --scale user-service=3
```

### Health Checks

```bash
# Check all services
curl http://localhost/api/users/health
curl http://localhost/api/orders/health
curl http://localhost/api/notifications/health

# Check metrics endpoints
curl http://localhost/api/users/metrics
curl http://localhost/api/orders/metrics
```

## 🔌 API Examples

### User Service

```bash
# Create user
curl -X POST http://localhost/api/users \
  -H "Content-Type: application/json" \
  -d '{"name": "John Doe", "email": "john@example.com"}'

# Get all users
curl http://localhost/api/users

# Get user by ID
curl http://localhost/api/users/1
```

### Order Service

```bash
# Create order (triggers RabbitMQ event)
curl -X POST http://localhost/api/orders \
  -H "Content-Type: application/json" \
  -d '{"userId": "1", "items": [{"product": "Widget", "quantity": 2}]}'

# Get all orders
curl http://localhost/api/orders
```

## 📊 Observability

### Metrics (Prometheus + Grafana)

1. Access Grafana: http://localhost:3000 (admin/admin)
2. Pre-configured dashboards:
   - **Service Health**: Request rates, latencies, error rates
   - **Infrastructure**: Container metrics, resource usage
   - **RabbitMQ**: Queue depths, message rates

### Logs (Elasticsearch + Kibana)

1. Access Kibana: http://localhost:5601
2. Create index pattern: `logs-*`
3. View structured JSON logs from all services

### Custom Metrics

Each service exposes Prometheus metrics at `/metrics`:

- `http_requests_total` - Request counter by method, path, status
- `http_request_duration_seconds` - Request latency histogram
- `nodejs_eventloop_lag_seconds` - Event loop lag

## 🐰 RabbitMQ Events

### Event Flow

```
Order Created → order.created event → Notification Service → Email/SMS
User Registered → user.registered event → Analytics Service → Track
```

### Exchanges & Queues

| Exchange | Type  | Routing Key     | Queue               |
| -------- | ----- | --------------- | ------------------- |
| events   | topic | order.\*        | order-events        |
| events   | topic | user.\*         | user-events         |
| events   | topic | notification.\* | notification-events |

## 🔄 CI/CD Pipeline

### GitHub Actions Workflow

On every push to `main`:

1. **Lint & Test** - Run ESLint and unit tests
2. **Build Images** - Build Docker images for each service
3. **Push to Docker Hub** - Tag and push images
4. **Deploy** - (Optional) Deploy to staging

### Required Secrets

Set these in GitHub repository settings:

```
DOCKERHUB_USERNAME - Docker Hub username
DOCKERHUB_TOKEN    - Docker Hub access token
```

### Image Tagging Strategy

- `latest` - Always points to main branch
- `sha-<commit>` - Specific commit
- `v1.0.0` - Semantic version tags

## 🧪 Testing

```bash
# Run tests for all services
docker-compose exec user-service npm test
docker-compose exec order-service npm test

# Run with coverage
docker-compose exec user-service npm run test:coverage
```

## 🔐 Security Considerations

- All inter-service communication is internal (Docker network)
- External access only through Nginx gateway
- Environment variables for secrets (never committed)
- Rate limiting configured in Nginx
- Health endpoints excluded from auth

## 📈 Scaling

```bash
# Scale user service to 3 instances
docker-compose up -d --scale user-service=3

# Nginx will automatically load balance
```

For production:

- Use Kubernetes or Docker Swarm
- External PostgreSQL/MongoDB
- Managed RabbitMQ (CloudAMQP)
- External Elasticsearch (Elastic Cloud)

## 🛠️ Customization

### Adding a New Service

1. Copy `services/user-service` as template
2. Update `docker-compose.yml` with new service
3. Add route in `gateway/nginx.conf`
4. Add to Prometheus scrape config
5. Update GitHub Actions workflow

### Database Choice

- **PostgreSQL**: Currently configured for user-service
- **MongoDB**: Currently configured for order-service
- Swap by updating environment variables and connection code

## 🐛 Troubleshooting

### Common Issues

**Services not starting:**

```bash
docker-compose logs <service-name>
docker-compose ps
```

**Port conflicts:**

```bash
# Check what's using the port
lsof -i :80
```

**Database connection issues:**

```bash
# Wait for DB to be ready
docker-compose logs postgres
docker-compose logs mongodb
```

**RabbitMQ not ready:**

```bash
# Services retry connection automatically
# Check RabbitMQ is healthy first
curl http://localhost:15672/api/health/checks/alarms
```

## 📝 License

MIT - Use freely for hackathons and production.

---

Built with ❤️ for developers who ship fast.
