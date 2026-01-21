#!/bin/bash
# =============================================================================
# MICROSERVICES QUICK START SCRIPT
# =============================================================================
# One-command startup for the entire stack
# =============================================================================

set -e

# Colors for output
RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
BLUE='\033[0;34m'
NC='\033[0m' # No Color

echo -e "${BLUE}"
echo "╔═══════════════════════════════════════════════════════════════╗"
echo "║          MICROSERVICES DEVOPS BOILERPLATE                     ║"
echo "║               Starting all services...                         ║"
echo "╚═══════════════════════════════════════════════════════════════╝"
echo -e "${NC}"

# Check Docker is running
if ! docker info > /dev/null 2>&1; then
    echo -e "${RED}Error: Docker is not running. Please start Docker first.${NC}"
    exit 1
fi

# Check Docker Compose
if ! docker-compose version > /dev/null 2>&1; then
    echo -e "${RED}Error: Docker Compose is not installed.${NC}"
    exit 1
fi

# Create .env if it doesn't exist
if [ ! -f .env ]; then
    echo -e "${YELLOW}Creating .env file from .env.example...${NC}"
    cp .env.example .env
fi

# Start infrastructure services first
echo -e "${YELLOW}Starting infrastructure services...${NC}"
docker-compose up -d postgres mongodb redis rabbitmq

# Wait for databases to be ready
echo -e "${YELLOW}Waiting for databases to be ready...${NC}"
sleep 10

# Check if PostgreSQL is ready
echo -n "Waiting for PostgreSQL..."
until docker-compose exec -T postgres pg_isready -U postgres > /dev/null 2>&1; do
    echo -n "."
    sleep 2
done
echo -e "${GREEN} Ready!${NC}"

# Check if MongoDB is ready
echo -n "Waiting for MongoDB..."
until docker-compose exec -T mongodb mongosh --eval "db.adminCommand('ping')" > /dev/null 2>&1; do
    echo -n "."
    sleep 2
done
echo -e "${GREEN} Ready!${NC}"

# Check if RabbitMQ is ready
echo -n "Waiting for RabbitMQ..."
until docker-compose exec -T rabbitmq rabbitmq-diagnostics -q ping > /dev/null 2>&1; do
    echo -n "."
    sleep 2
done
echo -e "${GREEN} Ready!${NC}"

# Start observability stack
echo -e "${YELLOW}Starting observability stack...${NC}"
docker-compose up -d elasticsearch prometheus grafana

# Wait for Elasticsearch
echo -n "Waiting for Elasticsearch..."
until curl -s http://localhost:9200/_cluster/health > /dev/null 2>&1; do
    echo -n "."
    sleep 3
done
echo -e "${GREEN} Ready!${NC}"

# Start remaining services
docker-compose up -d logstash kibana

# Start microservices
echo -e "${YELLOW}Starting microservices...${NC}"
docker-compose up -d user-service order-service notification-service

# Start API Gateway
echo -e "${YELLOW}Starting API Gateway...${NC}"
docker-compose up -d nginx

# Wait for services to be healthy
echo -e "${YELLOW}Waiting for services to be healthy...${NC}"
sleep 15

# Health check
echo -e "\n${BLUE}Running health checks...${NC}"

check_service() {
    local name=$1
    local url=$2
    if curl -s "$url" | grep -q "healthy"; then
        echo -e "${GREEN}✓${NC} $name is healthy"
        return 0
    else
        echo -e "${RED}✗${NC} $name is not responding"
        return 1
    fi
}

check_service "User Service" "http://localhost/api/users/health" || true
check_service "Order Service" "http://localhost/api/orders/health" || true
check_service "Notification Service" "http://localhost/api/notifications/health" || true

# Print summary
echo -e "\n${GREEN}"
echo "╔═══════════════════════════════════════════════════════════════╗"
echo "║                    ALL SERVICES STARTED!                       ║"
echo "╚═══════════════════════════════════════════════════════════════╝"
echo -e "${NC}"

echo -e "${BLUE}Service Endpoints:${NC}"
echo "  • API Gateway:      http://localhost"
echo "  • User Service:     http://localhost/api/users"
echo "  • Order Service:    http://localhost/api/orders"
echo "  • Notifications:    http://localhost/api/notifications"
echo ""
echo -e "${BLUE}Admin Dashboards:${NC}"
echo "  • RabbitMQ:         http://localhost:15672 (guest/guest)"
echo "  • Prometheus:       http://localhost:9090"
echo "  • Grafana:          http://localhost:3000 (admin/admin)"
echo "  • Kibana:           http://localhost:5601"
echo ""
echo -e "${BLUE}Quick Test:${NC}"
echo "  curl http://localhost/api/users/health"
echo "  curl -X POST http://localhost/api/users -H 'Content-Type: application/json' -d '{\"name\":\"Test\",\"email\":\"test@example.com\"}'"
echo ""
echo -e "${YELLOW}To stop all services:${NC} docker-compose down"
echo -e "${YELLOW}To view logs:${NC} docker-compose logs -f"
