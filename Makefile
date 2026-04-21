.PHONY: dev api frontend test test-api test-frontend install

dev:
	@trap 'kill 0' INT; \
	(cd api && uvicorn main:app --reload --port 8000) & \
	(cd frontend && npm run dev) & \
	wait

api:
	cd api && uvicorn main:app --reload --port 8000

frontend:
	cd frontend && npm run dev

test: test-api test-frontend

test-api:
	cd api && python -m pytest

test-frontend:
	cd frontend && npm test

install:
	cd frontend && npm install
	cd api && pip install -r requirements.txt
