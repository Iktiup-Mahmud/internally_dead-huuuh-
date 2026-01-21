# =============================================================================
# MAKEFILE - Common development commands
# =============================================================================

.PHONY: help start stop restart logs build clean test demo

# Default target
help:
	@echo "Microservices DevOps Boilerplate"
	@echo ""
	@echo "Usage: make [target]"
	@echo ""
	@echo "Targets:"
	@echo "  start       Start all services"
	@echo "  stop        Stop all services"
	@echo "  restart     Restart all services"
	@echo "  logs        View logs (all services)"
	@echo "  build       Build all Docker images"
	@echo "  clean       Stop and remove all containers, volumes"
	@echo "  test        Run tests for all services"
	@echo "  demo        Run demo script"
	@echo "  health      Check health of all services"
	@echo ""

# Start all services
start:
	@chmod +x scripts/start.sh
	@./scripts/start.sh

# Alternative: Quick start without the script
up:
	docker-compose up -d

# Stop all services
stop:
	docker-compose down

# Restart all services
restart:
	docker-compose restart

# View logs
logs:
	docker-compose logs -f

# View logs for specific service
logs-%:
	docker-compose logs -f $*

# Build all images
build:
	docker-compose build

# Build specific service
build-%:
	docker-compose build $*

# Clean everything
clean:
	docker-compose down -v --rmi local
	docker system prune -f

# Run tests
test:
	@echo "Running tests for user-service..."
	docker-compose exec user-service npm test || true
	@echo "Running tests for order-service..."
	docker-compose exec order-service npm test || true
	@echo "Running tests for notification-service..."
	docker-compose exec notification-service npm test || true

# Run demo
demo:
	@chmod +x scripts/demo.sh
	@./scripts/demo.sh

# Health check
health:
	@echo "Checking service health..."
	@curl -s http://localhost/api/users/health | jq . || echo "User service not responding"
	@curl -s http://localhost/api/orders/health | jq . || echo "Order service not responding"
	@curl -s http://localhost/api/notifications/health | jq . || echo "Notification service not responding"

# Scale a service (usage: make scale-user-service n=3)
scale-%:
	docker-compose up -d --scale $*=$(n)

# Shell into a service
shell-%:
	docker-compose exec $* sh

# View Prometheus targets
prometheus-targets:
	@curl -s http://localhost:9090/api/v1/targets | jq '.data.activeTargets[] | {job: .labels.job, health: .health}'

# Database shells
psql:
	docker-compose exec postgres psql -U postgres -d microservices

mongo:
	docker-compose exec mongodb mongosh -u mongo -p mongo_secret_password

redis-cli:
	docker-compose exec redis redis-cli
